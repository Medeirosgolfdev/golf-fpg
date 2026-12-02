/**
 * scripts/dificuldade-campos/uskids.js — dificuldade dos campos USKids, em PANCADAS, a partir do
 * histórico dos jogadores (public/data/uskids-member-history-slim.json). Grava
 * public/data/campos-dificuldade-uskids.json (a parte «USKids» da vista «Dificuldade real» da /campos).
 *
 *   node scripts/dificuldade-campos/uskids.js [--b 100]
 *
 * Porque não é a mesma análise de Portugal: a USKids não usa handicap e não publica CR/Slope para
 * as distâncias dos escalões. Aqui compara-se cada miúdo consigo próprio: no mesmo ano e escalão,
 * quantas pancadas faz nesta marca (campo + jardas do escalão) a mais ou a menos do que nas outras
 * marcas desse escalão. O modelo é o mesmo (modelo-lib.js), com:
 *   y = gross (soma das 18 pancadas)
 *   y = jogador-ano-escalão + marca (campo + jardas + escalão + SÉRIE do torneio)
 *       + melhoria ao longo do ano (uma taxa por escalão × altura do ano)
 * As marcas centram-se por escalão (0 = a marca média desse escalão). Sem efeito do mês: as provas
 * de Dezembro de cada escalão são quase só o Holiday Classic (PGA National) e confundiam-se com ele.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { writeJsonGuarded } = require("../lib/shrink-guard");
const { ROOT, DATA, lerJson } = require("./comum");
const L = require("./modelo-lib");

const args = process.argv.slice(2);
const B = Number(args.includes("--b") ? args[args.indexOf("--b") + 1] : 100);
const MIN_JOG_ANO = 4;
const MIN_VOLTAS_SAIDA = 10;
const SAIDA = path.join(DATA, "campos-dificuldade-uskids.json");
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

/** Nome do campo → chave («PGA National Resort- Fazio Course» e «PGA National Golf Club - Fazio» dão
 *  os dois «pga national fazio») — a MESMA função da /campos (src/utils/chaveCampo.ts). */
const { chaveCampo, chavesDoMesmoCampo } = require("../../src/utils/chaveCampo.ts");
/** «12/21/2025» (americano) → «2025-12-21». */
function isoUsa(s) {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(s || "").trim());
  return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : null;
}
const somaArr = (a) => a.reduce((s, x) => s + x, 0);
/** Série de um torneio: o nome sem os anos e sem «2nd Annual»… («Holiday Classic 2024» → «Holiday
 *  Classic»). As provas locais têm o nome do campo («PGA National Resort- Fazio Course») → «Provas locais». */
function serieDoTorneio(nome, campo) {
  const s = String(nome || "").replace(/\b(19|20)\d{2}\b/g, " ").replace(/\b\d+(st|nd|rd|th)\b\s*(annual)?/gi, " ")
    .replace(/\s*[-–:]\s*$/, "").replace(/^\s*[-–:]\s*/, "").replace(/\s+/g, " ").trim();
  const a = chaveCampo(s), b = chaveCampo(campo);
  return !a || a === b || chavesDoMesmoCampo(a, b) || b.startsWith(a) || a.startsWith(b) ? "Provas locais" : s;
}
const diaDoAno = (iso) => (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(+iso.slice(0, 4), 0, 1)) / 864e5;
const TENDENCIA = { tendencia: { t: (v) => v.t, grupo: (v) => v.esc } };

const H = lerJson(path.join(DATA, "uskids-member-history-slim.json"));
const T = H.torneios;

/** Cache local dos fields completos (data-archive/uskids-rich-flight-cache.json.gz, guardada até 11/11/2026,
 *  antes de a USKids recusar os pedidos): todos os inscritos de 12 mil torneios, com os cartões. NÃO se
 *  fazem pedidos à USKids — só se lê o que está no disco. */
