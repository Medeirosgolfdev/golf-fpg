import { describe, it, expect } from "vitest";
import { isoDaFonte } from "./dias";

describe("isoDaFonte — a data da prova em ISO (idades no Draw e no Resumo)", () => {
  it("ISO fica", () => {
    expect(isoDaFonte("2026-12-21")).toBe("2026-12-21");
    expect(isoDaFonte("2026-12-21T10:00:00Z")).toBe("2026-12-21");
  });
  it("USKids à americana: o 2.º número passa de 12", () => {
    expect(isoDaFonte("12/21/2026")).toBe("2026-12-21");
    expect(isoDaFonte("8/13/2026")).toBe("2026-08-13");
  });
  it("à portuguesa: dia primeiro (também com «-»)", () => {
    expect(isoDaFonte("14/11/2026")).toBe("2026-11-14");
    expect(isoDaFonte("05-12-2026")).toBe("2026-12-05");
  });
  it("vazia ou ilegível → null", () => {
    expect(isoDaFonte("")).toBeNull();
    expect(isoDaFonte(null)).toBeNull();
    expect(isoDaFonte("sem data")).toBeNull();
  });
});
