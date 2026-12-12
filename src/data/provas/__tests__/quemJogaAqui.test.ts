import { describe, expect, it } from "vitest";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import type { Course } from "../../types";
import type { CoursePlayerMeta } from "../../../hooks/useCoursePlayerMeta";
import { adversariosNoTee } from "../quemJogaAqui";
import { anosDoEscalao, semCircuitosDeFora, type Prova, type ProvasData } from "../provasModel";
import { nomeSemDia } from "../../../utils/format";

type Players = NonNullable<Course["master"]["_players"]>;
const volta = (date: string, gross: number, tee: string, sd: number | null = null, holes = 18) =>
  ({ date, gross, toPar: gross - 72, holes, tee, event: "X", sd });

describe("quemJogaAqui — os adversários no tee das provas", () => {
  const meta: CoursePlayerMeta = {
    names: { a: "A", b: "B", velho: "Velho", f: "F", m: "Manuel" },
    dob: { a: "2013-05-01", b: "2015-01-01", velho: "2012-02-02", f: "2014-01-01", m: "2014-04-29" },
    sex: { a: "M", b: "M", velho: "M", f: "F", m: "M" },
  };
  const players: Players = {
    // do tee das provas: o gross; sem cartão (999), 9 buracos e antes de `desde` não contam
    a: [volta("2026-06-27", 82, "AMARELAS"), volta("2026-06-28", 80, "amarelas"), volta("2026-06-29", 999, "AMARELAS"),
        volta("2026-07-01", 40, "AMARELAS", null, 9), volta("2025-06-01", 95, "AMARELAS")],
    // doutro tee não conta, nem passado pelo SD («o ano passado ele jogou das vermelhas»)
    b: [volta("2026-06-27", 70, "VERMELHAS", 4.9), volta("2026-06-28", 78, "AMARELAS")],
    velho: [volta("2026-06-27", 68, "AMARELAS")],          // 2012: não é dos anos pedidos
    f: [volta("2026-06-27", 60, "AMARELAS")],              // rapariga
    m: [volta("2026-06-27", 75, "VERMELHAS", 9.5), volta("2026-06-28", 75, "VERMELHAS", 9.5)],
  };

  it("só voltas reais desse tee, dos anos e do sexo pedidos, desde a data, do melhor para o pior", () => {
    const l = adversariosNoTee(players, meta, [2013, 2014, 2015], "M", "2025-12-10", "Amarelas");
    expect(l.map(a => a.fed)).toEqual(["b", "a"]);
    expect(l.map(a => a.gross)).toEqual([[78], [80, 82]]);
    expect(adversariosNoTee(players, meta, [2012], "M", "2025-12-10", "Amarelas").map(a => a.nasc)).toEqual([2012]);
    expect(adversariosNoTee(undefined, meta, [2014], "M", "2025-12-10", "Amarelas")).toEqual([]);
  });

  it("com `ate`, só as voltas desse ano (o 1.º ano do escalão dos que já mudaram)", () => {
    const l = adversariosNoTee(players, meta, [2013], "M", "2025-01-01", "Amarelas", "2025-12-31");
    expect(l.map(a => a.gross)).toEqual([[95]]);
    expect(adversariosNoTee(players, meta, [2013], "M", "2024-01-01", "Amarelas", "2024-12-31")).toEqual([]);
  });

  it("anosDoEscalao: o escalão do ano e os que sobem numa prova que não tem o deles", () => {
    const cpg = { id: "cpg", nome: "CPG", ini: "2027-02-20", escaloes: ["sub14", "sub16", "sub18"], sobe: { sub12: "sub14" } } as unknown as Prova;
    const dt = { id: "dt", nome: "DT", ini: "2027-09-03", escaloes: null } as unknown as Prova;
    expect(anosDoEscalao([dt], "sub14", 2027)).toEqual({ anos: [2013, 2014], sobem: [], provasQueSobem: [] });
    const r = anosDoEscalao([cpg, dt], "sub14", 2027);
    expect(r.anos).toEqual([2013, 2014]);
    expect(r.sobem).toEqual([2015, 2016]);
    expect(r.provasQueSobem.map(p => p.id)).toEqual(["cpg"]);
    expect(anosDoEscalao([], "sub16", 2027).anos).toEqual([2011, 2012]);
  });

  it("nomeSemDia", () => {
    expect(nomeSemDia("QUINTA DO PERU PJA Masters 2026  D2")).toBe("QUINTA DO PERU PJA Masters 2026");
    expect(nomeSemDia("PJA  António Dantas Classic 2025 Dia 2")).toBe("PJA António Dantas Classic 2025");
    expect(nomeSemDia(null)).toBe("");
  });

  it("dados reais: na Quinta do Peru, das Amarelas, os de 2012 a 2016 — e o Manuel não (jogou das Vermelhas)", () => {
    const D = JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData;
    const provas = semCircuitosDeFora(D).provas.filter(p => p.campo === "quinta-do-peru" && p.ini);
    const anos = anosDoEscalao(provas, "sub14", 2027);
    expect(anos.anos).toEqual([2013, 2014]);
    const cp = JSON.parse(lerDadoPublico("course-players.json")) as { players: Record<string, Players> };
    const nm = JSON.parse(lerDadoPublico("course-player-names.json")) as CoursePlayerMeta;
    const todos = [2012, ...anos.anos, ...anos.sobem];
    const l = adversariosNoTee(cp.players["quinta-do-peru"], nm, todos, "M", "2025-12-10", "AMARELAS");
    expect(l.find(a => a.fed === "52884")).toBeUndefined();
    expect(l.length).toBeGreaterThan(0);
    expect(l.every(a => todos.includes(a.nasc) && a.gross.every(g => g > 0 && g < 900))).toBe(true);
  });
});
