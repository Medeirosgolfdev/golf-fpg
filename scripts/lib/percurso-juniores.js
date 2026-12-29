/**
 * percurso-juniores.js — contas puras da /analise-percurso-juniores.html.
 *
 * NÍVEL = mediana do SD oficial nas voltas de 18 buracos em competição. Não é
 * conta de handicap, é uma média descritiva. Escolheu-se por teste (29/12/2026,
 * 508 rapazes): aos 12 anos é o que melhor antecipa o nível aos 14 (Spearman
 * 0,86, n=84; índice 0,83) e aos 15 (0,72, n=61; índice 0,66). Sabido o nível,
 * o número de voltas e a regularidade não acrescentam nada.
 *
 * Idade = ano civil − ano de nascimento (convenção FPG de escalões).
 */
const { calcSD } = require("./whs.cjs");

const DAY_MS = 86400000;
/** Voltas mínimas num ano para se falar do nível nessa idade. */
const MIN_VOLTAS_IDADE = 8;
/** Nas idades seguintes basta menos: só servem para seguir quem já se escolheu. */
const MIN_VOLTAS_SEGUIR = 6;
/** Janela do nível móvel — as mesmas 20 voltas do handicap. */
const JANELA = 20;
const MIN_JANELA = 10;
const FOLGA = 1.5;
const VOLTAS_DEGRAU = 10;

/** Torneios de "Import" que se disputam EM Portugal (não contam como internacional). */
const IMPORT_NACIONAL = /rolear\s+algarve/i;

/** Volta fora de Portugal: "Intern" (registada pelo clube) + "Import" (vinda de
 *  outra federação — "Resultado no estrangeiro", Grands Prix, Puntuables…). */
function isInternacional(r) {
  if (r.score_origin === "Intern") return true;
  if (r.score_origin !== "Import") return false;
  return !IMPORT_NACIONAL.test(r.tourn_name || "");
}

/** Volta fora de competição: a FPG lança a mesma EDS ora como "EDS" ora como "Indiv". */
function isForaDeCompeticao(r) {
  return r.score_origin === "EDS" || r.score_origin === "Indiv";
}

const COMPETICAO = new Set(["Torn", "Intern", "Import"]);
const isCompeticao = (r) => COMPETICAO.has(r.score_origin);

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;
const media = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);

function quantil(valores, p) {
  if (!valores.length) return null;
  const s = [...valores].sort((a, b) => a - b);
  const i = (s.length - 1) * p;
  const l = Math.floor(i);
  return s[l] + (s[Math.min(l + 1, s.length - 1)] - s[l]) * (i - l);
}
const mediana = (a) => quantil(a, 0.5);
const anoDe = (d) => +d.slice(0, 4);

/** Voltas que contam para o nível, por ordem: [{d, sd}]. */
function voltasDeNivel(rows) {
  return rows
    .filter((r) => r.holes === 18 && r.sgd != null && isCompeticao(r) && !r.repetida)
    .map((r) => ({ d: r.hcp_dateStr.slice(0, 10), sd: r.sgd }));
}

/** Nível depois de cada mês com voltas: mediana das últimas 20. [[idade, nível]] */
function nivelMovel(rows, anoNasc) {
  const v = voltasDeNivel(rows);
  const porMes = new Map();
  v.forEach((x, i) => {
    if (i + 1 < MIN_JANELA) return;
    const janela = v.slice(Math.max(0, i + 1 - JANELA), i + 1).map((y) => y.sd);
    porMes.set(x.d.slice(0, 7), round1(mediana(janela)));
  });
  return [...porMes].map(([m, n]) => [round3(anoDe(m) - anoNasc + (+m.slice(5, 7) - 0.5) / 12), n]);
}

