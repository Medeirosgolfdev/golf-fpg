#!/usr/bin/env node
/**
 * build-pja-provas.js — escreve `public/data/pja-provas-2027.json`, os dados do
 * separador «⛳ Provas 2027» do site do ranking PJA (ranking-pja.vercel.app,
 * que lê `/data/*` da app). Pedido da Mariana, 30/11/2026: uma análise de cada
 * prova do ano para os jovens — preço, distância por escalão, formato, quem
 * pode jogar, links da FPG e do regulamento, o campo buraco a buraco.
 *
 * Junta:
 *  - as provas e o que os regulamentos dizem (`pja-provas-2027.config.cjs`);
 *  - os campos (`master-courses.json`): marcas físicas com metros, par e SI de
 *    cada buraco e CR/Slope por sexo;
 *  - as provas já jogadas (drive-data-*, pull-torneios*, jovens_*): cada volta
 *    com cartão completo cai no campo e na marca cujos metros batem buraco a
 *    buraco (tolerância de 5 m) → dificuldade real por buraco e resultados de
 *    referência por prova; e, com o sexo de cada federado, as marcas que homens
 *    e senhoras jogaram na edição anterior;
 *  - os jogadores do PJA que já jogaram cada campo (`course-players.json`);
 *  - as fichas GJG (`docs/torneios-intl-2027/fichas.json`): marcas, metros e taxa.
 *
 * Gerado — NÃO vai para o git (.gitignore). Corre no `predev` e no `prebuild`,
 * depois do `build-federados-lite.js` (precisa do sexo dos federados).
 * À mão: node scripts/build-pja-provas.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const { writeAtomic } = require("./lib/atomic-write");
const whs = require("./lib/whs.cjs");
const { CIRCUITOS, PROVAS, ESCALOES, RN_NIVEIS, RANKING_NACIONAL } = require("./pja-provas-2027.config.cjs");

const ROOT = path.join(__dirname, "..");
const DATA = path.join(ROOT, "public", "data");
const OUT_FILE = path.join(DATA, "pja-provas-2027.json");
const FICHAS = path.join(ROOT, "docs", "torneios-intl-2027", "fichas.json");

const KEYS = ["sub12m", "sub12f", "sub14m", "sub14f", "sub16m", "sub16f", "sub18m", "sub18f"];
const TOL_M = 5;            // metros de diferença tolerados por buraco
const MAX_REFS = 8;         // provas de referência por campo e marca

/** «Brancas», «BRANCAS», «brancas » → «BRANCAS» (sem acentos). */
function normTee(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase();
}
/** «BRANCAS» → «Brancas». */
function nomeTee(s) {
  const t = String(s || "").trim().toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}