const CACHE = path.join(ROOT, "data-archive", "uskids-rich-flight-cache.json.gz");
const Z = JSON.parse(zlib.gunzipSync(fs.readFileSync(CACHE)).toString()).torneios || {};

/** Nome/terra → chave sem acentos, maiúsculas nem pontuação. */
const norm = (x) => String(x || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
/** Idade de um escalão («Boys 12» → 12, «Boys 13-14» → 13,5, «Boys 6 & Under» → 6). */
const idadeEsc = (e) => { const m = /(\d+)\s*-\s*(\d+)/.exec(e) || /(\d+)/.exec(e); return m ? (m[2] ? (+m[1] + +m[2]) / 2 : +m[1]) : null; };

// Nº de voltas de cada torneio (o máximo que alguém jogou).
const voltasDoTorneio = {};
for (const p of Object.values(H.jogadores))
  for (const [tid, t] of Object.entries(p.torneios || {})) voltasDoTorneio[tid] = Math.max(voltasDoTorneio[tid] || 0, Object.keys(t.rounds || {}).length);
for (const [tid, t] of Object.entries(Z))
  for (const f of Object.values(t.flights || {})) for (const pl of Object.values(f.players || {})) voltasDoTorneio[tid] = Math.max(voltasDoTorneio[tid] || 0, Object.keys(pl.rounds || {}).length);

const conta = { voltas: 0, nao18: 0, semCampo: 0, semData: 0, semEscalao: 0, aceites: 0, paisFilhos: 0, daCache: 0, doHistorico: 0, repetidas: 0 };
const todas = [];
const nomes = new Map();   // chave do campo → nomes como aparecem (para mostrar o mais comum)
const vistas = new Set();  // identidade|torneio|volta — cada volta entra uma vez

/** Uma volta de um miúdo (identidade `pid`) num torneio → registo da análise (ou contada em `conta`). */
function juntar(pid, tid, esc, ronda, strokes, origem) {
  const tor = T[tid] || (Z[tid] && { name: Z[tid].name, startDate: Z[tid].startDate });
  conta.voltas++;
  if (!tor) { conta.semCampo++; return; }
  if (/parent|pais e filhos|family|team/i.test(tor.name || "")) { conta.paisFilhos++; return; }
  const s = strokes || [];
  if (s.length !== 18 || !s.every((x) => x >= 1 && x <= 15)) { conta.nao18++; return; }
  if (!/^(Boys|Girls)\b/.test(esc || "")) { conta.semEscalao++; return; }
  const b = T[tid] && T[tid].byEscalao && T[tid].byEscalao[esc];
  if (!b || !b.course) { conta.semCampo++; return; }
  const data = isoUsa(tor.startDate);
  if (!data) { conta.semData++; return; }
  const k0 = pid + "|" + tid + "|" + ronda;
  if (vistas.has(k0)) { conta.repetidas++; return; }
  // O mesmo cartão (torneio, escalão, volta e as 18 pancadas) com outra identidade: o mesmo miúdo com
  // o nome escrito de outra forma na cache e no histórico — entra uma vez.
  const kc = tid + "|" + esc + "|" + ronda + "|" + s.join(",");
  if (vistas.has(kc)) { conta.mesmoCartao = (conta.mesmoCartao || 0) + 1; return; }
  vistas.add(k0); vistas.add(kc);
  const key = chaveCampo(b.course);
  const jardas = Array.isArray(b.yards) && b.yards.length === 18 && b.yards.every((x) => x > 0) ? somaArr(b.yards) : null;
  const par = Array.isArray(b.par) && b.par.length === 18 && b.par.every((x) => x >= 3) ? somaArr(b.par) : null;
  if (!nomes.has(key)) nomes.set(key, new Map());
  nomes.get(key).set(b.course, (nomes.get(key).get(b.course) || 0) + 1);
  const ano = data.slice(0, 4);
  todas.push({
    pid, fed: pid, key, nomeBruto: b.course, parSeq: Array.isArray(b.par) && b.par.length === 18 && b.par.every((x) => x >= 3) ? b.par.join(",") : null,
    esc, sx: esc, jardas, par, data, ano, tid, nomeTorneio: tor.name, serie: serieDoTorneio(tor.name, b.course),
    // Mês (global, para todos os escalões: a estação do ano) + a melhoria ao longo do ano como uma
    // tendência por escalão (t em anos, 0 = meio do ano). 2.ª verificação: só com a tendência, o
    // Dezembro ficava «o melhor mês» por construção e o Holiday Classic saía ~1,5 pancadas mais difícil.
    y: somaArr(s), j: `${pid}|${ano}|${esc}`, m: data.slice(5, 7), t: (diaDoAno(data) - 182.5) / 365.25,
    // Sem factor «tipo de prova»: a série do torneio está na marca, por isso cada marca é só de
    // provas locais ou só de um campeonato e um factor local/campeonato ficava confundido com ela.
    // O efeito de jogar um «major» (field, pressão, Dezembro…) faz parte do número da linha.
    f: "-", campeonato: (voltasDoTorneio[tid] || 1) >= 2, prova: tid,
  });
  conta.aceites++;
  if (origem === "cache") conta.daCache++; else conta.doHistorico++;
}

// Identidade (Mariana, 02/12/2026: «Sim, liga»): a cache não guarda o nº de membro de cada inscrito.
// 1) Quem está no histórico (nº de membro conhecido) liga-se pelo nome NESSE torneio e escalão → «m:<nº>».
// 2) Os outros ligam-se entre torneios pelo nome + terra → «n:<nome>|<terra>». A fiabilidade disto mede-se
//    com os do 1): quantas chaves nome+terra apanham dois miúdos diferentes (homónimos) e quantos miúdos
//    aparecem com duas chaves (mudou de terra) — vai para `identidade` no ficheiro.
const membroDe = new Map();
for (const [pid, p] of Object.entries(H.jogadores))
  for (const [tid, t] of Object.entries(p.torneios || {})) membroDe.set(`${tid}|${t.ageGroup}|${norm(p.name)}`, pid);
const chaveParaMembros = new Map(), membroParaChaves = new Map();
const idade = new Map();   // identidade|ano → idades dos escalões em que aparece
const daCache = [];
for (const [tid, t] of Object.entries(Z)) {
  for (const f of Object.values(t.flights || {})) {
    for (const pl of Object.values(f.players || {})) {
      if (pl.status != null && pl.status !== 1) continue;
      const nome = norm(`${pl.first || ""} ${pl.last || ""}`);
      if (!nome) continue;
      const chaveNT = nome + "|" + norm(pl.place);
      const mid = membroDe.get(`${tid}|${f.ageGroup}|${nome}`);
      if (mid) {
        if (!chaveParaMembros.has(chaveNT)) chaveParaMembros.set(chaveNT, new Set());
        chaveParaMembros.get(chaveNT).add(mid);
        if (!membroParaChaves.has(mid)) membroParaChaves.set(mid, new Set());
        membroParaChaves.get(mid).add(chaveNT);
      }
      const ident = mid ? "m:" + mid : "n:" + chaveNT;
      const ano = String(t.year || (isoUsa(t.startDate) || "").slice(0, 4));
      const ki = ident + "|" + ano;
      if (!idade.has(ki)) idade.set(ki, new Set());
      const ia = idadeEsc(f.ageGroup);
      if (ia != null) idade.get(ki).add(ia);
      for (const [r, rv] of Object.entries(pl.rounds || {})) daCache.push([ident, tid, f.ageGroup, Number(r), rv.strokes, ki]);
    }
  }
}
// Uma chave nome+terra que, no mesmo ano, aparece em escalões com mais de 1,5 anos de diferença são dois
// miúdos com o mesmo nome e terra: essas voltas não entram.
const ambiguas = new Set([...idade].filter(([k, s]) => k.startsWith("n:") && s.size && Math.max(...s) - Math.min(...s) > 1.5).map(([k]) => k));
conta.ambiguasCache = 0;
for (const [ident, tid, esc, r, st, ki] of daCache) { if (ambiguas.has(ki)) { conta.ambiguasCache++; continue; } juntar(ident, tid, esc, r, st, "cache"); }
// 2) O histórico dos miúdos seguidos: os torneios que a cache não tem (ou onde o nome não bateu).
for (const [pid, p] of Object.entries(H.jogadores))
  for (const [tid, t] of Object.entries(p.torneios || {}))
    for (const [r, rv] of Object.entries(t.rounds || {})) juntar("m:" + pid, tid, t.ageGroup, Number(r), rv.strokes, "historico");

// Fiabilidade da ligação pelo nome + terra, medida nos miúdos com nº de membro.
const chavesComMembro = [...chaveParaMembros.values()];
const membros = [...membroParaChaves.values()];
const identidade = {
  chavesNomeTerraComMembro: chavesComMembro.length,
  homonimos: chavesComMembro.filter((s) => s.size > 1).length,
  membrosComMembroNaCache: membros.length,
  membrosComMaisDeUmaChave: membros.filter((s) => s.size > 1).length,
  chavesAnoAmbiguas: ambiguas.size,
};
identidade.taxaHomonimos = chavesComMembro.length ? Math.round((identidade.homonimos / chavesComMembro.length) * 10000) / 100 : null;
identidade.taxaPartidos = membros.length ? Math.round((identidade.membrosComMaisDeUmaChave / membros.length) * 10000) / 100 : null;
console.log("identidade:", identidade);

// Provas por equipas que não dizem que o são (2.ª verificação, 02/12/2026): as «Cups» regionais da
// USKids (Southeastern, Western, Florida… Cup) jogam-se a pares e 60–80 % dos cartões são EXACTAMENTE
// o do parceiro. Saem pelo nome e, como rede de segurança, qualquer torneio em que ≥ 20 % dos cartões de
// uma volta se repitam entre jogadores diferentes (entre voltas diferentes do mesmo torneio isso quase
// nunca acontece).
const RE_CUPS_EQUIPA = /\b(Southeast(ern)?|Western|Florida|Northwest|Southwest|Midwest|Columbia|Lone Star)( Junior)? Cup\b/i;
{
  const cartoes = new Map();   // tid|volta → Map(cartão → identidades)
  const regista = (ident, tid, r, st) => {
    if (!Array.isArray(st) || st.length !== 18 || !st.every((x) => x >= 1 && x <= 15)) return;
    const k = tid + "|" + r;
    if (!cartoes.has(k)) cartoes.set(k, new Map());
    const m = cartoes.get(k), c = st.join(",");
    if (!m.has(c)) m.set(c, new Set());
    m.get(c).add(ident);
  };
  for (const [ident, tid, , r, st] of daCache) regista(ident, tid, r, st);
  for (const [pid, p] of Object.entries(H.jogadores))
    for (const [tid, t] of Object.entries(p.torneios || {})) if (!Z[tid]) for (const [r, rv] of Object.entries(t.rounds || {})) regista("m:" + pid, tid, r, rv.strokes);
  const fora = new Set();
  for (const [k, m] of cartoes) {
    let tot = 0, rep = 0;
    for (const ids of m.values()) { tot += ids.size; if (ids.size > 1) rep += ids.size; }
    if (tot >= 6 && rep / tot >= 0.2) fora.add(k.split("|")[0]);
  }
  const antes = todas.length;
  const ficam = todas.filter((v) => !fora.has(v.tid) && !RE_CUPS_EQUIPA.test(v.nomeTorneio || ""));
  conta.provasEquipa = antes - ficam.length;
  conta.torneiosCartoesRepetidos = fora.size;
  todas.length = 0;
  for (const v of ficam) todas.push(v);
}

// O mesmo campo com nomes diferentes (2.ª verificação: a chave do nome sozinha juntava campos
// diferentes — «Glen» juntava o Glen GC da Escócia, o Gleneagles e o Glenmoor). Dois nomes só se juntam
// quando as chaves são iguais ou do mesmo campo E a sequência dos 18 pares é compatível (≤ 2 buracos
// diferentes, directa ou com as voltas trocadas). Sem par conhecido, só nomes iguais. Uma chave de uma
// só palavra ou vazia não vale: usa-se o nome inteiro.
{
  const pares = new Map();     // nome → Map(seq → n)
  for (const v of todas) {
    if (!pares.has(v.nomeBruto)) pares.set(v.nomeBruto, new Map());
    if (v.parSeq) pares.get(v.nomeBruto).set(v.parSeq, (pares.get(v.nomeBruto).get(v.parSeq) || 0) + 1);
  }
  const usos = new Map();
  for (const v of todas) usos.set(v.nomeBruto, (usos.get(v.nomeBruto) || 0) + 1);
  const nomesB = [...usos.keys()].sort((a, b) => usos.get(b) - usos.get(a));
  const chaveDe = (nm) => { const k = chaveCampo(nm); return k.split(" ").filter(Boolean).length >= 2 ? k : norm(nm); };
  const parDe = (nm) => { const m = pares.get(nm); if (!m || !m.size) return null; return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number); };
  const dif = (a, b) => { let d = 0; for (let i = 0; i < 18; i++) if (a[i] !== b[i]) d++; return d; };
  const compativel = (a, b) => {
    const pa = parDe(a), pb = parDe(b);
    if (!pa || !pb) return norm(a) === norm(b);
    return dif(pa, pb) <= 2 || dif(pa, pb.slice(9).concat(pb.slice(0, 9))) <= 2;
  };
  const pai = new Map(nomesB.map((n) => [n, n]));
  const raiz = (x) => { while (pai.get(x) !== x) { pai.set(x, pai.get(pai.get(x))); x = pai.get(x); } return x; };
  const porPalavra = new Map();
  for (const n of nomesB) { const w = chaveDe(n).split(" ")[0]; if (!porPalavra.has(w)) porPalavra.set(w, []); porPalavra.get(w).push(n); }
  let juntos = 0;
  for (const grupo of porPalavra.values())
    for (let i = 0; i < grupo.length; i++)
      for (let k = i + 1; k < grupo.length; k++) {
        const a = grupo[i], b = grupo[k];
        if (raiz(a) === raiz(b)) continue;
        if (!chavesDoMesmoCampo(chaveDe(a), chaveDe(b))) continue;
        if (!compativel(a, b)) continue;
        pai.set(raiz(b), raiz(a)); juntos++;
      }
  // Grupos diferentes com a mesma chave (o mesmo nome em dois campos, ex. dois «National GC» com pares
  // incompatíveis) ficam separados: o 2.º leva «#2», o 3.º «#3»…
  const raizes = [...new Set(nomesB.map(raiz))];
  const chaveDoGrupo = new Map(), vistasChave = new Map();
  for (const r of raizes) { const k = chaveDe(r); const n = (vistasChave.get(k) || 0) + 1; vistasChave.set(k, n); chaveDoGrupo.set(r, n === 1 ? k : `${k}#${n}`); }
  for (const v of todas) v.key = chaveDoGrupo.get(raiz(v.nomeBruto));
  nomes.clear();
  for (const v of todas) { if (!nomes.has(v.key)) nomes.set(v.key, new Map()); nomes.get(v.key).set(v.nomeBruto, (nomes.get(v.key).get(v.nomeBruto) || 0) + 1); }
  conta.nomesJuntos = juntos;
}

