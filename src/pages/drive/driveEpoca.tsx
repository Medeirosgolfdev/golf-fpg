/**
 * src/pages/drive/driveEpoca.tsx — a aba «Época» de cada torneio do Drive: a grelha
 * jogador × etapa da época (série, zona e ano do torneio aberto) — `DriveSeason`.
 * Entra no CircuitShell pelo `seasonRender` do CircuitConfig.
 *
 * Os pontos são SEMPRE os do campo todo do torneio original (`buildSub12Data`,
 * regra em `constants/drivePoints.ts`), nunca os das cópias da «Classificação» por
 * escalão. Até 10/12/2026 isto era a capacidade `ranking` do shell, com a vista
 * «🏅 Ranking por pontos» (Tabela · Ranking · Evolução); a Mariana tirou-a ao
 * passar o Drive para a /FPG («deixa de ser relevante, pode desaparecer»).
 */
import type { Tournament } from "../../data/fpgTypes";
import type { CircuitEntry } from "../../ui/circuit/types";
import { buildSub12Data, escMatches, filterBySub12Series } from "../../data/drive/driveSub12";
import { inferDriveRegion, type DriveSeries } from "../../data/drive/driveSource";
import { isNacionalFinal, nomeDaSerieDrive } from "../../constants/drivePoints";
import { escalaoCanon } from "../../data/model/escalao";
import type { TemporalEscLookup } from "../../data/fpgUtils";
import { ESCALOES_DRIVE } from "../../constants/escaloes";
import { todayIso } from "../../utils/format";
import type { PlayersDB } from "../../ui/tournamentPrimitives";
import type { EscLookup, Sub12Row } from "../../ui/driveTypes";
import { regionLabel } from "../../data/drive/driveRegions";
import DriveSeason from "./DriveSeason";
import type { DriveCalEntry } from "../../data/drive/driveCalendar";

/** Nome curto de cada série (separadores da barra). O Circuito Portugal Golf é o
 *  antigo AQUAPOR — a FPG mudou-lhe o nome em 2027; a chave continua `aquapor`. */
export const SERIE_LABELS: Record<DriveSeries, string> = { tour: "Tour", challenge: "Challenge", aquapor: "Circuito Portugal Golf" };


/** O `ccode|tcode|data` de um torneio (sem sufixo de volta). */
const tkeyOf = (t: { ccode?: string | null; tcode?: string | null; date?: string | null }) =>
  `${t.ccode}|${String(t.tcode ?? "").replace(/_R\d+$|_Total$/, "")}|${t.date}`;

/** Os torneios ORIGINAIS (lista expandida: só a volta única ou o Resumo) dos
 *  torneios das entradas — os pontos contam com o campo todo. */
export function etapasOriginais(entries: CircuitEntry[], expanded: Tournament[]): Tournament[] {
  const keys = new Set<string>();
  for (const e of entries) for (const d of e.divisions ?? []) if (d.results) keys.add(tkeyOf(d.results));
  return expanded.filter(t => (!t._roundLabel || t._roundLabel === "Resumo") && keys.has(tkeyOf(t)));
}

/** O escalão da «Época»: o da divisão aberta quando é um «Sub N» (também nos
 *  quadros do Circuito Portugal Golf, «Sub 14 Masculino»), senão todos. */
export function seasonEscalao(division: string | null | undefined): string {
  const c = escalaoCanon((division ?? "").replace(/\s+(masculino|feminino)\s*$/i, ""), "fpg");
  return c && ESCALOES_DRIVE.includes(c) ? c : "all";
}

export interface DriveSeasonDeps {
  expanded: Tournament[];
  pdb: PlayersDB;
  escLookup: EscLookup;
  temporal: TemporalEscLookup;
  fedBirthdates: Map<string, string>;
  /** Sexo por federado (base de federados): o lugar no circuito conta-se dentro do sexo. */
  fedGenders: Map<string, string>;
  /** Os escalões da barra «Classificação» (a «Época» filtra por eles). */
  classEsc: string[];
  /** O calendário da série num ano (a «Época» mostra as etapas por jogar). */
  calendar: (series: DriveSeries, year: string) => DriveCalEntry[];
}

/** O `seasonRender` do Drive: a grelha jogador × etapa da época; no Circuito
 *  Portugal Golf (e no AQUAPOR) rapazes e raparigas à parte, como o ranking oficial. */
export function driveSeasonRender(d: DriveSeasonDeps) {
  return (ctx0: { entries: CircuitEntry[]; division?: string | null }) => {
    const s = (ctx0.entries[0]?.divisions?.[0]?.results?.series || "tour") as DriveSeries;
    const aq = s === "aquapor";
    // A Final Nacional (Jamor) é de todas as zonas: não entra na época de uma
    // zona (trazia jogadores de outras regiões). A «Final Nacional … Açores» é
    // a final regional dos Açores — tem a zona no nome e fica.
    const entries = aq ? ctx0.entries : ctx0.entries.filter(e => !(isNacionalFinal(e.name) && !inferDriveRegion(e.name)));
    const rowsOf = (esc: string): Sub12Row[] => filterBySub12Series(
      buildSub12Data(etapasOriginais(entries, d.expanded), d.pdb, d.escLookup, d.temporal, d.fedBirthdates, esc, d.fedGenders), s);
    const all = rowsOf("all");
    const esc = d.classEsc.length ? null : seasonEscalao(ctx0.division);
    const rows = d.classEsc.length ? all.filter(r => d.classEsc.some(e => escMatches(r.esc ?? "", e)))
      : esc === "all" ? all : rowsOf(esc!);
    const year = entries[0]?.dateStart?.slice(0, 4);
    // As etapas por jogar: as da mesma zona (o Drive tem uma época por zona).
    const zona = entries[0]?.liga || "nacional";
    const upcoming = year ? d.calendar(s, year)
      .filter(c => (c.endDate || c.date) >= todayIso() && (aq || (c.region === zona && !(isNacionalFinal(c.name) && !inferDriveRegion(c.name))))) : [];
    const zonaLabel = aq || zona === "nacional" ? "" : ` ${regionLabel(zona)}`;
    // O sexo da tabela segue a divisão aberta: ao passar de «Masculino» para
    // «Senhoras» a grelha ficava nos homens (o estado do componente guardava o
    // sexo com que abriu). A `key` remonta-o quando a divisão muda de sexo (10/11/2026).
    const sexoDaDivisao = /senhora|femin/i.test(ctx0.division ?? "") ? "F" : "M";
    return <DriveSeason key={`${s}-${sexoDaDivisao}`} title={`${nomeDaSerieDrive(s, year)}${zonaLabel} ${year ?? ""}`.trim()} bySex={aq}
      pointsNote={aq ? "Pontos do ranking oficial (lugar dentro do sexo; empates partilham os pontos)"
        : "Pontos do Drive: as 4 melhores da fase regular + a Final regional ×1,5"}
      // Os eventos do calendário: «Circuito AQUAPOR (2026)» até 2026, o destaque do
      // Circuito Portugal Golf desde 2027 (src/data/calendarEvents.ts).
      calId={aq ? (year && year < "2027" ? "fpg_aquapor" : "dest_cpg") : undefined}
      rows={rows} allRows={all} entries={entries} pdb={d.pdb} upcoming={upcoming}
      fedBirthdates={d.fedBirthdates} initialSex={sexoDaDivisao}
      escLabel={esc ? (esc === "all" ? "Todos os escalões" : esc) : d.classEsc.join(" · ")} />;
  };
}
