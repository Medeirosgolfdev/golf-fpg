import { describe, expect, it } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { lerDatas, chaveNome } = require("./build-provas-intl.js");
const { lerDadoPublico } = require("./lib/dados-publicos.js");
const { fichasComMeta } = require("./lib/intl-2027.cjs");

describe("build-provas-intl", () => {
  it("lê as datas só quando o texto começa por elas", () => {
    expect(lerDatas("3–5 Ago 2027")).toEqual({ ini: "2027-08-03", fim: "2027-08-05" });
    expect(lerDatas("31 Jan–3 Fev 2027 (treino 31 Jan)")).toEqual({ ini: "2027-01-31", fim: "2027-02-03" });
    expect(lerDatas("30 Abr – 2 Mai 2027")).toEqual({ ini: "2027-04-30", fim: "2027-05-02" });
    expect(lerDatas("Por publicar. Aproximação: 3–5 Ago 2027")).toBeNull();
    expect(lerDatas(null)).toBeNull();
  });
  it("o nome para juntar ignora o ano, o «GJG» e os parênteses", () => {
    expect(chaveNome("GJG Madeira Juniors International 2027")).toBe(chaveNome("GJG Madeira Juniors International"));
  });
  it("o ficheiro gerado está em dia com as fichas: cada ficha é uma prova ou junta-se a uma de Portugal", () => {
    const out = JSON.parse(lerDadoPublico("provas-intl-2027.json"));
    const pja = JSON.parse(lerDadoPublico("pja-provas-2027.json"));
    expect(out.provas.length + out.juntar.length).toBe(fichasComMeta().length);
    const ids = new Set(pja.provas.map((p) => p.id));
    for (const j of out.juntar) expect(ids.has(j.id), j.id).toBe(true);
    for (const p of out.provas) {
      expect(out.circuitos[p.circ] || p.circ === "gjg", p.id).toBeTruthy();
      if (p.ini) expect(p.fim >= p.ini, p.id).toBe(true);
      else expect(p.dataAprox, p.id).toMatch(/^\d{4}-\d\d-\d\d$/);
    }
  });
});
