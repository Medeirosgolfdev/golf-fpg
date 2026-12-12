import { describe, it, expect } from "vitest";
import { circuitoDaProva, passaFiltroCircuito } from "../circuitoDaProva";

/** O filtro «Circuito» da /FPG (09/12/2026): GJG e PJT, pela marca da entrada em destaque
 *  ou pelo nome das edições que a FPG já publicou. */
describe("circuitoDaProva", () => {
  it("as provas GJG em destaque (tcode provisório), mesmo sem «GJG» no nome", () => {
    expect(circuitoDaProva({ ccode: "059", tcode: "94571", name: "GJG Madeira Juniors International 2027 - Rapazes" })).toBe("GJG");
    expect(circuitoDaProva({ ccode: "177", tcode: "94371", name: "#WeAreGlobalJuniorGolf Open 2027 - Rapazes" })).toBe("GJG");
  });
  it("as edições GJG que a FPG publicou, pelo nome (também «GjG»)", () => {
    expect(circuitoDaProva({ ccode: "177", tcode: "11238", name: "GJG Junior TRophy 2026 - Portugal" })).toBe("GJG");
    expect(circuitoDaProva({ ccode: "152", tcode: "10522", name: "GjG OoM Junior Open 2026" })).toBe("GJG");
  });
  it("as provas do Portugal Junior Tour", () => {
    expect(circuitoDaProva({ ccode: "966", tcode: "96601", name: "Morgado International Junior Classic 2026 - Rapazes" })).toBe("PJT");
    expect(circuitoDaProva({ ccode: "966", tcode: "96611", name: "Palmares International Junior Classic II 2027 - Rapazes" })).toBe("PJT");
  });
  it("as provas só da FPG ficam de fora", () => {
    expect(circuitoDaProva({ ccode: "007", tcode: "11084", name: "TAÇA PRESIDENTE CGSS 2026" })).toBeNull();
    expect(circuitoDaProva({ ccode: "962", tcode: "90912", name: "Quinta do Lago Junior Open 2026 - U12" })).toBeNull();
    expect(circuitoDaProva({ ccode: "000", tcode: "10946", name: "2nd Castro Marim Portuguese Int. U14 Championship" })).toBeNull();
  });
});

describe("passaFiltroCircuito", () => {
  it("todas, só GJG, só PJT, os dois, sem eles", () => {
    expect(passaFiltroCircuito("", null)).toBe(true);
    expect(passaFiltroCircuito("gjg", "GJG")).toBe(true);
    expect(passaFiltroCircuito("gjg", "PJT")).toBe(false);
    expect(passaFiltroCircuito("pjt", "PJT")).toBe(true);
    expect(passaFiltroCircuito("gjg-pjt", "GJG")).toBe(true);
    expect(passaFiltroCircuito("gjg-pjt", null)).toBe(false);
    expect(passaFiltroCircuito("sem", null)).toBe(true);
    expect(passaFiltroCircuito("sem", "PJT")).toBe(false);
  });
});
