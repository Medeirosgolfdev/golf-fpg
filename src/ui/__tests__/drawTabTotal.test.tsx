import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import DrawTab, { totalDasVoltas, type DrawResult } from "../DrawTab";

describe("totalDasVoltas — total antes da volta do draw", () => {
  it("soma as pancadas e o ±par das voltas anteriores", () => {
    expect(totalDasVoltas([{ gross: 79, toPar: 7 }, { gross: 70, toPar: -2 }])).toEqual({ gross: 149, toPar: 5 });
  });
  it("sem o cartão de uma volta não há total", () => {
    expect(totalDasVoltas([{ gross: 88, toPar: 16 }, null])).toBeNull();
    expect(totalDasVoltas([])).toBeNull();
  });
  it("sem o ±par de uma volta fica só o total de pancadas", () => {
    expect(totalDasVoltas([{ gross: 79, toPar: 7 }, { gross: 70, toPar: null }])).toEqual({ gross: 149, toPar: null });
  });
});

/** Quinta do Lago Junior Open 2026: «para além da R1 e da R2 deveria dizer o total» (28/12/2026). */
describe("DrawTab — coluna Total", () => {
  const draw = { groups: [{ teeTime: "09:52", startHole: 10, tee: "Brancas", players: [{ nome: "Ana Teste", clube: "POR", fed: null }] }] };
  const volta = (round: number, r: DrawResult) => ({ round, results: new Map([["ana teste", r]]) });
  const html = (prev: ReturnType<typeof volta>[]) => renderToStaticMarkup(<MemoryRouter>
    <DrawTab draw={draw as never} roundNum={prev.length + 1} prevResults={prev} tournamentDate="2026-12-29" />
  </MemoryRouter>);
  it("no draw da R3 mostra R1, R2 e o total das duas", () => {
    const out = html([volta(1, { gross: 79, toPar: 7 }), volta(2, { gross: 70, toPar: -2 })]);
    expect(out).toContain("Total antes desta volta (R1 + R2)");
    expect(out).toContain(">149<");
  });
  it("no draw da R2 não: o total era a própria R1", () => {
    expect(html([volta(1, { gross: 79, toPar: 7 })])).not.toContain("Total antes desta volta");
  });
});
