import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { enrichWithWagr } = require("./wagr-enrich.js");

// Caso real (29/12/2026): Pierce Adamson jogou o Georgia Junior (WAGR 74879, 20–22/06/2022, 73-73-71)
// e, no dia seguinte, o Future Masters (WAGR 74895, 23–25/06/2022, 72-70-72).
const ficha = (rounds, datas) => {
  const id = "teste";
  return {
    juniors: [{ id, canonicalName: "Pierce Adamson", aliases: [], country: "US", sex: null, sources: {}, tournamentIds: ["fm-x"] }],
    tournaments: [{ id: "fm-x", sourceId: "fm", date: "2022-06-19", flights: [{ flightKey: "15_18", ...datas,
      results: [{ juniorId: id, totalGross: rounds.reduce((a, b) => a + b, 0), rounds: rounds.map((gross, i) => ({ round: i + 1, gross })) }] }] }],
  };
};
const ligados = (res) => { enrichWithWagr(res); return res.tournaments.filter((t) => t.sourceId === "wagr").map((t) => t.sourceKey); };

// Lê as ~11 mil provas do WAGR do disco: com o PC ocupado passa dos 5 s do vitest.
describe("WAGR: provas em dias seguidos", { timeout: 60000 }, () => {
  it("com as datas do escalão, reconhece o jogador e junta a prova da véspera sem repetir a mesma", () => {
    const l = ligados(ficha([72, 70, 72], { startDate: "2022-06-23", endDate: "2022-06-25" }));
    expect(l).toContain("74879");
    expect(l).not.toContain("74895");
  });
  it("pancadas diferentes nos mesmos dias continuam a ser outra pessoa", () => {
    expect(ligados(ficha([80, 81, 82], { startDate: "2022-06-23", endDate: "2022-06-25" }))).toEqual([]);
  });
});
