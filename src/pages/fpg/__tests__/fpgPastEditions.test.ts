import { describe, it, expect } from "vitest";
import { buildFpgEditionsIndex, buildFpgManuelH2H, fpgEdicoesDaProva, fpgPastEditionsTabs, porSexo, separarPeloTcodeReal } from "../fpgPastEditions";
import { buildPastEditionFromTournament } from "../../../ui/circuit/pastEditions";
import { editionPlaces } from "../../../ui/circuit/repeaters";
import type { CircuitEntry } from "../../../ui/circuit/types";
import type { Tournament } from "../../../data/fpgTypes";

const t = (ccode: string, tcode: string, name: string, date: string, escalao?: string): Tournament =>
  ({ ccode, tcode, name, date, escalao: escalao ?? null, campo: "Porto Santo Golfe", players: [] } as unknown as Tournament);

describe("buildFpgEditionsIndex — alias de ccode do mesmo organizador", () => {
  it("funde edições publicadas sob 920 e 183 (Porto Santo Golfe)", () => {
    const index = buildFpgEditionsIndex([
      t("920", "10077", "Torneio José Rosado", "2024-08-09"),
      t("183", "10142", "Torneio José Rosado", "2025-08-08"),
      t("920", "10088", "Torneio José Rosado", "2026-08-08"),
    ]);
    const groups = [...index.values()];
    expect(groups).toHaveLength(1);
    expect(groups[0].map(e => e.year).sort()).toEqual([2024, 2025, 2026]);
  });

  it("não funde homónimos de clubes distintos (ccodes sem alias)", () => {
    const index = buildFpgEditionsIndex([
      t("125", "20001", "Taça de Natal", "2024-12-14"),
      t("152", "20002", "Taça de Natal", "2025-12-13"),
    ]);
    expect([...index.values()]).toHaveLength(2);
  });
});

describe("buildFpgEditionsIndex — Miramar Internacional Open", () => {
  // O nome do Sub-10 mudou todos os anos; o de 2025 nem sequer traz "U25".
  // Sem o alias curado davam três family keys e a tab não aparecia.
  const sub10 = [
    t("003", "10478", "Miramar Internacional Open U25 ( Sub10)", "2024-08-26", "Sub 10"),
    t("003", "10565", "Miramar Internacional Open - sub 10", "2025-08-19", "Sub 10"),
    t("003", "10653", "X Miramar Internacional Open U25 - Sub10", "2026-08-19", "Sub 10"),
  ];
  const u25 = [
    t("003", "10477", "Miramar Internacional Open U25", "2024-08-26"),
    t("003", "10564", "Miramar Internacional Open U25", "2025-08-19"),
    t("003", "10652", "X Miramar Internacional Open U25", "2026-08-19"),
  ];

  it("junta as três edições do Sub-10 apesar dos nomes divergentes", () => {
    const index = buildFpgEditionsIndex(sub10);
    const groups = [...index.values()];
    expect(groups).toHaveLength(1);
    expect(groups[0].map(e => e.year).sort()).toEqual([2024, 2025, 2026]);
  });

  it("mantém o Sub-10 separado do U25 (são provas distintas)", () => {
    const index = buildFpgEditionsIndex([...sub10, ...u25]);
    expect([...index.values()]).toHaveLength(2);
    const byYear = [...index.values()].map(g => g.map(e => e.tcode).sort());
    expect(byYear).toContainEqual(["10478", "10565", "10653"]);
    expect(byYear).toContainEqual(["10477", "10564", "10652"]);
  });

  it("não atribui 'Sub 25' ao Sub-10 (o U25 do nome vem antes do Sub10)", () => {
    const index = buildFpgEditionsIndex(sub10);
    const escs = [...index.values()][0].flatMap(e => (e.divisions ?? []).map(d => d.escalao));
    expect(escs).toEqual(["Sub 10", "Sub 10", "Sub 10"]);
  });

  it("o U25 continua a juntar as três edições (sem regressão)", () => {
    const index = buildFpgEditionsIndex(u25);
    const groups = [...index.values()];
    expect(groups).toHaveLength(1);
    expect(groups[0].map(e => e.year).sort()).toEqual([2024, 2025, 2026]);
  });
});

