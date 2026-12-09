/**
 * src/data/circuitoDaProva.ts — a que circuito de FORA da FPG pertence uma prova da /FPG:
 * Global Junior Golf (GJG) ou Portugal Junior Tour (PJT). É o filtro «Circuito» da barra
 * da /FPG (Mariana, 09/12/2026: «cria um filtro GJG e PJT… para conseguir ver apenas
 * essas provas ou não as ver»).
 *
 * Primeiro a marca `circuito` da entrada em destaque (`featuredTournaments.ts` — as
 * provas com tcode provisório, e o `tcodeReal` quando a FPG as abrir); depois o nome,
 * para as edições que a FPG já publicou com o código dela («GJG Junior TRophy 2026 -
 * Portugal», 177/11238; «GjG OoM Junior Open 2026», 152/10522). As provas do PJT
 * chamam-se todas «… International Junior Classic»; os Championships e a Grand Final
 * só entram pela marca.
 */
import { FEATURED_TOURNAMENTS } from "./featuredTournaments";

export type CircuitoDeFora = "GJG" | "PJT";

const PELO_CODIGO = new Map<string, CircuitoDeFora>(
  FEATURED_TOURNAMENTS.flatMap((f) => (f.circuito
    ? [[`${f.ccode}-${f.tcode}`, f.circuito], ...(f.tcodeReal ? [[`${f.ccode}-${f.tcodeReal}`, f.circuito]] : [])] as [string, CircuitoDeFora][]
    : [])),
);

const GJG_NOME = /\bGJG\b|global\s*junior\s*golf/i;
const PJT_NOME = /\bInternational Junior Classic\b|Portugal Junior Tour/i;

/** O circuito de fora da prova, ou null se é só da FPG. `tcode` «A+B» (vários dias)
 *  conta por qualquer um dos dois. */
export function circuitoDaProva(t: { ccode?: string | null; tcode?: string | number | null; name?: string | null }): CircuitoDeFora | null {
  for (const tc of String(t.tcode ?? "").split("+")) {
    const c = PELO_CODIGO.get(`${t.ccode ?? ""}-${tc}`);
    if (c) return c;
  }
  const nome = t.name ?? "";
  if (GJG_NOME.test(nome)) return "GJG";
  if (PJT_NOME.test(nome)) return "PJT";
  return null;
}

/** As escolhas do filtro, pela ordem do interruptor da barra. `""` = todas as provas. */
export const FILTRO_CIRCUITO = [
  { key: "", label: "Todas", title: "Todas as provas (com e sem GJG/PJT)" },
  { key: "gjg", label: "GJG", title: "Só as provas da Global Junior Golf" },
  { key: "pjt", label: "PJT", title: "Só as provas do Portugal Junior Tour" },
  { key: "gjg-pjt", label: "GJG+PJT", title: "Só as provas da Global Junior Golf e do Portugal Junior Tour" },
  { key: "sem", label: "Sem GJG/PJT", title: "Sem as provas da Global Junior Golf nem do Portugal Junior Tour" },
] as const;

export type FiltroCircuito = (typeof FILTRO_CIRCUITO)[number]["key"];

/** A prova passa no filtro? */
export function passaFiltroCircuito(filtro: string, circuito: CircuitoDeFora | null): boolean {
  switch (filtro) {
    case "gjg": return circuito === "GJG";
    case "pjt": return circuito === "PJT";
    case "gjg-pjt": return circuito != null;
    case "sem": return circuito == null;
    default: return true;
  }
}
