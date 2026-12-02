/**
 * O modelo da «dificuldade real» das marcas tem de recuperar efeitos conhecidos: dados
 * simulados com jogadores de níveis diferentes, marcas com dificuldade conhecida, meses e tipos
 * de prova com efeito, e ruído. Se o ajuste ou a centragem por sexo se estragarem, parte aqui.
 */
import { describe, it, expect } from "vitest";
import L from "./modelo-lib.js";

function simular({ seed = 7, jogadores = 160, voltasPorJogador = 24 } = {}) {
  const rnd = L.gerador(seed);
  const normal = () => { let u = 0; for (let i = 0; i < 12; i++) u += rnd(); return u - 6; };
  const marcasM = { "a|Brancas|M": 1.5, "b|Brancas|M": -1.0, "c|Amarelas|M": 0.0, "d|Amarelas|M": -2.0, "e|Brancas|M": 0.5 };
  const marcasF = { "a|Azuis|F": 0.8, "c|Vermelhas|F": -0.8 };
  const mes = { "03": 0.6, "07": -0.8, "10": 0.0 };
  const tipos = { stableford: -0.7, gross: 0.5 };
  const voltas = [];
  for (let p = 0; p < jogadores; p++) {
    const sx = p % 4 === 0 ? "F" : "M";
    const nivel = 4 * normal();
    const ms = Object.keys(sx === "M" ? marcasM : marcasF);
    for (let k = 0; k < voltasPorJogador; k++) {
      const c = ms[Math.floor(rnd() * ms.length)];
      const [key, tee] = c.split("|");
      const m = Object.keys(mes)[Math.floor(rnd() * 3)];
      const scoring = rnd() < 0.5 ? "Stableford Net" : "Gross";
      const prova = Math.floor(rnd() * 40);
      const ef = (sx === "M" ? marcasM : marcasF)[c] + mes[m] + tipos[/Stableford/.test(scoring) ? "stableford" : "gross"];
      const hi = 5;
      voltas.push({ key, tee, sx, fed: String(p), ano: "2025", data: `2025-${m}-${String(1 + (prova % 27)).padStart(2, "0")}`, tid: "t" + prova + c,
        hi, sd: hi + nivel + ef + 1.5 * normal(), sdOficial: null, fonte: "fpg", origem: "fpg", scoring });
    }
  }
  return { voltas, marcasM, marcasF, mes, tipos };
}
const centrar = (o) => { const m = Object.values(o).reduce((a, b) => a + b, 0) / Object.keys(o).length; return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v - m])); };

describe("modelo da dificuldade real das marcas", () => {
  const sim = simular();
  const M = L.montar(L.filtrar(sim.voltas, { maxHi: 10, minJogAno: 4 }));
  const base = L.ajustar(M, new Float64Array(M.n).fill(1));
  const ef = Object.fromEntries(M.facs[1].L.map((c, k) => [c, base.ef[1][k]]));

  it("recupera a dificuldade das marcas, centrada por sexo", () => {
    // as marcas aparecem com pesos quase iguais, por isso a centragem ponderada ≈ simples
    for (const [c, v] of Object.entries({ ...centrar(sim.marcasM), ...centrar(sim.marcasF) })) expect(ef[c]).toBeCloseTo(v, 0);
    // a ordem das marcas dos rapazes sai certa
    const ordem = Object.keys(sim.marcasM).sort((a, b) => ef[a] - ef[b]);
    expect(ordem).toEqual(Object.keys(sim.marcasM).sort((a, b) => sim.marcasM[a] - sim.marcasM[b]));
  });

  it("separa o efeito do mês e do tipo de prova", () => {
    const tipo = Object.fromEntries(M.facs[3].L.map((f, k) => [f, base.ef[3][k]]));
    expect(tipo.gross - tipo.stableford).toBeGreaterThan(0.9);
    expect(tipo.gross - tipo.stableford).toBeLessThan(1.5);
    const mes = Object.fromEntries(M.facs[2].L.map((m, k) => [m, base.ef[2][k]]));
    expect(mes["03"] - mes["07"]).toBeGreaterThan(1.1);
    expect(mes["03"] - mes["07"]).toBeLessThan(1.7);
  });

  it("avaliarMarcas: confirma as marcas com efeito grande e não as que estão no zero", () => {
    const S = { M, A: base };
    const av = L.avaliarMarcas({ M, A: base }, S, { B: 60 }).filter(Boolean);
    const de = Object.fromEntries(av.map((r) => [r.c, r]));
    expect(de["a|Brancas|M"].estado).toBe("confirmado");   // +1,5 (centrado ≈ +1,6)
    expect(de["d|Amarelas|M"].estado).toBe("confirmado");  // −2,0
    for (const r of av) { expect(r.se).toBeGreaterThan(0); expect(r.icLo).toBeLessThan(r.icHi); expect(r.seJogador).not.toBeNull(); }
  });

  it("o bootstrap por prova é determinista e dá um erro-padrão razoável", () => {
    const a = L.bootstrap(M, base, 30, 11), b = L.bootstrap(M, base, 30, 11);
    expect(a[0]).toEqual(b[0]);
    const se = L.desvio(a[0]);
    expect(se).toBeGreaterThan(0.01);
    expect(se).toBeLessThan(0.6);
  });
});