describe("buildFpgEditionsIndex — PJA @ Terras da Comporta (alias por campo)", () => {
  // O nome muda todos os anos; o campo é que distingue as duas provas anuais.
  const tc = (tcode: string, name: string, date: string, campo: string): Tournament =>
    ({ ccode: "192", tcode, name, date, escalao: null, campo, players: [] } as unknown as Tournament);

  const torre = [
    tc("10013", "PJA Race to Dunas", "2025-09-12", "Terras da Comporta Torre Golf Course"),
    tc("90101", "PJA Torre 2026", "2026-09-05", "Terras da Comporta - Torre"),
  ];
  const dunas = [
    tc("10005", "PJA TOUR Grand Final", "2024-11-30", "Terras da Comporta Dunas Golf Course"),
    tc("10019", "Race to Dunas G. Final", "2025-11-29", "Terras da Comporta Dunas Golf Course"),
  ];

  it("junta as edições do Torre apesar dos nomes diferentes", () => {
    const groups = [...buildFpgEditionsIndex(torre).values()];
    expect(groups).toHaveLength(1);
    expect(groups[0].map(e => e.tcode).sort()).toEqual(["10013", "90101"]);
  });

  it("junta as Grandes Finais das Dunas", () => {
    const groups = [...buildFpgEditionsIndex(dunas).values()];
    expect(groups).toHaveLength(1);
    expect(groups[0].map(e => e.tcode).sort()).toEqual(["10005", "10019"]);
  });

  it("NÃO mistura o Torre com as Dunas — o 'Dunas' do nome de 2025 é um engano", () => {
    const index = buildFpgEditionsIndex([...torre, ...dunas]);
    const groups = [...index.values()].map(g => g.map(e => e.tcode).sort());
    expect(groups).toHaveLength(2);
    expect(groups).toContainEqual(["10013", "90101"]);
    expect(groups).toContainEqual(["10005", "10019"]);
  });

  it("não apanha provas de outro clube com 'Torre' no campo", () => {
    const outroClube = { ccode: "029", tcode: "10543", name: "PJA Aroeira Masters 2026",
      date: "2026-04-24", escalao: null, campo: "PGA Aroeira", players: [] } as unknown as Tournament;
    const index = buildFpgEditionsIndex([...torre, outroClube]);
    expect([...index.values()]).toHaveLength(2);
  });
});

describe("buildFpgEditionsIndex — o nome da etapa do Torre pode mudar", () => {
  // Quando os resultados saírem, o placeholder é promovido e o torneio adopta o
  // nome OFICIAL da FPG. A tab não pode desaparecer nessa altura.
  const tc = (tcode: string, name: string, date: string): Tournament =>
    ({ ccode: "192", tcode, name, date, escalao: null,
       campo: "Terras da Comporta Torre Golf Course", players: [] } as unknown as Tournament);

  for (const nome of ["PJA Torre 2026", "PJA Race to Dunas", "Race to Dunas - Torre",
                      "2º Torneio Torre Golf Course"]) {
    it(`casa com a edição de 2025 quando se chama "${nome}"`, () => {
      const groups = [...buildFpgEditionsIndex([
        tc("10013", "PJA Race to Dunas", "2025-09-12"),
        tc("10024", nome, "2026-09-05"),
      ]).values()];
      expect(groups).toHaveLength(1);
      expect(groups[0]).toHaveLength(2);
    });
  }
});

