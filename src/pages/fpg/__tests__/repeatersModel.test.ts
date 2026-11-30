import { describe, it, expect } from "vitest";
import { buildRepeaters, currentField, masterTeeRatings, nameKey, teeRatings } from "../repeatersModel";
import type { Tournament } from "../../../data/fpgTypes";

// `sd` = o SD oficial da FPG gravado em cada volta (o site nunca o calcula):
// (113/130)×(75−71) = 3,5.
const jogador = (over: Record<string, unknown>) => ({
  name: "X", fedCode: null, pos: 1, grossTotal: 150, toPar: 6, hcpExact: 10,
  parTotal: 72, nholes: 18, courseRating: 71, slope: 130, teeName: "AMARELAS",
  roundScores: [
    { round: 1, gross: 75, courseRating: 71, slope: 130, teeName: "AMARELAS", scores: Array(18).fill(4), pars: Array(18).fill(4), sd: 3.5 },
    { round: 2, gross: 75, courseRating: 71, slope: 130, teeName: "AMARELAS", scores: Array(18).fill(4), pars: Array(18).fill(4), sd: 3.5 },
  ],
  ...over,
});
const torneio = (players: unknown[]): Tournament =>
  ({ ccode: "192", tcode: "10013", name: "Prova", date: "2025-09-12", campo: "Torre", players } as unknown as Tournament);

describe("nameKey — a FPG escreve o nome ao contrário na classificação", () => {
  it('casa "APELIDO,Nome" com "Nome Apelido"', () => {
    expect(nameKey("CASTRO FERREIRA,Ricardo")).toBe(nameKey("Ricardo Castro Ferreira"));
    expect(nameKey("GAO,Angelina")).toBe(nameKey("Angelina Gao"));
  });
  it("não casa pessoas diferentes", () => {
    expect(nameKey("João Rocha")).not.toBe(nameKey("Diogo Rocha"));
  });
});

describe("currentField — o field de hoje vem do DRAW quando não há resultados", () => {
  const comDraw = {
    ccode: "192", tcode: "90101", players: [],
    _draws: { "1": { groups: [{ teeTime: "11:05", tee: "Verdes", players: [
      { nome: "João Rocha", fed: "48297" }, { nome: "William Gao", fed: "51524", tee: "Amarelas" },
    ] }] } },
  } as unknown as Tournament;

  it("lê o draw da R1", () => {
    const f = currentField(comDraw);
    expect(f.map((x) => x.fed)).toEqual(["48297", "51524"]);
    expect(f[0].tee).toBe("Verdes");          // herda o tee do grupo
    expect(f[1].tee).toBe("Amarelas");        // tee próprio ganha ao do grupo
  });

  it("cai para a leaderboard quando o torneio já tem jogadores", () => {
    const f = currentField(torneio([jogador({ name: "SETÚBAL,João", fedCode: "43732" })]));
    expect(f).toHaveLength(1);
    expect(f[0].fed).toBe("43732");
  });
});

describe("teeRatings — o rating do tee depende do SEXO", () => {
  it("separa as mesmas marcas por sexo", () => {
    const prev = torneio([
      jogador({ fedCode: "1", teeName: "AMARELAS", courseRating: 66.2, slope: 122,
        roundScores: [{ round: 1, gross: 75, courseRating: 66.2, slope: 122, teeName: "AMARELAS" }] }),
      jogador({ fedCode: "2", teeName: "AMARELAS", courseRating: 71.1, slope: 126,
        roundScores: [{ round: 1, gross: 75, courseRating: 71.1, slope: 126, teeName: "AMARELAS" }] }),
    ]);
    const r = teeRatings([prev], (fed) => (fed === "1" ? "M" : "F"));
    expect(r.get("amarelas|M")).toEqual({ cr: 66.2, slope: 122 });
    expect(r.get("amarelas|F")).toEqual({ cr: 71.1, slope: 126 });
  });
});