describe("grupos que não partilham jogadores (escalões da USKids)", () => {
  it("centra cada grupo à parte e recusa um jogador-ano em dois grupos", () => {
    const rnd = L.gerador(3);
    const V = [];
    const verdade = { "x|1|B9": 2, "y|1|B9": -2, "x|2|B12": 1, "z|2|B12": -1 };
    for (let p = 0; p < 60; p++) {
      const g = p % 2 ? "B9" : "B12";
      const ms = Object.keys(verdade).filter((c) => c.endsWith(g));
      for (let k = 0; k < 10; k++) {
        const c = ms[k % 2];
        V.push({ j: `${p}|2025`, c, m: "06", f: "local", prova: "t" + (k % 5) + c, sx: g, y: 80 + p / 3 + verdade[c] + (rnd() - 0.5) });
      }
    }
    const M = L.montar(V);
    const b = L.ajustar(M, new Float64Array(M.n).fill(1));
    const ef = Object.fromEntries(M.facs[1].L.map((c, k) => [c, b.ef[1][k]]));
    for (const [c, v] of Object.entries(verdade)) expect(ef[c]).toBeCloseTo(v, 1);
    expect(() => L.montar([...V, { ...V[0], c: "x|1|B9", sx: "B9", j: V.find((v) => v.sx === "B12").j }])).toThrow(/dois grupos/);
  });
});

