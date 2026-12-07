import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { podeEntrar, hcpUsado, data2027, escaloesDoJogador, recentes, lugarPorTotal, melhores, lerEndereco, escreverEndereco, escaloesVistos, passaPT, fmtSobreCR, fmtHcpMax, NIVEIS as NIVEIS_PAGINA } from "../ranking-pja/egr.mjs";

const require = createRequire(import.meta.url);
const b = require("./build-pja-egr.js");
const { CIRCUITOS, ELEGIBILIDADE, NIVEIS, ESCALOES } = require("./pja-egr.config.cjs");

/** Jogador com voltas `v` (pancadas), lugar e pontos EGR. */
const j = (posNum, egrPoints, ...v) => ({ posNum, egrPoints, r1: v[0], r2: v[1], r3: v[2] });

describe("build-pja-egr — estimativa", () => {
  // CR 70: médias sobre o CR = −2, 0, +3, +6, +10
  const ps = [j(1, 100, 68, 68), j(2, 80, 70, 70), j(3, 50, 73, 73), j(4, 20, 76, 76), j(5, 0, 80, 80)];

  it("dá lugar e pontos pela mediana dos 3 jogadores mais próximos", () => {
    expect(b.estimar(ps, 70, 0)).toEqual([2, 80]);
    expect(b.estimar(ps, 70, 6)).toEqual([4, 20]);
  });

  it("pior do que todos por mais de 0.5: lugar a seguir ao último e os pontos de quem acabou em último", () => {
    expect(b.estimar(ps, 70, 15)).toEqual([6, 0]);
  });

  it("sem jogadores com voltas não estima", () => {
    expect(b.estimar([], 70, 3)).toEqual([null, null]);
  });

  it("edição: corte = média do último que pontuou; vencedor; estimativa a cada nível", () => {
    const e = b.edicao({ id: 1, name: "Teste U14", year: 2026, cr: 70 }, { players: ps }, "U14");
    expect(e.N).toBe(5);
    expect(e.pontuaram).toBe(4);
    expect(e.corte).toBe(6);
    expect(Object.keys(e.est).map(Number)).toEqual(NIVEIS);
  });

  it("edição sem resultados fica com N = 0 e sem estimativa", () => {
    const e = b.edicao({ id: 2, name: "Sem resultados", year: 2026 }, {}, "U16");
    expect(e.N).toBe(0);
    expect(e.est).toEqual({});
  });
});

describe("build-pja-egr — escalões e circuitos", () => {
  it("o U15 do EGR junta-se ao U14", () => {
    expect(b.escalaoDe("U15")).toBe("U14");
    expect(b.escalaoDe("U21")).toBe("U21");
    expect(b.escalaoDe("Senior")).toBe(null);
  });

  it("cada circuito tem chave única, escalão conhecido e regex válida", () => {
    const chaves = CIRCUITOS.map((c) => c.chave);
    expect(new Set(chaves).size).toBe(chaves.length);
    for (const c of CIRCUITOS) {
      expect(Object.keys(ESCALOES)).toContain(c.esc);
      expect(() => new RegExp(c.regex)).not.toThrow();
    }
  });

  it("cada entrada de elegibilidade tem estado conhecido e, se tiver preço, é texto", () => {
    const EST = ["sim", "condicao", "nao", "selecao", "confirmar", "varia"];
    for (const [k, e] of Object.entries(ELEGIBILIDADE)) {
      expect(EST, k).toContain(e.estado);
      if (e.preco != null) expect(typeof e.preco, k).toBe("string");
    }
  });

  it("«mesma» e «choca» apontam para circuitos que existem", () => {
    const chaves = new Set(CIRCUITOS.map((c) => c.chave));
    for (const c of CIRCUITOS) if (c.mesma) expect(chaves.has(c.mesma)).toBe(true);
    for (const e of Object.values(ELEGIBILIDADE)) for (const k of e.choca || []) expect(chaves.has(k)).toBe(true);
  });

  it("a página e o build usam os mesmos níveis", () => {
    expect(NIVEIS_PAGINA).toEqual(NIVEIS);
  });

  it("provas de raparigas ficam de fora pelo nome", () => {
    expect(b.FEM.test("Irish Girls U14 Open")).toBe(true);
    expect(b.FEM.test("Irish Boys U14 Open")).toBe(false);
  });
});

