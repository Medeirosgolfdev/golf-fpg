/** O que partia a 1 de Janeiro (29/12/2026): ver docs/claude/workflows.md, «Viragem do ano». */
import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const req = createRequire(import.meta.url);
const { estadoDaEpoca } = req("./build-om-cgss-junior.js");
const { jobfileToFfgolf, totaisDoPar } = req("./scrape-ffgolf-gg-fetch.js");

describe("Ordem de Mérito Júnior: épocas", () => {
  it("2026 aberta até um mês depois do fecho, depois fechada; 2027 sem regulamento", () => {
    expect(estadoDaEpoca(2026, new Date("2026-11-20T12:00:00Z"))).toBe("aberta");
    expect(estadoDaEpoca(2026, new Date("2027-01-03T22:30:00Z"))).toBe("fechada");
    expect(estadoDaEpoca(2027, new Date("2027-01-03T22:30:00Z"))).toBe("sem-regulamento");
  });
});

describe("provas FFG só com ±par (GP National U12 2026)", () => {
  const jf = {
    tournament: "GP", startDate: "2026-03-14", endDate: "2026-03-14",
    divisions: [{ division: "Garçons", players: [
      { detailId: "1", pos: "1", name: "A", toPar: -2, total: null, roundGross: [], rounds: [] },
      { detailId: "2", pos: "2", name: "B", toPar: null, total: null, roundGross: [], rounds: [] },
    ] }],
  };
  const conv = (pares) => {
    const out = jobfileToFfgolf(jf, { slug: "x", year: 2026, gg_page: "1" }, "9");
    out.courses = pares.map((parTotal) => ({ parTotal }));
    return out;
  };
  it("fica com as datas do evento (sem elas nunca fechava)", () => {
    const out = conv([72]);
    expect([out.dateStart, out.dateEnd]).toEqual(["2026-03-14", "2026-03-14"]);
  });
  it("um só par e uma só volta → pancadas; sem ±par fica sem total", () => {
    const out = conv([72, 72]);
    expect(totaisDoPar(out)).toBe(1);
    expect(out.players.map((p) => p.total)).toEqual([70, null]);
    expect(out.rounds).toBe(1);
  });
  it("tees de pares diferentes ou vários dias → não se deriva nada", () => {
    expect(totaisDoPar(conv([72, 71]))).toBe(0);
    expect(totaisDoPar({ ...conv([72]), dateEnd: "2026-03-15" })).toBe(0);
  });
});

it("nenhuma rotina tem o ano escrito à mão (a da OM segue a época com regulamento)", () => {
  const dir = path.join(__dirname, "..", ".github", "workflows");
  const maus = [];
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".yml") && x !== "update-om-cgss-junior.yml")) {
    fs.readFileSync(path.join(dir, f), "utf8").split(/\r?\n/).forEach((l, i) => {
      if (/^\s*(#|description:)/.test(l)) return;
      if (/--(years?|seasons|anos)[ =]"?20\d\d|YEARS?=20\d\d/.test(l)) maus.push(`${f}:${i + 1}`);
    });
  }
  expect(maus).toEqual([]);
});
