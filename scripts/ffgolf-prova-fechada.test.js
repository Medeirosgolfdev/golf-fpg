import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const { provaFechada, contarCartoes, ultimoDia } = createRequire(import.meta.url)("./lib/ffgolf-prova-fechada.js");

const jog = [{ name: "A", rounds: [{ scores: [4, 5] }] }, { name: "B", rounds: [] }];
const em = (iso) => new Date(`${iso}T12:00:00Z`);

describe("provas FFG fechadas não se relêem", () => {
  it("acabou há mais de 3 dias → fechada; até lá, não", () => {
    const d = { dateStart: "2026-07-20", dateEnd: "2026-07-21", players: jog };
    expect(provaFechada(d, em("2026-07-24"))).toBe(false);
    expect(provaFechada(d, em("2026-07-25"))).toBe(true);
  });
  it("o match play (só nos draws) conta para o fim", () => {
    const d = { dateEnd: "2026-07-21", players: jog, draws: [{ dateIso: "2026-07-25" }, { dateIso: null }] };
    expect(ultimoDia(d)).toBe("2026-07-25");
    expect(provaFechada(d, em("2026-07-26"))).toBe(false);
  });
  it("sem jogadores ou sem datas → não se dá por fechada", () => {
    expect(provaFechada({ dateEnd: "2026-01-01", players: [] }, em("2026-07-25"))).toBe(false);
    expect(provaFechada({ players: jog }, em("2026-07-25"))).toBe(false);
  });
  it("conta só quem tem cartão", () => expect(contarCartoes({ players: jog })).toBe(1));
});