describe("buildRepeaters", () => {
  const prev = torneio([
    jogador({ name: "ROCHA,João", fedCode: "48297", pos: 1, grossTotal: 150, toPar: 6, hcpExact: 6.0 }),
    jogador({ name: "OUTRO,Alguém", fedCode: "99999", pos: 2, grossTotal: 160, toPar: 16, hcpExact: 12 }),
  ]);
  const hoje = {
    ccode: "192", tcode: "90101", players: [], rounds: 2,
    _draws: { "1": { groups: [{ teeTime: "11:05", tee: "AMARELAS", players: [
      { nome: "João Rocha", fed: "48297" },
      { nome: "Novato Qualquer", fed: "12345" },
    ] }] } },
  } as unknown as Tournament;
  const fedInfo = (fed: string | null) =>
    fed === "48297" ? { hcp: 3.8, club: "Estoril", escalao: "Sub-14", sex: "M" } : null;

  it("só devolve quem repete (o novato fica de fora)", () => {
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: prev }], fedInfo });
    expect(r.map((x) => x.fed)).toEqual(["48297"]);
    expect(r[0].bestToPar).toBe(6);
    expect(r[0].hcpThen).toBe(6.0);
    expect(r[0].hcpNow).toBe(3.8);
    expect(r[0].hcpDelta).toBe(-2.2);
  });

  it("a previsão desce quando o índice desceu", () => {
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: prev }], fedInfo });
    const f = r[0].forecast!;
    expect(f.basis).toBe("historico");
    // Fez 75+75 e baixou 2,2 de índice → espera-se ~2 golpes melhor por volta.
    expect(f.perRound).toBeLessThan(75);
    expect(f.perRound).toBeGreaterThan(69);
    expect(f.total).toBe(f.perRound * 2);
    expect(f.low).toBeLessThan(f.total);
    expect(f.high).toBeGreaterThan(f.total);
  });

  it("sem histórico de índice a previsão fica ancorada só no que fez", () => {
    const semHcp = torneio([jogador({ name: "ROCHA,João", fedCode: "48297", hcpExact: null })]);
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: semHcp }], fedInfo });
    expect(r[0].hcpDelta).toBeNull();
    expect(r[0].forecast?.basis).toBe("historico");
  });

  it("ignora sentinelas de 'sem cartão' (gross ≥ 900)", () => {
    const wd = torneio([jogador({ name: "ROCHA,João", fedCode: "48297", grossTotal: 999,
      roundScores: [{ round: 1, gross: 999, courseRating: 71, slope: 130, teeName: "AMARELAS" }] })]);
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: wd }], fedInfo });
    expect(r[0].editions[0].total).toBeNull();
    expect(r[0].editions[0].rounds).toHaveLength(0);
    expect(r[0].sdAvg).toBeNull();
  });

  it("casa por NOME quando o draw não traz federado", () => {
    const semFed = {
      ...hoje,
      _draws: { "1": { groups: [{ players: [{ nome: "João Rocha" }] }] } },
    } as unknown as Tournament;
    const prevSemFed = torneio([jogador({ name: "ROCHA,João", fedCode: null })]);
    const r = buildRepeaters({ current: semFed, previous: [{ id: "a", year: 2025, t: prevSemFed }], fedInfo });
    expect(r).toHaveLength(1);
  });

  // 30/11/2026: a chave exacta (`playerKey`) deixava de fora quem hoje traz o
  // federado e na edição anterior só o nome — agora é o `indexPlayers`.
  it("casa por NOME quando hoje há federado e a edição anterior não o traz", () => {
    const prevSemFed = torneio([jogador({ name: "ROCHA,João", fedCode: null })]);
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: prevSemFed }], fedInfo });
    expect(r.map((x) => x.fed)).toEqual(["48297"]);
    expect(r[0].editions).toHaveLength(1);
  });

  it("um homónimo com OUTRO federado não é o mesmo jogador", () => {
    const prevOutro = torneio([jogador({ name: "ROCHA,João", fedCode: "11111" })]);
    const r = buildRepeaters({ current: hoje, previous: [{ id: "a", year: 2025, t: prevOutro }], fedInfo });
    expect(r).toHaveLength(0);
  });
});

describe("teeKnown — não fingir que se conhece o rating de um tee novo", () => {
  const prev = torneio([jogador({ name: "GAO,Angelina", fedCode: "51523", teeName: "AMARELAS",
    courseRating: 71.1, slope: 126,
    roundScores: [{ round: 1, gross: 73, courseRating: 71.1, slope: 126, teeName: "AMARELAS", scores: Array(18).fill(4), pars: Array(18).fill(4), sd: 1.7 }] })]);
  const fedInfo = () => ({ hcp: 4, club: null, escalao: "Sub-16", sex: "F" });
  const comTee = (tee: string) => ({
    ccode: "192", tcode: "90101", players: [], rounds: 1,
    _draws: { "1": { groups: [{ tee, players: [{ nome: "Angelina Gao", fed: "51523" }] }] } },
  } as unknown as Tournament);

  it("marca teeKnown=false quando o tee de hoje nunca apareceu", () => {
    const r = buildRepeaters({ current: comTee("Laranjas"), previous: [{ id: "a", year: 2025, t: prev }], fedInfo });
    expect(r[0].forecast?.teeKnown).toBe(false);
  });

  it("marca teeKnown=true quando o tee de hoje tem rating conhecido", () => {
    const r = buildRepeaters({ current: comTee("Amarelas"), previous: [{ id: "a", year: 2025, t: prev }], fedInfo });
    expect(r[0].forecast?.teeKnown).toBe(true);
  });
});

