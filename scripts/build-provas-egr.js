#!/usr/bin/env node
/**
 * build-provas-egr.js — escreve `public/data/provas-egr-2027.json`: as provas do EGR jogadas em 2026
 * (`public/data/egr/egr-events-list.json`) como provas PROVÁVEIS de 2027 na /provas (pedido da
 * Mariana, 08/12/2026: «quero todas as que sabemos que existem» → «só as de 2026»).
 *
 * - O EGR tem um evento por quadro (U14 rapazes, U16 raparigas…): os quadros com o mesmo campo e
 *   o mesmo dia de início são UMA prova.
 * - Datas de 2027: só as lidas numa página do organizador ou da federação
 *   (`scripts/provas-pesquisa-2027.json`, aplicadas por `lib/provas-pesquisa.cjs`). Sem ela a prova
 *   fica `semDatas` e a página mostra-a numa lista à parte, com a data de 2026 dita como tal
 *   (`dataAprox` só serve para a casar com as que já existem). Nunca se inventa data.
 * - Uma prova que já está na /provas (ficha dos internacionais ou prova de Portugal) não entra
 *   outra vez: vai em `juntar` com o id dela, e a página junta-lhe os quadros do EGR.
 *   Casa-se por nome (palavras significativas em comum) e data (a edição de 2026 a ±10 dias do
 *   ano anterior da prova de 2027).
 *
 * À mão: node scripts/build-provas-egr.js  (depois do build-provas-intl.js)
 */
const path = require("path");
const fs = require("fs");
const { writeJsonGuarded } = require("./lib/shrink-guard.js");
const { aplicarPesquisa } = require("./lib/provas-pesquisa.cjs");
const { majorDaProva } = require("./lib/provas-no-site.cjs");

const DATA = path.join(__dirname, "..", "public", "data");
const OUT_FILE = path.join(DATA, "provas-egr-2027.json");
const ANO = 2026;

const lerJson = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8"));
const semAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const slug = (s) => semAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const addDias = (iso, n) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const difDias = (a, b) => Math.round((Date.parse(a + "T12:00:00Z") - Date.parse(b + "T12:00:00Z")) / 864e5);

/** Palavras que não distinguem uma prova de outra. */
const VAZIAS = new Set(("the of de la le du des di del da do junior juniors jr open championship championships international int "
  + "boys girls garcons filles mixed u10 u12 u14 u15 u16 u18 u21 under and und golf club gc tour trophy trofeo cup "
  + "national closed amateur stroke play match presented by series 2026 2027 i ii iii iv "
  // países e regiões: «Scottish», «Spanish»… aparecem em provas diferentes do mesmo país
  + "english england scottish scotland irish ireland welsh wales italian italy french france spanish spain swiss "
  + "danish finnish german germany austrian austria belgian dutch czech estonian latvian lithuanian polish portuguese "
  + "portugal european europe world wagr nord sud south north east west region meisterschaft dgv ajgt gjg bjgt "
  + "jungen madchen garcon fille boy girl rankings ranking event grand prix final finale challenge games classic classics").split(" "));
const palavras = (s) => new Set(semAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2 && !VAZIAS.has(w) && !/^\d+$/.test(w)));

