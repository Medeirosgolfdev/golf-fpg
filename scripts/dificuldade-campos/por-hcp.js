#!/usr/bin/env node
/**
 * scripts/dificuldade-campos/por-hcp.js — «Por nível de handicap» da Dificuldade (02/12/2026).
 *
 * Pedido da Mariana: «põe essa análise do Fojo na aba Dificuldade… um destes miúdos do drive joga
 * lá e faz 1 acima do par… e como é das brancas dá um SD óptimo». O modelo principal (`modelo.js`)
 * só usa voltas de HI ≤ 10 — por decisão dela — e não vê o que um campo faz aos handicaps altos.
 *
 * Pergunta: num campo, o SD de cada jogador sai melhor ou pior do que o SD DELE PRÓPRIO nos outros
 * campos, na mesma altura? Para cada volta de 18 buracos no campo: (SD − HI) da volta menos a média
 * de (SD − HI) das voltas de 18 buracos do mesmo jogador noutros campos a ±6 meses (pelo menos 3).
 * Negativo = no campo faz SD melhores do que costuma fazer. Por faixa de HI (antes da volta).
 *
 * Fonte: os registos WHS dos jogadores seguidos (`output/{fed}/whs.json`: SD oficial e HI de antes da
 * volta). Erro-padrão pelos jogadores (média de cada jogador, depois o desvio entre jogadores) — as
 * voltas do mesmo jogador não são independentes.
 *
 * Saída: public/data/campos-dificuldade-hcp.json. Correr à mão (como o resto da pasta):
 *   node scripts/dificuldade-campos/por-hcp.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeJsonGuarded } = require("../lib/shrink-guard");

const ROOT = path.join(__dirname, "..", "..");
const OUT_DIR = path.join(ROOT, "output");
const SAIDA = path.join(ROOT, "public", "data", "campos-dificuldade-hcp.json");
const DESDE = "2022-01-01";
const JANELA_DIAS = 183;
const MIN_OUTRAS = 3;
const FAIXAS = [
  { key: "lt10", label: "HCP abaixo de 10", lo: -10, hi: 10 },
  { key: "10-20", label: "HCP 10 a 20", lo: 10, hi: 20 },
  { key: "20-36", label: "HCP 20 a 36", lo: 20, hi: 36.01 },
];

const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Nome do campo da FPG → courseKey do master: o nome igual, senão o nome do master mais comprido que
 *  é o início do da FPG («Quinta do Fojo» ⊂ «Quinta do Fojo»). Sem par → fica de fora. */
function mapaDeCampos() {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, "public", "data", "master-courses.json"), "utf8"));
  const nomes = (m.courses || []).map((c) => ({ key: c.courseKey, nome: c.master?.name || c.courseKey, n: norm(c.master?.name || c.courseKey) }))
    .sort((a, b) => b.n.length - a.n.length);
  const cache = new Map();
  return (desc) => {
    const n = norm(desc);
    if (cache.has(n)) return cache.get(n);
    const r = nomes.find((x) => x.n === n) || nomes.find((x) => x.n.length >= 6 && (n === x.n || n.startsWith(x.n + " "))) || null;
    cache.set(n, r);
    return r;
  };
}

function lerVoltas() {
  const vistos = new Set();
  const porJogador = new Map();
  let ilegiveis = 0;
  for (const fed of fs.readdirSync(OUT_DIR)) {
    const p = path.join(OUT_DIR, fed, "whs.json");
    if (!fs.existsSync(p)) continue;
    let d;
    try { d = JSON.parse(fs.readFileSync(p, "utf8")); } catch { ilegiveis++; continue; }
    const arr = Array.isArray(d) ? d : (d.rows || d.Records || d.data || Object.values(d).find(Array.isArray) || []);
    for (const r of arr) {
      if (!r || vistos.has(r.score_id)) continue;
      vistos.add(r.score_id);
      const sd = r.sgd, hi = r.prev_handicap;
      if (sd == null || hi == null || hi > 36 || r.holes !== 18 || r.score_status !== "OK" || (r.hcp_dateStr || "") < DESDE) continue;
      const k = String(r.federated_code);
      if (!porJogador.has(k)) porJogador.set(k, []);
      porJogador.get(k).push({ dia: r.hcp_dateStr, ms: Date.parse(r.hcp_dateStr), campo: r.course_description || "", x: sd - hi, hi });
    }
  }
  if (ilegiveis) throw new Error(`${ilegiveis} whs.json ilegíveis — nada gravado`);
  return porJogador;
}

const media = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const r2 = (v) => Math.round(v * 100) / 100;

function main() {
  const campoDe = mapaDeCampos();
  const porJogador = lerVoltas();
  // diferenças por campo × faixa, guardadas por jogador
  const acc = new Map();
  let voltasTotal = 0;
  for (const [fed, vs] of porJogador) {
    for (const v of vs) {
      const c = campoDe(v.campo);
      if (!c) continue;
      const outras = vs.filter((o) => campoDe(o.campo)?.key !== c.key && Math.abs(o.ms - v.ms) <= JANELA_DIAS * 864e5);
      if (outras.length < MIN_OUTRAS) continue;
      const faixa = FAIXAS.find((f) => v.hi >= f.lo && v.hi < f.hi);
      if (!faixa) continue;
      const dif = v.x - media(outras.map((o) => o.x));
      if (!acc.has(c.key)) acc.set(c.key, { nome: c.nome, faixas: {} });
      const fx = (acc.get(c.key).faixas[faixa.key] ||= new Map());
      if (!fx.has(fed)) fx.set(fed, []);
      fx.get(fed).push(dif);
      voltasTotal++;
    }
  }
  const campos = {};
  for (const [key, { nome, faixas }] of acc) {
    const out = {};
    for (const f of FAIXAS) {
      const fx = faixas[f.key];
      if (!fx) continue;
      const todas = [...fx.values()].flat();
      const porJog = [...fx.values()].map(media);
      const m = media(todas);
      let ep = null;
      if (porJog.length >= 3) {
        const mj = media(porJog);
        ep = Math.sqrt(porJog.reduce((s, v) => s + (v - mj) ** 2, 0) / (porJog.length - 1) / porJog.length);
      }
      out[f.key] = { voltas: todas.length, jogadores: fx.size, dif: r2(m), ep: ep == null ? null : r2(ep), melhorPct: Math.round((100 * todas.filter((v) => v < 0).length) / todas.length) };
    }
    campos[key] = { nome, faixas: out };
  }
  const saida = {
    geradoEm: new Date().toISOString().slice(0, 10),
    desde: DESDE,
    janelaDias: JANELA_DIAS,
    minOutras: MIN_OUTRAS,
    faixas: FAIXAS.map(({ key, label }) => ({ key, label })),
    totais: { voltas: voltasTotal, campos: Object.keys(campos).length },
    campos,
  };
  writeJsonGuarded(SAIDA, saida);
  const fo = campos["quinta-do-fojo"];
  console.log(`[por-hcp] ${voltasTotal} voltas comparadas · ${Object.keys(campos).length} campos → ${path.relative(ROOT, SAIDA)}`);
  if (fo) console.log("[por-hcp] Quinta do Fojo:", JSON.stringify(fo.faixas));
}

main();