/** Nível e pancadas por idade: {idade: {n, nivel, duplos, birdies, p3, p4, p5}}. */
function porIdade(rows, cartoes, anoNasc) {
  const sds = {};
  for (const v of voltasDeNivel(rows)) (sds[anoDe(v.d) - anoNasc] ||= []).push(v.sd);
  const buracos = {};
  for (const c of cartoes) {
    if (!c.competicao) continue;
    const b = (buracos[anoDe(c.d) - anoNasc] ||= { voltas: 0, h: [] });
    b.voltas++;
    b.h.push(...c.h);
  }
  const out = {};
  for (const [idade, l] of Object.entries(sds)) {
    const o = { n: l.length, nivel: round1(mediana(l)) };
    const b = buracos[idade];
    if (b && b.voltas >= MIN_VOLTAS_SEGUIR) {
      const porVolta = (f) => round1((18 * b.h.filter(f).length) / b.h.length);
      const noPar = (p) => {
        const m = media(b.h.filter((x) => x[0] === p).map((x) => x[1] - x[0]));
        return m == null ? null : round2(m);
      };
      o.duplos = porVolta((x) => x[1] - x[0] >= 2);
      o.birdies = porVolta((x) => x[1] < x[0]);
      o.p3 = noPar(3);
      o.p4 = noPar(4);
      o.p5 = noPar(5);
    }
    out[idade] = o;
  }
  return out;
}

/** Última idade com voltas que cheguem para se falar do nível. */
function idadeDeReferencia(idades) {
  const l = Object.keys(idades).map(Number).filter((a) => idades[a].n >= MIN_VOLTAS_IDADE);
  return l.length ? Math.max(...l) : null;
}

/** Melhor do que que percentagem dos outros da mesma idade e sexo. */
function lugarNaIdade(jogador, todos, idade) {
  const meu = jogador.idades[idade];
  if (!meu || meu.n < MIN_VOLTAS_IDADE) return null;
  const outros = todos.filter(
    (p) => p.fed !== jogador.fed && p.sex === jogador.sex && p.idades[idade]?.n >= MIN_VOLTAS_IDADE,
  );
  if (!outros.length) return null;
  const piores = outros.filter((p) => p.idades[idade].nivel > meu.nivel).length;
  return { pct: Math.round((100 * piores) / outros.length), n: outros.length };
}

/** Os mais velhos da lista que, NAQUELA idade, tinham o mesmo nível (± folga). */
function mesmoPontoDePartida(jogador, lista, idade) {
  const meu = jogador.idades[idade];
  if (!meu) return [];
  return lista.filter(
    (p) =>
      p.fed !== jogador.fed && p.sex === jogador.sex && p.by < jogador.by &&
      p.idades[idade]?.n >= MIN_VOLTAS_IDADE && Math.abs(p.idades[idade].nivel - meu.nivel) <= FOLGA + 1e-9,
  );
}

/** O caminho do grupo: por idade, mediana, quartis e quantos ainda se vêem. */
function ritmoDoGrupo(grupo, desde, ate = 18) {
  const out = [];
  for (let a = desde; a <= ate; a++) {
    const com = grupo.map((p) => p.idades[a]).filter((x) => x && x.n >= MIN_VOLTAS_SEGUIR);
    if (com.length < 5) break;
    const med = (k) => {
      const v = com.map((x) => x[k]).filter((x) => x != null);
      return v.length ? round2(mediana(v)) : null;
    };
    const nv = com.map((x) => x.nivel);
    out.push({
      idade: a, n: com.length, nivel: round1(mediana(nv)),
      q1: round1(quantil(nv, 0.25)), q3: round1(quantil(nv, 0.75)),
      duplos: med("duplos"), birdies: med("birdies"), p3: med("p3"), p4: med("p4"), p5: med("p5"),
    });
  }
  return out;
}

/** Passagem para as Amarelas (rapazes, 1 de Janeiro do ano dos 13): nível das
 *  primeiras 10 voltas dos 13 menos o das últimas 10 dos 12. */
function degrauAmarelas(jogador) {
  if (jogador.sex !== "M") return null;
  const antes = jogador.voltas.filter((v) => anoDe(v.d) - jogador.by === 12).slice(-VOLTAS_DEGRAU);
  const depois = jogador.voltas.filter((v) => anoDe(v.d) - jogador.by === 13).slice(0, VOLTAS_DEGRAU);
  if (antes.length < VOLTAS_DEGRAU || depois.length < VOLTAS_DEGRAU) return null;
  return round1(mediana(depois.map((v) => v.sd)) - mediana(antes.map((v) => v.sd)));
}

