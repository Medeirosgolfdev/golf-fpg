/**
 * scripts/lib/fpg-classif.js — o pedido da classificação da FPG
 * (`classif.aspx/ClassifLST`) e a leitura do lugar, iguais em todos os
 * scrapers (30/11/2026; o corpo do pedido estava copiado em cada um).
 *
 * ⚠ A FPG tem dois tipos de classificação (`classifroundtype`):
 *   "D" — a de UM dia: lugares só dessa volta;
 *   "A" — a AGREGADA: lugares pelo total das voltas jogadas.
 * Numa prova de várias voltas o lugar final é o da "A". Pedir só a "D" da
 * volta 1 gravou o lugar da 1.ª volta como se fosse o final: 219 de 266 provas
 * de várias voltas nos pull-torneios*, 68 de 86 nos jovens_* e o Aquapor —
 * o selo «1.º» do Castro Marim U14 2025 era do Alexander Mawene, 26.º com 227
 * (diagnóstico de 30/11/2026). Medido no mesmo dia: a "A" devolve o mesmo com
 * `round` "", "2" ou "3" — o documentado é "" (doc 04).
 */
"use strict";

const PAGE_SIZE = 150;

/** Corpo do `ClassifLST`. `tipo` "D" (volta `volta`) ou "A" (agregada, `round` ""). */
function corpoClassif(tclub, tcode, { tipo = "D", volta, inicio = 0, tamanho = PAGE_SIZE, ordem = "score_id DESC" } = {}) {
  return {
    Classi: "1",
    tclub: String(tclub), tcode: String(tcode),
    classiforder: "1", classiftype: "I", classifroundtype: tipo,
    scoringtype: "1",
    round: volta != null && volta !== "" ? String(volta) : tipo === "A" ? "" : "1",
    members: "0", playertypes: "0", gender: "0",
    minagemen: "0", maxagemen: "999",
    minageladies: "0", maxageladies: "999",
    minhcp: "-8", maxhcp: "99",
    idfilter: "-1",
    jtStartIndex: String(inicio),
    jtPageSize: String(tamanho),
    jtSorting: ordem,
  };
}

/** A query string que tem de acompanhar o corpo (o servidor quer os dois). */
function queryClassif({ inicio = 0, tamanho = PAGE_SIZE, ordem = "score_id DESC" } = {}) {
  return `jtStartIndex=${inicio}&jtPageSize=${tamanho}&jtSorting=${encodeURIComponent(ordem)}`;
}

/** Não jogou (NS): pelo lugar, pelo gross ou pelo estado 99. */
function isNS(r) {
  return r.classif_pos === "NS" || r.gross_total === "NS" || r.score_status_id === 99;
}

/** O lugar de um registo do `ClassifLST`: número quando o é, senão o texto
 *  da FPG («NS», «DQ», «WD»…). É o `pos` gravado em todos os ficheiros. */
function posDoRegisto(r) {
  if (isNS(r)) return "NS";
  const pos = r.classif_pos;
  return isNaN(Number(pos)) ? pos : Number(pos);
}

/** Idade e sexo que a FPG dá na própria classificação (`player_age`/`player_gender`). */
function idadeSexoDoRegisto(r) {
  return {
    ...(Number.isFinite(Number(r.player_age)) && Number(r.player_age) > 0 ? { age: Number(r.player_age) } : {}),
    ...(r.player_gender === "M" || r.player_gender === "F" ? { sex: r.player_gender } : {}),
  };
}

/** «T4» → 4; «CUT», «NS», «-», vazio → null (o `parsePos` de src/utils/classificacao.ts). */
function parsePos(pos) {
  if (typeof pos === "number") return Number.isFinite(pos) && pos > 0 ? pos : null;
  const m = /^\s*T?\s*(\d+)\s*$/i.exec(String(pos ?? ""));
  return m ? parseInt(m[1], 10) : null;
}

const temCartao = (g) => typeof g === "number" && g > 0 && g < 900;
const voltasComCartao = (p) => (p.roundScores || []).filter((r) => temCartao(r && r.gross)).length;

/**
 * O `pos` gravado numa prova de várias voltas é o lugar FINAL? A mesma regra da
 * interface (`posDaProvaBate`, src/utils/classificacao.ts):
 *  1. entre quem acabou (todas as voltas com cartão e total com cartão), ninguém
 *     com MAIS pancadas à frente (ou no mesmo lugar) de quem fez menos — um empate
 *     no total desfeito pela fonte (countback, play-off) é aceite;
 *  2. ninguém que não acabou à frente de quem acabou (na agregada da FPG fica com
 *     «-» ou depois de todos).
 * Falha quando o `pos` é o da 1.ª volta, e quando a própria FPG só classificou a
 * R1 apesar dos cartões das duas voltas (007/11067, 03/10/2026).
 */
function lugarEhFinal(players) {
  const voltas = (p) => voltasComCartao(p) || 1;
  const max = Math.max(0, ...players.map(voltas));
  const ord = players.filter((p) => voltas(p) === max && temCartao(p.grossTotal))
    .sort((a, b) => a.grossTotal - b.grossTotal);
  let atras = 0;
  for (let i = 0; i < ord.length;) {
    let j = i, min = Infinity, mx = 0;
    while (j < ord.length && ord[j].grossTotal === ord[i].grossTotal) {
      const p = parsePos(ord[j].pos);
      if (p != null) { min = Math.min(min, p); mx = Math.max(mx, p); }
      j++;
    }
    if (mx > 0) { if (min <= atras) return false; atras = mx; }
    i = j;
  }
  const fim = new Set(ord);
  return !players.some((p) => !fim.has(p) && parsePos(p.pos) != null && parsePos(p.pos) <= atras);
}

module.exports = { PAGE_SIZE, corpoClassif, queryClassif, posDoRegisto, idadeSexoDoRegisto, isNS, parsePos, lugarEhFinal };
