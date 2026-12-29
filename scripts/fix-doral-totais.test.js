import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { corrigirDivisao } = require("./fix-doral-totais.js");
const { lerDadoPublico } = require("./lib/dados-publicos.js");

const par71 = [5, 4, 4, 3, 4, 4, 4, 5, 3, 5, 3, 5, 3, 4, 3, 4, 4, 4];
const prova = (toPar) => ({
  division: "Boys 16-18", par: par71, parTotal: 71,
  players: [{ id: "x", name: "A", pos: 1, toPar, total: 75, rounds: [69, 74, 75].map((gross) => ({ gross })) }],
});
const soma = (xs) => xs.reduce((a, b) => a + b, 0);

describe("fix-doral-totais", () => {
  it("o total passa a ser a soma das voltas quando bate com o ±par oficial", () => {
    const d = prova(2);
    expect(corrigirDivisao(2025, d, () => {})).toBe(2); // par do ano + total
    expect(d.parTotal).toBe(72);
    expect(d.players[0].total).toBe(218);
    expect(corrigirDivisao(2025, d, () => {})).toBe(0); // idempotente
  });
  it("não toca no total que não bate com o ±par", () => {
    const d = prova(9), avisos = [];
    corrigirDivisao(2025, d, (m) => avisos.push(m));
    expect(d.players[0].total).toBe(75);
    expect(avisos).toHaveLength(1);
  });
  it("nos ficheiros publicados o total é a soma das voltas, em todos os anos", () => {
    for (let ano = 2018; ano <= 2026; ano++) {
      const f = lerDadoPublico(`ftm_doral_${ano}.json`);
      const data = typeof f === "string" ? JSON.parse(f) : f;
      const maus = data.divisions.flatMap((d) => d.players
        .filter((p) => p.total != null && p.rounds.length && soma(p.rounds.map((r) => r.gross)) !== p.total)
        .map((p) => `${ano} ${d.division} ${p.name}`));
      expect(maus).toEqual([]);
    }
  });
});
