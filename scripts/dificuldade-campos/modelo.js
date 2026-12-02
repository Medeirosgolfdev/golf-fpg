/**
 * scripts/dificuldade-campos/modelo.js — corre o modelo sobre data-archive/dificuldade-campos/
 * voltas.json e grava public/data/campos-dificuldade.json (a parte «Portugal · FPG» da vista
 * «Dificuldade real» da /campos).
 *
 *   node scripts/dificuldade-campos/modelo.js [--b 300]
 *
 * Duas passagens: com todas as voltas e sem as dos «da casa» (por clube; nas ilhas, também quem lá
 * vive). As contas de cada marca (erro-padrão, comparações múltiplas, sem a maior prova, modalidade,
 * estado) são as da `avaliarMarcas` (modelo-lib.js), as mesmas da USKids. Bootstrap com semente fixa:
 * as mesmas voltas dão sempre os mesmos números.
 */
"use strict";
const path = require("path");
const whs = require("../lib/whs.cjs");
const { writeJsonGuarded } = require("../lib/shrink-guard");
const { DATA, VOLTAS, SAIDA, MAX_HI, ANOS, lerJson, camposDoMaster } = require("./comum");
const L = require("./modelo-lib");

const args = process.argv.slice(2);
const B = Number(args.includes("--b") ? args[args.indexOf("--b") + 1] : 300);
const MIN_JOG_ANO = 4;
const r2 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 100) / 100);

const voltas = lerJson(VOLTAS);
const todos = camposDoMaster();
const master = lerJson(path.join(DATA, "master-courses.json"));

/** Clube de cada percurso: o código de clube da FPG no nº do cartão («055-2» → «055»); sem ele, o
 *  nome antes do « - » («Verdegolf - Batalha A+B» → «Verdegolf»). */
const clubeDoPercurso = {};
for (const c of master.courses || []) {
  const sc = c.master && c.master.numbers && c.master.numbers.scorecards;
  clubeDoPercurso[c.courseKey] = sc ? "fpg:" + String(sc).split("-")[0] : "nome:" + String((c.master && c.master.name) || c.courseKey).split(/\s+-\s+/)[0].trim().toLowerCase();
}
/** Clubes com vários percursos cujo código FPG não os junta (2.ª verificação): pelo início da chave. */
const CLUBES_POR_PREFIXO = [[/^(pga-)?aroeira|^pga-aroeira/, "aroeira"], [/^vilamoura|^ncourse-008-1$/, "vilamoura"], [/^terras-da-comporta/, "comporta"],
  [/^pinheiros-altos/, "pinheiros-altos"], [/^quinta-do-lago/, "quinta-do-lago"], [/^penina/, "penina"], [/^palmares/, "palmares"], [/^santo-da-serra/, "santo-da-serra"],
  [/^castro-marim/, "castro-marim"], [/^vila-sol/, "vila-sol"], [/^verdegolf-batalha/, "batalha"], [/^penha-longa/, "penha-longa"], [/^montebelo/, "montebelo"],
  [/^ribagolfe/, "ribagolfe"], [/^estoril/, "estoril"]];
const clubeDe = (k) => { for (const [re, c] of CLUBES_POR_PREFIXO) if (re.test(k)) return "clube:" + c; return clubeDoPercurso[k] || k; };
/** Ilhas: quem faz ≥ 25 % das voltas na região conta como «da casa» em todos os campos dela. */
const regiaoDe = (k) => {
  const nome = (todos[k] && todos[k].nome) || k;
  if (/santo da serra|palheiro|porto santo/i.test(nome)) return "Madeira";
  if (/terceira|verdegolf|batalha|furnas/i.test(nome)) return "Açores";
  return null;
};

const t0 = Date.now();
function correr(semCasa) {
  const V = L.filtrar(voltas, { maxHi: MAX_HI, anos: ANOS, minJogAno: MIN_JOG_ANO, semCasa, porRating: true, clubeDe, regiaoDe });
  const M = L.montar(V);
  return { M, A: L.ajustar(M, new Float64Array(M.n).fill(1)) };
}
const P = correr(false);
const S = correr(true);
const aval = L.avaliarMarcas(P, S, { B, eStableford: (v) => v.f === "stableford" });

