/** Contas da /analise-percurso-juniores (scripts/lib/percurso-juniores.js). */
import { describe, it, expect } from "vitest";
import M from "./percurso-juniores.js";

const volta = (d, sgd, o = {}) => ({ hcp_dateStr: d, holes: 18, sgd, score_origin: "Torn", ...o });
const dia = (ano, i) => `${ano}-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String((i % 28) + 1).padStart(2, "0")}`;
const jogador = (fed, by, niveis, o = {}) => ({
  fed, by, sex: "M", voltas: [], porVolta: new Map(),
  idades: Object.fromEntries(Object.entries(niveis).map(([a, nivel]) => [a, { n: 10, nivel }])), ...o,
});

describe("nível", () => {
  it("só conta 18 buracos em competição com SD oficial", () => {
    const v = M.voltasDeNivel([
      volta("2026-01-01", 10), volta("2026-01-02", 1, { holes: 9 }), volta("2026-01-03", 2, { score_origin: "EDS" }),
      volta("2026-01-04", 3, { score_origin: "Indiv" }), volta("2026-01-05", null), volta("2026-01-06", 12, { score_origin: "Import" }),
    ]);
    expect(v.map((x) => x.sd)).toEqual([10, 12]);
  });
  it("é a mediana das últimas 20 e só aparece à 10.ª volta", () => {
    const nove = Array.from({ length: 9 }, (_, i) => volta(dia(2025, i), 30));
    expect(M.nivelMovel(nove, 2014)).toEqual([]);
    const rows = [...nove, ...Array.from({ length: 20 }, (_, i) => volta(dia(2026, i), 10))];
    expect(M.nivelMovel(rows, 2014).at(-1)).toEqual([12.042, 10]);
  });
  it("no início do ano a idade de referência é a última com voltas que cheguem", () => {
    expect(M.idadeDeReferencia({ 12: { n: 40 }, 13: { n: 2 } })).toBe(12);
    expect(M.idadeDeReferencia({ 13: { n: 2 } })).toBeNull();
  });
});

describe("comparações", () => {
  const eu = jogador("1", 2014, { 12: 11 });
  it("mesmo ponto de partida: só mais velhos, do mesmo sexo e até 1,5 de diferença", () => {
    const lista = [
      eu, jogador("a", 2008, { 12: 12.5 }), jogador("b", 2010, { 12: 9.5, 14: 20 }),
      jogador("novo", 2015, { 12: 11 }), jogador("f", 2008, { 12: 11 }, { sex: "F" }), jogador("longe", 2008, { 12: 12.6 }),
    ];
    expect(M.mesmoPontoDePartida(eu, lista, 12).map((p) => p.fed)).toEqual(["a", "b"]);
  });
  it("lugar na idade: percentagem dos outros com nível pior", () => {
    const outros = [8, 12, 13, 14].map((n, i) => jogador(`o${i}`, 2010, { 12: n }));
    expect(M.lugarNaIdade(eu, [eu, ...outros], 12)).toEqual({ pct: 75, n: 4 });
  });
  it("o ritmo pára quando já há menos de 5 do grupo", () => {
    const g = Array.from({ length: 6 }, (_, i) => jogador(`g${i}`, 2008, i < 4 ? { 12: 11, 13: 9 } : { 12: 11 }));
    expect(M.ritmoDoGrupo(g, 12).map((r) => [r.idade, r.n])).toEqual([[12, 6]]);
  });
  it("frente a frente: vitórias só do mesmo tee, diferença de nível em todas", () => {
    const c = (k, gross, sd, metros) => [k, { k, d: "2026-05-01", gross, sd, metros, cr: 70, slope: 120 }];
    const a = { porVolta: new Map([c("x", 80, 9, 5000), c("y", 80, 9, 5000), c("so-meu", 70, 0, 5000)]) };
    const b = { porVolta: new Map([c("x", 82, 11, 5000), c("y", 79, 5, 5600)]) };
    expect(M.frenteAFrente(a, b)).toEqual({ 2026: { voltas: 2, tee: 1, ganhou: 1, empatou: 0, perdeu: 0, pancadas: -2, nivel: 1 } });
  });
  it("passagem para as Amarelas: 10 últimas dos 12 contra 10 primeiras dos 13", () => {
    const voltas = [...Array(10)].flatMap((_, i) => [{ d: dia(2026, i), sd: 10 }, { d: dia(2027, i), sd: 12 }]).sort((x, y) => x.d.localeCompare(y.d));
    expect(M.degrauAmarelas({ by: 2014, sex: "M", voltas })).toBe(2);
    expect(M.degrauAmarelas({ by: 2014, sex: "M", voltas: voltas.slice(0, 15) })).toBeNull();
  });
});

