import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { juntaFicha, fechaIdades } = require("./build-course-hole-field.js");

// «Quem jogou aqui» da Previsão: birdies/pares/bogeys por buraco de cada
// campo e tee, a partir das fichas dos nossos jogadores seguidos.
describe("build-course-hole-field — juntaFicha", () => {
  it("conta birdie ou melhor / par / bogey ou pior por buraco, campo e tee", () => {
    const acc = {};
    const ficha = (g) => ({
      DATA: [{ rounds: [{ scoreId: "1", courseKey: "oeiras green valley", tee: "Vermelhas" }] }],
      HOLES: { 1: { g, p: [4, 4, 3] } },
    });
    juntaFicha(acc, "100", ficha([3, 4, 5]));
    juntaFicha(acc, "200", ficha([5, 0, 2])); // 0 = não jogado, fica de fora
    const t = acc["oeiras green valley"].VERMELHAS;
    expect(t.r).toBe(2);
    expect(t.jog.size).toBe(2);
    expect(t.h[0]).toEqual([2, 1, 0, 1]); // 3 (birdie) e 5 (bogey) num par 4
    expect(t.h[1]).toEqual([1, 0, 1, 0]); // só o par
    expect(t.h[2]).toEqual([2, 1, 0, 1]); // 5 num par 3 (pior que bogey) e 2 (birdie)
  });

  it("por idade: só cartões de 18 buracos, cada jogador conta uma vez, duplos bogeys contados", () => {
    // «onde é que os sub-14 de primeiro ano costumam perder pancadas naquele campo» (10/12/2026)
    const acc = {};
    const par = new Array(18).fill(4);
    const volta = (id, date) => ({ scoreId: id, courseKey: "quinta do peru", tee: "Amarelas", date });
    const mais = (h, v) => par.map((p, i) => (i === h ? p + v : p));
    // A (13 anos em 2025): 3 voltas, +1 no buraco 9 em todas; B (13 anos em 2025): 1 volta, +3 no 9
    juntaFicha(acc, "A", { DATA: [{ rounds: [volta("1", "01-03-2025"), volta("2", "02-03-2025"), volta("3", "03-03-2025")] }],
      HOLES: { 1: { g: mais(8, 1), p: par }, 2: { g: mais(8, 1), p: par }, 3: { g: mais(8, 1), p: par } } }, { sexo: "M", ano: 2012 });
    juntaFicha(acc, "B", { DATA: [{ rounds: [volta("4", "05-06-2025"), volta("5", "05-06-2026")] }],
      HOLES: { 4: { g: mais(8, 3), p: par }, 5: { g: mais(8, 3).slice(0, 9), p: par.slice(0, 9) } } }, { sexo: "M", ano: 2012 });
    const i = fechaIdades(acc["quinta do peru"].AMARELAS.idades);
    expect(Object.keys(i)).toEqual(["M13"]); // a volta de 9 buracos de 2026 não entra
    expect(i.M13.r).toBe(4);
    expect(i.M13.j).toBe(2);
    expect(i.M13.m[8]).toBe(2); // (1 + 3) / 2 — não (1+1+1+3)/4
    expect(i.M13.m[0]).toBe(0);
    expect(i.M13.d[8]).toBe(1); // só a volta do B foi duplo bogey ou pior
    // «quem mais joga aqui» só com ≥4 cartões no ano: nem o A (3) nem o B (1)
    expect(i.M13.p).toBeUndefined();
  });

  it("quem mais joga aqui: ≥4 cartões no ano, com par ou melhor e duplos por buraco e o gross da volta", () => {
    // «o William Gao e o David Filip, que são os jogadores daquele campo… tanto no 1.º como no 2.º ano»
    const acc = {};
    const par = new Array(18).fill(4);
    const rounds = [1, 2, 3, 4].map(n => ({ scoreId: String(n), courseKey: "x", tee: "AMARELAS", date: `0${n}-05-2025`, gross: 72 + n }));
    const HOLES = Object.fromEntries(rounds.map((r, k) => [r.scoreId, { g: par.map((p, i) => (i === 17 ? p + (k < 2 ? 2 : 1) : p)), p: par }]));
    juntaFicha(acc, "G", { DATA: [{ rounds }], HOLES }, { sexo: "M", ano: 2012 });
    const p = fechaIdades(acc.x.AMARELAS.idades).M13.p;
    expect(p).toHaveLength(1);
    expect(p[0].f).toBe("G");
    expect(p[0].r).toBe(4);
    expect(p[0].m[17]).toBe(1.5);
    expect(p[0].d[17]).toBe(2);
    expect(p[0].z[17]).toBe(0); // nunca fez par no 18
    expect(p[0].z[0]).toBe(4);
    expect(p[0].g).toEqual([73, 76]); // o gross gravado da volta
  });

  it("ignora voltas sem buraco a buraco", () => {
    const acc = {};
    juntaFicha(acc, "100", { DATA: [{ rounds: [{ scoreId: "9", courseKey: "x", tee: "AZUIS" }] }], HOLES: {} });
    expect(acc).toEqual({});
  });
});
