/**
 * Filtro «Ano» do CircuitShell, numa função só (03/12/2026).
 *
 * - `fYear` "all" → todos os anos; com `esconderFuturos` (config `hideFutureYears`),
 *   menos os anos depois do actual — esses só aparecem escolhendo-os no filtro
 *   (Mariana, /FPG: «as provas de 2027… coloca-as só visíveis quando selecionar o
 *   ano de 2027»). Entradas sem ano passam sempre.
 * - `fYear` "__old__" → os anos antes do `oldCutoff` (o agrupador «<ANO»).
 * - `fYear` "AAAA" → só esse ano.
 */
export function passaFiltroAno(
  year: number | null | undefined,
  fYear: string,
  oldCutoff: number | null,
  esconderFuturos: boolean,
  anoActual: number,
): boolean {
  if (fYear === "all") return !(esconderFuturos && year != null && year > anoActual);
  if (fYear === "__old__") return year != null && oldCutoff != null && year < oldCutoff;
  return String(year) === fYear;
}