/** Código 999999 = «torneio no estrangeiro»: no mesmo dia há provas diferentes
 *  com a mesma chave. Aí só é a mesma se o campo for o mesmo (ou, sem campo
 *  escrito, o nome da prova). */
const SEM_CAMPO = /^(internacional|none)?$/;
function mesmoTorneio(a, b) {
  if (!a.k.includes("|999999|")) return true;
  const campo = (c) => nomeEDia({ tourn_name: c.campo }).nome;
  const x = campo(a), y = campo(b);
  if (!SEM_CAMPO.test(x) && !SEM_CAMPO.test(y)) return semelhanca(x, y) >= 0.6;
  return semelhanca(nomeEDia({ tourn_name: a.prova }).nome, nomeEDia({ tourn_name: b.prova }).nome) >= 0.75;
}

/** {ano: {voltas, tee, ganhou, empatou, perdeu, pancadas, nivel}} contra outro
 *  jogador: mesma prova, volta e dia. Ganhar e perder só se conta no mesmo tee;
 *  a diferença de nível (SD do cartão) conta em todas. Negativo = jogador à frente. */
function frenteAFrente(jogador, outro) {
  const anos = {};
  for (const [k, a] of jogador.porVolta) {
    const b = outro.porVolta.get(k);
    if (!b || !mesmoTorneio(a, b)) continue;
    (anos[anoDe(a.d)] ||= []).push([a, b]);
  }
  const out = {};
  for (const [ano, l] of Object.entries(anos)) {
    const tee = l.filter(([a, b]) => a.metros === b.metros && a.cr === b.cr && a.slope === b.slope);
    const dif = tee.map(([a, b]) => a.gross - b.gross);
    const sds = l.filter(([a, b]) => a.sd != null && b.sd != null).map(([a, b]) => a.sd - b.sd);
    out[ano] = {
      voltas: l.length, tee: tee.length,
      ganhou: dif.filter((x) => x < 0).length,
      empatou: dif.filter((x) => x === 0).length,
      perdeu: dif.filter((x) => x > 0).length,
      pancadas: dif.length ? round1(mediana(dif)) : null,
      nivel: sds.length ? round1(mediana(sds)) : null,
    };
  }
  return out;
}

/** Cartão da FPG → {k, d, gross, cr, slope, metros, sd, competicao, h:[[par,gross]]}; null se incompleto. */
function lerCartao(x) {
  if (!x || !x.played_at) return null;
  const ms = +(String(x.played_at).match(/-?\d+/) || [])[0];
  if (!ms) return null;
  const h = [];
  let metros = 0;
  for (let i = 1; i <= 18; i++) {
    if (!x[`par_${i}`] || !x[`gross_${i}`]) return null;
    h.push([x[`par_${i}`], x[`gross_${i}`]]);
    metros += x[`meters_${i}`] || 0;
  }
  const d = new Date(ms + DAY_MS / 2).toISOString().slice(0, 10);
  const gross = h.reduce((s, b) => s + b[1], 0);
  const temRating = x.course_rating > 50 && x.slope > 50;
  return {
    k: `${x.club_code}|${x.tournament_code}|${x.round_number}|${d}`, d, gross, metros, h,
    cr: x.course_rating, slope: x.slope,
    sd: temRating ? calcSD(gross, x.course_rating, x.slope) : null,
    competicao: isCompeticao(x),
    prova: x.tournament_description || "", campo: x.course_description || "",
  };
}

/**
 * Cartões do próprio, um por volta. O scorecards.json traz também cartões de
 * outras pessoas e cartões antigos que a FPG relançou (a 29/12/2026 havia 123 a
 * mais no Manuel): só contam os que o WHS cita e que têm o nº dele. Uma volta
 * lançada duas vezes (mesmo dia, mesmas 18 pancadas) fica só uma vez, a de
 * competição; a outra linha do WHS é marcada `repetida`.
 */
