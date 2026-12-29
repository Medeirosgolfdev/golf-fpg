import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { normalizeDoralFile, doralEntryToTournament } from "../src/data/major/doral";
import { lerDadoPublico } from "./lib/dados-publicos.js";

const require = createRequire(import.meta.url);
const { lerDistancias, lerDivisoes, paisEAno, converterDivisao } = require("./lib/doral-resultados.js");

const nove = "HOLE 1 2 3 4 5 6 7 8 9 TOTAL YARDAGE 100 100 100 100 100 100 100 100 200 1000 PAR 4 4 4 4 4 4 4 4 4 36";
const pagina = `COURSE: RED TIGER Girls 8-9 ${nove} COURSE: BLUE MONSTER Girls 8-9 ${nove.replace("PAR 4 4", "PAR 5 3")} fim`;
const lida = (rounds, resto = {}) => ({ players: [{ detailId: 7, name: "Ana  Sá", location: "Portugal, 2034", pos: "T2", toPar: 0, total: 36, rounds, ...resto }] });
const volta = (pars, scores = Array(9).fill(4)) => ({ day: 1, date: "Mon, December 21", scores, gross: scores.reduce((a, b) => a + b, 0), pars });
const divisao = { division: "Girls 8-9", name: "Girls 8 & 9 Division" };

describe("scrape-doral-resultados — leitura", () => {
  it("distâncias: par e metros por campo e escalão; totais que não batem são erro", () => {
    const d = lerDistancias(pagina);
    expect(Object.keys(d)).toEqual(["red tiger|girls-8-9", "blue monster|girls-8-9"]);
    expect(d["red tiger|girls-8-9"].metres).toEqual([91, 91, 91, 91, 91, 91, 91, 91, 183]);
    expect(() => lerDistancias(pagina.replace("200 1000", "200 999"))).toThrow(/totais/);
  });
  it("escalões da página de resultados, sem repetidos nem outros links", () => {
    const a = (id, t) => `<a href="/v2tournaments/${id}?x=1">${t}</a>`;
    expect(lerDivisoes(a(1, "Boys 8-9 - Boys 8 &amp; 9 Division") + a(1, "Boys 8-9") + a(2, "Skins")))
      .toEqual([{ tid: "1", division: "Boys 8-9", name: "Boys 8 & 9 Division" }]);
  });
  it("país escrito à mão; o que não se conhece fica como vem, nunca «US»", () => {
    expect(paisEAno("México, 2036")).toEqual({ country: "MX", gradYear: 2036 });
    expect(paisEAno("Romania").country).not.toBe("US");
  });
  it("volta noutro campo leva o seu cartão; par diferente do oficial pára", () => {
    const d = lerDistancias(pagina);
    const [p] = converterDivisao(divisao, lida([volta(d["blue monster|girls-8-9"].par)]), d).players;
    expect([p.name, p.pos, p.country]).toEqual(["Ana Sá", 2, "PT"]);
    expect(p.rounds[0].card).toMatchObject({ course: "Blue Monster", par: [5, 3, 4, 4, 4, 4, 4, 4, 4] });
    expect(converterDivisao(divisao, lida([volta(Array(9).fill(4))]), d).players[0].rounds[0].card).toBeUndefined();
    expect(() => converterDivisao(divisao, lida([volta(Array(9).fill(3))]), d)).toThrow(/par do cartão/);
    expect(() => converterDivisao(divisao, lida([volta(Array(9).fill(4))], { total: 40 }), d)).toThrow(/total/);
  });
});

describe("Doral 2026 — do ficheiro à página", () => {
  const entradas = normalizeDoralFile(JSON.parse(lerDadoPublico("ftm_doral_2026.json")), "x");
  it("9 escalões com resultados, no Red Tiger, com os metros do ano", () => {
    expect(entradas).toHaveLength(9);
    for (const e of entradas) {
      expect(e.course).toBe("Red Tiger");
      expect(e.metres).toHaveLength(e.nineHole ? 9 : 18);
      expect(e.cr).toBeUndefined(); // tees de 2026: o CR habitual do escalão não serve
    }
  });
  it("Boys 14-15: total das 3 voltas e a final no Blue Monster (par 71)", () => {
    const t = doralEntryToTournament(entradas.find((e) => e.category === "Boys 14-15"));
    const [v] = t.players;
    expect([v.name, v.grossTotal, v.toPar]).toEqual(["Léon Godeau", 210, -1]);
    expect(v.roundScores.map((r) => [r.gross, (r.pars ?? t.players[0].par).reduce((a, b) => a + b, 0)])).toEqual([[73, 70], [67, 70], [70, 71]]);
  });
});
