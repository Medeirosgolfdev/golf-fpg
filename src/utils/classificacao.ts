/**
 * src/utils/classificacao.ts — as regras de classificar jogadores, num só sítio
 * (10/11/2026). Antes cada página fazia a sua conta e os mesmos erros voltavam:
 * quem jogou MENOS voltas somava menos e ficava em 1.º (Top 10, AQUAPOR, «T5»
 * da Previsão, Rivais, evolução BJGT), as voltas «sem cartão» (≥ 900) contavam,
 * os empatados ficavam 3.º e 4.º, e «T4»/«CUT» lidos com `Number()` davam NaN.
 *
 * Usar SEMPRE estas funções quando se ordena ou numera uma classificação.
 */
import { isNoCardGross } from "../data/intlCommon";
import { medal } from "./format";

type VoltaLike = number | null | undefined | { gross?: number | null };

const grossDe = (v: VoltaLike): number | null | undefined => (typeof v === "object" && v !== null ? v.gross : v);

/** Há cartão: gross > 0 e abaixo do sentinela «sem cartão» (≥ 900: 997/998/999). */
export function temCartao(gross: number | null | undefined): gross is number {
  return typeof gross === "number" && gross > 0 && !isNoCardGross(gross);
}

/** Quantas voltas com cartão — aceita números (`[74, 998, null]`) ou voltas com `gross`. */
export function voltasComCartao(voltas: readonly VoltaLike[] | null | undefined): number {
  return (voltas ?? []).filter((v) => temCartao(grossDe(v))).length;
}

/** Lugar de uma fonte: 4, "4", "T4" → 4; "CUT", "WD", "DQ", "", null → null. */
export function parsePos(pos: unknown): number | null {
  if (typeof pos === "number") return Number.isFinite(pos) && pos > 0 ? pos : null;
  const m = /^\s*T?\s*(\d+)\s*$/i.exec(String(pos ?? ""));
  return m ? parseInt(m[1], 10) : null;
}

/** Os lugares que aparecem mais de uma vez numa lista (os empatados). */
export function lugaresEmpatados(posicoes: readonly (number | null | undefined)[]): Set<number> {
  const vistos = new Set<number>(), empatados = new Set<number>();
  for (const p of posicoes) {
    if (p == null) continue;
    if (vistos.has(p)) empatados.add(p); else vistos.add(p);
  }
  return empatados;
}

/** O lugar como no livescoring (21/12/2026, Mariana: «os empatados devem estar todos com a mesma
 *  posição»): empatados TODOS com «T17»; sozinho, a medalha (1.º–3.º) ou o número. */
export function rotuloLugar(pos: number, empatados: ReadonlySet<number>): string {
  return empatados.has(pos) ? `T${pos}` : (medal(pos) ?? String(pos));
}

/** Lugares com empates sobre uma lista JÁ ordenada: 1, 2, 2, 4… */
export function posicoesComEmpates<T>(ordenados: readonly T[], valor: (x: T) => number): Map<T, number> {
  const out = new Map<T, number>();
  let pos = 1;
  ordenados.forEach((x, i) => {
    if (i > 0 && valor(x) !== valor(ordenados[i - 1])) pos = i + 1;
    out.set(x, pos);
  });
  return out;
}

/**
 * Classificação por total, SÓ entre quem tem todas as voltas da prova (o máximo
 * de voltas com cartão no grupo) e um total válido. Quem jogou menos voltas, ou
 * ficou sem cartão, não entra (fica sem lugar). Devolve os classificados por
 * ordem e o lugar de cada um, com empates.
 */
export function classificarPorTotal<T>(
  itens: readonly T[],
  voltas: (x: T) => number,
  total: (x: T) => number | null | undefined,
): { ordenados: T[]; pos: Map<T, number>; voltasDaProva: number } {
  const voltasDaProva = Math.max(0, ...itens.map(voltas));
  const ordenados = itens
    .filter((x) => voltas(x) === voltasDaProva && temCartao(total(x) ?? null))
    .sort((a, b) => (total(a) as number) - (total(b) as number));
  return { ordenados, pos: posicoesComEmpates(ordenados, (x) => total(x) as number), voltasDaProva };
}

/**
 * O `pos` da fonte é o lugar FINAL? Duas condições (30/11/2026):
 *  1. entre quem acabou (`ordenados`, por total — `classificarPorTotal`), ninguém
 *     com MAIS pancadas à frente (ou no mesmo lugar) de quem fez menos; um empate
 *     no total que a fonte desfez (countback, play-off: 1.º e 2.º com 138) é aceite;
 *  2. quem NÃO acabou não tem lugar à frente de quem acabou — na classificação
 *     agregada da FPG fica com «-» ou depois de todos.
 * O lugar da 1.ª volta gravado como final falha uma delas: no 2.º Vilamoura
 * Series 2025 a ordem de quem acabou coincidia com a da R1, mas o Dinis Silva
 * Rebelo, que só jogou a R1, tinha o lugar 1.
 */
