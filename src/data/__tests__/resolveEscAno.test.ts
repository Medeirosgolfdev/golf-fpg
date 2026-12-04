// resolveEsc com o ano CERTO sem data (Federgolf/GolfBox, vindo do Kids 2): o escalão sai do ano
// civil, não do escalão da prova. 04/12/2026 — Matteo Durando (2014) aparecia «Sub 14» no
// Castro Marim U14 em vez de «Sub 12».
import { describe, it, expect } from "vitest";
import { resolveEsc } from "../fpgUtils";
import type { Player } from "../fpgTypes";

const jogador = (extra: Record<string, unknown>): Player =>
  ({ name: "Matteo Durando", escalao: "Sub 14", ...extra }) as unknown as Player;

describe("resolveEsc — ano certo sem data", () => {
  it("usa o ano certo antes do escalão gravado", () => {
    expect(resolveEsc(jogador({ birthYear: 2014 }), new Map(), { tournamentDate: "2026-12-04" })).toBe("Sub 12");
  });
  it("uma estimativa não conta: fica o escalão gravado", () => {
    expect(resolveEsc(jogador({ birthYearEst: 2014 }), new Map(), { tournamentDate: "2026-12-04" })).toBe("Sub 14");
  });
  it("a data completa continua a ganhar ao ano", () => {
    expect(resolveEsc(jogador({ dob: "2012-03-01", birthYear: 2014 }), new Map(), { tournamentDate: "2026-12-04" })).toBe("Sub 14");
  });
});
