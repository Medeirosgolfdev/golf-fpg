import { describe, it, expect } from "vitest";
import { naoVaiJogar } from "../soQuemJoga";

// «✓ Só quem joga» (CircuitShell, 02/12/2026): esconde a lista de espera e quem
// se desinscreveu; o Manuel fica sempre.
describe("naoVaiJogar", () => {
  it("lista de espera e desinscritos não vão jogar", () => {
    expect(naoVaiJogar({ status: "reserva", nome: "Ana Silva", fed: "11111" })).toBe(true);
    expect(naoVaiJogar({ status: "desistente", nome: "Rui Costa", fed: "22222" })).toBe(true);
  });
  it("confirmados (e wild cards) jogam", () => {
    expect(naoVaiJogar({ status: "confirmed", nome: "Ana Silva", fed: "11111" })).toBe(false);
    expect(naoVaiJogar({ nome: "Sem Estado" })).toBe(false);
  });
  it("o Manuel nunca se esconde, nem em lista de espera", () => {
    expect(naoVaiJogar({ status: "reserva", nome: "Manuel Medeiros", fed: "52884" })).toBe(false);
    // O pai (54907) também se chama Manuel Medeiros: esse esconde-se.
    expect(naoVaiJogar({ status: "desistente", nome: "Manuel Medeiros", fed: "54907" })).toBe(true);
  });
});