describe("volume", () => {
  const provas = (...l) => M.volume(l.map(([d, tourn_name, o]) => volta(d, 1, { tourn_name, ...o })), 2014).events[12];
  it("provas diferentes em dias seguidos não se juntam", () => {
    expect(provas(
      ["2026-08-17", "Venice Open 2026 D1"], ["2026-08-18", "Venice Open 2026 D2"], ["2026-08-19", "Venice Open 2026 D3"],
      ["2026-08-20", "Miramar Internacional Open U25"], ["2026-08-21", "Miramar Internancional Open U25 D2"], ["2026-08-22", "Miramar Internancional Open U25 D3"],
    )).toEqual([0, 0, 2, 0]);
    expect(provas(["2026-07-02", "I Estágio Verão"], ["2026-07-03", "II Estágio Verão"])).toEqual([2, 0, 0, 0]);
    expect(provas(["2026-07-04", "Open - Aroeira 1"], ["2026-07-05", "Open - Aroeira 1 Dia 2"])).toEqual([0, 1, 0, 0]);
    expect(provas(["2026-07-04", "Away Internacional"], ["2026-07-05", "World Junior D2"])).toEqual([0, 1, 0, 0]);
  });
  it("transferências e acertos de handicap não são voltas", () => {
    expect(provas(["2026-01-05", "Open"], ["2026-01-22", "Transferencia de Clube", { modif_type: 3 }], ["2026-02-01", "Alteração", { modif_type: 2 }])).toEqual([1, 0, 0, 0]);
  });
  it("9/18, provas, internacionais (Intern + Import) e EDS (EDS + Indiv)", () => {
    const v = M.volume([
      volta("2026-01-01", 1, { new_handicap: 9 }), volta("2026-01-02", 1, { new_handicap: 8 }),
      volta("2026-02-01", 1, { holes: 9, score_origin: "EDS" }), volta("2026-02-05", 1, { score_origin: "Indiv" }),
      volta("2026-03-01", 1, { score_origin: "Intern" }), volta("2026-03-02", 1, { score_origin: "Import" }),
      volta("2026-04-01", 1, { score_origin: "Import", tourn_name: "Rolear Algarve" }),
    ], 2014);
    expect(v.holes[12]).toEqual([1, 6]);
    // As EDS não são provas.
    expect(v.events[12]).toEqual([1, 2, 0, 0]);
    expect(v.hcpAge[12]).toEqual([8, null]);
  });
  it("uma prova fora da FPG entra só se esse dia não estiver no WHS", () => {
    const extra = [{ torneio: "Roma", dias: [{ data: "2025-10-18", holes: 18 }, { data: "2025-10-19", holes: 18 }] }];
    const r = M.voltasForaDaFpg(extra, [volta("2025-10-18", 9)]);
    expect(r.map((x) => [x.hcp_dateStr, x.sgd])).toEqual([["2025-10-19", null]]);
  });
});

describe("cartões", () => {
  const cartao = (fed, pancadas = 4, o = {}) => ({
    federated_code: fed, club_code: "1", tournament_code: "10", round_number: 1, score_origin: "Torn",
    played_at: `/Date(${Date.parse("2026-05-02T00:00:00Z")})/`, course_rating: 70, slope: 120,
    ...Object.fromEntries(Array.from({ length: 18 }, (_, i) => [[`par_${i + 1}`, 4], [`gross_${i + 1}`, pancadas]]).flat()), ...o,
  });
  it("só contam os do próprio que o WHS cita", () => {
    const rows = [volta("2026-05-02", 1, { score_id: 1 }), volta("2026-05-03", 1, { score_id: 2 })];
    const s = { 1: { Records: [cartao("52884")] }, 2: cartao("999"), 3: cartao("52884", 5), 4: cartao("7506") };
    expect(M.cartoesDoJogador(s, rows, "52884").map((c) => c.gross)).toEqual([72]);
  });
  it("uma volta lançada duas vezes conta uma vez, a de competição", () => {
    const rows = [
      volta("2026-05-02", 10.5, { score_id: 1, score_origin: "Indiv" }), volta("2026-05-02", 10.5, { score_id: 2 }),
      volta("2026-05-02", 10.5, { score_id: 3 }),
    ];
    const s = { 1: cartao("1", 4, { score_origin: "Indiv" }), 2: cartao("1"), 3: cartao("1", 5, { round_number: 2 }) };
    expect(M.cartoesDoJogador(s, rows, "1")).toHaveLength(2);
    expect(rows.map((r) => !!r.repetida)).toEqual([true, false, false]);
    expect(M.voltasDeNivel(rows)).toHaveLength(2);
    expect(M.volume(rows, 2014).holes[12]).toEqual([0, 2]);
  });
  it("no estrangeiro, o mesmo código no mesmo dia não chega para ser a mesma prova", () => {
    const c = (campo, prova) => ({ k: "003|999999|1|2025-07-09", campo, prova });
    expect(M.mesmoTorneio(c("Killarney Golf Club", "European Amateur Team"), c("Golf de Chantilly", "European Ladies Team"))).toBe(false);
    expect(M.mesmoTorneio(c("golf chantilly", "French U14"), c("Golf de Chantilly", "French U14"))).toBe(true);
    expect(M.mesmoTorneio(c("INTERNACIONAL", "Trofeo Reina Sofia"), c("Golf Santander", "Campeonato de Madrid"))).toBe(false);
  });
  it("duas voltas no mesmo dia com o mesmo código não se tapam", () => {
    expect([...M.porChave([{ k: "a", g: 82 }, { k: "a", g: 75 }]).values()].map((c) => c.g)).toEqual([82, 75]);
  });
});
