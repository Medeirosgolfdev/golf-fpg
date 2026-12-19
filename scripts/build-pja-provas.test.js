import { describe, it, expect } from "vitest";
import { createRequire } from "module";
import { EVENTS } from "../src/data/calendarEvents";
import { faltaAoGreen, atacarDefender, resumoDistancias, ordenar, fmtTP, fmtSD, fmtDatas, diasDaSemana, umaVoltaAoDomingo, precoCurto, textoSobre, marcasProvaveis, lerEndereco, escreverEndereco, metrosDaMarca, textoNoves, pillWAGR, contaWAGR, resultadosDaProva, ehPortugues, jaDecorreu } from "../ranking-pja/provas.mjs";

const require = createRequire(import.meta.url);
const b = require("./build-pja-provas.js");
const { PROVAS, CIRCUITOS } = require("./pja-provas-2027.config.cjs");

const tee = (nome, sexo, metros, par, extra = {}) => ({
  teeName: nome, sex: sexo, scorecardMeta: { teeColor: "#fff" },
  ratings: { holes18: { par: par.reduce((a, x) => a + x, 0), courseRating: extra.cr ?? 70, slopeRating: extra.slope ?? 125 } },
  holes: metros.map((d, i) => ({ hole: i + 1, par: par[i], si: i + 1, distance: d })),
  distances: { total: metros.reduce((a, x) => a + x, 0) },
});
const PAR = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4];
const M_BR = [350, 360, 160, 480, 340, 330, 150, 470, 360, 350, 360, 160, 480, 340, 330, 150, 470, 360];
const M_AM = M_BR.map((x) => x - 30);

describe("build-pja-provas — campos", () => {
  const campo = b.campoDoMaster({ courseKey: "x", master: { name: "Campo X", tees: [tee("BRANCAS", "M", M_BR, PAR), tee("AMARELAS", "M", M_AM, PAR), tee("AMARELAS", "F", M_AM, PAR, { cr: 76 })] } });

  it("junta M e F do mesmo tee físico numa só marca", () => {
    expect(campo.tees.map((t) => t.nome)).toEqual(["Brancas", "Amarelas"]);
    expect(Object.keys(campo.tees[1].sexos).sort()).toEqual(["F", "M"]);
    expect(campo.par).toBe(72);
  });

  it("dá a marca do escalão com o rating do sexo, e diz quando o campo não a tem", () => {
    expect(b.marcaNoCampo(campo, "Amarelas", "F")).toMatchObject({ nome: "Amarelas", cr: 76, par: 72 });
    expect(b.marcaNoCampo(campo, "brancas", "F")).toMatchObject({ nome: "Brancas", semRating: true, cr: null });
    expect(b.marcaNoCampo(campo, "Azuis", "F")).toEqual({ nome: "Azuis", falta: true });
    expect(b.marcaNoCampo(campo, "Brancas", "M").cor).toBe("#fff");
  });

  it("casa uma volta com a marca pelos metros de cada buraco (5 m de tolerância)", () => {
    const idx = b.indiceDeMarcas({ x: campo });
    expect(b.casarVolta(M_BR, idx)).toMatchObject({ key: "x", tee: "Brancas" });
    expect(b.casarVolta(M_AM.map((x, i) => (i === 3 ? x + 4 : x)), idx)).toMatchObject({ tee: "Amarelas" });
    expect(b.casarVolta(M_AM.map((x, i) => (i === 3 ? x + 9 : x)), idx)).toBeNull();
    expect(b.casarVolta(M_BR.slice(0, 9), idx)).toBeNull();
  });

  it("só conta cartões completos", () => {
    expect(b.cartaoCompleto({ scores: PAR, pars: PAR })).toBe(true);
    expect(b.cartaoCompleto({ scores: PAR.map((x, i) => (i === 5 ? 0 : x)), pars: PAR })).toBe(false);
  });

  it("dificuldade, referências e marcas por sexo da edição anterior", () => {
    const idx = b.indiceDeMarcas({ x: campo });
    const volta = (scores, meters) => ({ scores, pars: PAR, meters });
    const torneios = [
      { name: "Taça Teste 2025", ccode: "1", tcode: "1", date: "2025-05-01", players: [{ fedCode: "10", roundScores: [volta(PAR.map((x) => x + 1), M_BR)] }] },
      { name: "Taça Teste 2026", ccode: "1", tcode: "2", date: "2026-05-01", players: [
        { fedCode: "1", roundScores: [volta(PAR, M_BR)] },
        { fedCode: "2", roundScores: [volta(PAR.map((x, i) => (i === 0 ? x + 2 : x)), M_AM)] },
      ] },
    ];
    const sexo = (f) => ({ 1: "M", 2: "F", 10: "M" }[f]);
    const r = b.juntarProvas(torneios, idx, sexo, [/taça teste/i]);
    expect(r.dif.x.Brancas.n).toBe(2);
    expect(r.dif.x.Brancas.soma[0]).toBe(1);
    expect(r.dif.x.Amarelas.soma[0]).toBe(2);
    expect([...r.refs.x.Brancas.values()].map((e) => e.melhor).sort()).toEqual([72, 90]);
    expect(b.marcasObservadas(r.obs["0|x"])).toEqual({ ano: 2026, M: { tee: "Brancas", n: 1 }, F: { tee: "Amarelas", n: 1 } });
  });
});