describe("masterTeeRatings — a ficha do campo é a fonte autoritativa dos tees", () => {
  const master = {
    courses: [{
      courseKey: "terras-da-comporta-torre-golf-course",
      master: { tees: [
        { teeName: "LARANJAS", sex: "F", ratings: { holes18: { courseRating: 74.2, slopeRating: 132 } } },
        { teeName: "LARANJAS", sex: "M", ratings: { holes18: { courseRating: 68.7, slopeRating: 127 } } },
        { teeName: "AMARELAS", sex: "M", ratings: { holes18: { courseRating: 66.2, slopeRating: 122 } } },
      ] },
    }],
  };

  it('casa o nome do torneio ("Terras da Comporta - Torre") com o slug do campo', () => {
    const r = masterTeeRatings(master, "Terras da Comporta - Torre");
    expect(r.get("laranjas|F")).toEqual({ cr: 74.2, slope: 132 });
    expect(r.get("laranjas|M")).toEqual({ cr: 68.7, slope: 127 });
  });

  it("não inventa nada para um campo desconhecido", () => {
    expect(masterTeeRatings(master, "Campo Que Não Existe").size).toBe(0);
    expect(masterTeeRatings(null, "Terras da Comporta - Torre").size).toBe(0);
  });

  it("ganha ao rating inferido das edições anteriores", () => {
    const prev = torneio([jogador({ name: "GAO,Angelina", fedCode: "51523", teeName: "AMARELAS",
      courseRating: 71.1, slope: 126,
      roundScores: [{ round: 1, gross: 73, courseRating: 71.1, slope: 126, teeName: "AMARELAS", scores: Array(18).fill(4), pars: Array(18).fill(4), sd: 1.7 }] })]);
    const current = {
      ccode: "192", tcode: "90101", players: [], rounds: 1, campo: "Terras da Comporta - Torre",
      _draws: { "1": { groups: [{ tee: "Laranjas", players: [{ nome: "Angelina Gao", fed: "51523" }] }] } },
    } as unknown as Tournament;
    const fedInfo = () => ({ hcp: 4, club: null, escalao: "Sub-16", sex: "F" });
    const previous = [{ id: "a", year: 2025, t: prev }];

    const sem = buildRepeaters({ current, previous, fedInfo });
    const com = buildRepeaters({ current, previous, fedInfo, masterRatings: masterTeeRatings(master, current.campo) });
    expect(sem[0].forecast!.teeKnown).toBe(false);
    expect(com[0].forecast!.teeKnown).toBe(true);
    // As laranjas (74.2/132) são bem mais duras que as amarelas (71.1/126) que
    // o fallback usava → a previsão TEM de subir.
    expect(com[0].forecast!.total).toBeGreaterThan(sem[0].forecast!.total);
  });
});

describe("previsão pela FORMA (player-stats)", () => {
  const prev = torneio([
    jogador({ name: "ROCHA,João", fedCode: "48297", grossTotal: 150, toPar: 6, hcpExact: 6.0 }),
    // field com dispersão, para haver mediana (precisa de ≥5 differentials)
    ...Array.from({ length: 6 }, (_, i) => jogador({
      name: `OUTRO${i},X`, fedCode: `9000${i}`, hcpExact: 10,
      roundScores: [{ round: 1, gross: 80 + i, courseRating: 71, slope: 130, teeName: "AMARELAS", scores: Array(18).fill(4), pars: Array(18).fill(4),
        sd: Math.round(((9 + i) * 113 / 130) * 10) / 10 }],
    })),
  ]);
  const hoje = {
    ccode: "192", tcode: "90101", players: [], rounds: 2,
    _draws: { "1": { groups: [{ teeTime: "11:05", tee: "AMARELAS", players: [{ nome: "João Rocha", fed: "48297" }] }] } },
  } as unknown as Tournament;
  const fedInfo = () => ({ hcp: 3.8, club: null, escalao: "Sub-14", sex: "M" });
  const form = () => ({ avgSD5: 4.6, avgSD8: 3.0, avgSD20: 7.0, lastSD: 5, roundsLast3m: 12,
    roundsLast12m: 40, hcpDelta3m: -1.2, bestGross: 70, avgGross5: 75, lastRoundDate: "2026-08-30" });
  const previous = [{ id: "a", year: 2025, t: prev }];

  it("usa o MEIO entre o bom dia e o dia normal, não o potencial", () => {
    const r = buildRepeaters({ current: hoje, previous, fedInfo, form });
    const f = r[0].forecast!;
    expect(f.basis).toBe("forma");
    // meio de 3.0 e 7.0 = 5.0 → 71 + 5×130/113 ≈ 76.8 → 77/volta
    expect(f.perRound).toBe(77);
    expect(f.total).toBe(154);
  });

  it("⚠ nunca prevê melhor do que o bom dia do jogador (regressão do Nuno)", () => {
    // Bug real: prever pelo avgSD8 dava 132 (66+66) a quem tem UM 66 na vida.
    const r = buildRepeaters({ current: hoje, previous, fedInfo, form });
    const f = r[0].forecast!;
    const bomDia = Math.round(71 + (3.0 * 130) / 113) * 2;
    expect(f.total).toBeGreaterThan(bomDia);
  });

  it("o ajuste ao campo NÃO entra na previsão — só informa", () => {
    const r = buildRepeaters({ current: hoje, previous, fedInfo, form });
    // Jogou bem melhor que a mediana do field (150 vs ~161) → fit negativo…
    expect(r[0].courseFit).toBeLessThan(0);
    // …mas a previsão continua a ser só a forma convertida no tee.
    expect(r[0].forecast!.perRound).toBe(77);
  });

  it("sem forma, cai no comportamento antigo (histórico + índice)", () => {
    const r = buildRepeaters({ current: hoje, previous, fedInfo });
    expect(r[0].forecast!.basis).toBe("historico");
  });

  it("traz a hora de saída e o tee do draw", () => {
    const r = buildRepeaters({ current: hoje, previous, fedInfo, form });
    expect(r[0].teeTime).toBe("11:05");
    expect(r[0].teeNow).toBe("AMARELAS");
  });
});