// As jardas de um escalão num campo mudam um pouco de ano para ano (5058, 5068, 5103…): ficam na mesma
// marca as distâncias a ≤ 75 jd da PRIMEIRA do grupo (2.ª verificação: encadear de vizinha em vizinha
// chegava a juntar distâncias com 273 jd de diferença).
{
  const porCE = new Map();
  for (const v of todas) { const k = v.key + "|" + v.esc; if (!porCE.has(k)) porCE.set(k, new Set()); if (v.jardas) porCE.get(k).add(v.jardas); }
  const grupoDe = new Map();
  for (const [k, set] of porCE) {
    const js = [...set].sort((a, b) => a - b);
    let membros = [];
    const fecha = () => { const de = membros[0], ate = membros[membros.length - 1]; for (const j of membros) grupoDe.set(k + "|" + j, { de, ate }); };
    for (const j of js) {
      if (membros.length && j - membros[0] > 75) { fecha(); membros = []; }
      membros.push(j);
    }
    if (membros.length) fecha();
  }
  for (const v of todas) {
    const g = v.jardas ? grupoDe.get(v.key + "|" + v.esc + "|" + v.jardas) : null;
    v.jardasDe = g ? g.de : null; v.jardasAte = g ? g.ate : null;
    // A série do torneio também separa marcas (Mariana, 02/12/2026: «deves colocar a info que são em
    // torneios diferentes… os major como o Holiday Classic normalmente enchem com miúdos melhores»):
    // o mesmo campo e distância no Holiday Classic e numa prova local são linhas diferentes.
    v.c = `${v.key}|${g ? g.de + "-" + g.ate : "?"}|${v.esc}|${v.serie}`;
  }
}

