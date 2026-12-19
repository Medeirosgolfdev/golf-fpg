#!/usr/bin/env node
/**
 * build-provas-intl.js — escreve `public/data/provas-intl-2027.json`: os internacionais júnior de
 * 2027 (as 88 fichas de `docs/torneios-intl-2027/fichas.json` + `scripts/lib/intl-2027.cjs`) no
 * formato das provas da /provas (`src/data/provas/provasModel.ts`), para entrarem no mesmo
 * calendário e na mesma análise que as provas de Portugal (`pja-provas-2027.json`).
 *
 * - Datas: só as confirmadas para 2027 (`conf`) dão `ini`/`fim`; o fim lê-se no texto da ficha
 *   quando ele começa por «3–5 Ago 2027»/«31 Jan–3 Fev 2027», senão fica só o dia de início e
 *   `datasVarias` (várias fases/etapas). As outras ficam `semDatas`, com `dataAprox` (a data de
 *   referência da META, para as pôr no mês provável) e o texto da ficha.
 * - Uma ficha que é a MESMA prova que uma de `pja-provas-2027.json` (GJG em Portugal) não entra
 *   como prova nova: vai em `juntar` e a página junta a ficha à prova que já lá está.
 *
 * - Inscrições: se o site já tem os inscritos da prova (`fpg-admissions-draws.json`: lidos da FPG ou
 *   copiados à mão das Entry Lists), a prova está CONFIRMADA — as datas são as da inscrição (nunca
 *   «por confirmar») e o cartão liga à página de cada quadro (/FPG/torneio/ccode-tcode) com o nº de
 *   inscritos (`inscritos`). Casa-se pelo nome (sem ano nem escalão) e a data a ±60 dias da META.
 *
 * À mão: node scripts/build-provas-intl.js
 */
const path = require("path");
const fs = require("fs");
const { fichasComMeta } = require("./lib/intl-2027.cjs");
const { writeJsonGuarded } = require("./lib/shrink-guard.js");
const { aplicarPesquisa } = require("./lib/provas-pesquisa.cjs");
const { majorDaProva, forcaWagr } = require("./lib/provas-no-site.cjs");

const DATA = path.join(__dirname, "..", "public", "data");
const OUT_FILE = path.join(DATA, "provas-intl-2027.json");

const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
const GRUPOS = {
  eu14: "Sub-14 na Europa",
  u16: "Sub-16/18 na Europa",
  usk: "US Kids",
  usa: "Mundiais nos EUA",
  pt: "Internacionais em Portugal",
  gjg: "Global Junior Golf", // o mesmo circuito «gjg» das provas de Portugal
};
const circDe = (g) => (g === "gjg" ? "gjg" : "f-" + g);

const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
/** «3–5 Ago 2027…», «31 Jan–3 Fev 2027…», «30 Abr – 2 Mai 2027…», «1–3 Set 2027» → {ini, fim}; senão null. */
function lerDatas(txt) {
  const m = /^(\d{1,2})(?:\s+([A-Za-zçÇ]{3}))?\s*[–-]\s*(\d{1,2})\s+([A-Za-zçÇ]{3})\s+(\d{4})/.exec(String(txt || "").trim());
  if (!m) return null;
  const m2 = MESES[m[4].toLowerCase()], m1 = m[2] ? MESES[m[2].toLowerCase()] : m2, y = Number(m[5]);
  if (!m1 || !m2) return null;
  return { ini: iso(m1 > m2 ? y - 1 : y, m1, Number(m[1])), fim: iso(y, m2, Number(m[3])) };
}
const dias = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5) + 1;
const slug = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const chaveNome = (s) => slug(String(s).replace(/\(.*?\)/g, "").replace(/\b(2027|gjg)\b/gi, ""));

const palavrasDe = (s) => new Set(chaveNome(s).split("-").filter(Boolean));
/** O mesmo nome com as palavras por outra ordem ou com mais uma («World Kids Golf» = «Amendoeira World Kids Golf»). */
function mesmoNome(a, b) {
  const A = palavrasDe(a), B = palavrasDe(b), [x, y] = A.size <= B.size ? [A, B] : [B, A];
  return x.size >= 3 && [...x].every((w) => y.has(w));
}

