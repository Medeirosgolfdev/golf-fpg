/**
 * src/ui/campoDaProva.ts — o campo da prova aberta, para as tabelas do torneio
 * mostrarem a distância do tee de cada jogador (20/12/2026, Mariana: «quero que
 * apareça aqui as distâncias» → «no draw e no resumo também… sempre»).
 *
 * Quem o descobre é o TournamentDetail — o mesmo `useCampoTabs` da aba «⛳ O campo»
 * (lista de campos, sede, histórico USKids, cartão da prova) — e dá-o por contexto a
 * tudo o que desenha: Inscrições, Draw, voltas e Resumo. Um só sítio para os metros.
 */
import { createContext, useCallback, useContext } from "react";
import type { Course, Tee } from "../data/types";
import { norm } from "../utils/format";

export interface CampoDaProva {
  course: Course;
  /** O tee único da divisão (USKids: as jardas do escalão; a sede de uma prova): os
   *  metros são os dele, seja qual for o tee escrito na linha. null = o tee de cada
   *  jogador, pelo nome. */
  tee: Tee | null;
  /** Buracos de cada volta, quando se sabem (9 → só com o buraco de saída). */
  buracos: number | null;
}

export const CampoDaProvaCtx = createContext<CampoDaProva | null>(null);

/** O tee do campo com este nome, no sexo pedido (sem esse sexo, o que houver) — de onde
 *  saem os metros, o CR e o Slope de um tee da prova. */
export function teeDoCampo(course: Course | null | undefined, tee: string | null | undefined, sexo?: "M" | "F" | null): Tee | undefined {
  if (!course || !tee) return undefined;
  const doNome = course.master.tees.filter((x) => norm(x.teeName) === norm(tee));
  return doNome.find((y) => y.sex === sexo) ?? doNome[0];
}

/** Metros de um tee para os buracos jogados: 18 (ou sem se saber) → o total; 9 num campo
 *  de 18 → a 1.ª volta (a sair do 1) ou a 2.ª (a sair do 10); 9 sem se saber o buraco de
 *  saída → nada (não se adivinha qual das voltas). */
export function metrosDoTee(tee: Tee | null | undefined, buracos?: number | null, inicio?: number | null): number | null {
  if (!tee) return null;
  const d = tee.distances;
  if (buracos === 9 && (d.holesCount ?? 18) > 9) {
    if (inicio === 10) return d.back9 || null;
    if (inicio === 1) return d.front9 || null;
    return null;
  }
  return d.total || null;
}

/** O nome do tee da divisão para o quadradinho da cor — só quando é um tee a sério do
 *  campo (o montado das jardas USKids sem tee correspondente não tem cor). */
export function corDoTeeDaDivisao(c: CampoDaProva | null): string | undefined {
  const t = c?.tee;
  return t && !t.teeId.startsWith("synth-") ? t.teeName : undefined;
}

/** Metros do tee de um jogador no campo da prova aberta (null = não se sabe). */
export type MetrosDoTee = (teeName: string | null | undefined, sexo?: string | null, buracos?: number | null, inicio?: number | null) => number | null;

export function useMetrosDoTee(): MetrosDoTee {
  const c = useContext(CampoDaProvaCtx);
  return useCallback<MetrosDoTee>((teeName, sexo, buracos, inicio) => {
    if (!c) return null;
    // O tee da divisão já é o dos buracos que o escalão joga.
    if (c.tee) return c.tee.distances.total || null;
    const sx = sexo === "M" || sexo === "F" ? sexo : null;
    return metrosDoTee(teeDoCampo(c.course, teeName, sx), buracos ?? c.buracos, inicio);
  }, [c]);
}

/** CR, Slope e par de um tee da prova (o que a linha de informação das tabelas mostra). */
export interface RatingDaProva { tee: string | null; cr: number; slope: number; par: number | null; estimado?: string }

/** O rating dos tees jogados na prova aberta (20/12/2026, Mariana: «onde estão o CR e o
 *  Slope do campo? … a USKids não partilhou ainda, por isso mesmo os do campo»): o tee da
 *  divisão, ou os tees que aparecem nas linhas (nome + sexo), sem repetir. Só com CR e
 *  Slope; um tee sem rating fica de fora. Voltas de 9 sem tee da divisão → nada (cada
 *  jogador pode ter saído de um nove diferente). */
export function ratingsDaProva(c: CampoDaProva | null, tees: { teeName?: string | null; sexo?: string | null }[]): RatingDaProva[] {
  if (!c) return [];
  const doTee = (t: Tee | null | undefined, nome: string | null): RatingDaProva | null => {
    const r = t?.ratings?.holes18;
    if (!r || r.courseRating == null || r.slopeRating == null) return null;
    return { tee: nome, cr: r.courseRating, slope: r.slopeRating, par: r.par ?? null, ...(r.estimado ? { estimado: r.estimado } : {}) };
  };
  if (c.tee) {
    const r = doTee(c.tee, corDoTeeDaDivisao(c) ?? null);
    return r ? [r] : [];
  }
  if (c.buracos === 9) return [];
  const vistos = new Map<string, RatingDaProva>();
  for (const { teeName, sexo } of tees) {
    if (!teeName) continue;
    const sx = sexo === "M" || sexo === "F" ? sexo : null;
    // Sem o sexo, um tee com ratings diferentes para M e F não se adivinha (fica de fora).
    if (!sx) {
      const doNome = c.course.master.tees.filter((x) => norm(x.teeName) === norm(teeName));
      if (new Set(doNome.map((x) => `${x.ratings?.holes18?.courseRating}|${x.ratings?.holes18?.slopeRating}`)).size > 1) continue;
    }
    const r = doTee(teeDoCampo(c.course, teeName, sx), teeName);
    if (!r) continue;
    const k = `${norm(teeName)}|${r.cr}|${r.slope}`;
    if (!vistos.has(k)) vistos.set(k, r);
  }
  return [...vistos.values()];
}
