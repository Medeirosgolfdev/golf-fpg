#!/usr/bin/env node
/**
 * build-pja-egr.js — escreve `public/data/pja-egr-provas.json`, os dados do
 * separador «🇪🇺 Probabilidade de pontuar no EGR» do site do ranking PJA
 * (ranking-pja.vercel.app/#egr). Pedido da Mariana, 07/12/2026: as provas do
 * European Golf Rankings (EGR) onde é mais fácil pontuar, para cada escalão
 * (U14, U16, U18 e U21), com quem pode entrar.
 *
 * Junta:
 *  - a lista das provas do EGR (`egr/egr-events-index.json`, o arquivo de todos
 *    os escalões) e os resultados de cada uma (`egr/events/` até U18 e
 *    `egr/events-u21/` para o U21, lidas a 07/12/2026 com o parser do scrape-egr);
 *  - os circuitos e quem pode entrar (`pja-egr.config.cjs`);
 *  - o ranking de rapazes por escalão (`egr-ranking.json`), para dizer que lugar
 *    dá um total.
 *
 * Para cada prova e cada nível (pancadas por volta acima do CR) estima o lugar
 * e os pontos: compara-se o nível com a média de cada jogador nas voltas que
 * fez; lugar e pontos = mediana dos 3 jogadores com a média mais próxima; pior
 * do que todos (por mais de 0,5) → os pontos do último que acabou a prova.
 * «corte» = a média sobre o CR do último jogador que pontuou (o nível que bastou).
 *
 * Gerado — NÃO vai para o git (.gitignore). Corre no `predev` e no `prebuild`.
 * À mão: node scripts/build-pja-egr.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeAtomic } = require("./lib/atomic-write");
const { CIRCUITOS, ELEGIBILIDADE, NIVEIS, ESCALOES, ANOS } = require("./pja-egr.config.cjs");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "public", "data");
const EGR = path.join(DATA, "egr");
const OUT_FILE = path.join(DATA, "pja-egr-provas.json");

/** Provas de raparigas pelo nome (o EGR nem sempre diz o sexo da prova). */
const FEM = /Girls|Meisjes|M.dchen|Filles|Women|Ladies|Damen|Pigen|Jenter|Ragazze|Damas|Femenin|Dames|Tigress|PIger/i;
const VOLTAS = ["r1", "r2", "r3", "r4"];

/** Lê um JSON: null se o ficheiro não existe; ilegível é erro (regra do repo — nunca «vazio»). */
function lerJSON(f) {
  if (!fs.existsSync(f)) return null;
  try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { throw new Error(`ilegível: ${path.relative(ROOT, f)} (${e.message})`); }
}
function voltasDe(p) { return VOLTAS.map((k) => p[k]).filter((x) => typeof x === "number" && x > 0); }
function mediaSobreCR(p, cr) { const v = voltasDe(p); return v.length ? v.reduce((a, x) => a + x, 0) / v.length - cr : null; }
const um = (x) => Math.round(x * 10) / 10;

/** O escalão do separador a partir do do EGR (U15 junta-se ao U14). */
function escalaoDe(ageGroup) {
  for (const [k, e] of Object.entries(ESCALOES)) if (e.egr.includes(ageGroup)) return k;
  return null;
}

/** O circuito: a 1.ª regex do escalão que bate no nome. */
function circuitoDe(nome, esc, circuitos = CIRCUITOS) {
  const c = circuitos.find((x) => x.esc === esc && new RegExp(x.regex).test(nome));
  return c ? c.chave : null;
}

/**
 * Lugar e pontos estimados de um jogador com média `d` pancadas acima do CR.
 * `ps` = jogadores com pelo menos uma volta. Devolve [lugar, pontos].
 */
function estimar(ps, cr, d) {
  const m = ps.map((p) => ({ p, d: mediaSobreCR(p, cr), n: voltasDe(p).length })).filter((x) => x.d != null);
  if (!m.length) return [null, null];
  const R = Math.max(...m.map((x) => x.n));
  if (d > Math.max(...m.map((x) => x.d)) + 0.5) {
    const acabaram = m.filter((x) => x.n >= Math.min(2, R));
    const ult = acabaram.reduce((a, x) => ((x.p.posNum || 0) > (a.p.posNum || 0) ? x : a), acabaram[0]);
    return [ps.length + 1, um(ult.p.egrPoints || 0)];
  }
  const perto = m.slice().sort((a, b) => Math.abs(a.d - d) - Math.abs(b.d - d)).slice(0, 3);
  const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  return [med(perto.map((x) => x.p.posNum || ps.length)), um(med(perto.map((x) => x.p.egrPoints || 0)))];
}