/** «Quem pode jogar» da ficha: texto, ou um objecto {idade, hcp, voltas, corte, entrada, preco, …}
 *  que se espalha pelas linhas da análise (as mesmas das provas de Portugal). */
const ROTULO = { hcp: "Handicap", premios: "Prémios", grandFinal: "Grande final" };
function elegibilidade(e) {
  if (!e) return {};
  if (typeof e === "string") return { quem: e };
  const formato = [e.voltas, e.corte].filter(Boolean).join(" ");
  const regras = Object.entries(e).filter(([k, v]) => v && !["idade", "idades", "voltas", "corte", "entrada", "preco"].includes(k))
    .map(([k, v]) => (ROTULO[k] || k) + ": " + v);
  return { quem: e.idade || e.idades || null, formato: formato || null, inscricao: e.entrada || null, preco: e.preco || null, regras: regras.length ? regras : null };
}

/** «Quinta do Lago Junior Open 2026 - U12» → a chave do nome da prova (sem ano nem quadro). */
const chaveProva = (s) => chaveNome(String(s).replace(/\bInt\./g, "International").replace(/\s+[-–—]\s+[^-–—]*$/, "").replace(/\b20\d\d\b/g, ""));
/** Os quadros com inscritos no site desta prova (mesmo nome, data a ±60 dias da referência). */
function inscritosDe(t, adm, folga = 60) {
  const k = chaveProva(t.curto);
  const qs = adm.filter((a) => a.date && a.admissions && (a.admissions.players || []).length
    && Math.abs(dias(a.date, t.data) - 1) <= folga && chaveProva(a.name) === k);
  if (!qs.length) return null;
  // O mesmo quadro em dois códigos (o provisório com a Entry List e o da FPG com parte dela): fica o maior.
  const porNome = new Map();
  for (const a of qs) {
    const q = { nome: a.name, tkey: a.ccode + "-" + a.tcode, data: a.date, n: (a.admissions.players || []).filter((p) => p.status !== "desistente").length };
    const k = a.name.trim().toLowerCase();
    if (!porNome.has(k) || porNome.get(k).n < q.n) porNome.set(k, q);
  }
  const quadros = [...porNome.values()].sort((a, b) => a.nome.localeCompare(b.nome));
  return { total: quadros.reduce((s, q) => s + q.n, 0), quadros, ini: quadros.map((q) => q.data).sort()[0] };
}