describe("buildFpgEditionsIndex — jovens da Quinta do Lago (escalão colado ao nome)", () => {
  // 12/11/2026: o Junior Open 2026 entra com o escalão posto e nomes «… - U12»;
  // as edições anteriores vêm sem `escalao` e com os mais velhos num só código.
  const qdl = [
    t("962", "10067", "Quinta do Lago Junior Open 2024 - U21&U16", "2024-12-27"),
    t("962", "10069", "Quinta do Lago Junior Open 2024 - U12", "2024-12-27"),
    t("962", "10078", "Quinta do Lago Junior Open 2025 - U21 & U16", "2025-12-29"),
    t("962", "10080", "Quinta do Lago Junior Open 2025 - U12", "2025-12-29"),
    t("962", "90912", "Quinta do Lago Junior Open 2026 - U12", "2026-12-27", "Sub 12"),
    t("962", "90916", "Quinta do Lago Junior Open 2026 - U16", "2026-12-27", "Sub 16"),
    t("962", "90921", "Quinta do Lago Junior Open 2026 - U21", "2026-12-27", "Sub 21"),
  ];
  const escsDe = (index: ReturnType<typeof buildFpgEditionsIndex>, tcode: string) =>
    [...index.values()].flat().find(e => e.tcode === tcode)!.divisions!.map(d => d.escalao);

  it("todas as edições e escalões ficam na mesma família", () => {
    const index = buildFpgEditionsIndex(qdl);
    expect([...index.values()]).toHaveLength(1);
  });

  it("a edição sem escalão lê-o do nome (U12 → Sub 12)", () => {
    const index = buildFpgEditionsIndex(qdl);
    expect(escsDe(index, "10080")).toEqual(["Sub 12"]);
    expect(escsDe(index, "90912")).toEqual(["Sub 12"]);
  });

  it("a prova conjunta «U21 & U16» é edição anterior dos dois escalões", () => {
    const index = buildFpgEditionsIndex(qdl);
    expect(escsDe(index, "10078")).toEqual(["Sub 21", "Sub 16"]);
    expect(escsDe(index, "10067")).toEqual(["Sub 21", "Sub 16"]);
  });

  it("com a idade da FPG, a prova conjunta parte-se: cada escalão só com os seus, lugar recalculado", () => {
    const conjunta = {
      ccode: "962", tcode: "10078", name: "Quinta do Lago Junior Open 2025 - U21 & U16", date: "2025-12-29",
      escalao: null, campo: "Quinta do Lago Laranjal",
      players: [
        { scoreId: "1", name: "Mais Velho A", pos: 1, grossTotal: 70, toPar: -2, age: 18, roundScores: [{ gross: 70 }] },
        { scoreId: "2", name: "Novo A", pos: 2, grossTotal: 74, toPar: 2, age: 16, roundScores: [{ gross: 74 }] },
        { scoreId: "3", name: "Mais Velho B", pos: 3, grossTotal: 75, toPar: 3, age: 17, roundScores: [{ gross: 75 }] },
        { scoreId: "4", name: "Novo B", pos: 4, grossTotal: 79, toPar: 7, age: 15, roundScores: [{ gross: 79 }] },
      ],
    } as unknown as Tournament;
    const index = buildFpgEditionsIndex([conjunta, t("962", "90916", "Quinta do Lago Junior Open 2026 - U16", "2026-12-27", "Sub 16")]);
    const e = [...index.values()].flat().find(x => x.tcode === "10078")!;
    const de = (esc: string) => (e.divisions!.find(d => d.escalao === esc)!.results as Tournament).players.map(p => `${p.pos}.${p.name}`);
    expect(de("Sub 16")).toEqual(["1.Novo A", "2.Novo B"]);
    expect(de("Sub 21")).toEqual(["1.Mais Velho A", "2.Mais Velho B"]);
  });

  it("sem idades gravadas, a prova conjunta fica inteira nos dois escalões (não se adivinha)", () => {
    const index = buildFpgEditionsIndex(qdl);
    const e = [...index.values()].flat().find(x => x.tcode === "10078")!;
    expect(e.divisions![0].results).toBe(e.divisions![1].results);
  });

  it("o Paul McGinley junta «Under 14» com «U14» e parte o «Under 18 & 16»", () => {
    const index = buildFpgEditionsIndex([
      t("962", "10064", "Paul McGinley Junior Cup 2024 - Under 14", "2024-08-23"),
      t("962", "10063", "Paul McGinley Junior Cup 2024 - Under 18 & 16", "2024-08-23"),
      t("962", "10083", "Paul McGinley Junior Cup 2026 - U14", "2026-08-21"),
    ]);
    expect([...index.values()]).toHaveLength(1);
    expect(escsDe(index, "10064")).toEqual(["Sub 14"]);
    expect(escsDe(index, "10083")).toEqual(["Sub 14"]);
    expect(escsDe(index, "10063")).toEqual(["Sub 18", "Sub 16"]);
  });

  it("não se mistura com o Junior Open (são duas provas do mesmo clube)", () => {
    const index = buildFpgEditionsIndex([...qdl, t("962", "10083", "Paul McGinley Junior Cup 2026 - U14", "2026-08-21")]);
    expect([...index.values()]).toHaveLength(2);
  });
});

