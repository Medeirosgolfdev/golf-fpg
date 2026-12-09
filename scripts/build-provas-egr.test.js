import { describe, expect, it } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { nomeComum, mesmaProva } = require("./build-provas-egr.js");
const { lerDadoPublico } = require("./lib/dados-publicos.js");

describe("build-provas-egr", () => {
  it("o nome da prova é o que os quadros têm em comum, sem o ano", () => {
    expect(nomeComum(["Bavarian Youth Open U14 Boys 2026", "Bavarian Youth Open U14 Girls 2026"])).toBe("Bavarian Youth Open U14");
  });
  it("junta só a mesma prova: palavras distintivas em comum e o mesmo escalão", () => {
    const evian = { nome: "Amundi Evian Juniors Cup", completo: "The Amundi Evian Juniors Cup" };
    expect(mesmaProva("The Amundi Evian Juniors Cup 2026", evian)).toBe(true);
    const connacht = { nome: "Connacht U14 Open", completo: "Connacht U14 Open (Irlanda)" };
    expect(mesmaProva("Connacht U18 Girls' Open Championship 2026", connacht)).toBe(false);
    expect(mesmaProva("Scottish Boys Open 2026", { nome: "Scottish Girls U16 Open", completo: "" })).toBe(false);
  });
  it("o ficheiro gerado: cada prova é de 2026, com quadros, sexos e data provável; o que se junta existe", () => {
    const out = JSON.parse(lerDadoPublico("provas-egr-2027.json"));
    const ids = new Set([
      ...JSON.parse(lerDadoPublico("pja-provas-2027.json")).provas.map((p) => p.id),
      ...JSON.parse(lerDadoPublico("provas-intl-2027.json")).provas.map((p) => p.id),
    ]);
    expect(out.provas.length).toBeGreaterThan(150);
    for (const p of out.provas) {
      expect(p.circ, p.id).toBe("egr");
      expect(ids.has(p.id), p.id).toBe(false);
      expect(p.egr.ano, p.id).toBe(2026);
      expect(p.egr.quadros.length, p.id).toBeGreaterThan(0);
      // A data de 2027 só entra com a página onde foi lida (pesquisa de 08/12/2026); sem ela fica «sem data».
      if (p.semDatas) { expect(p.ini, p.id).toBeNull(); expect(p.dataAprox, p.id).toMatch(/^2027-\d\d-\d\d$/); }
      else { expect(p.ini, p.id).toMatch(/^2027-\d\d-\d\d$/); expect(p.fim >= p.ini, p.id).toBe(true); expect(p.datasFonte.url, p.id).toMatch(/^https?:/); }
      for (const s of p.sexos || []) expect(["M", "F"]).toContain(s);
    }
    for (const j of out.juntar) expect(ids.has(j.id), j.id).toBe(true);
    expect(new Set(out.provas.map((p) => p.id)).size, "ids repetidos").toBe(out.provas.length);
    expect(out.provas.filter((p) => !p.semDatas).length).toBeGreaterThan(150);
  });
});
