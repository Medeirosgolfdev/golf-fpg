/**
 * scripts/dificuldade-campos/juntar-voltas.js — junta as voltas de 18 buracos de jogadores com
 * HI ≤ 10 (2024–2026) que entram no modelo: as dos ficheiros do site (drive-data, jovens,
 * pull-torneios) e os cartões buscados à FPG (buscar-cartoes.js).
 *
 *   node scripts/dificuldade-campos/juntar-voltas.js
 *
 * Cada volta: casada com uma marca do master pelos metros de CADA buraco (`casarVolta`); rating
 * da própria volta (o que a FPG usou), senão o do master; AGS com Net Double Bogey e SD pelo
 * whsCalc (scripts/lib/whs.cjs); SD oficial (com PCC) quando se sabe.
 *
 * Regras (verificação de 02/12/2026, seis auditores independentes):
 * - Modalidade (`origem` + `scoring`): a do torneio na lista da FPG (torneios-fpg.json, clube/código).
 *   Até 02/12 todas as voltas do site entravam como «jovens»; agora só as dos ficheiros de jovens/Drive
 *   e as dos pull-torneios com nome de prova de jovens.
 * - Buracos levantados (Stableford/Bogey): até 4 buracos sem pancadas contam como Net Double Bogey
 *   (é a regra WHS). Antes ficavam de fora 45 % dos cartões Stableford — só entravam as voltas sem
 *   desastres, o que fabricava um «efeito Stableford» de −0,67.
 * - Fora: provas por equipas, pares, eclético, scramble… (não são voltas individuais do WHS); voltas
 *   com buracos preenchidos (≥ 5 buracos com o mesmo valor ≥ par+4); provas inteiras com o net
 *   gravado como gross ou jogadas noutro campo (mediana de SD−HI < −7: o «Circuito Pares 3» de Porto
 *   Santo no campo de par 3 com o rating do campo grande).
 * - Casamento: 5 m por buraco; até 12 m só quando o CR/Slope do cartão é o do master para essa marca
 *   (marcas re-medidas sem re-rating); buracos noutra ordem (o cartão a começar noutro buraco — a
 *   Aroeira No.2 dos Nacionais de Jovens); empate de metros desfeito pelo nome da marca do cartão.
 * - A mesma volta em duas fontes/provas (mesmo jogador, campo e 18 pancadas a ≤ 7 dias) entra uma vez.
 * - Data de cada volta = data da prova + (volta − 1) dias.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const b = require("../build-pja-provas.js");
const whs = require("../lib/whs.cjs");
const { writeJsonGuarded } = require("../lib/shrink-guard");
const { DATA, CARTOES, TORNEIOS_FPG, VOLTAS, MAX_HI, ANOS, RE_FICHEIROS_SITE, lerJson, camposDoMaster } = require("./comum");

const fedLite = lerJson(path.join(DATA, "federados-lite.json"));
const players = lerJson(path.join(DATA, "players.json"));
/** Sexo pelo federado — o federados-lite primeiro (há cartões da FPG com o sexo trocado). */
const sexoDe = (fed, doCartao) => (fedLite.s && fedLite.s[fed]) || (players[fed] && players[fed].sex) || (doCartao === "M" || doCartao === "F" ? doCartao : null);

const todos = camposDoMaster();
const idx = b.indiceDeMarcas(todos);
const torneiosFpg = new Map(lerJson(TORNEIOS_FPG).map((x) => [x.ccode + "/" + x.tcode, x]));

/** Formatos que não são voltas individuais do WHS. */
// (2.ª verificação: o «Eclético» e o «Pote» são voltas individuais — saíram da lista; as voltas
//  preenchidas de um eclético apanham-se pelo `preenchida`.)
const RE_FORMATO_FORA = /\bpares\b|\bpairs\b|\bpar(es)?\s*3\b|\bteams?\b|bola\s*amarela|bramble|four\s*-?\s*ball|better\s*-?\s*ball|am\s*\/\s*am|shamble|texas|scramble|greensome|foursome|chapman/i;
/** Provas de jovens que estão nos pull-torneios. */
const RE_JOVENS = /jovens|juvenil|\bsub[- ]?\d{1,2}\b|drive tour|drive challenge|aquapor|\bpja\b|j[uú]nior|kids/i;

const conta = { torneiosSite: 0, torneiosFpg: 0, ilegiveis: [], incompletas: 0, semMarca: 0, semHi: 0, foraHi: 0, semSexo: 0, semRating: 0, repetidas: 0, foraJanela: 0,
  formatoFora: 0, equipas: 0, preenchidas: 0, comLevantados: 0, tolAlargada: 0, rodadas: 0, provasSuspeitas: [] };
const vistas = new Map();   // fed|campo|18 pancadas → datas (a mesma volta a ≤ 7 dias entra uma vez)
const diaMaisN = (iso, n) => { const d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)); return d.toISOString().slice(0, 10); };
const dias = (a, b2) => Math.abs(Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+b2.slice(0, 4), +b2.slice(5, 7) - 1, +b2.slice(8, 10))) / 864e5;

