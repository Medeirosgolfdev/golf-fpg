#!/usr/bin/env node
/**
 * build-fpg-eventos.js — índice das páginas de evento da FPG por torneio (12/12/2026).
 *
 * Mariana (12/12/2026): o link de competicoes.fpg.pt do 1.º Torneio do Circuito Portugal
 * Golf «precisa aparecer» na página do torneio (/FPG/drive/torneio/000-10954), e o das
 * inscrições tem de levar o ack («sem ele já se sabe que pode não abrir»). Em vez de pôr
 * os links à mão prova a prova, cada página de evento diz quais são os seus torneios: a
 * secção «Inscrições» tem um link `linkpage.aspx?page=admissions&club=…&tourn=…&ack=…`
 * por quadro. Este script lê-as todas e grava o índice que a página de cada torneio lê
 * (`src/data/fpgEventos.ts` → «🏆 página no calendário da FPG» e «📋 Termos da Competição»).
 *
 * Fonte: GET https://competicoes.fpg.pt/wp-json/tribe/events/v1/events (público, sem
 * cookies) e o HTML de cada evento, um pedido de cada vez.
 * Saída: public/data/fpg-eventos.json
 *   { generatedAt, fonte, eventos: [{ url, titulo, inicio, fim, termos,
 *       torneios: [{ ccode, tcode, rotulo, ackInscricoes }] }] }
 * Só entram os eventos com pelo menos um torneio no scoring.
 *
 * ADITIVO: a API só se pede numa janela (por omissão 45 dias para trás e 15 meses para a
 * frente); os eventos que já estavam no ficheiro e não vieram ficam (`_mantido`). Uma
 * página que FALHA não se grava como «sem torneios» — fica a entrada anterior e volta a
 * pedir-se na próxima corrida.
 *
 * Uso:  node scripts/build-fpg-eventos.js [--desde AAAA-MM-DD] [--ate AAAA-MM-DD] [--dry-run] [--force]
 *       (--desde 2025-01-01 para encher o passado; ~600 eventos, uns 5 minutos)
 * Exit: 0 = gravou · 2 = nada mudou · 1 = erro (API em baixo, mais de 10 páginas falhadas,
 *       ou a guarda anti-encolhimento recusou).
 */
"use strict";
const path = require("path");
const { torneiosDoEvento, termosDoEvento } = require("./lib/fpg-eventos");
const { lerAnterior, juntarPorChave } = require("./lib/merge-aditivo");
const { writeJsonGuarded } = require("./lib/shrink-guard");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "public", "data", "fpg-eventos.json");
const API = "https://competicoes.fpg.pt/wp-json/tribe/events/v1/events";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36 (golf-fpg eventos)";
const PAUSA_MS = 200;
const MAX_FALHAS = 10;

const argv = process.argv.slice(2);
const arg = (f) => { const i = argv.indexOf(f); return i < 0 ? null : argv[i + 1] || null; };
const DRY = argv.includes("--dry-run");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Dia em Lisboa, «AAAA-MM-DD» ± n dias (o «hoje» do site é o de Lisboa). */
function diaLisboa(nDias = 0) {
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + nDias);
  return d.toISOString().slice(0, 10);
}
const DESDE = arg("--desde") || diaLisboa(-45);
const ATE = arg("--ate") || diaLisboa(460);

const texto = (s) => String(s || "").replace(/<[^>]*>/g, " ")
  .replace(/&#8211;/g, "–").replace(/&#8217;/g, "’").replace(/&#0?38;|&amp;/g, "&").replace(/&nbsp;/g, " ")
  .replace(/\s+/g, " ").trim();

async function pedir(url, accept) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: accept } });
  const corpo = await r.text();
  return { ok: r.ok, status: r.status, corpo };
}

/** Todos os eventos da API na janela. Falha → erro (nunca «não há eventos»). */
async function eventosDaApi() {
  const todos = [];
  for (let page = 1; page < 100; page++) {
    const qp = new URLSearchParams({ per_page: "50", page: String(page), start_date: DESDE, end_date: ATE, status: "publish" });
    const r = await pedir(`${API}?${qp}`, "application/json");
    if (!r.ok) {
      if (r.status === 404 && /rest_post_invalid_page_number/.test(r.corpo)) break;
      throw new Error(`API: HTTP ${r.status} na página ${page}`);
    }
    const j = JSON.parse(r.corpo);
    const evs = j.events || [];
    todos.push(...evs);
    if (evs.length < 50 || (j.total_pages && page >= j.total_pages)) break;
    await sleep(PAUSA_MS);
  }
  return todos;
}

/** O ficheiro tal como fica, para comparar sem a data de geração. */
const semData = (f) => JSON.stringify({ ...f, generatedAt: null });

(async () => {
  console.log(`[fpg-eventos] janela ${DESDE} → ${ATE}`);
  const evs = await eventosDaApi();
  console.log(`[fpg-eventos] ${evs.length} eventos na API`);

  const novos = [];
  const falhas = [];
  for (const [i, ev] of evs.entries()) {
    if (i && i % 50 === 0) console.log(`[fpg-eventos] … ${i}/${evs.length} páginas (${novos.length} com torneios)`);
    if (!ev.url) continue;
    const r = await pedir(ev.url, "text/html").catch((e) => ({ ok: false, status: 0, corpo: "", erro: e.message }));
    await sleep(PAUSA_MS);
    if (!r.ok) { falhas.push(`${ev.url} (${r.erro || `HTTP ${r.status}`})`); continue; }
    const torneios = torneiosDoEvento(r.corpo).map(({ ccode, tcode, rotulo, ackInscricoes }) => ({ ccode, tcode, rotulo, ackInscricoes }));
    if (!torneios.length) continue;
    novos.push({
      url: ev.url,
      titulo: texto(ev.title),
      inicio: String(ev.start_date || "").slice(0, 10) || null,
      fim: String(ev.end_date || "").slice(0, 10) || null,
      termos: termosDoEvento(r.corpo),
      torneios,
    });
  }
  console.log(`[fpg-eventos] ${novos.length} eventos com torneios no scoring · ${falhas.length} páginas falhadas`);
  for (const f of falhas) console.log(`  ✗ ${f}`);

  const anterior = lerAnterior(OUT);
  // Os que falharam ficam como estavam (e os que já não vêm na janela também).
  const eventos = juntarPorChave(anterior?.eventos, novos, (e) => e.url)
    .sort((a, b) => String(a.inicio).localeCompare(String(b.inicio)) || a.url.localeCompare(b.url));
  const ficheiro = { generatedAt: new Date().toISOString(), fonte: API, eventos };

  if (anterior && semData(anterior) === semData(ficheiro)) {
    console.log("[fpg-eventos] nada mudou");
    process.exitCode = falhas.length > MAX_FALHAS ? 1 : 2;
    return;
  }
  if (DRY) {
    console.log(`[fpg-eventos] --dry-run: ${eventos.length} eventos (não gravado)`);
  } else {
    const res = writeJsonGuarded(OUT, ficheiro, { count: (f) => (f.eventos || []).length, failOnRefuse: true });
    if (res.written) console.log(`[fpg-eventos] gravado: ${eventos.length} eventos (${res.prev ?? 0} antes)`);
  }
  if (falhas.length > MAX_FALHAS) {
    console.log(`::error::${falhas.length} páginas de evento falharam (máximo ${MAX_FALHAS})`);
    process.exitCode = 1;
  }
})().catch((e) => {
  console.error(`[fpg-eventos] ✗ ${e.stack || e.message}`);
  process.exitCode = 1;
});
