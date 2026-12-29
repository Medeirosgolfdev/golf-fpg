#!/usr/bin/env node
/**
 * fix-doral-totais.js — corrige os ficheiros do Doral de 2018-2025 lidos pelo
 * `scrape-golfgenius-v3.js` (29/12/2026, pedido da Mariana). Três defeitos:
 *   1. nas provas de 3 voltas o `total` era a R3 (4.ª coluna da classificação);
 *   2. o par vinha de uma tabela fixa por escalão, igual todos os anos: errado em 18
 *      escalões (Boys 16-18: o 11 do Blue Monster é par 4 → 72; 2018/19 os miúdos
 *      jogavam outros nove buracos; em 2020 três escalões jogaram noutro campo);
 *   3. voltas que faltavam a jogadores com o total certo (cartões relidos).
 * PAR_DO_ANO vem da página oficial de distâncias de cada edição. Prova: o total só se
 * grava se bater com o ±par oficial (soma − par × voltas = toPar); o que não bate
 * aparece com «?» e não se toca. Idempotente.
 *   node scripts/fix-doral-totais.js [--dry-run]      0 gravou · 2 nada a corrigir · 1 erro
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeJsonGuarded } = require("./lib/shrink-guard");
const DIR = path.join(__dirname, "..", "public", "data");
const soma = (xs) => xs.reduce((a, b) => a + b, 0);
const metros = (jardas) => jardas.map((j) => Math.round(j * 0.9144));

const RT = "Red Tiger", GP = "Golden Palm", BM = "Blue Monster";
const sete = { course: RT, startingHole: 10, par: [5, 3, 5, 4, 3, 4, 3, 4, 4], jardas: [235, 86, 230, 175, 92, 170, 85, 180, 170] };
const dezOnze = { course: RT, startingHole: 10, par: sete.par, jardas: [396, 85, 357, 271, 94, 252, 113, 219, 242] };
const parRT9 = [5, 3, 5, 4, 5, 3, 4, 3, 4];
const oitoNove = (h3) => ({ course: RT, startingHole: 1, par: parRT9, jardas: [270, 151, h3, 210, 250, 114, 215, 112, 215] });
const parBM = [5, 4, 4, 3, 4, 4, 4, 5, 3, 5, 4, 5, 3, 4, 3, 4, 4, 4];
const bm = { par: parBM }; // 2021-2025: campo e metros habituais do escalão, só o par estava errado

/** ano → escalão → par (e, quando o campo ou os buracos não eram os habituais, campo e jardas). */
const PAR_DO_ANO = {
  // 8-9 de 2018: a página dá par 4 ao 3.º (225 jardas), mas a prova contou-o como par 5
  // (cartões e ±par oficiais) — vale o que a prova contou.
  2018: { "Boys 7 & Under": sete, "Girls 7 & Under": sete, "Boys 8-9": oitoNove(225), "Girls 8-9": oitoNove(225), "Girls 10-11": dezOnze },
  2019: { "Boys 7 & Under": sete, "Girls 7 & Under": sete, "Boys 8-9": oitoNove(260), "Girls 10-11": dezOnze },
  2020: {
    "Boys 12-13": { course: GP, par: [4, 5, 4, 5, 4, 4, 3, 4, 3, 4, 5, 3, 4, 4, 3, 5, 3, 4], jardas: [402, 475, 397, 468, 338, 386, 184, 395, 153, 303, 540, 126, 300, 379, 137, 485, 174, 360] },
    "Girls 12-13": { course: RT, par: [...parRT9, 5, 3, 5, 4, 3, 4, 3, 4, 5], jardas: [511, 160, 468, 244, 425, 121, 334, 120, 335, 468, 140, 434, 293, 129, 344, 160, 268, 457] },
    "Boys 14 & 15": { course: BM, par: parBM, jardas: [543, 348, 361, 159, 354, 382, 420, 497, 180, 560, 310, 573, 197, 398, 126, 280, 370, 386] },
    "Boys 16-18": { course: BM, par: parBM, jardas: [559, 364, 393, 176, 378, 402, 435, 528, 185, 572, 326, 589, 210, 418, 133, 313, 386, 406] },
  },
  ...Object.fromEntries([2021, 2022, 2023, 2024, 2025].map((y) => [y, { "Boys 16-18": bm }])),
};