/** Cartão aproveitável: 18 pares válidos; pancadas 1–15, ou até 4 buracos levantados (0/vazio) numa
 *  prova Stableford/Bogey ou com SD oficial — esses buracos entram como 99 e o AGS corta-os no NDB. */
function cartaoUtil(r, scoring, temSdOficial) {
  const s = r && r.scores, p = r && r.pars;
  if (!Array.isArray(s) || !Array.isArray(p) || s.length !== 18 || p.length !== 18) return null;
  if (!p.every((x) => x >= 3 && x <= 6)) return null;
  let z = 0;
  for (const x of s) { if (x == null || x === 0) z++; else if (!(x >= 1 && x <= 15)) return null; }
  if (z === 0) return { scores: s, levantados: 0 };
  if (z > 4 || !(/stableford|bogey/i.test(scoring || "") || temSdOficial)) return null;
  return { scores: s.map((x) => (x ? x : 99)), levantados: z };
}
/** ≥ 5 buracos com o mesmo valor ≥ par + 4: buracos preenchidos (eclético, equipa, pick-up à mão). */
function preenchida(s, p) {
  const c = {};
  for (let i = 0; i < 18; i++) if (s[i] && s[i] < 99 && s[i] >= p[i] + 4) c[s[i]] = (c[s[i]] || 0) + 1;
  return Object.values(c).some((n) => n >= 5);
}

/** Uma volta → registo da análise (ou null, contado em `conta`). */
function volta(t, p, r, fonte, origemFicheiro) {
  const data0 = String(t.date || "").slice(0, 10);
  const tid = t.ccode + "/" + t.tcode;
  const info = torneiosFpg.get(tid);
  const scoring = (info && info.scoring) || t.scoring || null;
  const nome = t.name || "";
  if (RE_FORMATO_FORA.test(nome)) { conta.formatoFora++; return null; }
  // Só a competição diz se é por equipas: provas individuais em stroke play que TAMBÉM têm uma
  // classificação por equipas (`teams`) ficam (2.ª verificação: saíam as melhores voltas de elite).
  if (info && info.competition && info.competition !== "Individual") { conta.equipas++; return null; }
  const ronda = r.round || 1;
  const data = /^\d{4}-\d{2}-\d{2}$/.test(data0) ? diaMaisN(data0, ronda - 1) : data0;
  if (!ANOS.includes(data.slice(0, 4))) { conta.foraJanela++; return null; }
  const fed = p.fedCode ? String(p.fedCode) : null;
  if (!fed) return null;
  if (p.hcpExact == null || p.hcpExact === "" || !Number.isFinite(Number(p.hcpExact))) { conta.semHi++; return null; }
  const hi = Number(p.hcpExact);
  if (!(hi > -10 && hi <= MAX_HI)) { conta.foraHi++; return null; }
  const sx = sexoDe(fed, p.sex);
  if (!sx) { conta.semSexo++; return null; }
  const temSdOf = fonte === "site" && r.sd != null && Number.isFinite(Number(r.sd));
  const cart = cartaoUtil(r, scoring, temSdOf);
  if (!cart) { conta.incompletas++; return null; }
  if (preenchida(r.scores, r.pars)) { conta.preenchidas++; return null; }

  // Casamento com a marca: 5 m → 12 m (só com o rating do master) → buracos noutra ordem.
  const ratingDoCartao = { cr: Number(r.courseRating), slope: Number(r.slope) };
  const teeDe = (c) => { const tt = c && todos[c.key].tees.find((x) => x.nome === c.tee && x.sexos[sx]); return tt ? { tt, s: tt.sexos[sx] } : null; };
  let c = b.casarVolta(r.meters, idx, { nomeTee: r.teeName });
  let modo = "normal";
  if (!c) {
    const c2 = b.casarVolta(r.meters, idx, { tol: 12, nomeTee: r.teeName });
    const m2 = teeDe(c2);
    if (m2 && m2.s.cr === ratingDoCartao.cr && m2.s.slope === ratingDoCartao.slope) { c = c2; modo = "tol12"; }
  }
  if (!c) {
    const c3 = b.casarVolta(r.meters, idx, { rotacao: true, nomeTee: r.teeName });
    if (c3 && c3.rot) { c = c3; modo = "rodada"; }
  }
  const m = teeDe(c);
  if (!m) { conta.semMarca++; return null; }
  if (modo === "tol12") conta.tolAlargada++;
  if (modo === "rodada") conta.rodadas++;
  const s = m.s;
  let cr = ratingDoCartao.cr, slope = ratingDoCartao.slope;
  if (!(cr > 50 && slope > 50)) { cr = s.cr; slope = s.slope; }
  if (!(cr > 50 && slope > 50)) { conta.semRating++; return null; }
  // SI: o do cartão (na ordem do cartão); senão o do master, rodado se o cartão começa noutro buraco.
  const k = modo === "rodada" ? c.rot : 0;
  const siMaster = s.si && s.si.every((x) => x) ? s.si.map((_, j) => s.si[(j - k + 18) % 18]) : null;
  const si = Array.isArray(r.si) && r.si.length === 18 && r.si.every((x) => x >= 1 && x <= 18) ? r.si : siMaster;
  if (!si) { conta.semRating++; return null; }

  const chave = fed + "|" + c.key + "|" + r.scores.join(",");
  const ant = vistas.get(chave) || [];
  if (ant.some((d) => dias(d, data) <= 7)) { conta.repetidas++; return null; }
  vistas.set(chave, [...ant, data]);
  if (cart.levantados) conta.comLevantados++;

  const par = r.pars.reduce((a, x) => a + x, 0);
  const ags = whs.calcAGS(cart.scores, r.pars, si, cr, slope, hi, 18);
  const sd = whs.calcSD(ags, cr, slope);
  // SD oficial: o do site (já com PCC, backfill-sd) ou, nos cartões da FPG, o calculado com o PCC da volta.
  const pcc = fonte === "fpg" && r.pcc != null && Number.isFinite(Number(r.pcc)) ? Number(r.pcc) : null;
  const sdOficial = temSdOf ? Number(r.sd) : pcc != null ? whs.calcSD(ags, cr, slope, pcc) : null;
  const origem = origemFicheiro === "jovens" || RE_JOVENS.test(nome) ? "jovens" : fonte === "fpg" ? "fpg" : "clube";
  return {
    key: c.key, tee: c.tee, sx, fed, data, ano: data.slice(0, 4), prova: nome, tid, ronda,
    hi, gross: cart.levantados ? null : cart.scores.reduce((a, x) => a + x, 0), ags, par, cr, slope, sd, sdOficial,
    fonte, origem, scoring, levantados: cart.levantados, casamento: modo,
    ratingDoMaster: cr === s.cr && slope === s.slope, campoCartao: r.course || null, teeCartao: r.teeName || null,
  };
}

