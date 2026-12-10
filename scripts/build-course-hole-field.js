#!/usr/bin/env node
/**
 * build-course-hole-field.js — escreve `public/data/course-hole-field.json`: em
 * cada campo e tee, o que os NOSSOS jogadores seguidos (as fichas em
 * `output/{fed}/analysis/data.json`) fizeram em cada buraco — birdies ou
 * melhor, pares, bogeys ou pior. Sem o Manuel: é «quem jogou aqui», para pôr
 * ao lado do histórico dele no «🎯 Plano de jogo» da Previsão (04/11/2026,
 * Mariana: «estes valores são do Manuel? ou do que quem jogou fez neste
 * buraco? — podíamos ter as 2 coisas»).
 *
 *   { "_gerado": "...", "c": { courseKey: { TEE: { r: voltas, j: jogadores,
 *       h: [[n, birdies, pares, bogeys], …] } } } }   (h[0] = buraco 1)
 *
 * Num campo de 9 jogado 18, os buracos 10–18 ficam em h[9..17] (a 2.ª volta);
 * a página junta-os ao 1–9. Tees com menos de 3 voltas não entram.
 *
 * Por idade (10/12/2026, Mariana: «quero saber onde é que os sub-14 de primeiro ano
 * costumam perder pancadas naquele campo»): em cada tee, `i["M13"]` = os rapazes que
 * jogaram aqui no ano em que fizeram 13 anos (ano da volta − ano de nascimento, do
 * `course-player-names.json`) — `{ r: voltas, j: jogadores, m: [pancadas acima do par
 * por buraco, média de cada jogador e depois a média dos jogadores — ninguém pesa mais por
 * ter mais voltas], d: [voltas com duplo bogey ou pior, por buraco] }`. Só cartões com os
 * 18 buracos. A página escolhe a idade pelo escalão (1.º ano de Sub-14 em 2027 = 13).
 * E `p`: quem mais joga aqui nesse ano (≥4 cartões), um a um — `{ f: federado, r, m, d,
 * z: [voltas com par ou melhor, por buraco], g: [gross mínimo, máximo] }` (Mariana, 10/12/2026:
 * «o William Gao e o David Filip, que são os jogadores daquele campo, é bom analisar o que é que
 * eles fazem lá… tanto no primeiro ano como no segundo ano de sub-14»).
 *
 * Gerado — NÃO vai para o git (.gitignore). Corre no `predev` e no `prebuild`
 * (o Vercel corre o `npm run build`). À mão: node scripts/build-course-hole-field.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeAtomic } = require("./lib/atomic-write");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "output");
const OUT_FILE = path.join(ROOT, "public", "data", "course-hole-field.json");
const NASC_FILE = path.join(ROOT, "public", "data", "course-player-names.json");
const MANUEL_FED = "52884";
const MIN_VOLTAS = 3;
/** Por idade só os juniores (até aos 18 no ano da volta). */
const IDADE_MAX = 18;
/** Um jogador entra à parte («quem mais joga aqui») com pelo menos 4 cartões no ano. */
const MIN_VOLTAS_JOGADOR = 4;

/** Junta as voltas de uma ficha (`DATA` + `HOLES`) ao acumulador. `quem` = { sexo, ano }
 *  (nascimento) para o grupo por idade; sem ele, só a contagem do tee. */
function juntaFicha(acc, fed, d, quem) {
  for (const c of d.DATA || []) {
    for (const r of c.rounds || []) {
      const key = r.courseKey;
      const tee = String(r.tee || "").trim().toUpperCase();
      const hs = d.HOLES && d.HOLES[r.scoreId];
      if (!key || !tee || !hs) continue;
      const g = hs.g || [], p = hs.p || [];
      let algum = false;
      const linha = [];
      for (let i = 0; i < g.length; i++) {
        const gi = g[i], pi = p[i];
        if (!(gi > 0) || !(pi > 0)) { linha.push(null); continue; }
        const v = gi - pi;
        if (v < -3 || v > 8) { linha.push(null); continue; } // lixo
        linha.push(v); algum = true;
      }
      if (!algum) continue;
      const porCampo = acc[key] || (acc[key] = {});
      const t = porCampo[tee] || (porCampo[tee] = { r: 0, jog: new Set(), h: [] });
      t.r++; t.jog.add(fed);
      linha.forEach((v, i) => {
        if (v == null) return;
        const h = t.h[i] || (t.h[i] = [0, 0, 0, 0]);
        h[0]++; h[v < 0 ? 1 : v === 0 ? 2 : 3]++;
      });
      // Por idade: só cartões completos de 18 buracos.
      const anoVolta = Number(String(r.date || "").slice(-4));
      const idade = quem && quem.ano ? anoVolta - quem.ano : null;
      if (quem && quem.sexo && idade != null && idade >= 8 && idade <= IDADE_MAX && linha.length === 18 && linha.every((v) => v != null)) {
        const grupo = `${quem.sexo}${idade}`;
        const idades = t.idades || (t.idades = {});
        const gr = idades[grupo] || (idades[grupo] = { r: 0, jog: new Map(), d: new Array(18).fill(0) });
        gr.r++;
        const pj = gr.jog.get(fed) || { n: 0, soma: new Array(18).fill(0), d: new Array(18).fill(0), z: new Array(18).fill(0), gross: [] };
        pj.n++;
        linha.forEach((v, i) => {
          pj.soma[i] += v;
          if (v >= 2) { gr.d[i]++; pj.d[i]++; }
          if (v <= 0) pj.z[i]++;
        });
        const grossVolta = Number(r.gross);
        pj.gross.push(grossVolta > 0 && grossVolta < 900 ? grossVolta : g.slice(0, 18).reduce((s, x) => s + x, 0));
        gr.jog.set(fed, pj);
      }
    }
  }
}