describe("currentField — o que a própria prova diz do jogador (10/11/2026)", () => {
  it("traz o país e o nascimento dos resultados", () => {
    const f = currentField(torneio([
      jogador({ name: "Pablo García", fedCode: "CM00123456", country: "ESP", dob: "12/03/2013" }),
      jogador({ name: "Tom Smith", fedCode: null, country: "England", birthYear: 2012 }),
      jogador({ name: "João Silva", fedCode: "50001" }),
    ]));
    expect(f[0]).toMatchObject({ fed: "CM00123456", country: "ES", dob: "2013-03-12" });
    expect(f[1]).toMatchObject({ fed: null, dob: "2012" });
    expect(f[2]).toMatchObject({ fed: "50001", country: null, dob: null });
  });

  it("o draw sem federado vai buscá-lo aos resultados da MESMA prova — menos nos homónimos", () => {
    const t = {
      ...torneio([
        jogador({ name: "AIRES,Pedro", fedCode: "4939" }),
        jogador({ name: "Pedro Aires", fedCode: "42068" }),
        jogador({ name: "ROCHA,João", fedCode: "48297", country: "PT" }),
      ]),
      _draws: { "1": { groups: [{ teeTime: "09:00", players: [{ nome: "Pedro Aires" }, { nome: "João Rocha" }] }] } },
    } as unknown as Tournament;
    const f = currentField(t);
    expect(f.find((x) => x.name === "Pedro Aires")!.fed).toBeNull();
    expect(f.find((x) => x.name === "João Rocha")).toMatchObject({ fed: "48297", country: "PT" });
  });
});

describe("buildRepeaters — homónimos e licenças de fora (10/11/2026)", () => {
  const fedInfo = (fed: string | null) => (fed === "4939" ? { hcp: 4.2, club: "Estela", escalao: "Sénior", sex: "M" }
    : fed === "42068" ? { hcp: 28.5, club: "Estela", escalao: "Sub 14", sex: "M" }
    : fed === "50001" ? { hcp: 9.9, club: "CGSS", escalao: "Sub 14", sex: "M" } : null);

  it("dois «Pedro Aires» ficam cada um com o seu índice e a sua linha", () => {
    const current = torneio([jogador({ name: "Pedro Aires", fedCode: "4939" }), jogador({ name: "Pedro Aires", fedCode: "42068" })]);
    const rows = buildRepeaters({ current, previous: [], fedInfo, todos: true });
    expect(rows.map((r) => [r.fedProva, r.hcpNow]).sort()).toEqual([["42068", 28.5], ["4939", 4.2]]);
  });

  it("com licença estrangeira na prova, o índice vem pelo federado da ficha (nome)", () => {
    const current = torneio([jogador({ name: "João Iglésias", fedCode: "CMA8989869" })]);
    const rows = buildRepeaters({ current, previous: [], fedInfo, todos: true, fedPorNome: () => "50001" });
    expect(rows[0]).toMatchObject({ fedProva: "CMA8989869", fed: "50001", hcpNow: 9.9 });
  });
});