function filtrar(V, semCasa) {
  let X = V;
  if (semCasa) {
    const porJ = {}, porJC = {};
    for (const v of X) { porJ[v.pid] = (porJ[v.pid] || 0) + 1; porJC[v.pid + "|" + v.key] = (porJC[v.pid + "|" + v.key] || 0) + 1; }
    X = X.filter((v) => { const c = porJC[v.pid + "|" + v.key]; return !(c >= 4 && c / porJ[v.pid] >= 0.4); });
  }
  const cnt = {};
  for (const v of X) cnt[v.j] = (cnt[v.j] || 0) + 1;
  return X.filter((v) => cnt[v.j] >= MIN_JOG_ANO);
}

/** A taxa de melhoria de um escalão só se estima com ≥ 30 jogadores-ano cujas voltas se espalham
 *  por ≥ 60 dias; nos escalões pequenos (Boys 13, Girls 11-12…) dava valores absurdos (−528
 *  pancadas/ano) — aí fica sem tendência (t = 0). Devolve os escalões sem tendência. */
function guardaTendencia(V) {
  const span = {};
  for (const v of V) { const s = (span[v.j] ||= { esc: v.esc, min: v.t, max: v.t }); s.min = Math.min(s.min, v.t); s.max = Math.max(s.max, v.t); }
  const bons = {};
  for (const s of Object.values(span)) if ((s.max - s.min) * 365.25 >= 60) bons[s.esc] = (bons[s.esc] || 0) + 1;
  const sem = new Set(V.map((v) => v.esc).filter((e) => (bons[e] || 0) < 30));
  for (const v of V) if (sem.has(v.esc)) v.t = 0;
  return [...sem].sort();
}

