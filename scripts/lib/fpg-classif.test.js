import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { corpoClassif, queryClassif, posDoRegisto, idadeSexoDoRegisto, parsePos, lugarEhFinal, manterCartoes, voltasDosCartoes, outroScoreId } = require("./fpg-classif.js");

describe("fpg-classif — o pedido da classificação (30/11/2026)", () => {
  it("a «D» da volta 1 é o corpo que os scrapers mandavam, campo a campo", () => {
    expect(corpoClassif("000", "10872")).toEqual({
      Classi: "1", tclub: "000", tcode: "10872",
      classiforder: "1", classiftype: "I", classifroundtype: "D",
      scoringtype: "1", round: "1",
      members: "0", playertypes: "0", gender: "0",
      minagemen: "0", maxagemen: "999", minageladies: "0", maxageladies: "999",
      minhcp: "-8", maxhcp: "99", idfilter: "-1",
      jtStartIndex: "0", jtPageSize: "150", jtSorting: "score_id DESC",
    });
    expect(queryClassif({ inicio: 150 })).toBe("jtStartIndex=150&jtPageSize=150&jtSorting=score_id%20DESC");
  });

  it("a agregada «A» vai com round vazio, ou com a volta pedida", () => {
    expect(corpoClassif("000", "10872", { tipo: "A" })).toMatchObject({ classifroundtype: "A", round: "" });
    expect(corpoClassif("000", "10872", { tipo: "A", volta: 3 })).toMatchObject({ classifroundtype: "A", round: "3" });
  });

  it("o lugar do registo: número, estado da FPG, NS", () => {
    expect(posDoRegisto({ classif_pos: "4", gross_total: "215" })).toBe(4);
    expect(posDoRegisto({ classif_pos: "-", gross_total: "-" })).toBe("-");
    expect(posDoRegisto({ classif_pos: "DQ" })).toBe("DQ");
    expect(posDoRegisto({ classif_pos: "1", gross_total: "NS" })).toBe("NS");
    expect(posDoRegisto({ classif_pos: "3", score_status_id: 99 })).toBe("NS");
    expect(idadeSexoDoRegisto({ player_age: "13", player_gender: "F" })).toEqual({ age: 13, sex: "F" });
    expect(idadeSexoDoRegisto({ player_age: "0", player_gender: "X" })).toEqual({});
    expect(parsePos("T4")).toBe(4);
    expect(parsePos("-")).toBeNull();
  });
});

describe("lugarEhFinal — a regra «é o lugar final?» (= posDaProvaBate da interface)", () => {
  const j = (pos, ...voltas) => ({ pos, grossTotal: voltas.reduce((a, b) => a + b, 0), roundScores: voltas.map((gross) => ({ gross })) });

  it("a agregada da FPG passa, com empates partilhados ou desfeitos", () => {
    expect(lugarEhFinal([j(1, 69, 69), j(2, 69, 69), j(3, 70, 71), j(3, 71, 70), j("-", 77)])).toBe(true);
  });

  it("o lugar da R1 não passa (Castro Marim 2025: Mawene 1.º com 227)", () => {
    expect(lugarEhFinal([j(1, 71, 77, 79), j(6, 72, 69, 69)])).toBe(false);
  });

  it("quem não acabou à frente de quem acabou não passa (2.º Vilamoura Series 2025)", () => {
    expect(lugarEhFinal([j(1, 77, 998), j(2, 77, 74, 81), j(6, 83, 80, 84)])).toBe(false);
    // quem falhou o cut DEPOIS de todos os que acabaram passa
    expect(lugarEhFinal([j(1, 70, 70, 70), j(2, 71, 71, 71), j(3, 80, 80)])).toBe(true);
  });
});

describe("manterCartoes — a FPG deixa de dar um cartão que já tínhamos (962/10086, 29/12/2026)", () => {
  const antigo = { scoreId: "4194", name: "Dan Rowley", grossTotal: 147, parTotal: 72, roundScores: [{ round: 1, gross: 78 }, { round: 2, gross: 69 }] };
  const novo = (x = {}) => ({ scoreId: "5001", name: "Dan Rowley", grossTotal: 147, parTotal: null, roundScores: [], ...x });

  it("mesmo total: ficam os cartões guardados", () => {
    const p = novo();
    expect(manterCartoes([p], [antigo])).toBe(1);
    expect(p.roundScores).toHaveLength(2);
    expect(p.parTotal).toBe(72);
    expect(p.scoreId).toBe("5001"); // o registo novo da FPG
  });

  it("dois jogadores com o mesmo nome na prova: não se adivinha", () => {
    expect(manterCartoes([novo(), novo()], [antigo])).toBe(0);
    expect(manterCartoes([novo()], [antigo, antigo])).toBe(0);
  });

  it("total diferente, outro jogador ou cartão novo: não se toca", () => {
    const casos = [novo({ grossTotal: 220 }), novo({ name: "Outro" }), novo({ grossTotal: 78, roundScores: [{ round: 1, gross: 78 }] })];
    for (const p of casos) {
      const antes = JSON.stringify(p);
      expect(manterCartoes([p], [antigo])).toBe(0);
      expect(JSON.stringify(p)).toBe(antes);
    }
  });
});

describe("cartões de quem a FPG partiu em dois registos (962/10086, 29/12/2026)", () => {
  it("a volta de cada cartão vem do registo agregado", () => {
    expect(voltasDosCartoes({ gross_r1: "-", gross_r2: "-", gross_r3: "74", gross_r4: null }, 1)).toEqual([3]);
    expect(voltasDosCartoes({ gross_r1: "NS", gross_r2: "90", gross_r3: "84", gross_r4: " " }, 3)).toEqual([1, 2, 3]);
    expect(voltasDosCartoes({ gross_r1: "82", gross_r2: "75", gross_r3: null }, 3)).toEqual([1, 2, 3]);
    expect(voltasDosCartoes(undefined, 2)).toEqual([1, 2]);
  });

  it("o outro registo só com o nome único na lista da volta", () => {
    const r1 = [{ player_name: "Adrien Serck", score_id: "3945" }, { player_name: "X", score_id: "1" }, { player_name: "X", score_id: "2" }];
    expect(outroScoreId(r1, "Adrien Serck", "4196")).toBe("3945");
    expect(outroScoreId(r1, "Adrien Serck", "3945")).toBeNull();
    expect(outroScoreId(r1, "X", "9")).toBeNull();
    expect(outroScoreId(r1, "Ninguém", "9")).toBeNull();
  });
});
