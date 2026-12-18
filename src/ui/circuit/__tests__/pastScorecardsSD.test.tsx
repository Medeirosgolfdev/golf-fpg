// «Scorecards anteriores»: coluna SD (18/12/2026, ela: «porque é que não mostra o SD obtido,
// mesmo sem saber o hcp do jogador, podes calcular o SD sem double net bogey»). Sem HCP o SD
// sai do gross (computeRoundSDs → roundDifferential «raw»); sem CR/Slope não há coluna.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Tournament, Player } from "../../../data/fpgTypes";
import { editionFromTournament } from "../PastScorecardsTab";
import { HistoricScorecardsView } from "../../../pages/kids/HistoricScorecardsTab";

const quatros = Array(18).fill(4);
const volta = (round: number, gross: number, cr?: number, slope?: number) =>
  ({ round, gross, scores: quatros, pars: quatros, courseRating: cr, slope });
const jog = (name: string, pos: number, rounds: ReturnType<typeof volta>[]) =>
  ({ name, pos, identity: { countryIso: "IE" }, roundScores: rounds } as unknown as Player);
const meta = { id: "21131", year: 2026, date: "2026-05-26" };

describe("Scorecards anteriores — SD por volta", () => {
  it("sem HCP, o SD de cada volta sai do gross (113/Slope × (gross − CR))", () => {
    const t = { name: "European", date: "2026-05-26", players: [
      jog("A", 1, [volta(1, 68, 69.5, 125), volta(2, 72, 69.5, 125)]),
      jog("B", 2, [volta(1, 70, 69.5, 125), volta(2, 74, 69.5, 125)]),
      jog("C", 3, [volta(1, 75, 69.5, 125), volta(2, 76, 69.5, 125)]),
    ] } as Tournament;
    const ed = editionFromTournament(t, meta)!;
    expect(ed.players[0].rounds.map(r => r.sd)).toEqual([-1.4, 2.3]);
    const html = renderToStaticMarkup(<HistoricScorecardsView editions={[ed]} />);
    expect(html).toContain(">SD<");
  });
  it("sem CR/Slope não há SD nem coluna", () => {
    const t = { name: "X", date: "2026-05-26", players: [
      jog("A", 1, [volta(1, 68)]), jog("B", 2, [volta(1, 70)]), jog("C", 3, [volta(1, 72)]),
    ] } as Tournament;
    const ed = editionFromTournament(t, meta)!;
    expect(ed.players.every(p => p.rounds.every(r => r.sd == null))).toBe(true);
    expect(renderToStaticMarkup(<HistoricScorecardsView editions={[ed]} />)).not.toContain(">SD<");
  });
});
