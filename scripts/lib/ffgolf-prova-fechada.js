/**
 * scripts/lib/ffgolf-prova-fechada.js — que provas FFG (GolfGenius) já não se relêem.
 *
 * Porquê (26/12/2026): a rotina diária relia com --force TODAS as provas do ano. Na noite
 * de 24/12/2026 o GolfGenius respondeu sem cartões e ~1000 jogadores de provas acabadas há
 * meses ficaram sem buraco a buraco. Mariana: «as provas fechadas não deviam voltar a ser
 * scrapeadas». Usam-no as duas rotas (scrape-ffgolf-gg-fetch.js e scrape-ffgolf.js).
 */
"use strict";
const fs = require("fs");

/** Dias depois da última volta em que ainda se aceitam correcções do organizador. */
const DIAS_MARGEM = 3;

/** Último dia conhecido da prova (voltas e draws, que incluem o match play). null = sem datas. */
function ultimoDia(d) {
  const dias = [d?.dateEnd, d?.dateStart, ...(d?.draws || []).map((r) => r && r.dateIso)].filter(Boolean).sort();
  return dias.length ? dias[dias.length - 1] : null;
}

/** true = tem jogadores e acabou há mais de DIAS_MARGEM dias. Sem datas não se sabe → false. */
function provaFechada(d, hoje = new Date()) {
  if (!d || !(d.players || []).length) return false;
  const fim = ultimoDia(d);
  if (!fim) return false;
  return Date.parse(`${fim}T00:00:00Z`) + (DIAS_MARGEM + 1) * 86400000 <= hoje.getTime();
}

/** O mesmo, a partir do ficheiro. Ficheiro ausente ou ilegível → false (volta a ler-se). */
function ficheiroFechado(file, hoje) {
  if (!fs.existsSync(file)) return false;
  try { return provaFechada(JSON.parse(fs.readFileSync(file, "utf8")), hoje); } catch { return false; }
}

/** Jogadores com pelo menos um cartão buraco a buraco. */
const contarCartoes = (d) =>
  (d?.players || []).filter((p) => (p.rounds || []).some((r) => (r.scores || []).some((s) => s > 0))).length;

module.exports = { DIAS_MARGEM, ultimoDia, provaFechada, ficheiroFechado, contarCartoes };