describe("build-pja-provas — Drive Challenge (9 buracos, marcas dos cartões)", () => {
  const nove = (t, a, b2, cr, slope) => ({ ...t, ratings: { ...t.ratings, holes9Front: { courseRating: cr, slopeRating: slope }, holes9Back: { courseRating: cr + 1, slopeRating: slope - 2 } } });
  // Metades diferentes (as de M_AM são iguais): a 10–18 com mais 40 m por buraco.
  const M_DC = M_AM.map((x, i) => (i >= 9 ? x + 40 : x));
  const campo = b.campoDoMaster({ courseKey: "x", master: { name: "Campo X", tees: [nove(tee("AMARELAS", "M", M_DC, PAR), 0, 9, 33.5, 120), tee("VERMELHAS", "F", M_DC.map((x) => x - 60), PAR)] } });

  it("ordem no circuito: «2º Torn.», «2 ºTorn.», as finais", () => {
    expect(b.ordemDC("2º Torneio Drive Challenge Sul-Qtª do Vale")).toBe("2");
    expect(b.ordemDC("2 ºTorn.Drive Challenge Madeira-Stº da Serra")).toBe("2");
    expect(b.ordemDC("Final Drive Challenge Norte-Oporto")).toBe("final-regional");
    expect(b.ordemDC("Final Regional Drive Challenge Sul")).toBe("final-regional");
    expect(b.ordemDC("Final Nacional Drive Challenge")).toBe("final-nacional");
    expect(b.ordemDC("Torneio Drive Challenge_Prep. 2027 Sub 10 - Oporto")).toBe(null);
  });

  it("descobre a metade do campo (1–9 ou 10–18) pelos metros do cartão", () => {
    const am = campo.tees.find((t) => t.nome === "Amarelas");
    expect(b.noveDoCartao(am, M_DC.slice(0, 9))).toBe("1-9");
    expect(b.noveDoCartao(am, M_DC.slice(9).map((x) => x + 3))).toBe("10-18"); // dentro dos 5 m
    expect(b.noveDoCartao(am, M_DC.slice(0, 9).map((x) => x + 20))).toBe(null);
  });

  it("marca de 9 buracos: metros, par e CR/Slope dessa metade; sem rating do sexo, sem CR", () => {
    const m = b.marcaNove(campo, "Amarelas", "M", "10-18");
    expect(m).toMatchObject({ nome: "Amarelas", metros: M_DC.slice(9).reduce((a, x) => a + x, 0), par: PAR.slice(9).reduce((a, x) => a + x, 0), cr: 34.5, slope: 118, buracos: 9, noves: "10-18" });
    expect(b.marcaNove(campo, "Vermelhas", "M", "1-9")).toMatchObject({ cr: null, slope: null, semRating: true, buracos: 9 });
    expect(b.marcaNove(campo, "Roxas", "M", "1-9")).toMatchObject({ falta: true });
  });

  const volta = (tee, meters) => ({ teeName: tee, roundScores: [{ meters, pars: PAR.slice(0, meters.length), courseRating: 33, slope: 120 }] });
  const t = (date, campoTxt, region, escalao, players, name = "3º Torneio Drive Challenge Tejo") => ({ series: "challenge", name: name + " - " + escalao, date, campo: campoTxt, region, escalao, players });
  const torneios = [
    t("2025-03-01", "Campo X", "tejo", "Sub 14", [{ fedCode: "1", ...volta("VERDES", M_DC.slice(0, 9)) }]),
    t("2026-03-01", "Campo X", "tejo", "Sub 14", [{ fedCode: "1", ...volta("AMARELAS", M_DC.slice(0, 9)) }, { fedCode: "2", ...volta("AMARELAS", M_DC.slice(0, 9)) }, { fedCode: "3", ...volta("VERMELHAS", M_DC.slice(0, 9)) }]),
    t("2026-03-01", "Campo X", "tejo", "Sub 18", [{ fedCode: "1", ...volta("AMARELAS", M_DC.slice(0, 9)) }]),
    t("2026-06-01", "Campo X", "tejo", "Sub 14", [{ fedCode: "1", ...volta("AMARELAS", M_DC.slice(9)) }], "5º Torneio Drive Challenge Tejo"),
    t("2026-05-01", "Campo X", "sul", "Sub 14", [{ fedCode: "1", ...volta("AMARELAS", M_DC.slice(0, 9)) }]),
  ];
  const sexo = (f) => (f === "3" ? "F" : "M");

  it("edição anterior: mesma ordem no circuito e região; senão a mais recente", () => {
    const p = { nome: "3.º Torneio Drive Challenge Tejo", ini: "2027-03-20", regiao: "Tejo", dcCampo: "^Campo X$" };
    expect(b.edicaoDriveChallenge(p, torneios).data).toBe("2026-03-01");
    expect(b.edicaoDriveChallenge({ ...p, nome: "7.º Torneio Drive Challenge Tejo" }, torneios).data).toBe("2026-06-01");
    expect(b.edicaoDriveChallenge({ ...p, dcCampo: "Outro" }, torneios)).toBe(null);
  });

  it("marca mais jogada por escalão e sexo; o Sub 16 é o Sub 18 (em 2027 não há Sub 16)", () => {
    const ed = b.edicaoDriveChallenge({ nome: "3.º Torneio Drive Challenge Tejo", ini: "2027-03-20", regiao: "Tejo", dcCampo: "Campo X" }, torneios);
    const m = b.marcasDaEdicaoDC(ed, sexo);
    expect(m.sub14m).toMatchObject({ tee: "AMARELAS", n: 2 });
    expect(m.sub14f).toMatchObject({ tee: "VERMELHAS", n: 1 });
    expect(m.sub16m).toBe(m.sub18m);
    expect(m.sub12m).toBeUndefined();
  });
});

