/**
 * provas-pesquisa.cjs — aplica às provas da /provas a pesquisa de datas e links de 2027
 * (`scripts/provas-pesquisa-2027.json`, lida nos sites dos organizadores e das federações;
 * pedido da Mariana, 08/12/2026: «isto está tudo sem datas certas… e com links que não vão bater
 * ao sítio certo» → «pesquisa isso direito»).
 *
 * O ficheiro tem, por id de prova:
 *   estado      «confirmada» (data de 2027 lida numa página) · «nao-publicada» · «nao-se-realiza» · «sem-fonte»
 *   ini, fim    a data de 2027 (só com `fonte`)
 *   campo       o campo de 2027, quando a fonte o diz
 *   fonte       { url, citacao } — onde se leu a data e o texto como lá está
 *   link        a página da PRÓPRIA prova (nunca a página inicial nem um calendário genérico)
 *   resultados2026  a classificação da edição de 2026
 *   verificado  { url, nota } — sem data: onde se procurou (o dia é `lidoEm`)
 *   nota        o que muda em 2027 (campo, formato, prova partida em duas…); `fonte.provisorio` = calendário provisório
 *   trocar      [{ de, para }] — links mortos: o endereço certo, ou `para: null` para sair
 * e `mortos`: endereços que saem de qualquer prova (mortos, sem substituto).
 *
 * Regras: uma data só entra com a página onde foi lida; sem ela a prova fica «sem data de 2027»
 * (lista à parte na página), nunca no calendário.
 */
"use strict";
const PESQUISA = require("../provas-pesquisa-2027.json");

const dias = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5) + 1;
const ISO = /^\d{4}-\d\d-\d\d$/;

/** A prova com a pesquisa aplicada; `null` se a prova não se realiza em 2027. */
function aplicarPesquisa(p, P = PESQUISA, base = null) {
  const mortos = new Set(P.mortos || []);
  // `base`: o id sem o campo, nas provas que o construtor teve de distinguir pelo campo.
  const r = (P.provas || {})[p.id] || (base ? (P.provas || {})[base] : undefined);
  const trocas = new Map(((r && r.trocar) || []).map((t) => [t.de, t.para || null]));
  const destino = (url) => (trocas.has(url) ? trocas.get(url) : mortos.has(url) ? null : url);
  // Links: os mortos saem ou são trocados; sem repetir endereços.
  let links = [];
  if (p.link) links.push({ url: p.link, rotulo: p.linkRotulo || "Página da prova", principal: true });
  for (const l of p.links || []) links.push({ url: l.url, rotulo: l.rotulo });
  links = links.map((l) => ({ ...l, url: destino(l.url) })).filter((l) => l.url);
  if (r && r.resultados2026) {
    const i = links.findIndex((l) => /^Resultados de 2026/i.test(l.rotulo) && !l.principal);
    if (i >= 0) links[i] = { url: r.resultados2026, rotulo: links[i].rotulo };
    else links.push({ url: r.resultados2026, rotulo: "Resultados de 2026" });
  }
  let principal = links.find((l) => l.principal) || null;
  if (r && r.link && (!principal || principal.url !== r.link)) {
    if (principal) principal.principal = false;
    principal = { url: r.link, rotulo: "Página da prova", principal: true };
    links.unshift(principal);
  }
  const vistos = new Set();
  links = links.filter((l) => (vistos.has(l.url) ? false : (vistos.add(l.url), true)));
  const out = {
    ...p,
    link: principal ? principal.url : null, linkRotulo: principal ? principal.rotulo : null,
    links: links.filter((l) => !l.principal).map((l) => ({ url: l.url, rotulo: l.rotulo })),
  };
  if (!r) return out;
  if (r.estado === "nao-se-realiza") return null;
  if (r.ini) {
    if (!ISO.test(r.ini) || (r.fim && !ISO.test(r.fim))) throw new Error(`${p.id}: data inválida na pesquisa (${r.ini} – ${r.fim})`);
    if (!r.fonte || !r.fonte.url) throw new Error(`${p.id}: data de 2027 sem a página onde foi lida`);
    const fim = r.fim || r.ini;
    Object.assign(out, {
      ini: r.ini, fim, dias: dias(r.ini, fim), semDatas: false, dataAprox: null, datasVarias: false,
      datasFonte: { url: r.fonte.url, citacao: r.fonte.citacao || null, provisorio: !!r.fonte.provisorio, nota: r.nota || null },
    });
    // O campo de 2027: o que a fonte diz; nas do EGR, sem ele, o que lá está é o de 2026.
    if (r.campo) out.local = r.campo;
    else if (p.egr && p.local) out.local = p.local + " (campo de 2026)";
  } else {
    // Procurada e não encontrada: a data que lá estava não foi lida em lado nenhum — sai do calendário.
    if (out.ini && !out.semDatas) Object.assign(out, { data2026: out.ini < "2027" ? out.ini : out.data2026 || null, ini: null, fim: null, dias: null, semDatas: true, dataAprox: null, datasVarias: false });
    out.verificado = { url: (r.verificado && r.verificado.url) || null, em: P.lidoEm, nota: (r.verificado && r.verificado.nota) || null };
  }
  return out;
}

module.exports = { aplicarPesquisa, PESQUISA };
