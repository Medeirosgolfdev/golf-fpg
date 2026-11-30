import { describe, it, expect } from "vitest";
import { sexoDaProva } from "../tournamentSex";

describe("sexoDaProva", () => {
  it("uma palavra de um sexo dá esse sexo", () => {
    expect(sexoDaProva("2nd Castro Marim Portuguese Int. U14 Championship - Rapazes")).toBe("M");
    expect(sexoDaProva("Girls 12-13")).toBe("F");
    expect(sexoDaProva("Sub-18 S")).toBe("F");
  });

  it("as duas palavras («Boys / Girls», «Rapazes e Raparigas») são prova mista: sem sexo (30/11/2026)", () => {
    expect(sexoDaProva("Oceanico World Kids Golf - Boys / Girls U9")).toBeUndefined();
    expect(sexoDaProva("Campeonato de Rapazes e Raparigas")).toBeUndefined();
    // o rótulo seguinte ainda pode dizer o sexo
    expect(sexoDaProva("Boys / Girls", "Sub 14 H")).toBe("M");
  });

  it("«São», «S.» e «Mérito» não são sexo", () => {
    expect(sexoDaProva("Torneio de São Martinho")).toBeUndefined();
    expect(sexoDaProva("Taça R.S. Yeatman")).toBeUndefined();
  });
});
