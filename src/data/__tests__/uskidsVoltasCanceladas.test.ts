import { describe, it, expect } from "vitest";
import { aplicarVoltasCanceladas } from "../uskidsResultsLoader";
import type { TorneioResult } from "../../ui/uskidsTypes";

const torneio = (r2: unknown[]) => ({
  t: 23670, name: "Holiday Classic 2026", rondas_total: 2,
  escaloes: [{ nome: "Boys 12", rondas: [{ ronda: 1, leaderboard: [{ nome: "A" }] }, { ronda: 2, leaderboard: r2 }] }],
}) as unknown as TorneioResult;

describe("aplicarVoltasCanceladas (Holiday Classic 2026, R2 cancelada pela chuva)", () => {
  it("tira a volta vazia, conta uma volta e deixa o aviso", () => {
    const t = torneio([]);
    aplicarVoltasCanceladas([t]);
    expect(t.escaloes[0].rondas.map(r => r.ronda)).toEqual([1]);
    expect(t.rondas_total).toBe(1);
    expect(t._aviso).toContain("cancelada");
  });
  it("se a volta trouxer jogadores, não lhe toca", () => {
    const t = torneio([{ nome: "A" }]);
    aplicarVoltasCanceladas([t]);
    expect(t.escaloes[0].rondas).toHaveLength(2);
    expect(t._aviso).toBeUndefined();
  });
});
