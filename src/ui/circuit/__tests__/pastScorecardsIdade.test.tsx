// «Scorecards anteriores»: a coluna «Idade» (à data da edição) em vez de um «País»
// vazio (10/12/2026, ela: «porque está a mostrar a coluna de país? deveria mostrar a
// idade deles»). A idade sai da data de nascimento do federado; a da FPG é a que se
// faz NESSE ANO (o Santiago Dias, nascido a 29/05/2012, vinha com 14 no Morgado de
// 17/01/2026, e tinha 13).
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Tournament, Player } from "../../../data/fpgTypes";
import { editionFromTournament, nascimentoNaEdicao } from "../PastScorecardsTab";
import { HistoricScorecardsView } from "../../../pages/kids/HistoricScorecardsTab";
import { idadeNaData } from "../../BirthCells";

const quatros = Array(18).fill(4);
const jogador = (name: string, fed: string, age: number, extra: Partial<Player> = {}): Player => ({
  name, fed, age, pos: 1, roundScores: [{ round: 1, gross: 72, scores: quatros, pars: quatros }], ...extra,
} as Player);
const prova = (players: Player[]): Tournament => ({ name: "Morgado", date: "2026-01-17", players } as Tournament);
const nascimentos = new Map([["42908", "2012-05-29"], ["45393", "2012-02-12"], ["48971", "2014-02-27"]]);
const meta = { id: "10873", year: 2026, date: "2026-01-17" };

describe("nascimentoNaEdicao", () => {
  it("a data do federado ganha à idade da FPG", () => {
    const b = nascimentoNaEdicao(jogador("Santiago Dias", "42908", 14), "2026-01-17", nascimentos);
    expect(b.dob).toBe("2012-05-29");
    expect(idadeNaData(b, "2026-01-17")).toBe(13);
  });
  it("sem data, a idade da FPG dá o ano (ano da prova − idade)", () => {
    const b = nascimentoNaEdicao(jogador("Sem Data", "1", 14), "2026-01-17", nascimentos);
    expect(b.dob).toBeNull();
    expect(b.birthYear).toBe(2012);
  });
  it("sem nada, não há idade", () => {
    const b = nascimentoNaEdicao({ name: "X" } as Player, "2026-01-17", nascimentos);
    expect(idadeNaData(b, "2026-01-17")).toBeNull();
  });
});

describe("HistoricScorecardsView — País e Idade", () => {
  const cabecalho = (players: Player[]) => {
    const ed = editionFromTournament(prova(players), meta, nascimentos);
    expect(ed).not.toBeNull();
    return renderToStaticMarkup(<HistoricScorecardsView editions={[ed!]} />);
  };
  it("prova da FPG (sem países): Idade sim, País não", () => {
    const html = cabecalho([
      jogador("Santiago Dias", "42908", 14),
      jogador("Laura Santos", "45393", 14, { pos: 2 }),
      jogador("Sabrina Ribeiro Crisóstomo", "48971", 12, { pos: 3 }),
    ]);
    expect(html).toContain("Idade");
    expect(html).not.toContain("País");
    expect(html).toContain("13a");
    expect(html).toContain("11a");
  });
  it("com países e sem nascimentos: País sim, Idade não", () => {
    const fora = (name: string, cc: string, pos: number) =>
      ({ name, pos, identity: { countryIso: cc }, roundScores: [{ round: 1, gross: 72, scores: quatros, pars: quatros }] } as unknown as Player);
    const html = cabecalho([fora("Victor Kornienko", "RU", 1), fora("Guinn Hill", "US", 2), fora("Simon Bustos", "CL", 3)]);
    expect(html).toContain("País");
    expect(html).not.toContain("Idade");
  });
});