/** Uma edição: números da prova e a estimativa a cada nível. */
function edicao(meta, ev, esc) {
  const ps = (ev.players || []).filter((p) => voltasDe(p).length);
  const cr = ev.cr || meta.cr || null;
  const pontuaram = ps.filter((p) => (p.egrPoints || 0) > 0);
  const r = {
    id: String(meta.id), nome: meta.name, ano: meta.year, ini: meta.startDate || null, fim: meta.endDate || null,
    pais: meta.country || null, esc, pool: meta.egrPoints || ev.egrPointsPool || null,
    N: ps.length, pontuaram: pontuaram.length, voltas: ps.length ? Math.max(...ps.map((p) => voltasDe(p).length)) : null,
    cr, metros: ev.lengthMeters || null, corte: null, vencedor: null, est: {},
  };
  if (ps.length && cr) {
    const ult = pontuaram.reduce((a, p) => (!a || (p.posNum || 0) > (a.posNum || 0) ? p : a), null);
    if (ult) r.corte = um(mediaSobreCR(ult, cr));
    for (const d of NIVEIS) r.est[d] = estimar(ps, cr, d);
    const v = ps.reduce((a, p) => ((p.posNum || 999) < (a.posNum || 999) ? p : a), ps[0]);
    r.vencedor = [v.name, v.country].filter(Boolean).join(" · ");
  }
  return r;
}

function construir() {
  const idx = lerJSON(path.join(EGR, "egr-events-index.json"));
  if (!idx) throw new Error("falta public/data/egr/egr-events-index.json");
  const porCirc = new Map(CIRCUITOS.map((c) => [c.chave, []]));
  let n = 0, semResultados = 0;
  for (const meta of idx.events) {
    if (!ANOS.includes(meta.year)) continue;
    const esc = escalaoDe(meta.ageGroup);
    if (!esc || FEM.test(meta.name || "")) continue;
    const ev = lerJSON(path.join(EGR, "events", `egr_${meta.id}.json`)) || lerJSON(path.join(EGR, "events-u21", `egr_${meta.id}.json`));
    if (ev && ev.sex === "F") continue;
    const ch = circuitoDe(meta.name || "", esc);
    if (!ch) continue;
    const e = edicao(meta, ev || {}, esc);
    if (!e.N) semResultados++;
    porCirc.get(ch).push(e);
    n++;
  }
  const circuitos = [];
  for (const c of CIRCUITOS) {
    const eds = porCirc.get(c.chave).sort((a, b) => String(a.ini).localeCompare(String(b.ini)));
    if (!eds.length) continue;
    circuitos.push({ chave: c.chave, nome: c.nome, pais: c.pais, esc: c.esc, mesma: c.mesma || null,
      eleg: ELEGIBILIDADE[c.chave] || { estado: "confirmar", texto: "Por confirmar." }, eds });
  }
  // Ranking de rapazes de cada escalão (pontos por ordem), para o lugar de um total.
  const rk = lerJSON(path.join(DATA, "egr-ranking.json"));
  const ranking = {};
  for (const [k, e] of Object.entries(ESCALOES)) {
    ranking[k] = rk ? rk.players.filter((p) => p.sex === "M" && e.egr.includes(p.ageGroup)).map((p) => um(p.egrPoints || 0)).sort((a, b) => b - a) : [];
  }
  return {
    _gerado: new Date().toISOString(), anos: ANOS, niveis: NIVEIS, escaloes: ESCALOES,
    rankingEm: rk ? rk.generated_at : null, ranking, circuitos,
    _stats: { provas: n, semResultados, circuitos: circuitos.length },
  };
}

if (require.main === module) {
  const out = construir();
  writeAtomic(OUT_FILE, JSON.stringify(out));
  console.log(`pja-egr-provas.json: ${out._stats.provas} provas (${out._stats.semResultados} sem resultados), ${out._stats.circuitos} circuitos`);
}

module.exports = { estimar, edicao, escalaoDe, circuitoDe, mediaSobreCR, construir, FEM };