describe("buildFpgManuelH2H — provas FPG em comum com o Manuel, pelo federado", () => {
  const torneio = (tcode: string, date: string, players: object[]) =>
    ({ ccode: "007", tcode, name: `T${tcode}`, date, players } as unknown as Tournament);
  it("conta pelo fed (o pai, 54907, não é o Manuel) e ignora sem cartão", () => {
    const pool = [
      torneio("1", "2026-09-12", [
        { name: "Manuel Goulartt Medeiros", fed: "52884", grossTotal: 80, pos: 2 },
        { name: "Manuel Medeiros", fed: "54907", grossTotal: 95, pos: 9 },
        { name: "Mateus Penucho", fed: "52393", grossTotal: 78, pos: 1 },
      ]),
      torneio("2", "03/10/2026", [
        { name: "Manuel Goulartt Medeiros", fed: "52884", grossTotal: 76 },
        { name: "Mateus Penucho", fed: "52393", grossTotal: 999 },
      ]),
    ];
    const h = buildFpgManuelH2H(pool);
    // [data, prova, lugar dele, lugar do Manuel, diferença, voltas, buracos, voltas ganhas dele, do Manuel]
    expect(h.get("52393")).toEqual([["2026-09-12", "T1", 1, 2, -2, 1, 18, 1, 0, [[1, 78, 80]]]]);
    expect(h.get("54907")).toEqual([["2026-09-12", "T1", 9, 2, 15, 1, 18, 0, 1, [[1, 95, 80]]]]);
    expect(h.has("52884")).toBe(false);
  });

  it("numa prova de várias voltas gravada com o lugar da R1, o lugar sai do total (30/11/2026)", () => {
    const v = (a: number, b: number) => [{ round: 1, gross: a }, { round: 2, gross: b }];
    const pool = [torneio("3", "2025-12-06", [
      { name: "Manuel Goulartt Medeiros", fed: "52884", grossTotal: 150, pos: 1, roundScores: v(70, 80) },
      { name: "Mateus Penucho", fed: "52393", grossTotal: 145, pos: 2, roundScores: v(72, 73) },
    ])];
    const [linha] = buildFpgManuelH2H(pool).get("52393")!;
    expect([linha[2], linha[3]]).toEqual([1, 2]);
  });
});