const t0 = Date.now();
/** Ajusta e tira a tendência aos escalões com uma taxa impossível (> 10 pancadas por ano, ex. Boys 12-14
 *  com −16): volta a ajustar sem ela. Devolve { M, A, semTendencia }. */
function ajustarComGuarda(V) {
  const sem = new Set(guardaTendencia(V));
  let M = L.montar(V, TENDENCIA), A = L.ajustar(M, new Float64Array(M.n).fill(1));
  const absurdos = M.tend.L.filter((g, k) => !sem.has(g) && Math.abs(A.ef[4][k]) > 10);
  if (absurdos.length) {
    for (const v of V) if (absurdos.includes(v.esc)) v.t = 0;
    for (const g of absurdos) sem.add(g);
    M = L.montar(V, TENDENCIA); A = L.ajustar(M, new Float64Array(M.n).fill(1));
  }
  return { M, A, semTendencia: [...sem].sort() };
}
/** Época de Setembro a Agosto (a especificação alternativa: o «ano» de um miúdo começa em Setembro). */
const epoca = (iso) => { const a = +iso.slice(0, 4), m = +iso.slice(5, 7); return m >= 9 ? a + 1 : a; };
const tEpoca = (iso) => { const e = epoca(iso); return (Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(e, 2, 1)) / 864e5 / 365.25; };

