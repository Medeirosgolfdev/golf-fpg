import { describe, it, expect, beforeAll } from "vitest";
import type { ReactElement } from "react";
import { useRealDataFetch } from "../../../data/drive/__tests__/realDataFetch";
import { loadDriveAdmissions, loadDriveData } from "../../../data/drive/driveLoader";
import { attachDriveAdmissions, buildDriveSource, filterDriveSource } from "../../../data/drive/driveSource";
import { buildDriveEntries } from "../../../data/drive/driveCircuitData";
import { buildSub12Data, filterBySub12Series } from "../../../data/drive/driveSub12";
import { buildEscLookup } from "../../../utils/playerUtils";
import { buildTemporalEscLookup } from "../../../data/fpgUtils";
import { driveSeasonRender, etapasOriginais, seasonEscalao } from "../driveEpoca";
import type { Tournament } from "../../../data/fpgTypes";
import type { PlayersDB } from "../../../ui/tournamentPrimitives";
import type { Sub12Row } from "../../../ui/driveTypes";

/** A «Época» do Drive (o `seasonRender` do shell): a grelha jogador × etapa, com os
 *  pontos de sempre (o campo todo do torneio original). */
let src: Tournament[] = [];
let expanded: Tournament[] = [];
let pdb: PlayersDB = {};
beforeAll(async () => {
  useRealDataFetch();
  const d = await loadDriveData();
  const { idx } = await loadDriveAdmissions();
  attachDriveAdmissions(d.raw, idx);
  src = buildDriveSource(d.raw, idx);
  expanded = d.tournaments;
  pdb = d.players;
}, 120000);

const deps = (classEsc: string[] = []) => ({
  expanded, pdb, escLookup: buildEscLookup(pdb, expanded), temporal: buildTemporalEscLookup(expanded),
  fedBirthdates: new Map<string, string>(), fedGenders: new Map<string, string>(), classEsc, calendar: () => [],
});
type Props = { rows: Sub12Row[]; allRows: Sub12Row[]; title: string; bySex: boolean; calId?: string };
const propsOf = (n: unknown) => (n as ReactElement<Props>).props;

describe("«Época» do Drive", () => {
  it("só os torneios originais (volta única ou Resumo) das entradas", () => {
    const ents = buildDriveEntries(filterDriveSource(src, { series: "tour", year: "2026", region: "madeira" }));
    const ts = etapasOriginais(ents, expanded);
    expect(ts.length).toBe(4);
    expect(ts.every(t => t.region === "madeira" && (!t._roundLabel || t._roundLabel === "Resumo"))).toBe(true);
  });
  it("o escalão é o da divisão aberta quando é Sub N (também os quadros do Circuito Portugal Golf)", () => {
    expect(seasonEscalao("Sub 14")).toBe("Sub 14");
    expect(seasonEscalao("Sub 14 Masculino")).toBe("Sub 14");
    expect(seasonEscalao("—")).toBe("all");
    expect(seasonEscalao("Masculino")).toBe("all");
  });
  it("Tour 2026 Sub 12: os mesmos jogadores e pontos de sempre", () => {
    const d = deps();
    const ents = buildDriveEntries(filterDriveSource(src, { series: "tour", year: "2026", region: null }));
    const p = propsOf(driveSeasonRender(d)({ entries: ents, division: "Sub 12" }));
    const antes = filterBySub12Series(buildSub12Data(etapasOriginais(ents, expanded), pdb, d.escLookup, d.temporal, new Map(), "Sub 12", new Map()), "tour");
    const pts = (rs: Sub12Row[]) => rs.map(r => [r.fed, r.totalPts]).sort();
    expect(p.rows.length).toBeGreaterThan(5);
    expect(pts(p.rows)).toEqual(pts(antes));
  });
  it("Tour Madeira 2026: o título diz a zona; sem escalão aberto, todos (com os Sub 16)", () => {
    const ents = buildDriveEntries(filterDriveSource(src, { series: "tour", year: "2026", region: "madeira" }));
    const p = propsOf(driveSeasonRender(deps())({ entries: ents, division: "—" }));
    expect(p.title).toBe("Drive Tour Madeira 2026");
    expect(p.rows.length).toBeGreaterThan(5);
    expect(p.rows.some(r => r.esc === "Sub 16")).toBe(true);
  });
  it("o Circuito Portugal Golf até 2026 chamava-se AQUAPOR: o título e o calendário da época dizem-no", () => {
    const ents = buildDriveEntries(filterDriveSource(src, { series: "aquapor", year: "2026", region: null }));
    const p = propsOf(driveSeasonRender(deps())({ entries: ents, division: "Masculino" }));
    expect(p.title).toBe("Circuito AQUAPOR 2026");
    expect(p.bySex).toBe(true);
    expect(p.calId).toBe("fpg_aquapor");
  });
});