describe("porSexo — edição mista nas «Edições anteriores» de uma prova de um só sexo (30/11/2026)", () => {
  const p = (name: string, sex: "M" | "F" | undefined, grossTotal: number, pos: number | string) =>
    ({ scoreId: name, name, sex, grossTotal, pos, toPar: 0, roundScores: [{ gross: grossTotal }] });
  const castroMarim2025 = {
    ccode: "000", tcode: "10872", name: "1st Castro Marim Portuguese Int. U14 Championship", date: "2025-12-05", escalao: null,
    players: [p("Beaudet", "M", 210, 1), p("Piermont", "M", 211, 2), p("Passe", "F", 213, 3), p("Rode", "M", 215, 4), p("Fournier", "F", 231, 30), p("Ausente", "M", 999, "NS")],
  } as unknown as Tournament;
  const lista = (t: Tournament) => t.players.map((x) => `${x.pos}.${x.name}`);

  it("os rapazes só com os rapazes, lugar recalculado entre eles; quem não jogou fica com o estado da FPG", () => {
    expect(lista(porSexo(castroMarim2025, "M"))).toEqual(["1.Beaudet", "2.Piermont", "3.Rode", "NS.Ausente"]);
    expect(lista(porSexo(castroMarim2025, "F"))).toEqual(["1.Passe", "2.Fournier"]);
  });

  it("sem sexo gravado, ou numa edição que já é de um sexo, fica como está", () => {
    const semSexo = { ...castroMarim2025, players: castroMarim2025.players.map((x) => ({ ...x, sex: undefined })) } as Tournament;
    expect(porSexo(semSexo, "M")).toBe(semSexo);
    const rapazes = { ...castroMarim2025, name: "2nd Castro Marim Portuguese Int. U14 Championship - Rapazes" } as Tournament;
    expect(porSexo(rapazes, "M")).toBe(rapazes);
  });

  it("quem não tem sexo fica na lista mas sem lugar, e não empurra os outros", () => {
    const t = { ...castroMarim2025, players: [p("Alfie", undefined, 160, 9), p("Sophie", "F", 195, 20), p("Ana", "F", 200, 21), p("Rui", "M", 150, 1)] } as unknown as Tournament;
    expect(lista(porSexo(t, "F"))).toEqual(["null.Alfie", "1.Sophie", "2.Ana"]);
  });

  it("os desempates da FPG ficam (138 e 138 → 1.º e 2.º), os empates também", () => {
    const t = { ...castroMarim2025, players: [p("Martim", "M", 138, 1), p("Bernardo", "M", 138, 2), p("Inês", "F", 139, 3), p("Pedro", "M", 141, 4), p("Miguel", "M", 141, 4)] } as unknown as Tournament;
    expect(lista(porSexo(t, "M"))).toEqual(["1.Martim", "2.Bernardo", "3.Pedro", "3.Miguel"]);
  });
});