const VP = filtrar(todas, false);
const P0 = ajustarComGuarda(VP);
const PM = P0.M, PB = P0.A, semTendencia = P0.semTendencia;
const VS = filtrar(todas.map((v) => ({ ...v })), true);
const S0 = ajustarComGuarda(VS);
const SM = S0.M, SB = S0.A;
// Especificação alternativa (2.ª verificação): jogador-ÉPOCA (Set–Ago) em vez de jogador-ano. As marcas
// que se jogam sempre no mesmo mês (Holiday Classic em Dezembro, Mundiais em Agosto) só ficam
// «confirmadas» se derem o mesmo com as duas maneiras de descontar a melhoria ao longo do ano.
const VA = filtrar(todas.map((v) => ({ ...v, j: `${v.pid}|${epoca(v.data)}|${v.esc}`, t: tEpoca(v.data) })), false);
const A0 = ajustarComGuarda(VA);
// As contas de cada marca são as mesmas de Portugal (modelo-lib.avaliarMarcas): erro-padrão = o maior
// do bootstrap por torneio e por jogador, limiar t(torneios − 1), Benjamini-Hochberg, sem o maior
// torneio, «sem os da casa», e a especificação alternativa.
const aval = L.avaliarMarcas({ M: PM, A: PB }, { M: SM, A: SB }, { B, minVoltasLinha: MIN_VOLTAS_SAIDA, alternativa: { M: A0.M, A: A0.A } });
const [FJ, FC, FM, FF] = PM.facs;
const porMarca = FC.L.map(() => []);
for (let i = 0; i < PM.n; i++) porMarca[FC.v[i]].push(i);
const marcas = [];
for (const a of aval) {
  if (!a) continue;
  const idx = porMarca[a.k];
  const v0 = PM.V[idx[0]];
  const naLinha = new Map();
  for (const i of idx) naLinha.set(PM.V[i].nomeBruto, (naLinha.get(PM.V[i].nomeBruto) || 0) + 1);
  const nomesK = [...naLinha.entries()].sort((x, y) => y[1] - x[1]);
  const edicoes = {};
  for (const i of idx) edicoes[PM.V[i].nomeTorneio] = (edicoes[PM.V[i].nomeTorneio] || 0) + 1;
  marcas.push({
    campoKey: v0.key, campo: nomesK.length ? nomesK[0][0] : v0.key, outrosNomes: nomesK.slice(1).map((x) => x[0]),
    escalao: v0.esc, sx: /^Girls/.test(v0.esc) ? "F" : "M", jardasDe: v0.jardasDe, jardasAte: v0.jardasAte, par: v0.par,
    serie: v0.serie, campeonato: v0.campeonato,
    n: a.n, jogadores: a.jogadores, provas: a.provas, maxProva: a.maxProva, maxJogador: a.maxJogador,
    provasAbaixo: a.provasAbaixo, provasAcima: a.provasAcima,
    ef: r2(a.ef), se: r2(a.se), seProva: r2(a.seProva), seJogador: r2(a.seJogador), icLo: r2(a.icLo), icHi: r2(a.icHi),
    p: a.p != null ? Number(a.p.toPrecision(3)) : null, significativo: a.significativo ?? null, efSemMaiorProva: r2(a.efSemMaiorProva), efAlternativo: r2(a.efAlternativo),
    efSemCasa: r2(a.efSemCasa), nSemCasa: a.nSemCasa,
    anos: [...new Set(idx.map((i) => PM.V[i].ano))].sort(),
    torneios: Object.entries(edicoes).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([nome, n]) => ({ nome, n })),
    estado: a.estado,
  });
}
marcas.sort((a, b) => a.campo.localeCompare(b.campo) || a.escalao.localeCompare(b.escalao) || (b.jardasDe || 0) - (a.jardasDe || 0));