const [FJ, FC, FM, FF] = P.M.facs;
const anosDe = FC.L.map(() => new Set());
for (let i = 0; i < P.M.n; i++) anosDe[FC.v[i]].add(P.M.V[i].ano);
const marcas = [];
for (const a of aval) {
  if (!a) continue;
  const [key, tee, sx, rating] = a.c.split("|");
  const [cr, slope] = rating.split("/").map(Number);
  const campo = todos[key];
  const t = campo && campo.tees.find((x) => x.nome === tee && x.sexos[sx]);
  const s = t && t.sexos[sx];
  marcas.push({
    key, campo: campo ? campo.nome : key, tee, cor: t ? t.cor : null, sx,
    metros: t ? t.metros : null, par: campo ? campo.par : null, cr, slope,
    ratingActual: !!s && s.cr === cr && s.slope === slope,
    sdDoPar: campo && campo.par ? r2(whs.calcSD(campo.par, cr, slope)) : null,
    n: a.n, jogadores: a.jogadores, provas: a.provas, maxProva: a.maxProva, maxJogador: a.maxJogador,
    provasAbaixo: a.provasAbaixo, provasAcima: a.provasAcima,
    ef: r2(a.ef), se: r2(a.se), seProva: r2(a.seProva), seJogador: r2(a.seJogador), icLo: r2(a.icLo), icHi: r2(a.icHi),
    p: a.p != null ? Number(a.p.toPrecision(3)) : null, significativo: a.significativo ?? null,
    efSemMaiorProva: r2(a.efSemMaiorProva), efStableford: r2(a.efStableford), efOutras: r2(a.efOutras),
    efSemCasa: r2(a.efSemCasa), nSemCasa: a.nSemCasa,
    anos: [...anosDe[a.k]].sort(), estado: a.estado,
  });
}
marcas.sort((a, b) => a.campo.localeCompare(b.campo, "pt") || a.sx.localeCompare(b.sx) || (b.metros || 0) - (a.metros || 0) || Number(b.ratingActual) - Number(a.ratingActual));

const porTipo = {};
for (const v of P.M.V) porTipo[v.f] = (porTipo[v.f] || 0) + 1;
const out = {
  geradoEm: new Date().toISOString(),
  janela: ANOS,
  criterios: { maxHi: MAX_HI, minVoltasJogadorAno: MIN_JOG_ANO, bootstrap: B, ...L.CRITERIOS },
  totais: { voltas: P.M.n, jogadores: new Set(P.M.V.map((v) => v.fed)).size, jogadorAno: FJ.L.length, provas: P.M.FP.L.length, marcas: FC.L.length, voltasSemCasa: S.M.n },
  efeitosMes: Object.fromEntries(FM.L.map((m, k) => [m, r2(P.A.ef[2][k])]).sort()),
  efeitosTipo: Object.fromEntries(FF.L.map((f, k) => [f, r2(P.A.ef[3][k])])),
  voltasPorTipo: porTipo,
  marcas,
};
const w = writeJsonGuarded(SAIDA, out, { count: (d) => d.marcas.length, maxDrop: 0.3, label: "campos-dificuldade" });
if (!w.written) process.exitCode = 1;
console.log(`voltas ${out.totais.voltas} (sem os da casa ${S.M.n}) · marcas ${marcas.length} · bootstrap ${B}×2 · ${((Date.now() - t0) / 1000).toFixed(0)} s · ${w.written ? "gravado" : "NÃO gravado"} ${path.relative(process.cwd(), SAIDA)}`);
const conta = {};
for (const m of marcas) conta[m.estado] = (conta[m.estado] || 0) + 1;
console.log("estados:", conta, "· tipos:", out.efeitosTipo);
