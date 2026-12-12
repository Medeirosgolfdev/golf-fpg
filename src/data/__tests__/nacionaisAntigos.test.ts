/**
 * Nacionais com o nome abreviado (11/12/2026). A FPG escreveu os de 2004 como «CAMP. NACIONAL DE
 * JOVENS SUB-12» e os de Clubes de 2010 como «Camp. Nac. de Clubes Sub-18 - 2010»: ficaram de fora
 * do fpg-nacionais-historico.json (`rebuild-nacionais-historico.js --novos` juntou-os) e, já lá
 * dentro, a análise só reconhecia «Campeonato Nacional» por extenso — /titulos/nacional começava
 * em 2005.
 */
import { describe, it, expect } from "vitest";
import { lerDadoPublico } from "../../../scripts/lib/dados-publicos.js";
import { buildJovensAnalise } from "../jovensAnaliseData";
import { provaPorExtenso, shortTournamentName } from "../../utils/format";
import type { Tournament } from "../fpgTypes";

describe("nomes abreviados de provas da FPG", () => {
  it("provaPorExtenso escreve «Camp.» e «Nac.» por extenso", () => {
    expect(provaPorExtenso("CAMP.NACIONAL DE JOVENS SUB-12")).toBe("Campeonato NACIONAL DE JOVENS SUB-12");
    expect(provaPorExtenso("CAMP. NACIONAL DE JOVENS SUB-14")).toBe("Campeonato NACIONAL DE JOVENS SUB-14");
    expect(provaPorExtenso("Camp. Nac. de Clubes Sub-18 - 2010")).toBe("Campeonato Nacional de Clubes Sub-18 - 2010");
    expect(provaPorExtenso("Campeonato Nacional de Jovens Sub 12 H")).toBe("Campeonato Nacional de Jovens Sub 12 H");
    expect(provaPorExtenso(null)).toBe("");
  });
  it("o nome curto trata-os como os por extenso", () => {
    expect(shortTournamentName("CAMP.NACIONAL DE JOVENS SUB-12")).toBe("CNJ SUB-12");
    expect(shortTournamentName("Camp. Nac. de Clubes Sub-18 - 2010")).toBe("Nacional Clubes Sub-18 - 2010");
    expect(shortTournamentName("Campeonato Nacional de Jovens Sub 12 H")).toBe("CNJ Sub 12 H");
  });
});

describe("/titulos/nacional com os dados reais", () => {
  const { tournaments } = JSON.parse(lerDadoPublico("fpg-nacionais-historico.json")) as { tournaments: Tournament[] };
  it("o ficheiro tem o Nacional de Jovens 2004 (Quinta do Brinçal) e o de Clubes 2010 (Estela)", () => {
    const k = (t: Tournament) => `${t.ccode}/${t.tcode}`;
    const tem = new Set(tournaments.map(k));
    for (const x of ["000/00011", "000/00012", "000/00013", "000/00014", "000/00259", "000/00260"]) expect(tem.has(x)).toBe(true);
  });
  it("2004 tem campeões em Sub-12 a Sub-18, rapazes e raparigas (quadros mistos, como até 2017)", () => {
    // Como a TitulosPage: os de Clubes ficam de fora da grelha.
    const a = buildJovensAnalise(tournaments.filter((t) => !/de\s+clubes/i.test(t.name || "")), {});
    const c2004 = a.nacionalChampions.filter((c) => c.year === 2004).map((c) => [c.escalao, c.sex, c.champion.name]);
    expect(c2004).toEqual([
      ["Sub 12", "F", "Magda Carrilho"], ["Sub 12", "M", "Tomas Silva"],
      ["Sub 14", "F", "Joana Silva Pinto"], ["Sub 14", "M", "Pedro Figueiredo"],
      ["Sub 16", "F", "Sofia Ferreira"], ["Sub 16", "M", "Bernardo Frère"],
      ["Sub 18", "F", "Joana Morais"], ["Sub 18", "M", "Manuel Violas Jr"],
    ]);
    expect(Math.min(...a.years)).toBe(2004);
  });
  it("cada campeão e vice traz o HCP com que jogou a prova (o do cartão da FPG)", () => {
    // Pedido da Mariana (11/12/2026): «aqui tb poderia estar o HCP do atleta no momento».
    const a = buildJovensAnalise(tournaments.filter((t) => !/de\s+clubes/i.test(t.name || "")), {});
    const pedro = a.nacionalChampions.find((c) => c.year === 2004 && c.escalao === "Sub 14" && c.sex === "M");
    expect(pedro?.champion.hcp).toBe(3.1);
    const porProva = new Map(tournaments.map((t) => [`${t.ccode}/${t.tcode}`, t]));
    for (const c of a.nacionalChampions) {
      for (const e of [c.champion, c.runnerUp]) {
        if (!e?.fed) continue;
        const jog = porProva.get(`${c.ccode}/${c.tcode}`)?.players.find((p) => String(p.fedCode ?? "") === e.fed);
        expect(jog, `${c.year} ${c.escalao} ${e.name}`).toBeTruthy();
        expect(e.hcp).toBe(typeof jog?.hcpExact === "number" ? jog.hcpExact : null);
      }
    }
  });
  it("«Camp. Nac. de Clubes» não dá títulos individuais, mesmo sem o filtro da página", () => {
    const a = buildJovensAnalise(tournaments.filter((t) => t.date?.startsWith("2010")), {});
    expect(a.nacionalChampions.some((c) => c.tcode === "00259" || c.tcode === "00260")).toBe(false);
  });
});