function soma(xs) { let s = 0; for (const x of xs) s += x; return s; }
/** «1.º Torneio Drive Tour Tejo» → «1-torneio-drive-tour-tejo». */
function slug(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
function r1(x) { return Math.round(x * 10) / 10; }
function r2(x) { return Math.round(x * 100) / 100; }

/** Ler um JSON obrigatório — ilegível é erro, nunca «vazio». */
function lerJson(f, ilegiveis) {
  try { return JSON.parse(fs.readFileSync(f, "utf8")); }
  catch (e) { ilegiveis.push(path.basename(f) + ": " + e.message); return null; }
}

/** SD de quem faz o par desse tee: (113 / Slope) × (Par − CR), a uma casa. Sem par, CR ou Slope, null. */
function sdDoPar(par, cr, slope) {
  if (!(par > 0) || cr == null || !(slope > 0)) return null;
  return whs.round1(whs.calcSD(par, cr, slope));
}

/**
 * Um campo do master → marcas FÍSICAS (cor + metros). M e F são o mesmo tee
 * com ratings diferentes (e às vezes par/SI diferentes): ficam em `sexos`.
 */
function campoDoMaster(c) {
  const m = c.master || {};
  const fis = new Map();
  for (const t of m.tees || []) {
    const holes = (t.holes || []).slice().sort((a, b) => a.hole - b.hole);
    if (!holes.length) continue;
    const metros = holes.map((h) => (h.distance > 0 ? h.distance : null));
    const total = (t.distances && t.distances.total) || soma(metros.filter(Boolean));
    const k = normTee(t.teeName) + "|" + total;
    let f = fis.get(k);
    if (!f) {
      f = { nome: nomeTee(t.teeName), cor: (t.scorecardMeta && t.scorecardMeta.teeColor) || null, metros: total, m: metros, sexos: {} };
      fis.set(k, f);
    }
    const r = (t.ratings && t.ratings.holes18) || {};
    const sx = t.sex === "F" ? "F" : "M";
    if (!f.sexos[sx]) {
      f.sexos[sx] = {
        par: holes.map((h) => h.par || null),
        si: holes.map((h) => h.si || null),
        cr: r.courseRating != null ? r.courseRating : null,
        slope: r.slopeRating != null ? r.slopeRating : null,
      };
      f.sexos[sx].sdPar = sdDoPar(soma(f.sexos[sx].par.filter(Boolean)), f.sexos[sx].cr, f.sexos[sx].slope);
    }
  }
  const tees = [...fis.values()].sort((a, b) => b.metros - a.metros);
  const ref = tees[0] && (tees[0].sexos.M || tees[0].sexos.F);
  return {
    nome: m.name || c.courseKey,
    buracos: tees[0] ? tees[0].m.length : 0,
    par: ref ? soma(ref.par.filter(Boolean)) : null,
    tees,
  };
}

/** A marca de um campo para um escalão (nome da marca + sexo «M»/«F»). */
function marcaNoCampo(campo, nome, sexo) {
  if (!campo || !nome) return null;
  const alvo = normTee(nome);
  const cands = campo.tees.filter((t) => normTee(t.nome) === alvo);
  if (!cands.length) return { nome: nomeTee(nome), falta: true };
  const t = cands.find((x) => x.sexos[sexo]) || cands[0];
  const s = t.sexos[sexo] || null;
  const outro = t.sexos[sexo === "M" ? "F" : "M"];
  const par = s ? soma(s.par.filter(Boolean)) : outro ? soma(outro.par.filter(Boolean)) : null;
  return { nome: t.nome, cor: t.cor || null, metros: t.metros, par, cr: s ? s.cr : null, slope: s ? s.slope : null, semRating: !s };
}

/** Índice das marcas dos campos que interessam, para casar voltas pelos metros. */
function indiceDeMarcas(campos) {
  const idx = [];
  for (const [key, c] of Object.entries(campos)) {
    for (const t of c.tees) {
      if (t.m.length !== 18 || t.m.some((x) => !(x > 0))) continue;
      idx.push({ key, tee: t.nome, metros: t.metros, m: t.m });
    }
  }
  return idx;
}

/**
 * O campo e a marca de uma volta, pelos metros de cada buraco.
 * Opções (02/12/2026, análise da dificuldade dos campos; sem elas faz o mesmo de sempre):
 * - `tol`: metros tolerados por buraco (por omissão TOL_M);
 * - `rotacao`: tentar também os buracos noutra ordem (o cartão a começar noutro buraco — a Aroeira
 *   No.2 dos Nacionais de Jovens 2025/26); devolve `rot` = k, com o buraco i da marca = o buraco
 *   (i + k) % 18 do cartão;
 * - `nomeTee`: o nome da marca no cartão — desempata marcas com os mesmos metros.
 */
function casarVolta(meters, idx, opts = {}) {
  if (!Array.isArray(meters) || meters.length !== 18 || meters.some((x) => !(x > 0))) return null;
  const tol = opts.tol ?? TOL_M;
  const total = soma(meters);
  const pref = (tee) => !!opts.nomeTee && normTee(tee) === normTee(opts.nomeTee);
  let melhor = null;
  for (const t of idx) {
    if (Math.abs(t.metros - total) > tol * 18) continue;
    for (let k = 0; k < (opts.rotacao ? 18 : 1); k++) {
      let max = 0, dif = 0;
      for (let i = 0; i < 18; i++) { const d = Math.abs(t.m[i] - meters[(i + k) % 18]); dif += d; if (d > max) max = d; if (max > tol) break; }
      if (max > tol) continue;
      if (!melhor || dif < melhor.dif || (dif === melhor.dif && k === 0 && melhor.rot !== 0) || (dif === melhor.dif && pref(t.tee) && !pref(melhor.tee)))
        melhor = opts.rotacao ? { key: t.key, tee: t.tee, dif, rot: k } : { key: t.key, tee: t.tee, dif };
    }
  }
  return melhor;
}

/** Volta com cartão completo: 18 pancadas e 18 pares válidos. */
function cartaoCompleto(r) {
  const s = r && r.scores, p = r && r.pars;
  if (!Array.isArray(s) || !Array.isArray(p) || s.length !== 18 || p.length !== 18) return false;
  for (let i = 0; i < 18; i++) if (!(s[i] > 0 && s[i] <= 15) || !(p[i] >= 3 && p[i] <= 6)) return false;
  return true;
}

/**
 * Percorre as provas já jogadas: dificuldade por buraco, provas de referência
 * e marcas por sexo nas edições anteriores (por expressão do nome).
 */
function juntarProvas(torneios, idx, sexoDe, anteriores) {
  const dif = {};   // key → tee → { n, soma[18], jogadores:Set }
  const refs = {};  // key → tee → Map(provaId → {...})
  const obs = {};   // regexIdx|key → ano → sexo → tee → n
  for (const t of torneios) {
    const nomeT = String(t.name || "").trim();
    const data = String(t.date || "").slice(0, 10);
    for (const p of t.players || []) {
      for (const r of p.roundScores || []) {
        if (!cartaoCompleto(r)) continue;
        const c = casarVolta(r.meters, idx);
        if (!c) continue;
        const g = soma(r.scores), par = soma(r.pars);
        // dificuldade
        const d = ((dif[c.key] ||= {})[c.tee] ||= { n: 0, soma: new Array(18).fill(0), jog: new Set() });
        d.n++; d.jog.add(p.fedCode || p.name);
        for (let i = 0; i < 18; i++) d.soma[i] += r.scores[i] - r.pars[i];
        // referência por prova
        const id = (t.ccode || "?") + "/" + t.tcode + "/" + data;
        const m = ((refs[c.key] ||= {})[c.tee] ||= new Map());
        let e = m.get(id);
        if (!e) { e = { prova: nomeT, data, par, voltas: 0, jog: new Set(), melhor: Infinity, somaG: 0 }; m.set(id, e); }
        e.voltas++; e.jog.add(p.fedCode || p.name); e.somaG += g; if (g < e.melhor) e.melhor = g;
        // marcas por sexo nas edições anteriores
        const sx = p.fedCode ? sexoDe(String(p.fedCode)) : null;
        if (!sx) continue;
        anteriores.forEach((re, i) => {
          if (!re.test(nomeT)) return;
          const ano = data.slice(0, 4);
          const o = (((obs[i + "|" + c.key] ||= {})[ano] ||= {})[sx] ||= {});
          o[c.tee] = (o[c.tee] || 0) + 1;
        });
      }
    }
  }
  return { dif, refs, obs };
}

/** A marca mais jogada por cada sexo na edição mais recente. */
function marcasObservadas(porAno) {
  if (!porAno) return null;
  const ano = Object.keys(porAno).sort().pop();
  const out = { ano: Number(ano) };
  for (const sx of ["M", "F"]) {
    const o = porAno[ano][sx];
    if (!o) continue;
    const [tee, n] = Object.entries(o).sort((a, b) => b[1] - a[1])[0];
    out[sx] = { tee, n };
  }
  return out.M || out.F ? out : null;
}

/** Jogadores do PJA num campo (só voltas de 18 buracos com resultado). */
function pjaNoCampo(voltasPorFed, membros, nomes) {
  const out = [];
  for (const fed of membros) {
    const vs = ((voltasPorFed || {})[fed] || []).filter((v) => v.holes === 18 && v.gross > 0 && v.gross < 900);
    if (!vs.length) continue;
    const porTee = {};
    for (const v of vs) porTee[v.tee] = (porTee[v.tee] || 0) + 1;
    const tee = Object.entries(porTee).sort((a, b) => b[1] - a[1])[0][0];
    const melhor = vs.reduce((a, b) => (b.gross < a.gross ? b : a));
    out.push({
      fed, nome: nomes[fed] || fed, voltas: vs.length,
      melhor: melhor.gross, melhorData: melhor.date, melhorTee: nomeTee(melhor.tee),
      media: r1(soma(vs.map((v) => v.gross)) / vs.length),
      ultima: vs.map((v) => v.date).sort().pop(), tee: nomeTee(tee),
    });
  }
  return out.sort((a, b) => a.melhor - b.melhor || a.nome.localeCompare(b.nome, "pt"));
}

/** Dias de prova entre duas datas ISO (inclusive). */
function diasEntre(ini, fim) {
  const a = Date.parse(ini + "T12:00:00Z"), b = Date.parse((fim || ini) + "T12:00:00Z");
  return Math.round((b - a) / 86400000) + 1;
}

/** Nomes das marcas em inglês (fichas GJG) → como a FPG lhes chama. */
const MARCA_EN = { WHITE: "Brancas", BLUE: "Azuis", YELLOW: "Amarelas", RED: "Vermelhas", BLACK: "Pretas", GREEN: "Verdes", GOLD: "Douradas", ORANGE: "Laranjas", PURPLE: "Roxas" };

/** Marcas GJG a partir da ficha: «Rapazes (incl. U14)» → todos os rapazes. */
function marcasDaFicha(ficha) {
  const out = {};
  for (const d of (ficha && ficha.distancias) || []) {
    if (d.ano !== 2027) continue;
    const esc = String(d.escalao || "");
    const sx = /rapariga/i.test(esc) ? "f" : /rapaz/i.test(esc) ? "m" : null;
    if (!sx) continue;
    const soU14 = /U14/i.test(esc) && !/incl|todos|todas|=/i.test(esc);
    const lida = (String(d.tee || "").match(/\(([^)]+)\)/) || [])[1] || d.tee;
    const cor = MARCA_EN[normTee(lida)] || lida;
    const ks = soU14 ? ["sub12", "sub14"] : ["sub12", "sub14", "sub16", "sub18"];
    for (const k of ks) out[k + sx] = { nome: nomeTee(cor), metros: d.metros || null, par: d.par || null, cr: d.cr || null, slope: d.slope || null };
  }
  return Object.keys(out).length ? out : null;
}
/** O texto de condições de uma ficha GJG sem as frases de trabalho (o site é público). */
function condicoesPublicas(texto) {
  if (typeof texto !== "string") return null;
  const frases = texto.split(/(?<=[.;])\s+/).filter((f) => f && !/n[aã]o lid|por ler|confirmar com|Mariana|Manuel|\bela\b|nossos?\b/i.test(f));
  return frases.length ? frases.join(" ") : null;
}

