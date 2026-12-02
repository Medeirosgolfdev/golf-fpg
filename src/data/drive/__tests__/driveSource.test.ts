import { describe, it, expect } from "vitest";
import { attachDriveAdmissions, buildDriveSource, driveDefaultYear, driveEntradaPorOmissao, filterDriveSource, inferDriveRegion, type DriveAdmissionsIndex } from "../driveSource";
import { buildDriveEntries } from "../driveCircuitData";
import type { Tournament } from "../../fpgTypes";

const T = (o: Partial<Tournament>): Tournament => ({ ccode: "988", tcode: "1", name: "x", date: "2026-01-01", series: "tour", players: [], playerCount: 0, ...o } as Tournament);
const ad = (ccode: string, tcode: string, name: string, date = "2026-11-07") => ({ ccode, tcode, name, date, admissions: { players: [] } as never, draws: {} });

describe("driveSource", () => {
  it("pendura inscrições nos próprios objectos", () => {
    const raw = [T({ tcode: "1" })];
    attachDriveAdmissions(raw, new Map([["988-1", ad("988", "1", "1º Drive Tour")]]) as DriveAdmissionsIndex);
    expect(raw[0]._admissions).toEqual({ players: [] });
  });
  it("futuros pelo nome (série e zona), sem repetir os que já têm resultados", () => {
    const raw = [T({ tcode: "1" })];
    const idx = new Map([
      ["988-1", ad("988", "1", "1º Drive Tour Norte")],
      ["988-2", ad("988", "2", "Drive Chall Tejo-Mosteiro")],
      ["988-3", ad("988", "3", "3º Torneio Aquapor")],
      ["988-4", ad("988", "4", "Campeonato Nacional")],
    ]) as DriveAdmissionsIndex;
    const src = buildDriveSource(raw, idx);
    expect(src[0]).toBe(raw[0]);
    expect(src.slice(1).map((t) => [t.tcode, t.series, t.region])).toEqual([["2", "challenge", "tejo"], ["3", "aquapor", null]]);
    expect(buildDriveSource(raw, new Map())).toEqual(raw);
    expect(inferDriveRegion("Final Drive Açores")).toBe("acores");
  });
  it("série, ano (por omissão o mais recente da série) e zona", () => {
    const src = [T({ tcode: "a", date: "2025-05-01", region: "sul" }), T({ tcode: "b", date: "2026-01-01", series: "challenge" }), T({ tcode: "c", date: "2025-06-01", region: "norte" })];
    expect(filterDriveSource(src, { series: "tour", year: null, region: null }).map((t) => t.tcode)).toEqual(["a", "c"]);
    expect(filterDriveSource(src, { series: "all", year: null, region: null }).map((t) => t.tcode)).toEqual(["b"]);
    expect(filterDriveSource(src, { series: "tour", year: "2025", region: "norte" }).map((t) => t.tcode)).toEqual(["c"]);
  });
  it("ano por omissão = o do torneio mais recente com gente (resultados ou inscritos)", () => {
    const jogou = [{ name: "J" }] as never;
    const inscritos = (n: number) => ({ players: Array.from({ length: n }, (_, i) => ({ fed: String(i) })) }) as never;
    const src = [T({ date: "2026-10-25", players: jogou }), T({ date: "2026-11-07", _admissions: inscritos(67) }), T({ date: "2027-01-23" }), T({ date: "2027-02-27" })];
    expect(driveDefaultYear(src, "2026-10-30")).toBe("2026");  // a final de 07/11 (só inscritos) antes da época 2027
    // 02/12/2026: passado o último de 2026, os de 2027 só anunciados não passam à frente
    expect(driveDefaultYear(src, "2026-12-02")).toBe("2026");
    // abertas as inscrições do 1.º de 2027, passa a 2027
    expect(driveDefaultYear([src[0], src[1], T({ date: "2027-01-23", _admissions: inscritos(5) }), src[3]], "2027-01-10")).toBe("2027");
    // sem nenhum com gente: o próximo por jogar; sem nenhum por jogar, o mais recente
    expect(driveDefaultYear([T({ date: "2026-11-07" }), T({ date: "2027-01-23" })], "2026-12-02")).toBe("2027");
    expect(driveDefaultYear([T({ date: "2025-05-01" }), T({ date: "2026-01-01" })], "2026-12-02")).toBe("2026");
    expect(driveDefaultYear([], "2026-10-30")).toBeNull();
  });
  it("torneio aberto por omissão: o mais recente com gente; num ano só anunciado, o próximo", () => {
    const ch = (date: string, tcode: string, o: Partial<Tournament> = {}) => T({ series: "challenge", tcode, date, name: `Torneio Drive Challenge ${tcode}`, ...o });
    const src = [
      ch("2026-11-29", "1", { players: [{ name: "J" }] as never }),
      ch("2026-12-01", "2", { _admissions: { players: [{ fed: "1" }] } as never }),
      ch("2027-01-23", "3"),
      ch("2027-02-27", "4"),
    ];
    const abre = (year: string | null, today: string) =>
      driveEntradaPorOmissao(buildDriveEntries(filterDriveSource(src, { series: "challenge", year, region: null })), today)?.dateStart;
    expect(abre(null, "2026-12-02")).toBe("2026-12-01");   // nunca o de 27/02/2027 com 0 jogadores
    expect(abre("2027", "2026-12-02")).toBe("2027-01-23"); // 2027 escolhido à mão: o próximo, não o mais distante
    expect(abre("2026", "2027-03-01")).toBe("2026-12-01");
    expect(driveEntradaPorOmissao([], "2026-12-02")).toBeUndefined();
  });
  it("AQUAPOR: o «S» das Senhoras recebe as voltas das inscritas do torneio principal", () => {
    const pl = (fed: string, grossTotal: number, pos: number) => ({ scoreId: fed, fedCode: fed, name: "J" + fed, grossTotal, pos, toPar: 0 });
    const main = T({ ccode: "000", tcode: "10883", name: "5º Torneio do Circuito Aquapor - Estela", series: "aquapor", date: "2026-10-17", rounds: 2,
      players: [pl("m1", 140, 1), pl("f1", 149, 3), pl("f2", 152, 9), pl("f3", 149, 4), pl("f4", 1084, 50)] as never });
    const s = T({ ccode: "000", tcode: "10886", name: "5º Torneio do Circuito Aquapor S", series: "aquapor", date: "2026-10-17",
      _admissions: { players: [{ fed: "f1" }, { fed: "f2" }, { fed: "f3" }, { fed: "f4" }] } as never });
    const out = buildDriveSource([main, s], new Map());
    const senhoras = out.find((t) => t.tcode === "10886")!;
    expect(senhoras.players.map((p) => [p.fedCode, p.pos])).toEqual([["f1", 1], ["f3", 1], ["f2", 3], ["f4", "WD"]]);
    expect(senhoras.rounds).toBe(2);
    expect(out.find((t) => t.tcode === "10883")!.players).toHaveLength(5);   // o principal fica igual
  });
});
