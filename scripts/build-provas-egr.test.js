import { describe, expect, it } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { nomeComum, mesmaProva, mesmaPeloCampo, escaloesBatem, paisEmPortugues } = require("./build-provas-egr.js");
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
  it("junta pelo campo a ±10 dias quando o nome não chega (19/12/2026: treze provas apareciam a dobrar)", () => {
    const kick = { id: "intl-gjg-season-kickoff", data: "2027-01-02", nome: "GJG Season Kickoff", local: "Villa Padierna Golf Club — Flamingos Golf Course (Benahavís, Málaga)" };
    const alf = { id: "intl-gjg-season-kickoff-n-2-alferini", data: "2027-01-02", nome: "GJG Season Kickoff Nº2 (Alferini)", local: "Villa Padierna — Alferini Golf Course (Benahavís, Marbella)" };
    expect(mesmaPeloCampo("Villa Padierna (Flamingos)", "GJG Season Kick Off U15", "2027-01-02", [alf, kick])?.id).toBe(kick.id);
    // Uma palavra só (Castle) e nenhuma do nome: o SGF National Matchplay não é o Munster U14.
    const munster = { id: "m", data: "2027-07-06", nome: "Munster U14 Open", local: "Muskerry Golf Club Cahir Park Lahinch Castle" };
    expect(mesmaPeloCampo("Castle Park GC", "SGF National Matchplay", "2027-07-01", [munster])).toBeNull();
    expect(escaloesBatem("Connacht U18 Boys' Open", "Connacht U14 Open")).toBe(false);
    expect(escaloesBatem("Austrian Boys U12", "Austrian Girls & Boys U10–U21")).toBe(true);
    expect(paisEmPortugues("Engalnd")).toBe("Inglaterra");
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
  it("nenhuma prova a dobrar: no mesmo dia com o mesmo nome ou o mesmo campo; país em português", () => {
    const out = JSON.parse(lerDadoPublico("provas-egr-2027.json"));
    const base = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const vistos = new Map();
    for (const p of out.provas.filter((x) => x.ini)) {
      for (const k of [p.ini + "|" + base(p.nome), p.ini + "|@" + p.local]) {
        expect(vistos.get(k), k + " — " + p.id).toBeUndefined();
        vistos.set(k, p.id);
      }
    }
    const juntas = new Set(out.juntar.map((j) => j.id));
    for (const id of ["intl-gjg-season-kickoff", "intl-czech-international-boys-girls", "intl-scottish-u14-open", "intl-irish-u14-u16-boys-open", "intl-french-int-u14-alexis-godillot"]) expect(juntas.has(id), id).toBe(true);
    for (const p of out.provas) expect(p.regiao || "", p.id).not.toMatch(/^(Spain|France|England|Engalnd|Germany|Italy|Scotland|Ireland|Sweden)$/);
  });
});
