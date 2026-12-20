import { describe, it, expect } from "vitest";
import { idadeDoEscalao } from "../model/escalao";

describe("idadeDoEscalao — escalões de uma só idade (a coluna Idade sai)", () => {
  it("USKids de uma idade", () => {
    expect(idadeDoEscalao("Boys 12")).toBe(12);
    expect(idadeDoEscalao("Girls 9")).toBe(9);
    expect(idadeDoEscalao("12 Years")).toBe(12);
  });
  it("vários anos ou outro sistema → null (a coluna fica)", () => {
    expect(idadeDoEscalao("Boys 13-14")).toBeNull();
    expect(idadeDoEscalao("Boys 6 & Under")).toBeNull();
    expect(idadeDoEscalao("Sub 14")).toBeNull();
    expect(idadeDoEscalao(null)).toBeNull();
  });
});
