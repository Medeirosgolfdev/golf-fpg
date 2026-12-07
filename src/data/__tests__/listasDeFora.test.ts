import { describe, it, expect } from "vitest";
import type { Tournament } from "../fpgTypes";
import { drawsDaLista, inscritoDaLista, naLista } from "../featuredTournaments";
import { comPortuguesesDeFora, marcarPortuguesesDeFora, type FpgAdmissionPlayer, type FpgDraw } from "../nacional2026Loader";

/**
 * Listas e draws de provas de fora na /FPG (03/12/2026, Castro Marim U14): os portugueses
 * destacados pela regra das provas de fora e o draw da FPG com os dados da lista da prova.
 */

const insc = (nome: string, extra: Partial<FpgAdmissionPlayer> = {}): FpgAdmissionPlayer => ({
  pos: null, fed: null, nome, clube: null, hcp: null, vac: null, dataInscricao: null, status: "confirmed", ...extra,
});

describe("marcarPortuguesesDeFora: portugueses destacados nas listas com estrangeiros", () => {
  it("lista com estrangeiros: só os portugueses levam a marca (Portugal, POR, PT)", () => {
    const ps = [insc("A", { country: "Portugal" }), insc("B", { country: "France" }), insc("C", { country: "POR" }), insc("D")];
    marcarPortuguesesDeFora(ps);
    expect(ps.map((p) => !!p.isPortuguese)).toEqual([true, false, true, false]);
  });

  it("lista da FPG (sem país) e lista só de portugueses: ninguém se marca", () => {
    const fpg = [insc("A", { fed: "1" }), insc("B", { fed: "2" })];
    const soPt = [insc("A", { country: "Portugal" }), insc("B", { country: "PT" })];
    marcarPortuguesesDeFora(fpg);
    marcarPortuguesesDeFora(soPt);
    expect([...fpg, ...soPt].some((p) => p.isPortuguese)).toBe(false);
  });
});

describe("drawsDaLista: o jogador do draw da FPG com os dados da lista", () => {
  const lista = [
    insc("Arthur Rolland", { hcp: -0.9, country: "France" }),
    insc("Nuno Palmares", { fed: "49124", hcp: 1.3, country: "Portugal", isPortuguese: true }),
    insc("Paul Joly", { country: "France", juniorId: "u1" }),
  ];
  const draws: Record<string, FpgDraw> = { "1": { date: "2026-12-04", groups: [
    { teeTime: "10:40", startHole: 1, tee: null, players: [
      { nome: "Paul Joly", fed: null, clube: "FRA" },
      { nome: "Arthur Rolland Rolland", fed: null, clube: "FRA" },
      { nome: "Nuno Palmares Jr.", fed: null, clube: "POR" },
      { nome: "Sabrina Ribeiro Crisóstomo", fed: null, clube: "POR" },
    ] },
  ] } };

  it("nome, federado, país e marca de português da lista; o nome da FPG fica em nomeFpg", () => {
    const [g] = drawsDaLista(draws, lista)["1"].groups!;
    expect(g.players).toEqual([
      { nome: "Paul Joly", fed: null, clube: "FRA", country: "France", juniorId: "u1" },
      { nome: "Arthur Rolland", nomeFpg: "Arthur Rolland Rolland", fed: null, clube: "FRA", country: "France" },
      { nome: "Nuno Palmares", nomeFpg: "Nuno Palmares Jr.", fed: "49124", clube: "POR", country: "Portugal", isPortuguese: true },
    ]);
  });

  it("dois inscritos com o mesmo nome: o jogador fica no draw, mas sem os dados de nenhum", () => {
    const dois = [insc("Joao Silva", { fed: "1" }), insc("Joao Silva", { fed: "2" })];
    expect(naLista({ nome: "João Silva" }, dois)).toBe(true);
    expect(inscritoDaLista({ nome: "João Silva" }, dois)).toBeNull();
  });
});

describe("comPortuguesesDeFora: portugueses destacados nos resultados oficiais da FPG", () => {
  // 07/12/2026: a classificação da FPG do Castro Marim U14 traz o país no «clube» («POR», «FRA»).
  const t = (clubs: (string | null)[]) => ({ name: "X", ccode: "000", tcode: "90872",
    players: clubs.map((club, i) => ({ name: `J${i}`, club })) }) as unknown as Tournament;
  const marca = (x: Tournament) => (x.players ?? []).map((p) => !!p._isPortuguese);

  it("prova com estrangeiros: os «POR» levam a marca, os outros não", () => {
    expect(marca(comPortuguesesDeFora(t(["FRA", "POR", "EE", "POR"])))).toEqual([false, true, false, true]);
  });
  it("prova só de portugueses ou com clubes a sério fica igual (o mesmo objecto)", () => {
    const so = t(["POR", "POR"]);
    expect(comPortuguesesDeFora(so)).toBe(so);
    const clubes = t(["Miramar", "Amendoeira", "Vilamoura"]);
    expect(comPortuguesesDeFora(clubes)).toBe(clubes);
  });
});
