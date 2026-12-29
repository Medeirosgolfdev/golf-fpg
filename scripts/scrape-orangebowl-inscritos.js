#!/usr/bin/env node
/**
 * scrape-orangebowl-inscritos.js — lista de jogadores do Junior Orange Bowl ANTES da
 * prova → `public/data/orangebowl_{ano}.json` (`divisions[0].accepted`).
 *
 * `fetch` puro ao widget `players` do GolfGenius: nome e país, mais nada. A fonte não
 * diz o sexo nem separa rapazes de raparigas → fica tudo numa divisão «Inscritos» (não
 * se adivinha pelo nome). Quando houver resultados, o `scrape-junior-orange-bowl.js`
 * escreve o ficheiro com as duas divisões; este script nunca lhes passa por cima.
 *   node scripts/scrape-orangebowl-inscritos.js [--force]    0 gravou · 2 igual · 1 erro
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { ggGet, GG } = require("./scrape-fsga.js");
const { parsePlayerList } = require("./scrape-golfgenius-node.js");
const { paisIso } = require("./lib/doral-aceites");
const { countryToIso2 } = require("./aggregator/util/names");
const { writeJsonGuarded } = require("./lib/shrink-guard");

/** Edição por jogar (a página «Players» do portal; liga no endereço dos widgets). */
const EDICAO = {
  year: 2027, league: "12930876940855847944", page: "12930877038532799629",
  startDate: "2027-01-03", endDate: "2027-01-06", course: "Biltmore Golf Course, Coral Gables, Florida",
};

async function main() {
  const e = EDICAO;
  const out = path.join(__dirname, "..", "public", "data", `orangebowl_${e.year}.json`);
  const antes = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : null;
  if (antes?.divisions.some((d) => d.players.length)) { console.log("já há resultados — não se toca"); return 2; }
  const lista = parsePlayerList(await ggGet(`${GG}/leagues/${e.league}/widgets/players?page_id=${e.page}&shared=false`));
  if (!lista.length) throw new Error("lista vazia — a página mudou?");
  const accepted = lista.map((p) => {
    const country = paisIso(p.countryName) || countryToIso2(p.countryName) || "";
    if (!country) console.log(`   ? ${p.name}: país «${p.countryName}» não reconhecido — fica vazio`);
    return { name: p.name.replace(/\s+/g, " ").trim(), country, ...(country ? {} : { countryRaw: p.countryName }) };
  });
  const url = `${GG}/pages/${e.page}`;
  if (JSON.stringify(antes?.divisions[0]?.accepted) === JSON.stringify(accepted)) { console.log(`   = sem mudanças (${accepted.length})`); return 2; }
  const nomes = (l) => new Set((l || []).map((p) => p.name));
  const [v, n] = [nomes(antes?.divisions[0]?.accepted), nomes(accepted)];
  if (antes) console.log(`   + ${[...n].filter((x) => !v.has(x)).join(", ") || "—"}\n   − ${[...v].filter((x) => !n.has(x)).join(", ") || "—"}`);
  const r = writeJsonGuarded(out, {
    tournament: "Junior Orange Bowl International Championship", year: e.year, source: url, course: e.course,
    startDate: e.startDate, endDate: e.endDate,
    acceptedList: { url, published: new Date().toISOString().slice(0, 10), total: accepted.length },
    divisions: [{ division: "Inscritos", players: [], accepted }],
  }, { count: (d) => d.divisions[0].accepted.length, maxDrop: 0.3, force: process.argv.includes("--force"), label: "inscritos" });
  if (!r.written) throw new Error(`não gravado: ${r.reason}`);
  console.log(`✅ ${accepted.length} inscritos → ${path.basename(out)}`);
  return 0;
}
main().then((c) => { process.exitCode = c; }).catch((e) => { console.error("❌", e.message); process.exitCode = 1; });
