import { describe, it, expect } from "vitest";
import { manuelTeeNaProva, provaComInscritos } from "../fpgCourseTab";
import type { Tournament } from "../../../data/fpgTypes";
import type { FpgAdmissions } from "../../../data/nacional2026Loader";

/** 17/12/2026: no /major, a Previsão do WJGC 2027 (Boys 12-13) dizia «O Manuel não está
 *  nesta prova» com ele nos inscritos — as inscrições da divisão vivem no CircuitShell e
 *  não chegavam ao torneio que as abas do campo lêem. */
describe("provaComInscritos — as abas do campo vêem as inscrições da divisão", () => {
  const aceite = (nome: string) => ({
    pos: 1, fed: null, nome, clube: null, hcp: null, vac: null, dataInscricao: null,
    status: "confirmed", country: "PT", escalao: "Boys 12-13",
  });
  const inscritos = { players: [aceite("Manuel Goulartt Medeiros"), aceite("Outro Jogador")] } as unknown as FpgAdmissions;
  const semVoltas = { name: "WJGC 2027", tcode: "bjgt:2027", date: "2027-02-24", campo: "Villa Padierna", rounds: 0, playerCount: 0, players: [] } as unknown as Tournament;

  it("sem as inscrições da divisão, o Manuel não está na prova", () => {
    expect(manuelTeeNaProva(semVoltas)).toBeNull();
  });

  it("com elas, o Manuel está inscrito e tem o tee do escalão dele", () => {
    const t = provaComInscritos(semVoltas, inscritos);
    expect(t._admissions?.players).toHaveLength(2);
    expect(manuelTeeNaProva(t)).not.toBeNull();
  });

  it("as inscrições do próprio torneio (/FPG) ganham sempre", () => {
    const proprias = { players: [aceite("Outro Jogador")] } as unknown as FpgAdmissions;
    const t = { ...semVoltas, _admissions: proprias } as Tournament;
    expect(provaComInscritos(t, inscritos)).toBe(t);
  });

  it("sem inscrições, devolve o mesmo torneio", () => {
    expect(provaComInscritos(semVoltas, undefined)).toBe(semVoltas);
    expect(provaComInscritos(semVoltas, { players: [] } as unknown as FpgAdmissions)).toBe(semVoltas);
  });
});