/** Nascimento e sexo dos federados (`public/data/course-player-names.json`, no git). */
function lerNascimentos(file) {
  const j = JSON.parse(fs.readFileSync(file, "utf8")); // ilegível é erro, nunca «vazio»
  const out = {};
  for (const [fed, dob] of Object.entries(j.dob || {})) {
    const ano = Number(String(dob).slice(0, 4));
    const sexo = (j.sex || {})[fed];
    if (ano > 1900 && (sexo === "M" || sexo === "F")) out[fed] = { ano, sexo };
  }
  return out;
}

/** O grupo por idade para gravar: a média de cada buraco é a média das médias de cada jogador. */
function fechaIdades(idades) {
  const out = {};
  for (const [k, g] of Object.entries(idades || {})) {
    const js = [...g.jog.values()];
    const m = new Array(18).fill(0).map((_, i) => Math.round((js.reduce((s, pj) => s + pj.soma[i] / pj.n, 0) / js.length) * 100) / 100);
    const p = [...g.jog.entries()].filter(([, pj]) => pj.n >= MIN_VOLTAS_JOGADOR)
      .sort((a, b) => b[1].n - a[1].n)
      .map(([f, pj]) => ({
        f, r: pj.n, m: pj.soma.map((x) => Math.round((x / pj.n) * 100) / 100), d: pj.d, z: pj.z,
        g: [Math.min(...pj.gross), Math.max(...pj.gross)],
      }));
    out[k] = { r: g.r, j: js.length, m, d: g.d };
    if (p.length) out[k].p = p;
  }
  return out;
}

function buildField(outDir, nascFile = NASC_FILE) {
  const acc = {};
  let fichas = 0;
  const nasc = lerNascimentos(nascFile);
  for (const fed of fs.readdirSync(outDir)) {
    if (!/^\d+$/.test(fed) || fed === MANUEL_FED) continue;
    const f = path.join(outDir, fed, "analysis", "data.json");
    if (!fs.existsSync(f)) continue;
    // Ficha ilegível é erro (nunca «vazio»).
    juntaFicha(acc, fed, JSON.parse(fs.readFileSync(f, "utf8")), nasc[fed]);
    fichas++;
  }
  const out = { _gerado: "scripts/build-course-hole-field.js", c: {} };
  for (const [key, tees] of Object.entries(acc)) {
    for (const [tee, t] of Object.entries(tees)) {
      if (t.r < MIN_VOLTAS) continue;
      const e = { r: t.r, j: t.jog.size, h: Array.from(t.h, (x) => x || [0, 0, 0, 0]) };
      if (t.idades) e.i = fechaIdades(t.idades);
      (out.c[key] || (out.c[key] = {}))[tee] = e;
    }
  }
  return { out, fichas };
}

function main() {
  const { out, fichas } = buildField(OUT_DIR);
  const campos = Object.keys(out.c).length;
  if (fichas > 0 && campos === 0) {
    console.error("[course-hole-field] fichas sem buraco a buraco — não gravado");
    process.exit(1);
  }
  const json = JSON.stringify(out) + "\n";
  const prev = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8") : null;
  if (prev !== json) writeAtomic(OUT_FILE, json);
  console.log(`[course-hole-field] ${fichas} fichas · ${campos} campos · ${(json.length / 1e6).toFixed(2)} MB`);
}

if (require.main === module) main();
module.exports = { buildField, juntaFicha, fechaIdades };
