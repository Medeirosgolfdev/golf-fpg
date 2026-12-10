/**
 * src/data/drive/driveUrl.ts — o URL da série Drive da /FPG (`/FPG/drive`; até
 * 10/12/2026 a página /drive) é a ÚNICA fonte de verdade (decisão A, 22/10/2026).
 *
 *  - O torneio (e o escalão) aberto vive no caminho `/FPG/drive/torneio/{ccode}-{tcode}`,
 *    como na /FPG: `resolveDriveTkey` dá a entrada/divisão do CircuitShell. Não há
 *    estado do torneio na página; clicar na sidebar navega.
 *  - Os filtros vivem na query (`series`, `manuel`, `region`, `esc`, `year`; a aba
 *    do torneio em `tab`). Nenhum se perde ao montar: só uma acção do utilizador
 *    os muda. Os do antigo Ranking Sub-12 (`nav`, `s12*`; saiu a 10/12/2026) ignoram-se.
 *  - O `?t={id da entrada}` antigo redirecciona para o caminho (`legacyDriveT`).
 *  - Torneios com várias voltas ficam com o tcode da FPG (sem `…_R1`).
 * Sem React.
 */
import type { Tournament } from "../fpgTypes";
import type { CircuitDivision, CircuitEntry } from "../../ui/circuit/types";
import { parseTournKey } from "../../utils/format";
import { isManuelByName } from "../../constants/manuel";
import type { DriveSeries } from "./driveSource";

export type DriveSeriesFilter = DriveSeries | "all";

export interface DriveUrlState {
  series: DriveSeriesFilter;
  manuel: boolean;
  region: string | null;
  esc: string[];
  year: string | null;
}

export const DRIVE_URL_DEFAULTS: DriveUrlState = {
  series: "tour", manuel: false, region: null, esc: [], year: null,
};

const SERIES = ["tour", "challenge", "aquapor"] as const;
const isSeries = (v: string | null): v is DriveSeries => !!v && (SERIES as readonly string[]).includes(v);

/** Estado da página lido da query. */
export function parseDriveQuery(sp: URLSearchParams): DriveUrlState {
  const g = (k: string) => sp.get(k);
  const series = g("series");
  return {
    series: series === "all" || isSeries(series) ? series : "tour",
    manuel: g("manuel") === "1",
    region: g("region") || null,
    esc: (g("esc") || "").split(",").map(s => s.trim()).filter(Boolean),
    year: /^\d{4}$/.test(g("year") || "") ? g("year") : null,
  };
}

/** Query com os valores que não são os por omissão. Mantém a aba do torneio (`tab`). */
export function driveQueryString(st: DriveUrlState, tab?: string | null): string {
  const sp = new URLSearchParams();
  const d = DRIVE_URL_DEFAULTS;
  if (st.series !== d.series) sp.set("series", st.series);
  if (st.manuel) sp.set("manuel", "1");
  if (st.region) sp.set("region", st.region);
  if (st.esc.length) sp.set("esc", st.esc.join(","));
  if (st.year) sp.set("year", st.year);
  if (tab) sp.set("tab", tab);
  const s = sp.toString();
  return s ? "?" + s : "";
}

const tcodeParts = (tc: unknown) => String(tc ?? "").replace(/_R\d+$|_Total$/, "").split("+");

/** O torneio (ccode/tcode, ou o provisório que lhe foi fundido) é o do tkey? */
export function driveTournamentMatches(t: Pick<Tournament, "ccode" | "tcode"> & { _mergedFrom?: string; _mergedKeys?: string[] } | undefined | null, tkey: string | null | undefined): boolean {
  const p = parseTournKey(tkey);
  if (!p || !t) return false;
  // `…_R1`/`…_Total` (links antigos) abrem o torneio.
  const tc = tcodeParts(p.tcode)[0];
  if (String(t.ccode) === p.ccode && tcodeParts(t.tcode).includes(tc)) return true;
  const k = `${p.ccode}-${p.tcode}`;
  return t._mergedFrom === k || !!t._mergedKeys?.includes(k);
}

/** Deep-link → (entrada, escalão) do CircuitShell. */
export function resolveDriveTkey(entries: CircuitEntry[], tkey: string | null | undefined): { id?: string; divKey?: string } {
  if (!parseTournKey(tkey)) return {};
  for (const e of entries) {
    const d = (e.divisions ?? []).find(dv => driveTournamentMatches(dv.results, tkey));
    if (d) return { id: e.id, divKey: d.key };
  }
  return {};
}

/** O `ccode-tcode` canónico de uma divisão (o 1.º tcode, sem sufixo de volta). */
export function driveDivTkey(d: CircuitDivision | undefined): string | null {
  const t = d?.results;
  if (!t?.ccode || !t.tcode) return null;
  return `${t.ccode}-${tcodeParts(t.tcode)[0]}`;
}

/** Divisão que representa a entrada no URL: a do Manuel, senão a primeira
 *  (a mesma que o CircuitShell abre por omissão). */
export function driveRepDivision(e: CircuitEntry): CircuitDivision | undefined {
  const ds = e.divisions ?? [];
  return ds.find(d => d.hasManuel) ?? ds[0];
}

/** `?t={id}` antigo → o tkey da entrada com esse id (procurado em TODAS as
 *  entradas, sem filtros). */
export function legacyDriveT(allEntries: CircuitEntry[], t: string | null | undefined): string | null {
  if (!t) return null;
  const e = allEntries.find(x => x.id === t);
  return e ? driveDivTkey(driveRepDivision(e)) : null;
}

/** Filtros que tornam visível o torneio de um deep-link: a série e o ano dele,
 *  sem zona/escalão/★Manuel que o escondam. `null` = já está visível ou não existe. */
export function driveFiltersForTkey(
  src: Tournament[], tkey: string | null | undefined, st: DriveUrlState, visible: boolean,
): Partial<DriveUrlState> | null {
  if (visible) return null;
  const t = src.find(x => driveTournamentMatches(x as Tournament & { _mergedFrom?: string }, tkey));
  if (!t) return null;
  const patch: Partial<DriveUrlState> = {};
  const series = (t.series || "tour") as DriveSeries;
  if (st.series !== "all" && st.series !== series) patch.series = series;
  const y = (t.date || "").slice(0, 4);
  if (y && st.year !== y) patch.year = y;
  if (st.region && t.region !== st.region) patch.region = null;
  if (st.esc.length) patch.esc = [];
  if (st.manuel && !(t.players || []).some(pl => isManuelByName(pl.name))) patch.manuel = false;
  return Object.keys(patch).length ? patch : null;
}