function cartoesDoJogador(scorecards, rows, fed) {
  const vistos = new Map();
  const deCompeticaoPrimeiro = [...rows].sort((a, b) => isCompeticao(b) - isCompeticao(a));
  for (const r of deCompeticaoPrimeiro) {
    const e = r.score_id && scorecards[r.score_id];
    const x = e?.Records?.[0] || e;
    if (!x || String(x.federated_code) !== String(fed)) continue;
    const c = lerCartao(x);
    if (!c) continue;
    const chave = `${r.hcp_dateStr.slice(0, 10)}|${c.h.map((b) => b[1]).join()}`;
    if (vistos.has(chave)) r.repetida = true;
    else vistos.set(chave, c);
  }
  return [...vistos.values()];
}

/** Cartões por chave de volta; duas voltas no mesmo dia com o mesmo código (lá
 *  fora vêm ambas como volta 1) ficam a 1.ª e a 2.ª, por ordem. */
function porChave(cartoes) {
  const m = new Map();
  for (const c of cartoes) {
    let k = c.k;
    for (let i = 2; m.has(k); i++) k = `${c.k}#${i}`;
    m.set(k, c);
  }
  return m;
}

// "Dia 2" primeiro: em "Aroeira 1 Dia 2" o "1 Dia" não é o dia 1.
const RE_DIA = [
  /\b(?:d|r|dia|day|round|ronda|volta|jornada)\s*\.?\s*([1-9])\b/,
  /\b([1-9])\s*[ºª]?\s*(?:dia|volta|ronda|jornada)\b/,
];
/** Nome da prova sem o dia ("Venice Open 2025 D2" → { nome: "venice open 2025", dia: 2 }). */
function nomeEDia(r) {
  const t = String(r.tourn_name || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const re = RE_DIA.find((x) => x.test(t));
  return { nome: (re ? t.replace(re, " ") : t).replace(/[^a-z0-9]+/g, " ").trim(), dia: re ? +t.match(re)[1] : null };
}
/** Semelhança de Dice por pares de letras: aguenta gralhas da FPG ("Internancional"). */
function semelhanca(a, b) {
  if (a === b) return 1;
  const pares = (x) => Array.from({ length: Math.max(x.length - 1, 0) }, (_, i) => x.slice(i, i + 2));
  const A = pares(a), B = pares(b), total = A.length + B.length;
  let comuns = 0;
  for (const x of A) {
    const i = B.indexOf(x);
    if (i >= 0) { comuns++; B.splice(i, 1); }
  }
  return total ? (2 * comuns) / total : 0;
}
/**
 * A volta `b` continua a prova da volta `a`? Dias seguidos não chegam: provas
 * diferentes coladas (Venice Open 17–19/08/2025 + Miramar 20–22) davam «6 voltas».
 */
function mesmaProva(a, b) {
  const dias = (Date.parse(b.hcp_dateStr.slice(0, 10)) - Date.parse(a.hcp_dateStr.slice(0, 10))) / DAY_MS;
  if (dias > 1) return false;
  const x = nomeEDia(a), y = nomeEDia(b);
  const igual = semelhanca(x.nome, y.nome);
  if (y.dia > 1) {
    // Com o dia escrito basta um nome parecido ("CashBack World" → "CBW Dia 2");
    // "Away Internacional" é o nome genérico que a FPG dá a uma volta lá fora.
    if (y.dia < (x.dia || 1)) return false;
    return igual >= (a.holes === b.holes ? 0.5 : 0.75) || x.nome === "away internacional";
  }
  // Sem dia: o mesmo nome e o mesmo número ("Estágio I" e "Estágio II" são duas).
  const num = (t) => (t.match(/\b(?:\d+|[ivx]+)\b/g) || []).join();
  return !y.dia && !x.dia && a.holes === b.holes && igual >= 0.75 && num(x.nome) === num(y.nome);
}

/** Voltas por idade: 9/18 buracos, provas, volume, internacional, EDS e índice de fim de ano. */
function volume(rows, anoNasc) {
  const o = { holes: {}, events: {}, cumR: {}, intl: {}, eds: {}, hcpAge: {} };
  const idadeDe = (r) => anoDe(r.hcp_dateStr) - anoNasc;
  // modif_type 2 e 3 = acertos de handicap e transferências de clube: a FPG
  // grava-os com 18 buracos, mas ninguém jogou nada.
  const jogadas = rows.filter((r) => (r.holes === 9 || r.holes === 18) && r.modif_type !== 2 && r.modif_type !== 3 && !r.repetida);
  const provas = (lista, fecha) => {
    let cur = null;
    for (const r of lista) {
      if (cur && mesmaProva(cur.ult, r)) {
        cur.n++;
        cur.ult = r;
      } else {
        if (cur) fecha(cur);
        cur = { n: 1, ult: r, idade: idadeDe(r) };
      }
    }
    if (cur) fecha(cur);
  };
  for (const r of jogadas) (o.holes[idadeDe(r)] ||= [0, 0])[r.holes === 9 ? 0 : 1]++;
  provas(jogadas.filter((r) => !isForaDeCompeticao(r)), (c) => (o.events[c.idade] ||= [0, 0, 0, 0])[Math.min(c.n, 4) - 1]++);
  provas(jogadas.filter(isInternacional), (c) => {
    const b = (o.intl[c.idade] ||= [0, 0]);
    b[0]++;
    b[1] += c.n;
  });
  for (const r of jogadas) if (isForaDeCompeticao(r)) o.eds[idadeDe(r)] = (o.eds[idadeDe(r)] || 0) + 1;
  // Idade com voltas tem sempre célula: "0" diz que jogou mas nada lá fora.
  let voltas = 0;
  for (const a of Object.keys(o.holes).map(Number).sort((x, y) => x - y)) {
    o.intl[a] ||= [0, 0];
    o.eds[a] ||= 0;
    voltas += o.holes[a][0] + o.holes[a][1];
    o.cumR[a] = voltas;
  }
  const fim = {};
  for (const r of rows) if (r.new_handicap != null) fim[idadeDe(r)] = round1(r.new_handicap);
  let antes = null;
  for (const a of Object.keys(fim).map(Number).sort((x, y) => x - y)) {
    o.hcpAge[a] = [fim[a], antes == null ? null : round1(fim[a] - antes)];
    antes = fim[a];
  }
  return o;
}

/** Índice oficial no fim de cada mês: [[idade, índice]]. */
function indiceMensal(rows, anoNasc) {
  const m = new Map();
  for (const r of rows) if (r.new_handicap != null) m.set(r.hcp_dateStr.slice(0, 7), r.new_handicap);
  return [...m].map(([k, v]) => [round3(anoDe(k) - anoNasc + (+k.slice(5, 7) - 0.5) / 12), v]);
}

/** Voltas do melhorias.json que a FPG não tem → registos sem SD nem índice
 *  (contam para o volume, nunca para o nível). */
function voltasForaDaFpg(extra, rows) {
  const dias = new Set(rows.map((r) => r.hcp_dateStr.slice(0, 10)));
  return (extra || []).flatMap((e) =>
    (e.dias || [])
      .filter((d) => d.data && !dias.has(d.data))
      .map((d) => ({
        hcp_dateStr: d.data, holes: d.holes, score_origin: "Intern", sgd: null, new_handicap: null,
        tourn_name: e.torneio, extra: true,
      })),
  );
}

module.exports = {
  mesmaProva, mesmoTorneio, porChave, cartoesDoJogador,
  MIN_VOLTAS_IDADE, MIN_VOLTAS_SEGUIR, JANELA, FOLGA, VOLTAS_DEGRAU,
  isInternacional, isForaDeCompeticao, quantil, mediana, round1,
  voltasDeNivel, nivelMovel, porIdade, idadeDeReferencia, lugarNaIdade, mesmoPontoDePartida,
  ritmoDoGrupo, degrauAmarelas, frenteAFrente, lerCartao, volume, indiceMensal, voltasForaDaFpg,
};
