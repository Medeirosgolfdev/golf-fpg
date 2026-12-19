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
  it("o grupo bate com o país da prova (WJGC de Villa Padierna estava em «Nos EUA», 19/12/2026)", () => {
    for (const f of fichasComMeta()) {
      const pais = String(f.pais || "");
      if (f.grupo === "usa") expect(pais, f.nome).toBe("EUA");
      if (f.grupo === "pt") expect(pais, f.nome).toMatch(/^Portugal/);
      if (f.grupo === "eu14" || f.grupo === "u16") expect(pais, f.nome).not.toMatch(/EUA|Portugal/);
    }
    const wjgc = fichasComMeta().find((f) => /WJGC/.test(f.nome));
    expect(wjgc).toMatchObject({ grupo: "eu14", pais: "Espanha" });
  });
  it("o nome para juntar ignora o ano, o «GJG» e os parênteses", () => {
    expect(chaveNome("GJG Madeira Juniors International 2027")).toBe(chaveNome("GJG Madeira Juniors International"));
  });
  it("prova com inscritos no site nunca fica «por confirmar» (Quinta do Lago Junior Open 2026: 27–29 Dez)", () => {
    const out = JSON.parse(lerDadoPublico("provas-intl-2027.json"));
    const adm = JSON.parse(lerDadoPublico("fpg-admissions-draws.json"));
    const qdl = out.provas.find((p) => p.id === "intl-quinta-do-lago-junior-open");
    expect(qdl).toMatchObject({ ini: "2026-12-27", fim: "2026-12-29", semDatas: false });
    expect(qdl.aviso || "").not.toMatch(/por confirmar/i);
    const tk = new Set((Array.isArray(adm) ? adm : Object.values(adm.tournaments || adm)).map((a) => a.ccode + "-" + a.tcode));
    for (const p of [...out.provas.filter((x) => x.inscritos), ...Object.values(out.inscritosPt || {}).map((inscritos) => ({ inscritos }))]) {
      expect(p.inscritos.total).toBeGreaterThan(0);
      for (const q of p.inscritos.quadros) expect(tk.has(q.tkey), q.tkey).toBe(true);
    }
    expect(Object.keys(out.inscritosPt)).toContain("pjt-2026-12-04-morgado-international-junior-classic");
  });
  it("o ficheiro gerado está em dia com as fichas: cada ficha é uma prova ou junta-se a uma de Portugal", () => {
    const out = JSON.parse(lerDadoPublico("provas-intl-2027.json"));
    const pja = JSON.parse(lerDadoPublico("pja-provas-2027.json"));
    expect(out.provas.length + out.juntar.length).toBe(fichasComMeta().length);
    const ids = new Set(pja.provas.map((p) => p.id));
    for (const j of out.juntar) expect(ids.has(j.id), j.id).toBe(true);
    for (const p of out.provas) {
      expect(out.circuitos[p.circ] || p.circ === "gjg", p.id).toBeTruthy();
      // Data só com a página onde foi lida; sem ela, onde se procurou (ou a data provável da ficha).
      if (p.ini) { expect(p.fim >= p.ini, p.id).toBe(true); expect(p.datasFonte && p.datasFonte.url, p.id).toMatch(/^https?:/); }
      else expect(p.verificado || p.dataAprox, p.id).toBeTruthy();
    }
  });
});