/* ---------- a página ---------- */
const ed = (ano, ini, pts, N = 30) => ({ id: ini, ano, ini, N, est: { 6: [5, pts] } });
const circ = (chave, esc, eleg, eds, mesma = null) => ({ chave, nome: chave, esc, mesma, eleg, eds });

describe("ranking-pja/egr.mjs", () => {
  it("pode entrar: aberta e com limite conforme o handicap; fechada nunca", () => {
    expect(podeEntrar({ eleg: { estado: "sim" } }, 10)).toBe(true);
    expect(podeEntrar({ eleg: { estado: "condicao", hcp: 7 } }, 6.4)).toBe(true);
    expect(podeEntrar({ eleg: { estado: "condicao", hcp: 7 } }, 8)).toBe(false);
    expect(podeEntrar({ eleg: { estado: "condicao", hcp: 7 } }, null)).toBe(true);
    expect(podeEntrar({ eleg: { estado: "nao" } }, 0)).toBe(false);
    expect(podeEntrar({ eleg: { estado: "confirmar" } }, 0)).toBe(false);
  });

  it("sem handicap escolhido usa-se o nível (as provas de elite não aparecem como fáceis)", () => {
    expect(hcpUsado({ hcp: null, niv: 12 })).toBe(12);
    expect(hcpUsado({ hcp: 6.4, niv: 12 })).toBe(6.4);
    expect(podeEntrar({ eleg: { estado: "condicao", hcp: 1.4 } }, hcpUsado({ hcp: null, niv: 12 }))).toBe(false);
  });

  it("jogar acima do escalão abre os escalões mais velhos", () => {
    expect(escaloesDoJogador("U16", true)).toEqual(["U16", "U18", "U21"]);
    expect(escaloesDoJogador("U16", false)).toEqual(["U16"]);
  });

  it("recentes: o último ano com resultados", () => {
    const c = circ("a", "U14", {}, [ed(2025, "2025-05-01", 10), ed(2026, "2026-05-01", 20), { ano: 2026, ini: "2026-09-01", N: 0 }]);
    expect(recentes(c)).toMatchObject({ ano: 2026, eds: [{ ini: "2026-05-01" }] });
  });

  it("lugar por total no ranking", () => {
    expect(lugarPorTotal([300, 200, 100], 250)).toBe(2);
    expect(lugarPorTotal([300, 200, 100], 50)).toBe(4);
    expect(lugarPorTotal([], 10)).toBe(1);
  });

  it("melhores: a mesma prova noutro quadro e as que chocam contam uma vez; fica a que dá mais", () => {
    const D = {
      anos: [2025, 2026], escaloes: { U14: { contam: 8 } },
      circuitos: [
        circ("irl14", "U14", { estado: "sim" }, [ed(2026, "2026-07-01", 100)]),
        circ("irl16", "U16", { estado: "sim" }, [ed(2026, "2026-07-01", 150)], "irl14"),
        circ("est", "U14", { estado: "sim", choca: ["reid"] }, [ed(2026, "2026-08-01", 60)]),
        circ("reid", "U18", { estado: "condicao", hcp: 8 }, [ed(2026, "2026-08-02", 90)]),
        circ("fechada", "U14", { estado: "nao" }, [ed(2026, "2026-06-01", 500)]),
        circ("velha", "U14", { estado: "sim" }, [ed(2025, "2025-06-01", 400)]),
      ],
    };
    const r = melhores(D, { esc: "U14", niv: 6, hcp: 6.4, acima: true });
    expect(r.map((x) => x.c.chave)).toEqual(["irl16", "reid"]);
    expect(melhores(D, { esc: "U14", niv: 6, hcp: 9, acima: true }).map((x) => x.c.chave)).toEqual(["irl16", "est"]);
    expect(melhores(D, { esc: "U14", niv: 6, hcp: 6.4, acima: false }).map((x) => x.c.chave)).toEqual(["irl14", "est"]);
  });

  it("Global Junior Golf (todas as idades) entra em qualquer escalão, e pode tirar-se; filtro Portugal", () => {
    expect(escaloesVistos({ esc: "U14", acima: false, gjg: true })).toEqual(["U14", "U23"]);
    expect(escaloesVistos({ esc: "U14", acima: false, gjg: false })).toEqual(["U14"]);
    expect(passaPT({ pais: "ESP" }, { pt: true })).toBe(false);
    expect(passaPT({ pais: "PRT" }, { pt: true })).toBe(true);
    expect(passaPT({ pais: "ESP" }, { pt: false })).toBe(true);
    const D = {
      anos: [2025, 2026], escaloes: { U14: { contam: 8 } },
      circuitos: [
        circ("gjg_tour", "U23", { estado: "sim" }, [Object.assign(ed(2026, "2026-02-01", 80), { pais: "PRT" }), Object.assign(ed(2026, "2026-06-01", 120), { pais: "DEU" })]),
        circ("irl14", "U14", { estado: "sim" }, [Object.assign(ed(2026, "2026-07-01", 100), { pais: "IRL" })]),
      ],
    };
    const base = { esc: "U14", niv: 6, hcp: 6.4, acima: false };
    expect(melhores(D, { ...base, gjg: true, pt: false }).length).toBe(3);
    expect(melhores(D, { ...base, gjg: false, pt: false }).map((x) => x.c.chave)).toEqual(["irl14"]);
    expect(melhores(D, { ...base, gjg: true, pt: true }).map((x) => x.e.pais)).toEqual(["PRT"]);
    // sem provas em Portugal em 2026 → a época anterior
    D.circuitos[0].eds[0] = Object.assign(ed(2025, "2025-02-01", 80), { pais: "PRT" });
    const r = melhores(D, { ...base, gjg: true, pt: true });
    expect([r.length, r.ano]).toEqual([1, 2025]);
  });

  it("endereço: ler e escrever dão a volta; valores fora da lista ficam no de omissão", () => {
    const st = { esc: "U16", niv: 9, hcp: 6.4, acima: true, so: true, gjg: false, pt: true };
    expect(escreverEndereco(st)).toBe("#egr?esc=U16&niv=9&hcp=6.4&acima=1&so=1&gjg=0&pt=1");
    expect(lerEndereco(escreverEndereco(st))).toEqual(st);
    expect(lerEndereco("#egr")).toEqual({ esc: "U14", niv: 12, hcp: null, acima: false, so: false, gjg: true, pt: false });
    expect(escreverEndereco(lerEndereco("#egr"))).toBe("#egr");
    expect(lerEndereco("#egr?esc=U99&niv=7")).toMatchObject({ esc: "U14", niv: 12 });
  });

  it("data de 2027: a da prova dentro de um circuito com várias datas", () => {
    const d = "27–29 Jan European Invitational (Sotogrande) · 17–19 Fev European Open (San Roque)";
    expect(data2027(d, "Triple A European Open")).toBe("17–19 Fev European Open (San Roque)");
    expect(data2027("3–4 Abr Tain/Royal Dornoch · 1–2 Mai Portpatrick", "Junior Tour Royal Dornoch Boys")).toBe("3–4 Abr Tain/Royal Dornoch");
    expect(data2027("3–4 Abr Tain · 26–27 Jun Forrester Park", "Junior Tour Hilton Park Boys")).toBe("2 datas (ver o circuito)");
    expect(data2027(d)).toBe("2 datas (ver o circuito)");
    expect(data2027("28–30 Jul", "x")).toBe("28–30 Jul");
    expect(data2027(undefined, "x")).toBe("");
  });

  it("formatos com ponto decimal", () => {
    expect(fmtSobreCR(3.25)).toBe("+3.3");
    expect(fmtSobreCR(-1)).toBe("−1.0");
    expect(fmtHcpMax(7)).toBe("7.0");
    expect(fmtHcpMax(-2)).toBe("+2.0");
  });
});