export function posDaFonteBate<T>(
  itens: readonly T[],
  ordenados: readonly T[],
  total: (x: T) => number | null | undefined,
  posFonte: (x: T) => number | null,
): boolean {
  let atras = 0; // o maior lugar da fonte entre os totais já vistos (mais baixos)
  for (let i = 0; i < ordenados.length;) {
    let j = i;
    let min = Infinity, max = 0;
    while (j < ordenados.length && total(ordenados[j]) === total(ordenados[i])) {
      const p = posFonte(ordenados[j]);
      if (p != null) { min = Math.min(min, p); max = Math.max(max, p); }
      j++;
    }
    if (max > 0) {
      if (min <= atras) return false;
      atras = max;
    }
    i = j;
  }
  const acabaram = new Set(ordenados);
  return !itens.some((x) => {
    if (acabaram.has(x)) return false;
    const p = posFonte(x);
    return p != null && p <= atras;
  });
}

/**
 * Os lugares de uma classificação com o `pos` da fonte posto à prova
 * (30/11/2026). O lugar da fonte (`posFonte`, já lido com `parsePos`) só se
 * aceita quando é o lugar final (`posDaFonteBate`); aí vale para todos os que o
 * trazem (também quem falhou o cut) e quem não o traz fica com o lugar pelo
 * total. Quando não é, o lugar sai SÓ do total (`classificarPorTotal`) e quem
 * não acabou fica sem lugar. `daFonte` diz se os lugares são os da fonte.
 *
 * ⚠ Só para os dados da FPG (provas de várias voltas gravadas com o lugar da
 * 1.ª volta — o Alexander Mawene, 26.º com 227, tinha o selo de 1.º no Castro
 * Marim U14 2025). Nas outras fontes o lugar oficial manda mesmo sem seguir o
 * total de pancadas (match play depois da qualificação, várias categorias na
 * mesma tabela, Stableford, listas parciais do EGR/WAGR): ver `editionPlaces`.
 */
export function lugaresDaClassificacao<T>(
  itens: readonly T[],
  voltas: (x: T) => number,
  total: (x: T) => number | null | undefined,
  posFonte: (x: T) => number | null,
): { pos: Map<T, number>; daFonte: boolean } {
  const { ordenados, pos: porTotal } = classificarPorTotal(itens, voltas, total);
  if (!posDaFonteBate(itens, ordenados, total, posFonte)) return { pos: porTotal, daFonte: false };
  const pos = new Map<T, number>();
  let daFonte = false;
  for (const x of itens) {
    const f = posFonte(x);
    if (f != null) daFonte = true;
    const lugar = f ?? porTotal.get(x) ?? null;
    if (lugar != null) pos.set(x, lugar);
  }
  return { pos, daFonte };
}

/** A fonte deixou-o sem lugar de propósito: texto que não é um lugar («-» fora de
 *  concurso, «DQ», «WD», «NS»…). Vazio/null não conta — é só «sem lugar dado». */
export function semLugarDaFonte(pos: unknown): boolean {
  return typeof pos === "string" && pos.trim() !== "" && parsePos(pos) == null;
}

type JogadorFpg = { pos?: unknown; grossTotal?: number | string | null; roundScores?: readonly VoltaLike[] | null };
const voltasFpg = (p: JogadorFpg) => voltasComCartao(p.roundScores) || 1;
const totalFpg = (p: JogadorFpg) => (typeof p.grossTotal === "number" && temCartao(p.grossTotal) ? p.grossTotal : null);

/** O `pos` gravado de uma prova FPG/Kids 2 (`pos`, `grossTotal`, `roundScores`) é
 *  o lugar final (`posDaFonteBate`)? Voltas = as que têm cartão (pelo menos uma
 *  — quem não tem cartões gravados conta como uma volta). */
export function posDaProvaBate<T extends JogadorFpg>(players: readonly T[]): boolean {
  const { ordenados } = classificarPorTotal(players, voltasFpg, totalFpg);
  return posDaFonteBate(players, ordenados, totalFpg, (p) => parsePos(p.pos));
}

/** `lugaresDaClassificacao` dos jogadores de uma prova FPG/Kids 2. Quem a fonte
 *  deixou sem lugar («-», «DQ»…) fica sem lugar e não conta para os outros. */
export function lugaresDosJogadores<T extends JogadorFpg>(players: readonly T[]): Map<T, number> {
  const concorrem = players.filter((p) => !semLugarDaFonte(p.pos));
  return lugaresDaClassificacao(concorrem, voltasFpg, totalFpg, (p) => parsePos(p.pos)).pos;
}
