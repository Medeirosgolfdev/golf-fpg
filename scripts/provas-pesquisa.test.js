/** A pesquisa de datas e links de 2027 da /provas (scripts/provas-pesquisa-2027.json). */
import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { aplicarPesquisa, PESQUISA } = require("./lib/provas-pesquisa.cjs");

const base = { id: "x", ini: null, fim: null, semDatas: true, dataAprox: "2027-05-01", link: "https://a.pt/morto", links: [{ url: "https://a.pt/res", rotulo: "Resultados de 2026 na fonte" }], egr: { ini: "2026-05-02" }, local: "Campo A" };
const P = (r, mortos = []) => ({ lidoEm: "2026-12-08", provas: { x: r }, mortos });

describe("provas-pesquisa", () => {
  it("uma data só entra com a página onde foi lida", () => {
    expect(() => aplicarPesquisa(base, P({ estado: "confirmada", ini: "2027-05-08", fim: "2027-05-09" }))).toThrow(/sem a página/);
    const p = aplicarPesquisa(base, P({ estado: "confirmada", ini: "2027-05-08", fim: "2027-05-09", campo: "Campo B", fonte: { url: "https://f.pt/cal", citacao: "8-9 Mai", provisorio: true } }));
    expect(p).toMatchObject({ ini: "2027-05-08", fim: "2027-05-09", dias: 2, semDatas: false, dataAprox: null, local: "Campo B", datasFonte: { url: "https://f.pt/cal", provisorio: true } });
    // sem campo de 2027 numa prova do EGR: o campo que lá está é o de 2026
    expect(aplicarPesquisa(base, P({ estado: "confirmada", ini: "2027-05-08", fonte: { url: "https://f.pt/cal" } })).local).toBe("Campo A (campo de 2026)");
  });
  it("procurada e não encontrada: sai do calendário, mesmo que tivesse data", () => {
    const p = aplicarPesquisa({ ...base, ini: "2027-06-01", fim: "2027-06-03", semDatas: false, dataAprox: null }, P({ estado: "nao-publicada", verificado: { url: "https://f.pt/cal", nota: "só tem 2026" } }));
    expect(p).toMatchObject({ ini: null, fim: null, semDatas: true, verificado: { url: "https://f.pt/cal", em: "2026-12-08", nota: "só tem 2026" } });
    expect(aplicarPesquisa(base, P({ estado: "nao-se-realiza" }))).toBeNull();
  });
  it("links: os mortos saem ou são trocados; a página da prova e os resultados vêm da pesquisa", () => {
    const p = aplicarPesquisa(base, P({ estado: "nao-publicada", link: "https://b.pt/prova", resultados2026: "https://b.pt/res26", trocar: [{ de: "https://a.pt/morto", para: null }] }, ["https://a.pt/res"]));
    expect(p.link).toBe("https://b.pt/prova");
    expect(p.links).toEqual([{ url: "https://b.pt/res26", rotulo: "Resultados de 2026" }]);
    // prova que o construtor distinguiu pelo campo: vale o registo do id de base
    expect(aplicarPesquisa({ ...base, id: "x-campo-b" }, P({ estado: "nao-se-realiza" }), "x")).toBeNull();
  });
  it("o ficheiro: cada data tem fonte, e nenhuma é de antes de Dezembro de 2026", () => {
    const rs = Object.entries(PESQUISA.provas);
    expect(rs.length).toBeGreaterThan(300);
    for (const [id, r] of rs) {
      expect(["confirmada", "nao-publicada", "nao-se-realiza", "sem-fonte"], id).toContain(r.estado);
      if (r.ini) {
        expect(r.estado, id).toBe("confirmada");
        expect(r.ini >= "2026-12-01" && r.ini < "2028", id).toBe(true);
        expect(r.fonte.url, id).toMatch(/^https?:\/\//);
        if (r.fim) expect(r.fim >= r.ini, id).toBe(true);
      }
      for (const u of [r.link, r.resultados2026, ...(r.trocar || []).map((t) => t.para)]) if (u) expect(u, id).toMatch(/^https?:\/\//);
    }
  });
});