describe("fpgPastEditionsTabs — o sexo da prova aberta nas «Edições anteriores» e no Scout (30/11/2026)", () => {
  const jog = (name: string, sex: "M" | "F" | undefined, voltas: number[], pos: number | string | null) =>
    ({ scoreId: name, name, sex, pos, toPar: 0, grossTotal: voltas.reduce((a, b) => a + b, 0), roundScores: voltas.map((gross, i) => ({ round: i + 1, gross })) });
  const prova = (ccode: string, tcode: string, name: string, date: string, escalao: string | null, players: object[], extra: object = {}) =>
    ({ ccode, tcode, name, date, campo: "Quinta do Vale", escalao, players, ...extra } as unknown as Tournament);
  const mista2025 = prova("000", "10872", "1st Castro Marim Portuguese Int. U14 Championship", "2025-12-05", null, [
    jog("Gabriel Beaudet", "M", [72, 69, 69], 1), jog("Jayson Piermont", "M", [71, 69, 71], 2),
    jog("Ludivine Passe", "F", [72, 70, 71], 3), jog("Alan Rode", "M", [73, 71, 71], 4),
  ]);
  const inscritos = { _admissions: { players: [{ nome: "Gabriel Beaudet", fed: null, status: "confirmed" }] } };
  const rapazes = prova("000", "90872", "2nd Castro Marim Portuguese Int. U14 Championship - Rapazes", "2026-12-04", "Sub 14", [], inscritos);
  const raparigas = prova("000", "90873", "2nd Castro Marim Portuguese Int. U14 Championship - Raparigas", "2026-12-04", "Sub 14", []);
  type El = { props: { children: { props: Record<string, unknown> } } };
  const props = (tabs: { key: string; content: unknown }[], key: string) => (tabs.find((x) => x.key === key)!.content as El).props.children.props;
  const nomes = (e: CircuitEntry) => (e.divisions![0].results as Tournament).players.map((x) => `${x.pos}.${x.name}`);

  it("Castro Marim «Rapazes»: a irmã «Raparigas» sai, a 2025 mista fica só com os rapazes, e o Scout não recebe edições vazias", () => {
    const index = buildFpgEditionsIndex([mista2025, rapazes, raparigas]);
    const tabs = fpgPastEditionsTabs(index, rapazes)!;
    const edicoes = props(tabs, "past-editions").editions as CircuitEntry[];
    expect(edicoes.map((e) => e.id).sort()).toEqual(["000-10872", "000-90872"]);
    expect(nomes(edicoes.find((e) => e.id === "000-10872")!)).toEqual(["1.Gabriel Beaudet", "2.Jayson Piermont", "3.Alan Rode"]);
    const previous = props(tabs, "scout").previous as { id: string }[];
    expect(previous.map((x) => x.id)).toEqual(["000-10872"]);
  });

  it("um rótulo com os dois sexos («Boys / Girls») não filtra ninguém", () => {
    const wk2018 = prova("179", "10117", "Oceanico World Kids Golf - Boys / Girls U9", "2018-07-20", null, [jog("Rapaz", "M", [40], 1), jog("Rapariga", "F", [45], 2)]);
    const wk2024 = prova("179", "10514", "World Kids Golf 2024 Under 10", "2024-07-23", null, [
      jog("Sabrina", "F", [60, 60], 1), jog("Outro", "M", [61, 61], 2), jog("Manuel", "M", [62, 62], 3),
    ]);
    const index = buildFpgEditionsIndex([wk2018, wk2024]);
    const edicoes = props(fpgPastEditionsTabs(index, wk2018)!, "past-editions").editions as CircuitEntry[];
    expect(nomes(edicoes.find((e) => e.id === "179-10514")!)).toEqual(["1.Sabrina", "2.Outro", "3.Manuel"]);
  });

  it("uma edição gravada com o lugar da 1.ª volta entra sem esses lugares (contam-se pelo total); os estados da FPG ficam", () => {
    const r1 = prova("000", "10872", "1st Castro Marim Portuguese Int. U14 Championship", "2025-12-05", null, [
      jog("Alexander Mawene", "M", [71, 77, 79], 1), jog("Gabriel Beaudet", "M", [72, 69, 69], 6), jog("Ausente", "M", [], "NS"),
    ]);
    const e = [...buildFpgEditionsIndex([r1, rapazes]).values()].flat().find((x) => x.tcode === "10872")!;
    expect(nomes(e)).toEqual(["null.Alexander Mawene", "null.Gabriel Beaudet", "NS.Ausente"]);
  });

  it("o «-» da FPG (fora de concurso) fica sem lugar nas edições, mesmo com o melhor total", () => {
    const nac = prova("000", "10941", "Campeonato Nacional de Jovens Sub 12 H", "2025-07-01", "Sub 12", [
      jog("Fora de concurso", "M", [75, 75], "-"), jog("Primeiro", "M", [78, 78], 1), jog("Segundo", "M", [80, 80], 2),
    ]);
    const e = [...buildFpgEditionsIndex([nac]).values()].flat()[0];
    const ed = buildPastEditionFromTournament(e.divisions![0].results as Tournament, { id: e.id, year: 2025, division: "Sub 12" })!;
    const lug = editionPlaces(ed);
    expect(ed.players.map((p) => `${p.name}:${lug.get(p) ?? "—"}`).sort()).toEqual(["Fora de concurso:—", "Primeiro:1", "Segundo:2"]);
  });

  it("fpgEdicoesDaProva (coluna dos repetentes): o mesmo filtro de sexo das abas", () => {
    const ed = fpgEdicoesDaProva(buildFpgEditionsIndex([mista2025, rapazes, raparigas]), rapazes)!;
    expect(ed.currentId).toBe("000-90872");
    expect(ed.editions.map((e) => e.id).sort()).toEqual(["000-10872", "000-90872"]);
    expect(nomes(ed.editions.find((e) => e.id === "000-10872")!)).toEqual(["1.Gabriel Beaudet", "2.Jayson Piermont", "3.Alan Rode"]);
  });
});