describe("build-pja-provas — fichas GJG e utilitários", () => {
  it("SD do par: (113 / Slope) × (Par − CR), a uma casa; sem rating não há", () => {
    expect(b.sdDoPar(72, 73.2, 130)).toBe(-1);
    expect(b.sdDoPar(72, 65.9, 116)).toBe(5.9);
    expect(b.sdDoPar(72, null, 116)).toBeNull();
    expect(b.sdDoPar(null, 70, 120)).toBeNull();
  });


  it("escalão pelo ano de nascimento (a regra do ranking PJA)", () => {
    expect(b.escalaoNoAno("2014-04-29", 2026)).toBe("sub12");
    expect(b.escalaoNoAno("2013-01-01", 2026)).toBe("sub14");
    expect(b.escalaoNoAno("2008-12-31", 2026)).toBe("sub18");
    expect(b.escalaoNoAno("2000-01-01", 2026)).toBeNull();
    expect(b.escalaoNoAno(null, 2026)).toBeNull();
  });

  it("nomes das provas do PJA de 2026", () => {
    expect(b.nomeProvaPJA({ name: "Greatgolf Junior Open w/ Luis Figo Foundation -U14" }, "GG_U14")).toBe("Greatgolf Junior Open");
    expect(b.nomeProvaPJA({ name: "Amendoeira World Kids Golfe 2026 Sub 12" }, "PJA_EXCL")).toBe("Amendoeira World Kids Golf");
    expect(b.nomeProvaPJA({ name: "PJA Race to Dunas" }, "PJA_EXCL")).toBe("PJA Race to Dunas (Grande Final)");
  });

  it("marcas da ficha: nomes em inglês, «incl. U14» vale para todos", () => {
    const f = { distancias: [
      { ano: 2027, escalao: "Rapazes (incl. U14)", tee: "White", metros: 6367, par: 72, cr: 73, slope: 133 },
      { ano: 2027, escalao: "Raparigas U14 (= raparigas)", tee: "Tee 51 (Azuis)", metros: 5048 },
      { ano: 2026, escalao: "Rapazes", tee: "Pretas", metros: 6500 },
    ] };
    const m = b.marcasDaFicha(f);
    expect(m.sub12m.nome).toBe("Brancas");
    expect(m.sub18m.metros).toBe(6367);
    expect(m.sub14f.nome).toBe("Azuis");
    expect(m.sub18f.nome).toBe("Azuis");
  });

  it("taxa da ficha só com euros", () => {
    expect(b.precoDaFicha({ elegibilidade: "Prazo 31/12. Taxa 375 € pagos ao clube. HCP 7." })).toBe("Taxa 375 € pagos ao clube.");
    expect(b.precoDaFicha({ elegibilidade: "Taxa/pacotes num PDF à parte — não lido. Outra coisa." })).toBeNull();
    expect(b.precoDaFicha({ elegibilidade: { x: 1 } })).toBeNull();
  });

  it("condições da ficha sem frases de trabalho", () => {
    expect(b.condicoesPublicas("Prazo 31/12/2026. Taxa/pacotes num PDF à parte — não lido. HCP: rapazes 7.")).toBe("Prazo 31/12/2026. HCP: rapazes 7.");
    expect(b.condicoesPublicas(null)).toBeNull();
  });

  it("dias de prova", () => {
    expect(b.diasEntre("2027-01-17", "2027-01-17")).toBe(1);
    expect(b.diasEntre("2027-03-30", "2027-04-01")).toBe(3);
  });
});

