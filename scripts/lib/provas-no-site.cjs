/**
 * provas-no-site.cjs — o que o site já tem de uma prova da /provas (fase 3):
 *
 * - `majorDaProva(nome, catalogo)`: a prova na /major (`major-catalog.json`), pela tabela `MAJOR`
 *   abaixo — escrita à mão, prova a prova; um nome que não esteja na tabela não liga a nada
 *   (nunca por parecença). Dá a fonte, a edição mais recente e quantas edições há.
 * - `forcaWagr(prova, eventos)`: a força («power») que a prova de Portugal teve no WAGR de 2026
 *   (`wagr/wagr-events-list.json`): só com o nome igual (sem ano, patrocinador entre os conhecidos
 *   nem pontuação), em Portugal, masculino. Sem nome igual, fica sem força.
 */
const semAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Nome da prova (qualquer fonte) → fonte da /major. Ordem: a primeira que bate. */
const MAJOR = [
  [/^junior orange bowl/i, "job"],
  [/^rock golf league/i, "rockleague"],
  [/^daily mail wjgc|^world junior golf championship$/i, "bjgt"],
  [/^belgian int(ernational|\.)? u14/i, "avtrophy"],
  [/^optimist international/i, "optimist"],
  [/^junior world golf championships/i, "jwgc"],
  [/^fcg callaway world championship/i, "fcg"],
  [/^champion of champions/i, "coc"],
  [/^european young masters/i, "eym"],
  [/^bjgt european open/i, "eowagr"],
  [/^reid trophy/i, "reidtrophy"],
  [/^estonian junior open|^estonian junior \(u16\/u14\)/i, "ejo"],
  [/^amundi evian juniors cup/i, "evianjc"],
  [/^faldo junior tour madeira/i, "faldomadeira"],
  [/^first tee miami doral/i, "doral"],
];

function majorDaProva(nome, catalogo) {
  const hit = MAJOR.find(([re]) => re.test(semAcentos(nome).trim()));
  if (!hit) return null;
  const eds = (catalogo || []).filter((e) => e.source === hit[1]);
  if (!eds.length) return null;
  const anos = [...new Set(eds.map((e) => e.year))].sort((a, b) => b - a);
  const ult = eds.filter((e) => e.year === anos[0]).sort((a, b) => String(a.dateStart).localeCompare(String(b.dateStart)))[0];
  return { source: hit[1], ano: anos[0], nome: ult.name, edicoes: anos.length };
}

const chave = (s) => semAcentos(s).toLowerCase()
  .replace(/\b(20\d\d|u25|kia|bpi|solverde)\b/g, " ")
  .replace(/federa[cç][aã]o portuguesa de golfe|portuguese federation/g, "fpg")
  .replace(/\b(ta[cç]a da|cup)\b/g, "taca")
  .replace(/internationals\b/g, "international")
  .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w && !["de", "da", "do", "the"].includes(w)).sort().join(" ");

/** A edição de 2026 no WAGR da prova de Portugal `p` (nome igual), ou null. */
function forcaWagr(p, eventos) {
  const k = chave(p.nome);
  const xs = (eventos || []).filter((e) => e.country === "Portugal" && e.sex === "M" && String(e.startDate).slice(0, 4) === "2026" && e.power > 0 && chave(e.name) === k);
  if (xs.length !== 1) return null; // nenhum, ou dois com o mesmo nome (não se escolhe)
  const e = xs[0];
  return { id: String(e.id), nome: e.name, ano: 2026, data: e.startDate, power: e.power, jogadores: e.playerCount ?? 0 };
}

module.exports = { majorDaProva, forcaWagr, chave, MAJOR };
