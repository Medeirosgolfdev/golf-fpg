// O campo de cada escalão na /uskids (18/12/2026): só os torneios das famílias da lista,
// com { campo, par, jardas } por escalão — o que o resolveCourseTee precisa.
import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { construir } = require("./build-uskids-campos-escalao.js");

const slim = {
  torneios: {
    21131: { name: "European Championship 2026", startDate: "5/26/2026", holesPerRound: 18, par: [4], byEscalao: { "Boys 13": { course: "Royal Musselburgh Golf Club", par: [4], yards: [315] } } },
    23949: { name: "European Championship 2027", startDate: "6/1/2027", holesPerRound: 18, par: [4], byEscalao: { "Boys 13": { par: [4], yards: [315] }, "Boys 9": {} } },
    9999: { name: "Outra Prova 2026", startDate: "1/1/2026", holesPerRound: 18, par: [4], byEscalao: { "Boys 13": { course: "X", par: [4], yards: [1] } } },
  },
  jogadores: { 1: {} },
};
const field = { torneios: [{ t: 23949, name: "European Championship 2027" }] };

describe("build-uskids-campos-escalao", () => {
  const out = construir(slim, field);
  it("guarda a prova e as edições anteriores da mesma família, e só essas", () => {
    expect(Object.keys(out.torneios).sort()).toEqual(["21131", "23949"]);
  });
  it("por escalão: campo, par e jardas; escalões vazios saem; sem jogadores", () => {
    expect(out.torneios[21131].byEscalao["Boys 13"].course).toBe("Royal Musselburgh Golf Club");
    expect(out.torneios[23949].byEscalao["Boys 13"]).toEqual({ course: undefined, par: [4], yards: [315] });
    expect(out.torneios[23949].byEscalao["Boys 9"]).toBeUndefined();
    expect(out.jogadores).toEqual({});
  });
  it("os resultados preenchem os escalões que o histórico não tem (raparigas), sem o substituir", () => {
    const results = { resultados: [{ t: 21131, name: "European Championship 2026", date_inicio: "2026-05-26", escaloes: [
      { nome: "Girls 9", rondas: [{ campo: "Longniddry Golf Club", par: [4, 3], yards: [222, 88] }] },
      { nome: "Boys 13", rondas: [{ campo: "Outro", par: [5], yards: [500] }] },
      { nome: "Girls 10", rondas: [{ campo: "Sem jardas", par: [4], yards: [0] }] },
    ] }] };
    const o = construir(slim, field, results);
    expect(o.torneios[21131].byEscalao["Girls 9"]).toEqual({ course: "Longniddry Golf Club", par: [4, 3], yards: [222, 88] });
    expect(o.torneios[21131].byEscalao["Boys 13"].course).toBe("Royal Musselburgh Golf Club");
    expect(o.torneios[21131].byEscalao["Girls 10"]).toBeUndefined();
  });
});