/** A frase da taxa numa ficha GJG («Taxa 375 € …») — só com um valor em euros. */
function precoDaFicha(ficha) {
  const el = ficha && ficha.elegibilidade;
  if (typeof el !== "string") return null;
  const m = el.match(/Taxa[^.]*\./);
  if (!m || !/\d\s?€/.test(m[0]) || /n[aã]o lid/i.test(m[0])) return null;
  return m[0].trim();
}

/** Escalão de um jogador num ano, pelo ano de nascimento (a regra do ranking PJA). */
function escalaoNoAno(dob, ano) {
  const a = parseInt(String(dob || "").slice(0, 4), 10);
  if (!a) return null;
  const i = ano - a;
  if (i <= 10) return "sub10";
  if (i <= 12) return "sub12";
  if (i <= 14) return "sub14";
  if (i <= 16) return "sub16";
  if (i <= 18) return "sub18";
  return null;
}

/**
 * As marcas que os RAPAZES de cada escalão jogaram, por campo e ano, num conjunto
 * de provas: a marca de cada volta (casada pelos metros) e o escalão pelo ano de
 * nascimento do federado.  → { key: { ano: { provas:Set, esc: { sub12: { tee: n } } } } }
 */
function marcasPorEscalao(torneios, idx, sexoDe, nascDe) {
  const out = {};
  for (const t of torneios) {
    const ano = parseInt(String(t.date || "").slice(0, 4), 10);
    for (const p of t.players || []) {
      const fed = p.fedCode ? String(p.fedCode) : null;
      if (!fed || sexoDe(fed) !== "M") continue;
      const esc = escalaoNoAno(nascDe(fed), ano);
      if (!esc || esc === "sub10") continue;
      const r = (p.roundScores || []).find((x) => Array.isArray(x.meters) && x.meters.length === 18);
      const c = r && casarVolta(r.meters, idx);
      if (!c) continue;
      const a = ((out[c.key] ||= {})[ano] ||= { provas: new Set(), esc: {} });
      a.provas.add(t);
      const e = (a.esc[esc] ||= {});
      e[c.tee] = (e[c.tee] || 0) + 1;
    }
  }
  return out;
}