describe("pja-provas-2027.config — Drive Challenge com campo", () => {
  // Ela, 07/12/2026: «porquê é que não colocaste nos drives todos?» — cada torneio com local
  // conhecido diz em que campo se joga (dcCampo: a edição anterior lá); só ficam sem campo
  // a Final Nacional (local por anunciar) e o City Golfe (campo por identificar).
  const SEM = ["Final Nacional Drive Challenge", "6.º Torneio Drive Challenge Norte"];
  it.each(PROVAS.filter((p) => p.circ === "dc" && !SEM.includes(p.nome)).map((p) => [p.nome, p]))("%s", (_, p) => {
    expect(p.dcCampo || p.campo).toBeTruthy();
  });
});

describe("pja-provas-2027.config — WAGR", () => {
  // Ela, 07/12/2026 (quadro do regulamento do Ranking Nacional 2027, «* Torneio Elegível para
  // o WAGR»): «todos os que disser que contam para o wagr faz esse pill».
  const conta = (p) => p.wagr || CIRCUITOS[p.circ].wagr;
  it("as três do regulamento do Ranking Nacional 2027, com a fonte", () => {
    const rn = PROVAS.filter((p) => p.circ === "rn" && p.wagr).map((p) => p.nome).sort();
    expect(rn).toEqual(["Lisbon Cup", "Taça Mendes D'Almeida", "Taça RS Yeatman"]);
    for (const p of PROVAS.filter((x) => x.circ === "rn" && x.wagr)) expect(p.wagrFonte).toMatch(/2027/);
  });
  it("Kendall e Estoril não (sem asterisco no regulamento)", () => {
    for (const n of ["Taça Kendall", "Aberto do Estoril"]) expect(conta(PROVAS.find((p) => p.nome === n))).toBeFalsy();
  });
  it("todas as do GJG e do PJT (15–23); no Drive Tour só os três 4.ºs (Calendário Geral de 09/12 ou 17/12/2026)", () => {
    for (const p of PROVAS.filter((x) => x.circ === "gjg" || x.circ === "pjt")) expect(conta(p)).toBe("15–23");
    for (const p of PROVAS.filter((x) => ["dc", "cpg"].includes(x.circ))) expect(conta(p) || p.wagr2026).toBeFalsy();
    const dtWagr = PROVAS.filter((x) => x.circ === "dt" && conta(x));
    expect(dtWagr.map((p) => p.nome).sort()).toEqual(["4.º Torneio Drive Tour Norte", "4.º Torneio Drive Tour Sul", "4.º Torneio Drive Tour Tejo"]);
    for (const p of dtWagr) expect(p.wagrFonte).toMatch(/(09|17)\/12\/2026/);
  });
  it("as que contaram em 2026 dizem-no à parte", () => {
    for (const n of ["Campeonato Nacional Absoluto", "Campeonato Nacional de Jovens", "Miramar Junior Open"])
      expect(PROVAS.find((p) => p.nome === n).wagr2026).toMatch(/2026/);
  });
  it("pílula da página", () => {
    expect(pillWAGR({ wagr: true, wagrFonte: "Regulamento 2027" })).toContain(">🌍 WAGR<");
    expect(pillWAGR({ wagr: "Sub 18" })).toContain(">🌍 WAGR Sub 18<");
    expect(pillWAGR({ wagr2026: "Nacional, 2026" })).toContain(">🌍 WAGR 2026<");
    expect(pillWAGR({ wagr: true })).toContain("pv-wagr");
    expect(contaWAGR({ wagr2026: "x" })).toBe(true);
    expect(contaWAGR({ wagr: false })).toBe(false);
    expect(pillWAGR({})).toBe("");
  });
});