const voltas = [];
// 1) Ficheiros do site. Ordem alfabética: drive-data e jovens antes dos pull-torneios — um torneio
//    que esteja nos dois conta como prova de jovens.
const vistosT = new Set();
for (const f of fs.readdirSync(DATA).filter((f) => RE_FICHEIROS_SITE.test(f)).sort()) {
  const origem = f.startsWith("pull-") ? "clube" : "jovens";
  for (const t of lerJson(path.join(DATA, f)).tournaments || []) {
    const kt = (t.ccode || "?") + "/" + t.tcode + "/" + t.date;
    if (vistosT.has(kt)) continue;
    vistosT.add(kt);
    conta.torneiosSite++;
    for (const p of t.players || []) for (const r of p.roundScores || []) { const v = volta(t, p, r, "site", origem); if (v) voltas.push(v); }
  }
}
// 2) Cartões buscados à FPG (torneios que o site não tem).
for (const f of fs.existsSync(CARTOES) ? fs.readdirSync(CARTOES).filter((f) => f.endsWith(".json")).sort() : []) {
  let t;
  try { t = lerJson(path.join(CARTOES, f)); } catch (e) { conta.ilegiveis.push(f); continue; }
  conta.torneiosFpg++;
  for (const p of t.players || []) for (const r of p.roundScores || []) { const v = volta(t, p, r, "fpg", "fpg"); if (v) voltas.push(v); }
}

// 3) Provas suspeitas: mediana de SD − HI < −7 com ≥ 3 voltas (net gravado como gross, ou jogada
//    noutro campo — ninguém joga em média 7 pancadas abaixo do handicap).
const porProva = new Map();
for (const v of voltas) { const k = v.tid + "|" + v.data; if (!porProva.has(k)) porProva.set(k, []); porProva.get(k).push(v); }
const fora = new Set();
for (const [k, vs] of porProva) {
  if (vs.length < 3) continue;
  const ys = vs.map((v) => (v.sdOficial ?? v.sd) - v.hi).sort((a, b2) => a - b2);
  const med = ys[Math.floor(ys.length / 2)];
  if (med < -7) { fora.add(k); conta.provasSuspeitas.push(`${vs[0].prova} [${k}] mediana ${med.toFixed(1)} (${vs.length})`); }
}
const finais = voltas.filter((v) => !fora.has(v.tid + "|" + v.data));

// Um cartão ilegível é erro (regra do projecto): não se grava nada.
if (conta.ilegiveis.length) {
  console.error("Cartões ilegíveis:", conta.ilegiveis.join(", "));
  process.exitCode = 1;
} else {
  finais.sort((a, b2) => a.data.localeCompare(b2.data) || a.tid.localeCompare(b2.tid) || a.fed.localeCompare(b2.fed) || a.ronda - b2.ronda);
  const w = writeJsonGuarded(VOLTAS, finais, { count: (d) => d.length, maxDrop: 0.05, spaces: 0, label: "voltas" });
  if (!w.written) process.exitCode = 1;
  console.log({ ...conta, ilegiveis: 0, provasSuspeitas: conta.provasSuspeitas.length, voltas: finais.length, gravado: w.written });
  for (const p of conta.provasSuspeitas) console.log("  fora:", p);
}
