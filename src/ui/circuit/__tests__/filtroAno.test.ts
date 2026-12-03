import { describe, it, expect } from "vitest";
import { passaFiltroAno } from "../filtroAno";
import { FPG_CONFIG } from "../../../pages/fpg/fpgCircuitData";

describe("passaFiltroAno", () => {
  it("«todos» com hideFutureYears: o ano seguinte fica escondido, o actual e os anteriores não", () => {
    expect(passaFiltroAno(2027, "all", null, true, 2026)).toBe(false);
    expect(passaFiltroAno(2026, "all", null, true, 2026)).toBe(true);
    expect(passaFiltroAno(2024, "all", null, true, 2026)).toBe(true);
    expect(passaFiltroAno(null, "all", null, true, 2026)).toBe(true);
  });
  it("escolhendo 2027 no filtro, as de 2027 aparecem", () => {
    expect(passaFiltroAno(2027, "2027", null, true, 2026)).toBe(true);
    expect(passaFiltroAno(2026, "2027", null, true, 2026)).toBe(false);
  });
  it("sem hideFutureYears fica como sempre", () => {
    expect(passaFiltroAno(2027, "all", null, false, 2026)).toBe(true);
  });
  it("agrupador dos anos antigos", () => {
    expect(passaFiltroAno(2021, "__old__", 2022, false, 2026)).toBe(true);
    expect(passaFiltroAno(2022, "__old__", 2022, false, 2026)).toBe(false);
    expect(passaFiltroAno(null, "__old__", 2022, false, 2026)).toBe(false);
  });
  it("a /FPG esconde os anos futuros", () => {
    expect(FPG_CONFIG.filters?.hideFutureYears).toBe(true);
  });
});
