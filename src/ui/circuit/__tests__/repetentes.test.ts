import { describe, it, expect } from "vitest";
import { edicoesAnteriores, repetentesDasEdicoes, type EdicaoCarregada } from "../repetentes";
import type { CircuitEntry, CircuitDivision } from "../types";
import type { Tournament } from "../../../data/fpgTypes";
import { soma } from "../../../utils/mathUtils";

/** Jogador FPG com o total de 3 voltas (ou só as que jogou). */
const pl = (name: string, gross: number[], fed?: string) => ({
  name, fedCode: fed, grossTotal: soma(gross), parTotal: 72, pos: null,
  roundScores: gross.map((g, i) => ({ round: i + 1, gross: g, scores: [] })),
});
const torneio = (players: ReturnType<typeof pl>[]) =>
  ({ name: "t", tcode: "1", date: "", campo: "", rounds: 3, playerCount: players.length, players } as unknown as Tournament);
const div = (key: string, escalao: string, players: ReturnType<typeof pl>[]): CircuitDivision =>
  ({ key, escalao, tabLabel: escalao, results: torneio(players) } as unknown as CircuitDivision);
const entry = (id: string, dateStart: string, divisions: CircuitDivision[] = []): CircuitEntry =>
  ({ id, year: +dateStart.slice(0, 4), name: `Open ${dateStart.slice(0, 4)}`, dateStart, divisions } as CircuitEntry);

describe("edicoesAnteriores", () => {
  const hoje = entry("962-90912", "2026-12-27");
  const irmaHoje = entry("962-90914", "2026-12-27");
  const e2025 = entry("962-10078", "2025-12-28");
  const e2024 = entry("962-10067", "2024-12-29");

  it("só as que começaram antes da de hoje — os outros escalões do mesmo dia não contam", () => {
    expect(edicoesAnteriores([hoje, irmaHoje, e2025, e2024], "962-90912").map((e) => e.id)).toEqual(["962-10078", "962-10067"]);
  });

  it("sem datas, pelo ano", () => {
    const a = { id: "a", year: 2026 } as CircuitEntry, b = { id: "b", year: 2025 } as CircuitEntry, c = { id: "c", year: 2026 } as CircuitEntry;
    expect(edicoesAnteriores([a, b, c], "a").map((e) => e.id)).toEqual(["b"]);
  });

  it("sem a de hoje na lista, contam todas as outras", () => {
    expect(edicoesAnteriores([e2025, e2024], "x").map((e) => e.id)).toEqual(["962-10078", "962-10067"]);
  });
});

describe("repetentesDasEdicoes — quem já jogou, em qualquer escalão", () => {
  // 2025: U12 e uma prova conjunta «U21 & U16» partida em duas divisões.
  const e2025 = entry("962-10078", "2025-12-28", [
    div("d", "Sub 12", [pl("Ana Silva", [75, 76, 76], "11"), pl("Rui Costa", [80, 82, 81])]),
  ]);
  const e2025b = entry("962-10081", "2025-12-28", [
    div("d", "Sub 21", [pl("Pedro Aires", [70, 71, 72], "4939")]),
    div("d1", "Sub 16", [pl("Tiago Nunes", [74, 74, 75], "22"), pl("Pedro Aires", [90, 91], "42068")]),
  ]);
  const e2024 = entry("962-10067", "2024-12-29", [
    div("d", "—", [pl("Silva, Ana", [85, 86, 84]), pl("Zé Sem Prova", [999])]),
  ]);
  const carregadas: EdicaoCarregada[] = [e2025, e2025b, e2024].map((e) => ({ entry: e, divisions: e.divisions! }));
  const rep = repetentesDasEdicoes(carregadas);

  it("pelo federado, noutro escalão, com o lugar no escalão — mais recente primeiro", () => {
    const ps = rep("11", "Ana Silva");
    expect(ps.map((p) => [p.year, p.division, p.total])).toEqual([[2025, "Sub 12", 227], [2024, null, 255]]);
    expect(ps[0].pos).toBe(1);
    // As pancadas face ao par vêm com a participação (01/12/2026).
    expect(ps[0].toPar).toBe(11);
  });

  it("pelo nome quando a edição não traz federado («Apelido, Nome»)", () => {
    expect(rep("11", "Ana Silva")[1].id).toBe("962-10067");
    expect(rep(null, "Rui Costa").map((p) => p.id)).toEqual(["962-10078"]);
  });

  it("a prova conjunta conta nas duas divisões (o Sub 16 não fica de fora)", () => {
    expect(rep("22", "Tiago Nunes").map((p) => p.division)).toEqual(["Sub 16"]);
  });

  it("homónimos com federados diferentes: cada um com o seu; só o nome não chega", () => {
    expect(rep("4939", "Pedro Aires").map((p) => [p.division, p.total])).toEqual([["Sub 21", 213]]);
    const outro = rep("42068", "Pedro Aires")[0];
    expect([outro.division, outro.voltas, outro.voltasProva]).toEqual(["Sub 16", 2, 3]);
    expect(rep(null, "Pedro Aires")).toEqual([]);
  });

  it("quem nunca jogou e quem só tem «sem cartão» (999) não repetem", () => {
    expect(rep("99", "Novo Nome")).toEqual([]);
    expect(rep(null, "Zé Sem Prova")).toEqual([]);
  });
});
