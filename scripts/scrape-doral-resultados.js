#!/usr/bin/env node
/**
 * scrape-doral-resultados.js — RESULTADOS do First Tee Miami Doral Jr. Classic
 * → `public/data/ftm_doral_{ano}.json` (campo `players` de cada escalão).
 *
 * Node puro (`fetch`), com o motor do `scrape-fsga.js`; substitui o
 * `scrape-golfgenius-v3.js` (Playwright) nas edições com `resultsPageId` em
 * `scripts/doral-editions.json` (29/12/2026). Diferenças:
 *   • a volta final pode ser noutro campo (2026: Blue Monster para quem passa o
 *     cut) → cada volta fora do campo do escalão leva o seu `card` (par e metros);
 *   • o total é o das voltas todas (o v3 tomava a R3 pelo total);
 *   • par e metros vêm da página oficial de distâncias (`yardagePageId`), e o par
 *     tem de ser igual ao dos cartões — senão pára sem gravar;
 *   • o país é o que a página escreve («Mexico, 2036»), nunca «US» por omissão.
 * A lista de aceites e as datas mantêm-se (`manterAceites`).
 *
 *   node scripts/scrape-doral-resultados.js --year 2026 [--dry-run] [--force]
 *
 * Saída: 0 gravou · 2 nada de novo · 1 erro.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { ggGet, scrapeDivision } = require("./scrape-fsga.js");
const { writeJsonGuarded } = require("./lib/shrink-guard");
const { manterAceites } = require("./lib/doral-aceites");
const { lerDistancias, lerDivisoes, converterDivisao } = require("./lib/doral-resultados");

const ROOT = path.join(__dirname, "..");
const lerJson = (p) => JSON.parse(fs.readFileSync(p, "utf8").replace(/^\ufeff/, ""));

async function main(argv) {
  const ano = Number(argv[argv.indexOf("--year") + 1]);
  const ed = lerJson(path.join(__dirname, "doral-editions.json")).editions.find((e) => e.year === ano);
  if (!argv.includes("--year") || !ed?.resultsPageId || !ed.yardagePageId) {
    throw new Error("uso: --year AAAA, com resultsPageId e yardagePageId em doral-editions.json");
  }
  const host = new URL(ed.sourceUrl).origin;
  const widget = (tipo, pagina) => ggGet(`${host}/leagues/${ed.leagueId}/widgets/${tipo}?page_id=${pagina}&shared=false`);
  const distancias = lerDistancias(await widget("text_pages", ed.yardagePageId));
  const lista = lerDivisoes(await widget("customized_tournament_results", ed.resultsPageId));
  if (!lista.length) throw new Error("a página de resultados não traz escalões");

  // Três escalões de cada vez: chega para acabar em ~1 min sem carregar a fonte.
  const divisions = new Array(lista.length);
  let seguinte = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (seguinte < lista.length) {
      const i = seguinte++;
      const { division } = await scrapeDivision(lista[i].tid, lista[i].division, {});
      divisions[i] = converterDivisao(lista[i], division, distancias);
    }
  }));

  const out = path.join(ROOT, "public", "data", `ftm_doral_${ano}.json`);
  const anterior = fs.existsSync(out) ? lerJson(out) : null;
  const data = manterAceites(anterior, { tournament: ed.name, year: ano, source: ed.sourceUrl, divisions });
  console.log("\n");
  for (const d of divisions) {
    const p = d.players[0];
    console.log(`   ${d.division}: ${d.players.length} jogadores · 1.º ${p.name} ${p.total} (${p.rounds.map((r) => r.gross).join("+")})`);
  }
  if (JSON.stringify(anterior) === JSON.stringify(data)) { console.log("   = sem mudanças"); return 2; }
  if (argv.includes("--dry-run")) return 0;
  const conta = (f) => (f.divisions || []).reduce((n, d) => n + (d.players || []).length, 0);
  const r = writeJsonGuarded(out, data, { count: conta, maxDrop: 0.1, force: argv.includes("--force"), label: "jogadores" });
  if (!r.written) throw new Error(`não gravado: ${r.reason}`);
  console.log(`✅ ${conta(data)} jogadores → ${path.relative(ROOT, out)}`);
  return 0;
}

main(process.argv.slice(2)).then((c) => { process.exitCode = c; }).catch((e) => { console.error("❌", e.message); process.exitCode = 1; });
