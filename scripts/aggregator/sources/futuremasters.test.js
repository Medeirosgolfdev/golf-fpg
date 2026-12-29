import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { lerDadoPublico } from "../../lib/dados-publicos.js";
const require = createRequire(import.meta.url);
const { normalize } = require("./futuremasters.js");

// 29/12/2026: a data vinha da meia-noite da hora do PC (um dia antes, em Lisboa) e era uma só para
// a semana toda — os 15-18 ficavam com o domingo dos mais novos e o WAGR não os reconhecia.
describe("Future Masters: datas de cada escalão", () => {
  const t = normalize(JSON.parse(lerDadoPublico("ftm_fm_2022.json")), "ftm_fm_2022.json", new Map());
  const datas = (label) => { const f = t.flights.find((x) => x.label === label); return [f.startDate, f.endDate]; };

  it("o torneio começa no domingo, em qualquer fuso", () => expect(t.date).toBe("2022-06-19"));
  it("os mais novos jogam de domingo a terça", () => {
    expect(datas("11 & 12")).toEqual(["2022-06-19", "2022-06-21"]);
    expect(datas("10 and Under")).toEqual(["2022-06-20", "2022-06-21"]);
  });
  it("os 15-18 jogam de quinta a sábado", () => expect(datas("15-18")).toEqual(["2022-06-23", "2022-06-25"]));
});