const out = {
  geradoEm: new Date().toISOString(),
  unidade: "pancadas",
  anos: [...new Set(PM.V.map((v) => v.ano))].sort(),
  criterios: { minVoltasJogadorAno: MIN_JOG_ANO, minVoltasNaTabela: MIN_VOLTAS_SAIDA, bootstrap: B, ...L.CRITERIOS },
  totais: { voltas: PM.n, jogadores: new Set(PM.V.map((v) => v.pid)).size, provas: PM.FP.L.length, marcas: FC.L.length, marcasNaTabela: marcas.length, voltasSemCasa: SM.n },
  /** Pancadas por ano que cada escalão melhora (negativo = desce), o que se desconta entre provas do mesmo ano. */
  melhoriaPorAno: Object.fromEntries(PM.tend.L.filter((g) => !semTendencia.includes(g)).map((g) => [g, r2(PB.ef[4][PM.tend.L.indexOf(g)])]).sort()),
  semTendencia,
  /** Controlo do mês e da tendência: resíduo médio por mês, só nas marcas jogadas em ≥ 4 meses
   *  diferentes (nas outras a marca absorve o mês). Perto de 0 = a época está bem descontada. */
  efeitosMes: Object.fromEntries(FM.L.map((m, k) => [m, r2(PB.ef[2][k])]).sort()),
  residuoPorMes: (() => {
    const a = {};
    const meses = FC.L.map(() => new Set());
    for (let i = 0; i < PM.n; i++) meses[FC.v[i]].add(PM.V[i].data.slice(5, 7));
    for (let i = 0; i < PM.n; i++) {
      if (meses[FC.v[i]].size < 4) continue;
      const r = PM.y[i] - PB.ef[0][FJ.v[i]] - PB.ef[1][FC.v[i]] - PB.ef[2][FM.v[i]] - PB.ef[3][FF.v[i]] - PB.ef[4][PM.tend.g[i]] * PM.tend.t[i];
      const k = PM.V[i].data.slice(5, 7);
      (a[k] ||= [0, 0])[0] += r; a[k][1]++;
    }
    return Object.fromEntries(Object.entries(a).sort().map(([k, [s, n]]) => [k, r2(s / n)]));
  })(),
  efeitosTipo: Object.fromEntries(FF.L.map((f, k) => [f, r2(PB.ef[3][k])])),
  recolha: conta,
  identidade,
  marcas,
};
const w = writeJsonGuarded(SAIDA, out, { count: (d) => d.marcas.length, maxDrop: 0.3, spaces: 0, label: "campos-dificuldade-uskids" });
if (!w.written) process.exitCode = 1;
const est = {};
for (const m of marcas) est[m.estado] = (est[m.estado] || 0) + 1;
console.log(conta);
console.log(`voltas ${PM.n} · marcas ${FC.L.length} (na tabela ${marcas.length}) · iterações ${PB.it}/${SB.it} · bootstrap ${B}×2 · ${((Date.now() - t0) / 1000).toFixed(0)} s · ${w.written ? "gravado" : "NÃO gravado"}`);
console.log("estados:", est, "· tipos:", out.efeitosTipo);