/** O nome da prova de 2026 na entrada do PJA. */
function nomeProvaPJA(t, tipo) {
  const n = String(t.name || "");
  if (/^GG/.test(tipo || "") || /greatgolf/i.test(n)) return "Greatgolf Junior Open";
  if (/world kids/i.test(n)) return "Amendoeira World Kids Golf";
  if (/miramar/i.test(n)) return "Miramar Internacional Open U25";
  if (/race to dunas/i.test(n)) return "PJA Race to Dunas (Grande Final)";
  if (/torre/i.test(n)) return "PJA Torre Masters";
  if (/aroeira/i.test(n)) return "PJA Aroeira Masters";
  if (/quinta do peru/i.test(n)) return "PJA Quinta do Peru Masters";
  return n.replace(/\s{2,}/g, " ").trim();
}

async function montar() {
  const ilegiveis = [];
  const regras = await import(pathToFileURL(path.join(ROOT, "ranking-pja", "pja-rules.mjs")).href);
  const master = lerJson(path.join(DATA, "master-courses.json"), ilegiveis);
  const cp = lerJson(path.join(DATA, "course-players.json"), ilegiveis);
  const membrosDoc = lerJson(path.join(DATA, "pja-members.json"), ilegiveis);
  const players = lerJson(path.join(DATA, "players.json"), ilegiveis);
  const fichasDoc = lerJson(FICHAS, ilegiveis);
  const fedLiteFile = path.join(DATA, "federados-lite.json");
  const fedLite = fs.existsSync(fedLiteFile) ? lerJson(fedLiteFile, ilegiveis) : null;

  const ficheiros = fs.readdirSync(DATA).filter((f) => /^(drive-data-\d{4}-\d{2}|pull-torneios\d{3}|jovens_\d{4})\.json$/.test(f)).sort();
  const vistos = new Set();
  const torneios = [];
  for (const f of ficheiros) {
    const d = lerJson(path.join(DATA, f), ilegiveis);
    if (!d) continue;
    for (const t of d.tournaments || []) {
      const k = (t.ccode || "?") + "/" + t.tcode + "/" + t.date;
      if (vistos.has(k)) continue;
      vistos.add(k); torneios.push(t);
    }
  }
  if (ilegiveis.length) throw new Error("ficheiros ilegíveis — nada gravado:\n  " + ilegiveis.join("\n  "));

  const porKey = new Map((master.courses || []).map((c) => [c.courseKey, c]));
  const fichas = Array.isArray(fichasDoc) ? fichasDoc : fichasDoc.fichas || Object.values(fichasDoc);
  const sexoDe = (fed) => (fedLite && fedLite.s && fedLite.s[fed]) || (players[fed] && players[fed].sex) || null;
  const membros = [...new Set([...(membrosDoc["2027"] || []), ...(membrosDoc["2026"] || [])].map(String))];
  const nomes = {};
  for (const fed of membros) if (players[fed] && players[fed].name) nomes[fed] = players[fed].name;

  // Campos das provas
  const campos = {};
  const semCampo = [];
  for (const p of PROVAS) {
    if (!p.campo || campos[p.campo]) continue;
    const c = porKey.get(p.campo);
    if (!c) { semCampo.push(p.campo); continue; }
    campos[p.campo] = campoDoMaster(c);
  }
  if (semCampo.length) throw new Error("campos da config que não estão no master-courses.json: " + semCampo.join(", "));

  // PJA: os torneios que contaram para o ranking PJA em 2026 (as regras do próprio
  // ranking — fonte única), fora o Drive Tour e o AQUAPOR, que já têm as suas provas.
  // Os campos saem das voltas (metros de cada buraco) e entram na lista de campos.
  const nascDe = (fed) => (fedLite && fedLite.b && fedLite.b[fed]) || (players[fed] && players[fed].dob) || null;
  const todos = {};
  for (const [k, c] of porKey) todos[k] = campoDoMaster(c);
  const idxTodos = indiceDeMarcas(todos);
  const pja2026 = torneios.filter((t) => String(t.date || "").startsWith("2026") && regras.isPJACore(t) && !["DT", "AQUAPOR"].includes(regras.classifyPJAEvent(t)));
  // Um torneio = as provas com o mesmo nome curto (o Greatgolf tem a principal, a U14
  // e a U12; o World Kids, uma por escalão). O Miramar fica de fora: já tem data em 2027.
  const porTorneio = new Map();
  for (const t of pja2026) {
    const nome = nomeProvaPJA(t, regras.classifyPJAEvent(t));
    if (/miramar/i.test(nome)) continue;
    // Torneios que já têm data em 2027 entram pela config (campo `substitui`), não aqui.
    if (PROVAS.some((p) => p.substitui === nome)) continue;
    if (!porTorneio.has(nome)) porTorneio.set(nome, []);
    porTorneio.get(nome).push(t);
  }
  const torneios2026 = [];
  for (const [nome, ts] of porTorneio) {
    const obsT = marcasPorEscalao(ts, idxTodos, sexoDe, nascDe);
    // o campo do torneio = o que tem mais voltas casadas
    const conta = (porAno) => Object.values(((porAno || {})[2026] || { esc: {} }).esc).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0);
    const key = Object.keys(obsT).sort((x, y) => conta(obsT[y]) - conta(obsT[x]))[0];
    if (!key) continue;
    if (!campos[key]) campos[key] = todos[key];
    const a = obsT[key][2026];
    const marcas = {};
    for (const e of ["sub12", "sub14", "sub16", "sub18"]) {
      const o = a.esc[e];
      if (!o) { marcas[e + "m"] = null; continue; }
      const [tee, n] = Object.entries(o).sort((x, y) => y[1] - x[1])[0];
      marcas[e + "m"] = { ...marcaNoCampo(campos[key], tee, "M"), n };
    }
    const ord = ts.slice().sort((x, y) => String(x.date).localeCompare(String(y.date)));
    const voltas = Math.max(...ts.map((t) => Number(t.rounds) || Math.max(1, ...(t.players || []).map((p) => (p.roundScores || []).length))));
    const principal = ord.find((t) => (t.players || []).length) || ord[0];
    torneios2026.push({ nome, key, data2026: ord[0].date, voltas2026: voltas, ccode: principal.ccode, tcode: principal.tcode, marcas });
  }
  torneios2026.sort((x, y) => String(x.data2026).localeCompare(String(y.data2026)));
  if (!torneios2026.length) throw new Error("nenhum torneio do PJA 2026 encontrado nas provas jogadas");

  // Edições anteriores (expressões por prova)
  const anteriores = [];
  const anteriorIdx = new Map();
  for (const p of PROVAS) {
    if (!p.anterior) continue;
    if (!anteriorIdx.has(p.anterior)) { anteriorIdx.set(p.anterior, anteriores.length); anteriores.push(new RegExp(p.anterior, "i")); }
  }
  const idx = indiceDeMarcas(campos);
  const { dif, refs, obs } = juntarProvas(torneios, idx, sexoDe, anteriores);

  // Dados por campo: dificuldade, referências, jogadores do PJA
  for (const [key, c] of Object.entries(campos)) {
    c.dificuldade = {};
    for (const [tee, d] of Object.entries(dif[key] || {})) {
      c.dificuldade[tee] = { voltas: d.n, jogadores: d.jog.size, media: d.soma.map((s) => r2(s / d.n)) };
    }
    c.referencias = {};
    for (const [tee, m] of Object.entries(refs[key] || {})) {
      c.referencias[tee] = [...m.values()]
        .sort((a, b) => b.data.localeCompare(a.data))
        .slice(0, MAX_REFS)
        .map((e) => ({ prova: e.prova, data: e.data, par: e.par, voltas: e.voltas, jogadores: e.jog.size, melhor: e.melhor, media: r1(e.somaG / e.voltas) }));
    }
    c.pja = pjaNoCampo((cp.players || {})[key], membros, nomes);
  }

  // Provas
  const provas = PROVAS.map((p, i) => {
    const circ = CIRCUITOS[p.circ];
    if (p.tipo === "pja2026") return null; // expandida a seguir, um torneio de cada vez
    const dias = diasEntre(p.ini, p.fim);
    const campo = p.campo ? campos[p.campo] : null;
    const ficha = p.ficha ? fichas.find((f) => f && f.nome === p.ficha) : null;
    if (p.ficha && !ficha) throw new Error("ficha GJG não encontrada: " + p.ficha);

    let link = p.link || null, linkRotulo = link ? p.linkRotulo || "Página da prova na FPG" : null;
    let regulamento = p.regulamento || circ.regulamento || null;
    if (ficha) {
      const pag = (ficha.links || []).find((l) => /p[aá]gina da prova/i.test(l.rotulo)) || (ficha.links || [])[0];
      if (pag) { link = pag.url; linkRotulo = "Página da prova (GJG)"; }
      const info = (ficha.links || []).find((l) => /info sheet/i.test(l.rotulo));
      if (info) regulamento = { url: info.url, rotulo: "Info sheet 2027 (GJG)", ano: 2027 };
    }
    const refRegulamento = !regulamento && p.ref2026 ? p.ref2026 : null;

    let formato = p.formato || circ.formato || null;
    if (!formato && p.circ === "dt") formato = dias === 1 ? "18 buracos em stroke play." : `${dias * 18} buracos em stroke play (18 por dia).`;
    if (!formato) formato = `${dias} dias, segundo o calendário geral da FPG; formato de 2027 por publicar.`;

    // `preco: null` na prova quer dizer «por publicar», mesmo que o circuito tenha um.
    let preco = "preco" in p ? p.preco : circ.preco || null;
    if (!preco && circ.precoPorDias) preco = circ.precoPorDias[Math.min(dias, 3)] || null;
    if (!preco && ficha && !("preco" in p)) preco = precoDaFicha(ficha);
    const precoCurto = "precoCurto" in p ? p.precoCurto : circ.precoCurto || (circ.precoPorDias ? circ.precoPorDias[Math.min(dias, 3)] : null) || null;
    // Voltas: só quando um regulamento ou a edição anterior as diz (no Ranking Nacional só se sabem os dias).
    const voltas = p.voltas || circ.voltas || (p.circ === "dt" ? dias : null);
    const voltasFonte = p.voltasFonte || circ.voltasFonte || null;

    // Marcas por escalão
    let marcas = {}, marcasFonte = p.marcasFonte || circ.marcasFonte || null;
    let marcasFonteCurta = p.marcasFonteCurta || circ.marcasFonteCurta || null;
    const cfg = p.marcas || circ.marcas || null;
    const anterior = p.anterior ? marcasObservadas(obs[anteriorIdx.get(p.anterior) + "|" + p.campo]) : null;
    if (ficha) {
      const fm = marcasDaFicha(ficha);
      // Os números da ficha são os da prova; os buracos vêm do cartão do campo.
      // Se o cartão do campo der outro total, diz-se (metrosCampo).
      for (const k of KEYS) {
        const f = fm && fm[k];
        if (!f) { marcas[k] = null; continue; }
        const noCampo = marcaNoCampo(campo, f.nome, k.endsWith("f") ? "F" : "M");
        if (!noCampo || noCampo.falta) { marcas[k] = { ...f, semBuracos: true }; continue; }
        const m = { ...noCampo, metros: f.metros || noCampo.metros, par: f.par || noCampo.par, cr: f.cr || noCampo.cr, slope: f.slope || noCampo.slope };
        if (f.metros && Math.abs(f.metros - noCampo.metros) > 30) m.metrosCampo = noCampo.metros;
        marcas[k] = m;
      }
    } else if (p.anteriorEscalao) {
      // As marcas que os rapazes de cada escalão jogaram na edição anterior, no mesmo campo.
      const re = new RegExp(p.anteriorEscalao, "i");
      const porAno = (marcasPorEscalao(torneios.filter((t) => re.test(String(t.name || ""))), idx, sexoDe, nascDe)[p.campo]) || {};
      const ano = Object.keys(porAno).sort().pop();
      for (const k of KEYS) {
        const o = ano && k.endsWith("m") ? porAno[ano].esc[k.slice(0, -1)] : null;
        if (!o) { marcas[k] = null; continue; }
        const [tee, n] = Object.entries(o).sort((x, y) => y[1] - x[1])[0];
        marcas[k] = { ...marcaNoCampo(campo, tee, "M"), n };
      }
      if (ano) { marcasFonte = `Marcas jogadas por cada escalão na edição de ${ano}, lidas nos cartões (a confirmar no regulamento de 2027)`; marcasFonteCurta = `Marcas jogadas em ${ano}`; }
    } else if (cfg) {
      for (const k of KEYS) marcas[k] = cfg[k] ? marcaNoCampo(campo, cfg[k], k.endsWith("f") ? "F" : "M") || { nome: cfg[k], semCampo: true } : null;
    } else if (circ.observado && anterior) {
      for (const k of KEYS) {
        const o = anterior[k.endsWith("f") ? "F" : "M"];
        marcas[k] = o ? marcaNoCampo(campo, o.tee, k.endsWith("f") ? "F" : "M") : null;
      }
      marcasFonte = `Como na edição de ${anterior.ano}, pelos cartões: os rapazes jogam com os homens (a confirmar no regulamento de 2027)`;
      marcasFonteCurta = `Marcas da edição de ${anterior.ano}`;
    } else {
      for (const k of KEYS) marcas[k] = null;
    }
    if (KEYS.every((k) => !marcas[k])) marcasFonteCurta = "Marcas por confirmar";

    return {
      // Id estável (vai no endereço: #provas=<id>), não depende da ordem da config.
      id: p.circ + "-" + p.ini + "-" + slug(p.nome),
      circ: p.circ,
      nome: p.nome,
      wagr: p.wagr || false,
      ini: p.ini, fim: p.fim, dias, voltas, voltasFonte,
      campo: p.campo || null,
      local: p.local || (campo && campo.nome) || "",
      regiao: p.regiao || null,
      link, linkRotulo,
      regulamento, refRegulamento,
      // Outros documentos (ex.: regulamento do ranking, regulamento antigo da prova): links a mais.
      links: [...(circ.links || []), ...(p.links || [])],
      quem: p.quem || circ.quem || null,
      // Nível no Ranking Nacional BPI 2027 (A, B ou C), quando a prova conta para ele.
      nivel: p.nivel || circ.nivel || null,
      nivelNota: p.nivelNota || circ.nivelNota || null,
      classificacoes: p.classificacoes || circ.classificacoes || null,
      formato, preco, precoCurto,
      inscricao: p.inscricao || circ.inscricao || null,
      regras: [
        ...((p.nivel || circ.nivel) ? [RN_NIVEIS[p.nivel || circ.nivel] + ((p.nivelNota || circ.nivelNota) ? " " + (p.nivelNota || circ.nivelNota) : "")] : []),
        ...(circ.regras || []), ...(p.regras || []),
      ],
      condicoesFicha: ficha ? condicoesPublicas(ficha.elegibilidade) : null,
      // O aviso do circuito (ex.: Termos trocados pela FPG) vem antes do da prova.
      aviso: [circ.aviso, p.aviso].filter(Boolean).join(" ") || null,
      marcas, marcasFonte, marcasFonteCurta,
      anterior,
    };
  });

  // Os torneios do PJA 2026 sem datas em 2027: uma entrada cada um.
  const semDatas = PROVAS.some((p) => p.tipo === "pja2026") ? torneios2026.map((t) => {
    const circ = CIRCUITOS.pja;
    return {
      id: "pja-" + slug(t.nome), circ: "pja", nome: t.nome, semDatas: true, ini: null, fim: null, dias: null,
      data2026: t.data2026, voltas2026: t.voltas2026,
      campo: t.key, local: campos[t.key].nome, regiao: null,
      link: "https://scoring.fpg.pt/lists/linkpage.aspx?page=classif&club=" + encodeURIComponent(t.ccode) + "&tourn=" + encodeURIComponent(t.tcode) + "&ack=8428ACK987",
      linkRotulo: "Classificação de 2026 na FPG",
      regulamento: null, refRegulamento: null,
      quem: circ.quem, classificacoes: null,
      formato: "Em 2026: " + t.voltas2026 + (t.voltas2026 === 1 ? " volta" : " voltas") + " de stroke play.",
      preco: null, inscricao: "Datas e inscrições de 2027 por anunciar.", regras: [], condicoesFicha: null, aviso: null,
      marcas: t.marcas, marcasFonte: circ.marcasFonte, marcasFonteCurta: circ.marcasFonteCurta, anterior: null,
    };
  }) : [];

  // O SD do par de cada marca dos rapazes (rating de homens); as das raparigas não se mostram.
  const todas = provas.filter(Boolean).concat(semDatas);
  for (const p of todas) for (const [k, mk] of Object.entries(p.marcas || {})) if (k.endsWith("m") && mk && !mk.falta) mk.sdPar = sdDoPar(mk.par, mk.cr, mk.slope);

  return {
    _gerado: "scripts/build-pja-provas.js",
    escaloes: ESCALOES,
    circuitos: Object.fromEntries(Object.entries(CIRCUITOS).map(([k, c]) => [k, { nome: c.nome }])),
    provas: todas,
    // Todas as provas do Ranking Nacional BPI 2027, por nível (quadro no topo do separador).
    rankingNacional: RANKING_NACIONAL,
    campos,
    _stats: { torneios: torneios.length, voltasCasadas: Object.values(dif).reduce((a, t) => a + Object.values(t).reduce((b, d) => b + d.n, 0), 0) },
  };
}

async function main() {
  const out = await montar();
  const json = JSON.stringify(out) + "\n";
  const prev = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8") : null;
  if (prev !== json) writeAtomic(OUT_FILE, json);
  console.log(`[pja-provas] ${out.provas.length} provas · ${Object.keys(out.campos).length} campos · ${out._stats.voltasCasadas} voltas de ${out._stats.torneios} provas jogadas · ${(json.length / 1e3).toFixed(0)} KB`);
}

if (require.main === module) {
  main().catch((e) => { console.error("[pja-provas] " + e.message); process.exit(1); });
}
module.exports = { sdDoPar, escalaoNoAno, marcasPorEscalao, nomeProvaPJA, normTee, nomeTee, campoDoMaster, marcaNoCampo, indiceDeMarcas, casarVolta, cartaoCompleto, juntarProvas, marcasObservadas, pjaNoCampo, diasEntre, marcasDaFicha, precoDaFicha, condicoesPublicas, montar };