/** Voltas que faltavam (relidas do cartão no GolfGenius): ano|id do jogador. */
const VOLTAS_EM_FALTA = {
  "2020|760433973": {"date":"Mon, December 21","scores":[6,9,7,17,7,7,5,6,4,6,9,5,5,8,4,7,4,9],"f9":68,"b9":57,"gross":125},
  "2018|405998944": {"date":"Tue, December 18","scores":[8,7,19,7,18,6,5,5,6],"b9":81,"gross":81},
  "2018|405998956": {"date":"Tue, December 18","scores":[7,5,6,10,16,4,5,4,6],"f9":63,"gross":63},
  "2020|760511993": {"date":"Mon, December 21","scores":[7,4,4,2,5,4,5,6,5,16,4,7,4,5,2,4,3,4],"f9":42,"b9":49,"gross":91},
  "2020|760512021": {"date":"Mon, December 21","scores":[9,7,7,6,8,5,6,7,5,19,7,10,7,7,7,10,7,7],"f9":60,"b9":81,"gross":141},
};

function corrigirDivisao(ano, d, avisar) {
  let n = 0;
  const certo = PAR_DO_ANO[ano]?.[d.division];
  if (certo && (d.par.join() !== certo.par.join() || (certo.jardas && !d.metres))) {
    d.par = certo.par;
    d.parTotal = soma(certo.par);
    if (certo.par.length === 18) { d.parF9 = soma(certo.par.slice(0, 9)); d.parB9 = d.parTotal - d.parF9; }
    if (certo.course) d.course = certo.course;
    if (certo.startingHole) d.startingHole = certo.startingHole;
    if (certo.jardas) d.metres = metros(certo.jardas);
    n++;
  }
  for (const p of d.players) {
    const falta = VOLTAS_EM_FALTA[`${ano}|${p.id}`];
    if (falta && !p.rounds.some((r) => r.date === falta.date)) {
      p.rounds.push({ day: p.rounds.length + 1, ...falta, course: p.rounds[0].course, ...(p.rounds[0].startingHole ? { startingHole: p.rounds[0].startingHole } : {}) });
      n++;
    }
    if (p.total == null || !p.rounds.length) continue;
    const s = soma(p.rounds.map((r) => r.gross));
    if (p.toPar != null && s - d.parTotal * p.rounds.length !== p.toPar) {
      avisar(`? ${ano} ${d.division} ${p.name}: total ${p.total}, voltas ${p.rounds.map((r) => r.gross)}, ±par ${p.toPar}`);
    } else if (s !== p.total) { p.total = s; n++; }
  }
  const nr = Math.max(0, ...d.players.map((p) => p.rounds.length));
  const fim = d.players.filter((p) => p.rounds.length === nr && nr && p.total != null && p.pos != null);
  for (const a of fim) for (const b of fim) if (a.total < b.total && a.pos > b.pos) avisar(`⚠ lugar: ${ano} ${d.division} ${a.name} ${a.total} (${a.pos}.º) atrás de ${b.name} ${b.total} (${b.pos}.º)`);
  return n;
}

function main(dry) {
  let feitos = 0;
  for (let ano = 2018; ano <= 2025; ano++) {
    const f = path.join(DIR, `ftm_doral_${ano}.json`);
    const data = JSON.parse(fs.readFileSync(f, "utf8"));
    const n = soma(data.divisions.map((d) => corrigirDivisao(ano, d, (m) => console.log("   " + m))));
    if (!n) continue;
    console.log(`${ano}: ${n} correcções`); feitos += n;
    if (!dry && !writeJsonGuarded(f, data, { maxDrop: 0.05, label: "bytes" }).written) throw new Error(`${f} não gravado`);
  }
  console.log(`${feitos} ${dry ? "por fazer" : "feitas"}`);
  return feitos ? 0 : 2;
}
if (require.main === module) process.exitCode = main(process.argv.includes("--dry-run"));
module.exports = { corrigirDivisao, PAR_DO_ANO };
