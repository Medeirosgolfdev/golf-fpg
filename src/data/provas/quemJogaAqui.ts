/**
 * O que os adversários de um júnior fizeram num campo DO TEE DAS PROVAS — a referência da «Vantagem de
 * Tee» quando o campo tem esse tee (Mariana, 10/12/2026: «tens tantos dados para quê?»).
 *
 * Adversários = os rapazes nascidos nos anos que jogam no escalão dele nas provas (`anosDoEscalao`,
 * provasModel) — nunca os que já mudaram de escalão («estes miúdos que mencionas vão subir de escalão?»).
 * Só voltas REAIS desse tee: nada de passar voltas doutro tee pelo SD («o ano passado ele jogou das
 * vermelhas, podes fazer uma coisa COM SENTIDO E ÚTIL?» — das Vermelhas é outro jogo, com 1 km a menos).
 *
 * Lê o `_players` do campo (o `course-players.json`: as voltas de cada federado no campo, com tee, data e
 * gross) e o nascimento/sexo do `course-player-names.json`. Voltas de 18 buracos com cartão desde `desde`.
 */
import type { Course, CoursePlayerRound } from "../types";
import type { CoursePlayerMeta } from "../../hooks/useCoursePlayerMeta";
import { norm } from "../../utils/format";
import { meanArr } from "../../utils/mathUtils";
import { isNoCardGross } from "../intlCommon";

export interface AdversarioNoTee {
  fed: string;
  nome: string;
  nasc: number;
  /** Gross das voltas desse tee, do melhor para o pior. */
  gross: number[];
}

const chaveTee = (t: string) => norm(t).replace(/[^a-z0-9]+/g, "");

/** Os rapazes/raparigas nascidos em `anos` que jogaram o campo do `tee` de `desde` a `ate` («AAAA-MM-DD»;
 *  sem `ate`, até hoje), com os gross dessas voltas — do melhor (média) para o pior. */
export function adversariosNoTee(
  players: Course["master"]["_players"], meta: CoursePlayerMeta,
  anos: number[], sexo: "M" | "F", desde: string, tee: string, ate?: string,
): AdversarioNoTee[] {
  if (!players) return [];
  const out: AdversarioNoTee[] = [];
  for (const [fed, rs] of Object.entries(players)) {
    const nasc = Number((meta.dob[fed] ?? "").slice(0, 4));
    if (!Array.isArray(rs) || meta.sex[fed] !== sexo || !anos.includes(nasc)) continue;
    const gross = (rs as CoursePlayerRound[])
      .filter(r => r.holes === 18 && !!r.date && r.date >= desde && (ate == null || r.date <= ate) && r.gross != null && !isNoCardGross(r.gross)
        && !!r.tee && chaveTee(r.tee) === chaveTee(tee))
      .map(r => r.gross!)
      .sort((a, b) => a - b);
    if (gross.length) out.push({ fed, nome: meta.names[fed] ?? fed, nasc, gross });
  }
  return out.sort((a, b) => (meanArr(a.gross) ?? 0) - (meanArr(b.gross) ?? 0));
}