describe("separarPeloTcodeReal — Castro Marim U14 2026 (provisórias por sexo, resultados no tcode real)", () => {
  const adm = (nomes: string[]) => ({ totalInscritos: nomes.length, players: nomes.map((nome) =>
    ({ pos: null, fed: null, nome, clube: null, hcp: null, vac: null, dataInscricao: null, status: "confirmed" as const })) });
  const prov = (tcode: string, tab: string, nomes: string[]) => ({
    ccode: "000", tcode, name: `2nd Castro Marim Portuguese Int. U14 Championship - ${tab}`, date: "2026-12-04",
    escalao: "Sub 14", _tabLabel: tab, _tcodeFpg: "10946", _sourceFile: "fpg-admissions-draws.json",
    players: [], _admissions: adm(nomes), _draws: { "1": { name: tab, groups: [] } },
  } as unknown as Tournament);
  const jog = (name: string, pos: number, gross: number, sex?: "M" | "F") => ({ name, pos, grossTotal: gross, toPar: null, scoreId: name, ...(sex ? { sex } : {}) });
  const rapazes = prov("90872", "Rapazes", ["Raul Pazos", "João Rocha"]);
  const raparigas = prov("90873", "Raparigas", ["Laura Santos", "Iona Lage Vilella"]);
  const outra = t("001", "1", "Outra prova", "2026-12-01");

  it("sem resultados no real: fica tudo como estava, sem a carta do real", () => {
    const real = { ...t("000", "10946", "2nd Castro Marim Portuguese Int. U14 Championship", "2026-12-04") } as Tournament;
    expect(separarPeloTcodeReal([rapazes, raparigas, real, outra])).toEqual([rapazes, raparigas, outra]);
  });

  it("com resultados: cada aba fica com os do seu sexo e o lugar contado dentro dele", () => {
    const real = { ...t("000", "10946", "2nd Castro Marim Portuguese Int. U14 Championship", "2026-12-04"), players: [
      jog("Laura Santos", 1, 70, "F"), jog("Raul Pazos (jr)", 2, 71), jog("Iona Lage Vilella", 3, 72, "F"), jog("João Rocha", 4, 73, "M"),
    ] } as unknown as Tournament;
    const out = separarPeloTcodeReal([rapazes, raparigas, real, outra]);
    expect(out.map((x) => x.tcode)).toEqual(["90872", "90873", "1"]);
    const linhas = (x: Tournament) => x.players.map((p) => `${p.pos}.${p.name}`);
    expect(linhas(out[0])).toEqual(["1.Raul Pazos (jr)", "2.João Rocha"]);
    expect(linhas(out[1])).toEqual(["1.Laura Santos", "2.Iona Lage Vilella"]);
    expect(out[0]._tabLabel).toBe("Rapazes");
    expect(out[0]._admissions).toBe(rapazes._admissions);
    expect(out[1]._draws).toBe(raparigas._draws);
  });

  it("provisórias por escalão (Quinta do Lago 2026): o real partilhado separa-se pelas listas; o que é só de uma vai inteiro", () => {
    const esc = (tcode: string, real: string, escalao: string, nomes: string[]) => ({
      ...prov(tcode, "", nomes), ccode: "962", name: `Quinta do Lago Junior Open 2026 - U${escalao.slice(4)}`, escalao, _tabLabel: undefined, _tcodeFpg: real,
    } as unknown as Tournament);
    const comJogadores = (tcode: string, players: unknown[]) =>
      ({ ...t("962", tcode, "Quinta do Lago Junior Open 2026", "2026-12-27"), players } as unknown as Tournament);
    const out = separarPeloTcodeReal([
      esc("90916", "10086", "Sub 16", ["Dan Rowley", "Elena Leblond"]), esc("90921", "10086", "Sub 21", ["Oscar Lent"]),
      esc("90912", "10088", "Sub 12", ["Brodie Landsburgh"]),
      comJogadores("10086", [jog("Oscar Lent", 1, 70, "M"), jog("Elena Leblond", 2, 71, "F"), jog("Dan Rowley", 3, 72, "M")]),
      comJogadores("10088", [jog("Brodie Landsburgh", 1, 75, "M"), jog("Fora da Lista", 2, 80, "M")]),
    ]);
    expect(out.map((x) => x.tcode)).toEqual(["90916", "90921", "90912"]);
    expect(out.map((x) => x.players.map((p) => `${p.pos}.${p.name}`))).toEqual([
      ["1.Elena Leblond", "2.Dan Rowley"], ["1.Oscar Lent"], ["1.Brodie Landsburgh", "2.Fora da Lista"],
    ]);
  });
});