describe("filtros e estado", () => {
  it("tira HI 0, HI acima do máximo, anos fora da janela e jogadores-ano com poucas voltas", () => {
    const v = (o) => ({ key: "a", tee: "B", sx: "M", fed: "1", ano: "2025", data: "2025-05-01", tid: "x", hi: 5, sd: 8, sdOficial: null, fonte: "fpg", ...o });
    const V = [v({ hi: 0 }), v({ hi: 12 }), v({ ano: "2023", data: "2023-05-01" }), v({}), v({}), v({}), v({}), v({ fed: "2" })];
    const F = L.filtrar(V, { maxHi: 10, anos: ["2025"], minJogAno: 4 });
    expect(F.length).toBe(4);
    expect(F.every((x) => x.fed === "1" && x.hi === 5)).toBe(true);
  });

  it("usa o SD oficial (com PCC) quando o há", () => {
    const F = L.filtrar([1, 2, 3, 4].map(() => ({ key: "a", tee: "B", sx: "M", fed: "1", ano: "2025", data: "2025-05-01", hi: 5, sd: 9, sdOficial: 8 })), { minJogAno: 4 });
    expect(F[0].y).toBe(3);
  });

  it("sem os da casa: tira quem joga ≥ 4 voltas e ≥ 40 % das suas voltas nesse campo", () => {
    const V = [];
    for (let i = 0; i < 6; i++) V.push({ key: "casa", tee: "B", sx: "M", fed: "1", ano: "2025", data: "2025-05-01", hi: 5, sd: 8 });
    for (let i = 0; i < 4; i++) V.push({ key: "fora", tee: "B", sx: "M", fed: "1", ano: "2025", data: "2025-05-01", hi: 5, sd: 8 });
    const F = L.filtrar(V, { semCasa: true });
    expect(F.every((x) => x.key === "fora")).toBe(true);
  });

  it("modalidade: jovens pela origem, clube pela modalidade da FPG", () => {
    expect(L.tipoDeProva({ origem: "jovens", scoring: "Stableford Net" })).toBe("jovens");
    expect(L.tipoDeProva({ origem: "clube", scoring: "Stableford Net", fonte: "site" })).toBe("stableford");
    expect(L.tipoDeProva({ origem: "clube", scoring: null, fonte: "site" })).toBe("clube-sem-modalidade");
    expect(L.tipoDeProva({ origem: "fpg", scoring: "Medal Net", fonte: "fpg" })).toBe("medal");
  });

  it("estado da marca segue os critérios por ordem", () => {
    const base = { n: 100, provas: 10, jogadores: 30, se: 0.3, ef: -1.2, maxProva: 20, maxJogador: 10, efSemCasa: -1.0, nSemCasa: 50, significativo: true, lopoOk: true };
    expect(L.estadoDaMarca(base)).toBe("confirmado");
    expect(L.estadoDaMarca({ ...base, jogadores: 3 })).toBe("insuficiente");
    expect(L.estadoDaMarca({ ...base, n: 19 })).toBe("insuficiente");
    expect(L.estadoDaMarca({ ...base, provas: 2 })).toBe("insuficiente");
    expect(L.estadoDaMarca({ ...base, ef: -0.5 })).toBe("sem-diferenca");
    expect(L.estadoDaMarca({ ...base, significativo: false })).toBe("sem-diferenca");
    expect(L.estadoDaMarca({ ...base, maxProva: 60 })).toBe("concentrado");
    expect(L.estadoDaMarca({ ...base, maxJogador: 45 })).toBe("concentrado");
    expect(L.estadoDaMarca({ ...base, lopoOk: false })).toBe("concentrado");
    expect(L.estadoDaMarca({ ...base, efSemCasa: -0.3 })).toBe("casa");
    expect(L.estadoDaMarca({ ...base, efSemCasa: 0.4 })).toBe("casa");
    expect(L.estadoDaMarca({ ...base, efSemCasa: null })).toBe("casa");
    expect(L.estadoDaMarca({ ...base, nSemCasa: 10 })).toBe("sem-visitantes");
    expect(L.estadoDaMarca({ ...base, modalidadeOk: false })).toBe("modalidade");
    expect(L.estadoDaMarca({ ...base, especOk: false })).toBe("modelo");
    expect(L.estadoDaMarca({ ...base, desligada: true })).toBe("insuficiente");
    expect(L.estadoDaMarca({ ...base, provas: 4 })).toBe("insuficiente");
    // com 5 torneios o limiar é t(4) = 2,776: −1,2 / 0,5 = 2,4 não chega; com 10 torneios t(9) = 2,262 também não
    expect(L.estadoDaMarca({ ...base, provas: 5, se: 0.5 })).toBe("sem-diferenca");
    expect(L.estadoDaMarca({ ...base, provas: 200, se: 0.5 })).toBe("confirmado");
  });

  it("limiar t de Student a 95 %", () => {
    expect(L.tCrit(1)).toBeCloseTo(12.706, 3);
    expect(L.tCrit(4)).toBeCloseTo(2.776, 3);
    expect(L.tCrit(30)).toBeCloseTo(2.042, 3);
    expect(L.tCrit(120)).toBeCloseTo(1.98, 2);
    expect(L.tCrit(0)).toBe(Infinity);
  });

  it("a prova é o torneio, juntando as categorias do mesmo campo e dia", () => {
    const v = (tid, key, data) => ({ key, tee: "B", sx: "M", fed: "1", ano: "2025", data, tid, hi: 5, sd: 8 });
    // torneio t1 com dois dias; t2 no mesmo campo e dia que o 1.º dia de t1 (outra categoria)
    const F = L.filtrar([v("t1", "a", "2025-05-01"), v("t1", "a", "2025-05-02"), v("t2", "a", "2025-05-01"), v("t3", "a", "2025-06-01")], { minJogAno: 1 });
    expect(new Set(F.map((x) => x.prova)).size).toBe(2);
    expect(F[0].prova).toBe(F[1].prova);
    expect(F[0].prova).toBe(F[2].prova);
  });

  it("os da casa contam-se por CLUBE (percursos do mesmo clube juntos) e, nas ilhas, por quem lá vive", () => {
    const v = (key, i) => ({ key, tee: "B", sx: "M", fed: "1", ano: "2025", data: `2025-05-${String(10 + i).padStart(2, "0")}`, hi: 5, sd: 8 });
    // 3 + 3 voltas em dois percursos do mesmo clube (30 % cada, 60 % juntos) e 4 fora
    const V = [0, 1, 2].map((i) => v("ss-a", i)).concat([3, 4, 5].map((i) => v("ss-b", i)), [6, 7, 8, 9].map((i) => v("fora" + (i % 2), i)));
    const porPercurso = L.filtrar(V, { semCasa: true });
    expect(porPercurso.length).toBe(10);
    const porClube = L.filtrar(V, { semCasa: true, clubeDe: (k) => (k.startsWith("ss-") ? "ss" : k) });
    expect(porClube.length).toBe(4);
    expect(porClube.every((x) => x.key.startsWith("fora"))).toBe(true);
    // 3 voltas em 10 numa ilha (30 % ≥ 25 %): saem as da ilha
    const W = [0, 1, 2].map((i) => v("ilha", i)).concat([3, 4, 5, 6, 7, 8, 9].map((i) => v("fora" + (i % 3), i)));
    const semIlha = L.filtrar(W, { semCasa: true, regiaoDe: (k) => (k === "ilha" ? "Ilha" : null) });
    expect(semIlha.some((x) => x.key === "ilha")).toBe(false);
  });

  it("Benjamini-Hochberg e p-valor normal", () => {
    expect(L.benjaminiHochberg([0.001, 0.04, 0.03, 0.5], 0.1)).toEqual([true, true, true, false]);
    expect(L.benjaminiHochberg([0.2, 0.3], 0.1)).toEqual([false, false]);
    expect(L.pNormal(1.96)).toBeCloseTo(0.05, 3);
    expect(L.pNormal(0)).toBeCloseTo(1, 6);
  });
});