/** Nome da prova a partir dos nomes dos quadros: o começo comum (em palavras), sem o ano. */
function nomeComum(nomes) {
  const limpar = (n) => n.replace(/\b2026\b/g, "").replace(/\s+/g, " ").trim();
  const ws = nomes.map((n) => limpar(n).split(" "));
  const pre = [];
  for (let i = 0; i < ws[0].length; i++) { const w = ws[0][i]; if (ws.every((x) => x[i] === w)) pre.push(w); else break; }
  const p = pre.join(" ").replace(/[\s(–-]+$/, "");
  return pre.length >= 2 ? p : limpar(nomes.slice().sort((a, b) => a.length - b.length)[0]);
}

/** «U14», «U18»… de um nome (vazio se não tiver). */
const idades = (s) => new Set((semAcentos(s).match(/\bU ?\d\d\b/gi) || []).map((x) => x.replace(/\s/g, "").toUpperCase()));
/** A prova do EGR é a mesma que uma que já está na /provas? Duas palavras distintivas em comum
 *  (ex.: «Lucio Visonà», «Douglas Johns»), ou a única palavra distintiva dos dois nomes é a
 *  mesma («Reid», «McGregor»); nunca com escalões diferentes no nome (Connacht U18 ≠ Connacht U14). */
function mesmaProva(nomeEgr, x) {
  const a = palavras(nomeEgr), curto = palavras(x.nome), todas = new Set([...curto, ...palavras(x.completo || "")]);
  const comuns = [...a].filter((w) => todas.has(w));
  const ia = idades(nomeEgr), ib = idades(x.nome);
  if (ia.size && ib.size && ![...ia].some((u) => ib.has(u))) return false;
  return comuns.length >= 2 || (a.size === 1 && curto.size === 1 && curto.has([...a][0]));
}

/** Provas do EGR cujo nome só tem palavras comuns e por isso não se juntam sozinhas à que já está
 *  na /provas: escritas à mão (nome no EGR → id), e só valem com a data a ±10 dias. */
const MESMAS = [[/^World Junior Golf Championship$/i, "intl-daily-mail-wjgc-bjgt"]];

const ESC_EGR = { U10: "sub12", U12: "sub12", U14: "sub14", U15: "sub16", U16: "sub16", U18: "sub18" };

function main() {
  const evs = lerJson("egr/egr-events-list.json").events.filter((e) => e.year === ANO && e.startDate);
  const pja = lerJson("pja-provas-2027.json").provas;
  const intl = lerJson("provas-intl-2027.json");
  // As que já estão na /provas: data de 2027 (certa ou provável) e nome.
  const existentes = [
    ...pja.filter((p) => p.ini).map((p) => ({ id: p.id, data: p.ini, nome: p.nome })),
    ...intl.provas.filter((p) => p.ini || p.dataAprox).map((p) => ({ id: p.id, data: p.ini || p.dataAprox, nome: p.nome, completo: p.fora?.nomeCompleto || "" })),
  ];

  const grupos = new Map();
  for (const e of evs) {
    const k = slug(e.venue) + "|" + e.startDate;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(e);
  }
  const catalogo = JSON.parse(fs.readFileSync(path.join(DATA, "major-catalog.json"), "utf8")).entries;
  const provas = [], juntar = [];
  for (const qs of grupos.values()) {
    qs.sort((a, b) => (a.ageNum || 99) - (b.ageNum || 99) || String(a.sex).localeCompare(String(b.sex)));
    const e0 = qs[0];
    const nome = nomeComum(qs.map((q) => q.name));
    const fim = qs.map((q) => q.endDate || q.startDate).sort().pop();
    const quadros = qs.map((q) => ({
      id: q.id, nome: q.name, idade: q.ageGroup || null, sexo: q.sex || null, cr: q.cr ?? null, par: q.par ?? null,
      voltas: q.rounds ?? null, jogadores: q.playerCount ?? null, paises: q.countryCount ?? null, pontos: q.egrPoints ?? null,
      pt: !!q.hasPt, manuel: !!q.hasManuel, url: q.sourceUrl || null,
    }));
    const egr = { ano: ANO, ini: e0.startDate, fim, campo: e0.venue, pais: e0.country, quadros };
    const aprox = addDias(e0.startDate, 364); // o mesmo dia da semana, um ano depois
    const aMao = (MESMAS.find(([re]) => re.test(nome)) || [])[1];
    const igual = existentes.find((x) => Math.abs(difDias(x.data, aprox)) <= 10 && (aMao ? x.id === aMao : mesmaProva(nome, x)));
    const sexos = [...new Set(quadros.map((q) => q.sexo).filter(Boolean))];
    if (igual) {
      // A mesma prova em dois campos (o WJGC: Alferini e Flamingos): os quadros somam-se numa só entrada.
      const ja = juntar.find((j) => j.id === igual.id);
      if (ja) {
        ja.egr.quadros.push(...quadros);
        if (egr.campo && !String(ja.egr.campo).includes(egr.campo)) ja.egr.campo = ja.egr.campo + " · " + egr.campo;
        ja.sexos = [...new Set([...(ja.sexos || []), ...sexos])];
      } else juntar.push({ id: igual.id, egr, sexos: sexos.length ? sexos : null });
      continue;
    }
    provas.push({
      id: "egr-" + slug(nome) + "-" + e0.startDate.slice(5), circ: "egr", nome,
      wagr: false, wagrFonte: null, wagr2026: null,
      ini: null, fim: null, dias: null, voltas: Math.max(0, ...quadros.map((q) => q.voltas || 0)) || null, voltasFonte: "edição de 2026 (EGR)",
      buracos: null, campo: null, local: e0.venue, regiao: e0.country,
      link: null, linkRotulo: null, regulamento: null, refRegulamento: null,
      links: quadros.filter((q) => q.url).slice(0, 1).map((q) => ({ url: q.url, rotulo: "Resultados de 2026 na fonte" })),
      quem: null, nivel: null, nivelNota: null, classificacoes: null, formato: null, preco: null, precoCurto: null, inscricao: null,
      regras: null, condicoesFicha: null, aviso: null, marcas: null, marcasFonte: null, marcasFonteCurta: null, anterior: null, aoVivo: null,
      semDatas: true, dataAprox: aprox, datasVarias: false,
      sexos: sexos.length ? sexos : null, escsEgr: [...new Set(quadros.map((q) => ESC_EGR[q.idade]).filter(Boolean))],
      egr, major: majorDaProva(nome, catalogo),
    });
  }
  const idsVistos = new Set();
  const out = {
    _gerado: "scripts/build-provas-egr.js",
    _fonte: "public/data/egr/egr-events-list.json (edições de " + ANO + ")",
    circuitos: { egr: { nome: "EGR" } },
    // A pesquisa de datas e links (scripts/provas-pesquisa-2027.json): com a data de 2027 lida numa
    // página, a prova entra no calendário; sem ela fica «sem data de 2027» (lista à parte).
    provas: provas.sort((a, b) => a.dataAprox.localeCompare(b.dataAprox)).map((p) => {
      // A mesma prova no mesmo dia em dois campos (rapazes num, raparigas noutro): o id tem de ser único.
      const base = p.id;
      if (idsVistos.has(base)) p = { ...p, id: base + "-" + slug(p.local) };
      idsVistos.add(p.id);
      return aplicarPesquisa(p, undefined, base);
    }).filter(Boolean),
    juntar,
  };
  writeJsonGuarded(OUT_FILE, out);
  console.log(`[provas-egr] ${evs.length} quadros de ${ANO} → ${grupos.size} provas: ${provas.length} novas · ${juntar.length} juntas às que já estavam`);
  if (process.env.LISTAR) for (const j of juntar) console.log("  junta:", j.id, "←", j.egr.quadros[0].nome, j.egr.ini);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error("[provas-egr] " + e.message); process.exit(1); }
}
module.exports = { nomeComum, palavras, mesmaProva };
