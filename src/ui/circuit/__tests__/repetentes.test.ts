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

describe("repetentesDasEdicoes — o mesmo jogador com o nome escrito de outra maneira (ficha do Kids 2)", () => {
  // WJGC (BlueGolf): «Manuel Medeiros» em 2025, «Manuel Francisco Medeiros» em 2026;
  // «Miroslavs Bogdanovs» nos resultados, «Miroslav» na lista de 2027 (10/12/2026).
  const e2026 = entry("bjgt:2026", "2026-02-25", [
    div("b1011", "Boys 10-11", [pl("Manuel Francisco Medeiros", [77, 78, 77]), pl("Miroslavs Bogdanovs", [88, 86, 78])]),
  ]);
  const e2025 = entry("bjgt:2025", "2025-02-25", [
    div("b1011", "Boys 10-11", [pl("Manuel Medeiros", [86, 90, 89]), pl("Miroslavs Bogdanovs", [86, 88, 89])]),
    div("b1213", "Boys 12-13", [pl("Pedro Aires", [80, 80, 80], "4939"), pl("Pedro Aires", [90, 90, 90], "42068")]),
  ]);
  const carregadas: EdicaoCarregada[] = [e2026, e2025].map((e) => ({ entry: e, divisions: e.divisions! }));
  // A ficha de cada nome, como a da seta ↗ (o juniorId da lista ganha ao nome).
  const fichas: Record<string, string> = {
    "Manuel Medeiros": "u630106", "Manuel Francisco Medeiros": "u630106",
    "Miroslavs Bogdanovs": "u634886", "Pedro Aires": "k-pedro",
  };
  const fichaDe = (q: { nome?: string | null; juniorId?: string | null }) => q.juniorId ?? fichas[q.nome ?? ""];
  const rep = repetentesDasEdicoes(carregadas, fichaDe);

  it("pela ficha: as duas edições do Manuel, mesmo com o nome de 2025 diferente", () => {
    expect(rep(null, "Manuel Francisco Medeiros").map((p) => [p.year, p.total])).toEqual([[2026, 232], [2025, 265]]);
    // Sem a ficha, só a de 2026 (o nome igual) — era o que o site mostrava.
    expect(repetentesDasEdicoes(carregadas)(null, "Manuel Francisco Medeiros").map((p) => p.year)).toEqual([2026]);
  });

  it("pelo juniorId que a lista de inscritos dá (o nome não bate em edição nenhuma)", () => {
    expect(rep(null, "Miroslav Bogdanovs", "u634886").map((p) => [p.year, p.total])).toEqual([[2026, 252], [2025, 263]]);
    expect(rep(null, "Miroslav Bogdanovs")).toEqual([]);
  });

  it("o nome está na edição mas é de duas pessoas: a ficha não desempata", () => {
    expect(rep(null, "Pedro Aires").map((p) => p.year)).toEqual([]);
  });

  it("nunca contra o federado FPG da linha", () => {
    const e = entry("x:2025", "2025-01-01", [div("d", "Sub 12", [pl("Ana Silva", [80, 80, 80], "11")])]);
    const r = repetentesDasEdicoes([{ entry: e, divisions: e.divisions! }], () => "k-ana");
    expect(r("12", "Ana Maria Silva")).toEqual([]);
    expect(r(null, "Ana Maria Silva").map((p) => p.total)).toEqual([240]);
  });
});
