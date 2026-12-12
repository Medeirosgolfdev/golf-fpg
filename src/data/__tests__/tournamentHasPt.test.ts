import { describe, it, expect } from "vitest";
import { tournamentHasPt } from "../fpgUtils";
import type { Tournament } from "../fpgTypes";

/** O filtro 🇵🇹 PT da /FPG (09/12/2026): resultados, inscrições e draw, como o do Manuel. */
const prova = (o: Record<string, unknown>) => ({ name: "Prova", players: [], ...o }) as unknown as Tournament;
const inscritos = (ps: Record<string, unknown>[]) => ({ _admissions: { players: ps } });

describe("tournamentHasPt", () => {
  it("prova por jogar com portugueses só nas inscrições (país «Portugal»)", () => {
    expect(tournamentHasPt(prova(inscritos([
      { nome: "A", country: "Germany", status: "confirmed" },
      { nome: "B", country: "Portugal", status: "confirmed" },
    ])))).toBe(true);
  });
  it("prova só com estrangeiros fica de fora", () => {
    expect(tournamentHasPt(prova(inscritos([
      { nome: "A", country: "Germany", status: "confirmed" },
      { nome: "B", country: "Sweden", status: "confirmed" },
    ])))).toBe(false);
  });
  it("o único português desinscrito não conta", () => {
    expect(tournamentHasPt(prova(inscritos([
      { nome: "A", country: "France", status: "confirmed" },
      { nome: "B", country: "Portugal", status: "desistente" },
    ])))).toBe(false);
  });
  it("lista da FPG (ninguém com país) = federados portugueses", () => {
    expect(tournamentHasPt(prova({ players: [{ name: "Fulano", club: "Clube de Golf do Santo da Serra" }] }))).toBe(true);
  });
  it("resultados com o país no «clube»: POR conta, só FRA/ESP não", () => {
    expect(tournamentHasPt(prova({ players: [{ name: "A", club: "FRA" }, { name: "B", club: "POR" }] }))).toBe(true);
    expect(tournamentHasPt(prova({ players: [{ name: "A", club: "FRA" }, { name: "B", club: "ESP" }] }))).toBe(false);
  });
  it("português só no draw", () => {
    expect(tournamentHasPt(prova({ _draws: { "1": { groups: [{ players: [{ nome: "A", country: "ES" }, { nome: "B", country: "PT" }] }] } } }))).toBe(true);
  });
  it("prova sem ninguém", () => {
    expect(tournamentHasPt(prova({}))).toBe(false);
  });
});