describe("pja-provas-2027.config — datas iguais às do calendário da app", () => {
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const CAL = { dt: ["drive_tour", "drive_final"], dc: ["drive_chall", "drive_chall_cont", "drive_final"], cpg: ["fpg_aquapor", "dest_cpg"], rn: ["fpg_torneios", "fpg_cn"], nac: ["dest_nac_jr", "fpg_cn"], pja: ["dest_pja"], gjg: ["dest_gjg"], pjt: ["dest_pjt"], intl: ["dest_intl"] };

  it.each(PROVAS.filter((p) => !p.semDatas).map((p) => [p.nome + " " + p.ini, p]))("%s", (_, p) => {
    expect(CIRCUITOS[p.circ]).toBeTruthy();
    // No mesmo dia pode haver vários (ex.: Drive Challenge de regiões diferentes): procura-se pelo início e pelo fim.
    const doDia = EVENTS.filter((e) => CAL[p.circ].includes(e.calId) && iso(e.date) === (p.calIni || p.ini));
    expect(doDia.length, "sem evento no calendário a " + (p.calIni || p.ini)).toBeGreaterThan(0);
    expect(doDia.map((e) => iso(e.endDate || e.date))).toContain(p.fim);
  });
});

describe("ranking-pja/provas.mjs — contas da página", () => {
  it("metros de uma marca: os do campo, as duas metades quando não se sabe que 9 buracos, ou «—»", () => {
    expect(metrosDaMarca({ metros: 2428, buracos: 9, noves: "1-9" })).toBe("2428");
    expect(metrosDaMarca({ metros: null, buracos: 9, metros9: [1877, 1944] })).toBe("1877 / 1944");
    expect(metrosDaMarca({ nome: "Verdes", semCampo: true })).toBe("—");
    expect(textoNoves({ buracos: 9, noves: "10-18" })).toBe("buracos 10–18");
    expect(textoNoves({ buracos: 9, noves: null })).toBe("buracos por anunciar");
    expect(textoNoves({ metros: 5000 })).toBe("");
  });

  it("o que falta ao green", () => {
    expect(faltaAoGreen(150, 3, 180, 140)).toEqual({ saida: 150, longo: false });
    expect(faltaAoGreen(200, 3, 180, 140)).toEqual({ saida: 200, longo: true });
    expect(faltaAoGreen(360, 4, 200, 140)).toEqual({ aposDrive: 160, longo: true });
    expect(faltaAoGreen(480, 5, 200, 140)).toEqual({ aposDrive: 280, aposSegunda: 140, longo: false });
    expect(faltaAoGreen(360, 4, 0, 0)).toBeNull();
  });

  it("atacar e defender pela média real", () => {
    const media = new Array(18).fill(0.5); media[2] = -0.1; media[6] = 0.1; media[9] = 0.2; media[13] = 1.4; media[10] = 1.1; media[4] = 0.9;
    expect(atacarDefender(media)).toEqual({ atacar: [3, 7, 10], defender: [14, 11, 5] });
  });

  it("médias por tipo de buraco e o mais comprido", () => {
    expect(resumoDistancias(M_BR, PAR)).toMatchObject({ par3: 155, par5: 475, maisComprido: { buraco: 4, metros: 480, par: 5 } });
  });

  it("vazios sempre no fim, nas duas direcções", () => {
    const rows = [{ v: 2 }, { v: null }, { v: 5 }];
    expect(ordenar(rows, "v", "asc").map((r) => r.v)).toEqual([2, 5, null]);
    expect(ordenar(rows, "v", "desc").map((r) => r.v)).toEqual([5, 2, null]);
  });

  it("domingo de uma volta, dias da semana, preço curto e texto sobre a marca", () => {
    expect(diasDaSemana("2027-01-17", "2027-01-17")).toBe("dom");
    expect(diasDaSemana("2027-04-03", "2027-04-04")).toBe("sáb–dom");
    expect(umaVoltaAoDomingo({ ini: "2027-01-17", dias: 1 })).toBe(true);
    expect(umaVoltaAoDomingo({ ini: "2027-02-06", dias: 1 })).toBe(false); // sábado
    expect(umaVoltaAoDomingo({ ini: "2027-04-03", dias: 2 })).toBe(false);
    expect(precoCurto("Taxa 375 € pagos ao Montado (350 € …)")).toBe("375 €");
    expect(precoCurto("Gratuito em 2026; quem cancela paga 10 €.")).toBe("Gratuito"); // a multa não é o preço
    expect(precoCurto("Gratuito")).toBe("Gratuito");
    expect(precoCurto(null)).toBeNull();
    expect(textoSobre("#ffffff")).toBe("#111827");
    expect(textoSobre("#0000ff")).toBe("#fff");
  });

  it("marcas prováveis do campo: Vermelhas, Amarelas e Brancas, da mais curta para a mais comprida", () => {
    const tees = [{ nome: "Brancas" }, { nome: "Azuis" }, { nome: "Verdes" }, { nome: "Vermelhas" }, { nome: "Amarelas" }, { nome: "Roxas" }];
    expect(marcasProvaveis(tees).map((t) => t.nome)).toEqual(["Vermelhas", "Amarelas", "Brancas"]);
    expect(marcasProvaveis([{ nome: "Amarelas" }, { nome: "Vermelhas" }]).map((t) => t.nome)).toEqual(["Vermelhas", "Amarelas"]);
  });

  it("endereço para partilhar: escrever e ler devolvem o mesmo estado", () => {
    const e = { vista: "lista", esc: ["sub12", "sub14"], circ: ["dt", "cpg"], prova: "dt-2027-01-17-1-torneio-drive-tour-tejo", aba: "refs", marca: "Amarelas" };
    const h = escreverEndereco(e);
    expect(h).toBe("#provas?esc=sub12,sub14&circ=dt,cpg&prova=dt-2027-01-17-1-torneio-drive-tour-tejo&aba=refs&marca=Amarelas");
    expect(lerEndereco(h)).toEqual({ esc: "sub12,sub14", circ: "dt,cpg", prova: e.prova, aba: "refs", marca: "Amarelas" });
    expect(escreverEndereco({ vista: "frequencia", esc: [], circ: [] })).toBe("#provas?vista=frequencia");
    expect(escreverEndereco({ vista: "lista", esc: [], circ: [] })).toBe("#provas");
    // Filtro «Só as que contam para o WAGR» (ela, 07/12/2026).
    expect(escreverEndereco({ vista: "lista", esc: [], circ: ["rn"], wagr: true })).toBe("#provas?circ=rn&wagr=1");
    expect(lerEndereco("#provas?wagr=1")).toEqual({ wagr: "1" });
    expect(lerEndereco("#provas=nac-2027-04-30-campeonato-nacional-de-jovens")).toEqual({ prova: "nac-2027-04-30-campeonato-nacional-de-jovens" });
    expect(lerEndereco("#ranking")).toEqual({});
  });

  it("formatos", () => {
    expect(fmtTP(0)).toBe("E");
    expect(fmtTP(2.34)).toBe("+2.3");
    expect(fmtTP(-1)).toBe("−1");
    expect(fmtSD(-1)).toBe("−1.0");
    expect(fmtSD(5.9)).toBe("5.9");
    expect(fmtSD(null)).toBe("");
    expect(fmtDatas("2027-03-30", "2027-04-01")).toBe("30 mar – 1 abr 2027");
    expect(fmtDatas("2027-01-17", "2027-01-17")).toBe("17 jan 2027");
  });
});