function main() {
  const fichas = fichasComMeta();
  const admJ = JSON.parse(fs.readFileSync(path.join(DATA, "fpg-admissions-draws.json"), "utf8"));
  const adm = Array.isArray(admJ) ? admJ : Object.values(admJ.tournaments || admJ);
  const pja = JSON.parse(fs.readFileSync(path.join(DATA, "pja-provas-2027.json"), "utf8"));
  // Fase 3: o que o site já tem da prova — a /major (edições anteriores, Scorecards, Scout) e a
  // força que as provas de Portugal tiveram no WAGR de 2026 (scripts/lib/provas-no-site.cjs).
  const catalogo = JSON.parse(fs.readFileSync(path.join(DATA, "major-catalog.json"), "utf8")).entries;
  const wagrEvs = JSON.parse(fs.readFileSync(path.join(DATA, "wagr", "wagr-events-list.json"), "utf8")).events;
  const provas = [], juntar = [];
  for (const t of fichas) {
    const insc = inscritosDe(t, adm);
    const conf = t.conf || !!insc;
    let ds = conf ? lerDatas(t.datas2027) : null;
    if (insc && ds && ds.ini !== insc.ini) ds = null; // o texto é de outra edição: manda a inscrição
    const ini = insc ? insc.ini : conf ? (ds ? ds.ini : t.data) : null;
    const fim = ds ? ds.fim : ini;
    const wagr = t.wagr || null;
    const fora = {
      grupo: t.grupo, pais: t.pais, nomeCompleto: t.nome, datasTexto: t.datas2027 || null, campoTexto: t.campo,
      esc: t.esc, escNota: t.escNota, ref: t.ref, distancias: t.distancias || [], historico: t.historico || [],
      portugueses: t.portugueses || [], notas: t.notas || null, wagr,
    };
    // A mesma prova que uma de Portugal (GJG): junta-se à que já existe (mesmo nome, ±3 dias).
    // Sem data num dos lados (GreatGolf, World Kids Golf): o mesmo nome basta — todas as palavras
    // do nome mais curto estão no outro (mínimo 3), só nas de Portugal.
    const igual = (t.grupo === "gjg" || t.grupo === "pt") && (pja.provas.find((p) => p.ini && ini &&
      chaveNome(p.nome) === chaveNome(t.curto) && Math.abs(dias(p.ini, ini) - 1) <= 3)
      || (t.grupo === "pt" && pja.provas.find((p) => (!p.ini || !ini) && mesmoNome(p.nome, t.curto))));
    if (igual) { juntar.push({ id: igual.id, fora }); continue; }
    const [l0, ...ls] = t.links || [];
    const el = elegibilidade(t.elegibilidade);
    provas.push({
      id: "intl-" + slug(t.curto), circ: circDe(t.grupo), nome: t.curto,
      wagr: false, wagrFonte: null,
      wagr2026: null, // o WAGR destas está em fora.wagr (ano, força, nota)
      ini, fim, dias: ini ? dias(ini, fim) : null, voltas: null, voltasFonte: null, buracos: null,
      campo: null, local: t.campo, regiao: t.pais,
      link: l0 ? l0.url : null, linkRotulo: l0 ? l0.rotulo : null, regulamento: null, refRegulamento: null,
      links: ls.map((l) => ({ url: l.url, rotulo: l.rotulo })),
      quem: el.quem || null, nivel: null, nivelNota: null, classificacoes: null, formato: el.formato || null,
      preco: el.preco || null, precoCurto: null, inscricao: el.inscricao || null, regras: el.regras || null, condicoesFicha: null, aviso: t.aviso,
      marcas: null, marcasFonte: null, marcasFonteCurta: null, anterior: null, aoVivo: null,
      semDatas: !ini, dataAprox: ini ? null : t.data, datasVarias: !!(ini && !ds && !insc),
      inscritos: insc ? { total: insc.total, quadros: insc.quadros } : null,
      fora,
      major: majorDaProva(t.curto, catalogo),
    });
  }
  // As provas de Portugal (PJT, Castro Marim…) com inscritos no site: a página liga-lhes a lista.
  const inscritosPt = {};
  for (const p of pja.provas) {
    const i = p.ini && inscritosDe({ curto: p.nome, data: p.ini }, adm, 3);
    if (i) inscritosPt[p.id] = { total: i.total, quadros: i.quadros };
  }
  for (const p of provas) if (!p.inscritos && p.ini) {
    const i = inscritosDe({ curto: p.nome, data: p.ini }, adm, 3);
    if (i) p.inscritos = { total: i.total, quadros: i.quadros };
  }
  const wagrPt = {};
  for (const p of pja.provas) if (p.wagr || p.wagr2026) {
    const f = forcaWagr(p, wagrEvs);
    if (f) wagrPt[p.id] = f;
  }
  const out = {
    _gerado: "scripts/build-provas-intl.js",
    _fonte: "docs/torneios-intl-2027/fichas.json + scripts/lib/intl-2027.cjs",
    circuitos: Object.fromEntries(Object.entries(GRUPOS).filter(([g]) => g !== "gjg").map(([g, nome]) => [circDe(g), { nome }])),
    // A pesquisa de datas e links (scripts/provas-pesquisa-2027.json): data só com a página onde foi lida.
    provas: provas.map((p) => aplicarPesquisa(p)).filter(Boolean), juntar, inscritosPt, wagrPt,
  };
  writeJsonGuarded(OUT_FILE, out);
  console.log(`[provas-intl] ${provas.length} provas novas · ${juntar.length} juntas às de Portugal · inscritos no site: ${[...provas.filter((p) => p.inscritos).map((p) => p.id), ...Object.keys(inscritosPt)].join(", ")}`);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error("[provas-intl] " + e.message); process.exit(1); }
}
module.exports = { lerDatas, chaveNome };