describe("resultados na página das provas", () => {
  const j = (nome, pos, toPar, grosses, extra = {}) => ({ nome, pos, toPar, sexo: "M", escalao: "Sub 23", country: "PT", buracos: 18,
    voltas: grosses.map((g, i) => ({ volta: i + 1, gross: g })), ...extra });
  const av = { provas: {
    "966-96601": { voltas: 3, voltaAberta: 1, lidoEm: "2026-12-06T15:55:30Z", url: "u", jogadores: [
      j("A", 1, -7, [73, 71, 68]), j("B", 1, -7, [70, 71, 71]), j("C", 3, -5, [72, 74, 68], { country: "Spain" }),
      j("WD", 7, 2, [10], { buracos: 2 }), j("U14", 6, 1, [73, 73, 74], { escalao: "Sub 14" }),
    ] },
  } };
  it("um grupo por escalão, o mais velho primeiro, lugar dentro do grupo com empates", () => {
    const r = resultadosDaProva(av, ["966-96601", "nao-existe"]);
    expect(r.grupos.map((g) => g.titulo)).toEqual(["Rapazes Sub-23", "Rapazes Sub-14"]);
    const [g23, g14] = r.grupos;
    expect(g23.linhas.map((l) => [l.nome, l.lugar, l.empate, l.total])).toEqual([["A", 1, true, 212], ["B", 1, true, 212], ["C", 3, false, 214], ["WD", null, undefined, 10]]);
    expect(g14.linhas[0].lugar).toBe(1);
    expect(g23.linhas[2].pt).toBe(false);
  });
  it("a volta «aberta» atrás da última jogada não conta como ao vivo", () => {
    expect(resultadosDaProva(av, ["966-96601"]).aberta).toBeNull();
  });
  it("sem dados da prova não há resultados", () => {
    expect(resultadosDaProva(av, ["x"])).toBeNull();
    expect(resultadosDaProva(null, ["966-96601"])).toBeNull();
  });
  it("portugueses pelo país em qualquer grafia", () => {
    expect(["PT", "PRT", "POR", "Portugal"].every(ehPortugues)).toBe(true);
    expect(ehPortugues("France")).toBe(false);
  });
});

describe("provas já decorridas", () => {
  it("acabou quando o último dia é antes de hoje; sem datas, nunca", () => {
    expect(jaDecorreu({ ini: "2026-12-04", fim: "2026-12-06" }, "2026-12-07")).toBe(true);
    expect(jaDecorreu({ ini: "2026-12-04", fim: "2026-12-06" }, "2026-12-06")).toBe(false);
    expect(jaDecorreu({ ini: "2026-12-06", fim: null }, "2026-12-07")).toBe(true);
    expect(jaDecorreu({ semDatas: true, ini: null }, "2026-12-07")).toBe(false);
  });
  it("mostrar as decorridas vai no endereço; escondê-las é o de omissão", () => {
    expect(escreverEndereco({ passadas: true })).toContain("passadas=1");
    expect(escreverEndereco({ passadas: false })).not.toContain("passadas");
    expect(lerEndereco("#provas?passadas=1").passadas).toBe("1");
  });
});
