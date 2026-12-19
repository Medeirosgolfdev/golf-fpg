import { describe, expect, it } from "vitest";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import {
  anoDasProximasProvas, escalaoNaData, marcasDoRapazNoCampo,
  atacarDefender, escreverEndereco, faltaAoGreen, filtrarProvas, fmtTP, lerEndereco, metrosDaMarca, precoCurto,
  resultadosDaProva, resumoDistancias, semCircuitosDeFora, wagrPill, juntarInternacionais, juntarEgr, ondeSeJoga, zonaDaProva, zonaPtDaProva, type ProvasIntl, type ProvasEgr, type AoVivo, type Prova, type ProvasData, quadroDeInscricao } from "../provasModel";

describe("provasModel — contas", () => {
  it("precoCurto", () => {
    expect(precoCurto("Taxa 375 € por jogador")).toBe("375 €");
    expect(precoCurto("Gratuito; quem cancela paga 10 €")).toBe("Gratuito");
    expect(precoCurto("por publicar")).toBeNull();
  });
  it("faltaAoGreen", () => {
    expect(faltaAoGreen(150, 3, 140, 0)).toEqual({ saida: 150, longo: true });
    expect(faltaAoGreen(380, 4, 200, 150)).toEqual({ aposDrive: 180, longo: true });
    expect(faltaAoGreen(480, 5, 200, 150)).toEqual({ aposDrive: 280, aposSegunda: 130, longo: false });
    expect(faltaAoGreen(380, 4, 0, 0)).toBeNull();
  });
  it("atacarDefender e resumoDistancias", () => {
    expect(atacarDefender([0.5, 0.1, 0.9, 0.3], 2)).toEqual({ atacar: [2, 4], defender: [3, 1] });
    const r = resumoDistancias([150, 380, 480, 160], [3, 4, 5, 3]);
    expect(r).toMatchObject({ par3: 155, par4: 380, par5: 480, maisComprido: { buraco: 3, metros: 480, par: 5 } });
  });
  it("fmtTP e metrosDaMarca", () => {
    expect(fmtTP(0.04)).toBe("E");
    expect(fmtTP(-1.26)).toBe("−1.3");
    expect(fmtTP(0.6, 1, true)).toBe("+0.6");
    expect(metrosDaMarca({ nome: "Amarelas", metros9: [1877, 1944] })).toBe("1877 / 1944");
  });
  it("o endereço vai e volta", () => {
    const e = lerEndereco(new URLSearchParams("vista=lista&esc=sub14,sub12&circ=dt&wagr=1&prova=abc&aba=refs&marca=Brancas"));
    expect(e).toMatchObject({ vista: "lista", esc: ["sub14", "sub12"], circ: ["dt"], wagr: true, passadas: false, prova: "abc", aba: "refs", marca: "Brancas" });
    expect(escreverEndereco(e).toString()).toBe("esc=sub12%2Csub14&circ=dt&wagr=1&prova=abc&aba=refs&marca=Brancas");
    // A prova só fica no endereço na vista do calendário.
    expect(escreverEndereco({ ...e, vista: "comparar" }).has("prova")).toBe(false);
    expect(lerEndereco(new URLSearchParams("sexo=F")).sexo).toBe("F");
    expect(quadroDeInscricao("Quinta do Lago Junior Open 2026 - U14")).toBe("U14");
    expect(quadroDeInscricao("2nd Castro Marim Portuguese Int. U14 Championship — Raparigas")).toBe("Raparigas");
    expect(quadroDeInscricao("2nd Castro Marim Portuguese Int. U14 Championship")).toBe("Geral");
    expect(lerEndereco(new URLSearchParams("sexo=x")).sexo).toBeNull();
    expect(escreverEndereco({ ...e, sexo: "M" }).get("sexo")).toBe("M");
  });
});

describe("provasModel — Portugal e lá fora (19/12/2026)", () => {
  const D = semCircuitosDeFora(juntarEgr(juntarInternacionais(JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData,
    JSON.parse(lerDadoPublico("provas-intl-2027.json")) as ProvasIntl), JSON.parse(lerDadoPublico("provas-egr-2027.json")) as ProvasEgr));
  const f0 = { escs: [], circs: [], wagr: false, passadas: true, aberta: null, semData: true };
  it("cada prova tem um lado; as de fora têm zona; o WJGC de Villa Padierna é Espanha", () => {
    for (const p of D.provas) {
      if (["dt", "cpg", "rn", "nac", "pjt", "f-pt"].includes(p.circ)) expect(ondeSeJoga(p), p.id).toBe("pt");
      if (["f-eu14", "f-u16", "f-usa", "egr"].includes(p.circ)) expect(ondeSeJoga(p), p.id).toBe("fora");
      if (ondeSeJoga(p) === "fora") expect(zonaDaProva(p), p.id).not.toBeNull();
    }
    const wjgc = D.provas.find((p) => p.id === "intl-daily-mail-wjgc-bjgt")!;
    expect([ondeSeJoga(wjgc), zonaDaProva(wjgc)]).toEqual(["fora", "es"]);
    for (const p of D.provas.filter((x) => x.circ === "f-usa")) expect(zonaDaProva(p), p.id).toBe("usa");
    // O GJG tem provas dos dois lados.
    const gjg = D.provas.filter((p) => p.circ === "gjg");
    expect(gjg.some((p) => ondeSeJoga(p) === "pt") && gjg.some((p) => ondeSeJoga(p) === "fora")).toBe(true);
  });
  it("filtrar: onde, circuito de Portugal, tipo e país de fora", () => {
    const todas = filtrarProvas(D.provas, f0, "2026-12-01");
    const pt = filtrarProvas(D.provas, { ...f0, onde: "pt" }, "2026-12-01");
    const fora = filtrarProvas(D.provas, { ...f0, onde: "fora" }, "2026-12-01");
    expect(pt.length + fora.length).toBe(todas.length);
    expect(pt.every((p) => ondeSeJoga(p) === "pt")).toBe(true);
    // GJG em Portugal só traz as de cá; o circuito de Portugal não mexe nas de fora.
    const gjgPt = filtrarProvas(D.provas, { ...f0, onde: "pt", circs: ["gjg"] }, "2026-12-01");
    expect(gjgPt.length).toBeGreaterThan(0);
    expect(gjgPt.every((p) => p.circ === "gjg" && ondeSeJoga(p) === "pt")).toBe(true);
    // Escolher um circuito em Portugal mostra SÓ esse (as de fora saem); escolher também lá fora junta as duas.
    const dt = filtrarProvas(D.provas, { ...f0, circs: ["dt"] }, "2026-12-01");
    expect(dt.length).toBeGreaterThan(0);
    expect(dt.every((p) => p.circ === "dt")).toBe(true);
    const dtUsk = filtrarProvas(D.provas, { ...f0, circs: ["dt"], tipos: ["f-usk"] }, "2026-12-01");
    expect(new Set(dtUsk.map((p) => p.circ))).toEqual(new Set(["dt", "f-usk"]));
    expect(filtrarProvas(D.provas, { ...f0, zonas: ["usa"] }, "2026-12-01").every((p) => zonaDaProva(p) === "usa")).toBe(true);
    // O lado escondido por «onde» não conta: com onde=pt, um tipo de fora que ficou no endereço não esvazia a lista.
    expect(filtrarProvas(D.provas, { ...f0, onde: "pt", tipos: ["egr"] }, "2026-12-01").length).toBe(pt.length);
    const esUsk = filtrarProvas(D.provas, { ...f0, onde: "fora", tipos: ["f-usk"], zonas: ["es"] }, "2026-12-01");
    expect(esUsk.length).toBeGreaterThan(0);
    expect(esUsk.every((p) => p.circ === "f-usk" && zonaDaProva(p) === "es")).toBe(true);
  });
  it("zonas de Portugal: toda a prova de cá tem zona; Santo da Serra é «Outros», o Drive Tour pela região", () => {
    const semZona = D.provas.filter((p) => ondeSeJoga(p) === "pt" && zonaPtDaProva(p) == null).map((p) => p.id + " · " + p.local);
    expect(semZona, "campo novo: acrescentá-lo a ZONA_PT_CAMPO (provasModel.ts)").toEqual([]);
    for (const p of D.provas.filter((x) => x.circ === "dt" && x.regiao)) expect(zonaPtDaProva(p), p.id).toBe(({ norte: "norte", tejo: "centro", sul: "sul" } as Record<string, string>)[(p.regiao || "").toLowerCase()]);
    for (const p of D.provas.filter((x) => /santo da serra|palheiro/i.test(x.local))) expect(zonaPtDaProva(p), p.id).toBe("outros");
    const sul = filtrarProvas(D.provas, { ...f0, zonasPt: ["sul"] }, "2026-12-01");
    expect(sul.length).toBeGreaterThan(0);
    expect(sul.every((p) => ondeSeJoga(p) === "pt" && zonaPtDaProva(p) === "sul")).toBe(true);
    // Circuito e zona juntam-se: Drive Tour no Norte.
    const dtNorte = filtrarProvas(D.provas, { ...f0, circs: ["dt"], zonasPt: ["norte"] }, "2026-12-01");
    expect(dtNorte.length).toBeGreaterThan(0);
    expect(dtNorte.every((p) => p.circ === "dt" && zonaPtDaProva(p) === "norte")).toBe(true);
    expect(escreverEndereco(lerEndereco(new URLSearchParams("zonapt=sul,xx&circ=dt"))).toString()).toBe("circ=dt&zonapt=sul");
  });
  it("endereço: onde/tipo/zona; o `circ=f-usa` antigo passa para lá fora", () => {
    expect(lerEndereco(new URLSearchParams("circ=f-usa"))).toMatchObject({ circ: [], tipo: ["f-usa"], onde: "fora" });
    expect(lerEndereco(new URLSearchParams("circ=pja,f-usk"))).toMatchObject({ circ: ["pja"], tipo: ["f-usk"], onde: null });
    const e = lerEndereco(new URLSearchParams("onde=fora&tipo=egr&zona=es,xx&circ=pja"));
    expect(e).toMatchObject({ onde: "fora", tipo: ["egr"], zona: ["es"], circ: ["pja"] });
    // Com «lá fora», o circuito de Portugal não vai para o endereço.
    expect(escreverEndereco(e).toString()).toBe("onde=fora&tipo=egr&zona=es");
  });
});

describe("provasModel — com os dados reais", () => {
  const D = JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData;
  it("o ficheiro tem as provas, os circuitos e os campos que a página usa", () => {
    expect(D.provas.length).toBeGreaterThan(50);
    for (const p of D.provas) {
      expect(D.circuitos[p.circ], p.id).toBeTruthy();
      if (p.campo) expect(D.campos[p.campo], p.id).toBeTruthy();
    }
  });
  it("a página não mostra o Drive Challenge (o Manuel não pode jogar); o ficheiro do PJA continua a tê-lo", () => {
    expect(D.provas.some((p) => p.circ === "dc")).toBe(true);
    const S = semCircuitosDeFora(D);
    expect(S.provas.some((p) => p.circ === "dc" || /drive challenge/i.test(p.nome))).toBe(false);
    expect(S.circuitos.dc).toBeUndefined();
    expect(S.provas.length).toBe(D.provas.filter((p) => p.circ !== "dc").length);
  });
  it("filtrar: as já decorridas saem, menos a aberta; ordem por data", () => {
    const hoje = "2027-06-01";
    const todas = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: true, aberta: null }, hoje);
    const futuras = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: false, aberta: null }, hoje);
    expect(futuras.length).toBeLessThan(todas.length);
    const passada = todas.find((p) => p.ini && (p.fim || p.ini) < hoje)!;
    expect(filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: false, aberta: passada.id }, hoje).some((p) => p.id === passada.id)).toBe(true);
    const datas = todas.filter((p) => p.ini).map((p) => p.ini!);
    expect(datas).toEqual([...datas].sort());
    const soWagr = filtrarProvas(D.provas, { escs: [], circs: [], wagr: true, passadas: true, aberta: null }, hoje);
    expect(soWagr.length).toBeGreaterThan(0);
    expect(soWagr.every((p: Prova) => wagrPill(p) != null)).toBe(true);
  });
  it("resultados ao vivo: grupos por escalão com lugares", () => {
    const av = JSON.parse(lerDadoPublico("resultados-ao-vivo.json")) as AoVivo;
    const p = D.provas.find((x) => x.aoVivo?.some((k) => av.provas[k]));
    if (!p) return; // sem provas com resultados neste momento
    const r = resultadosDaProva(av, p.aoVivo)!;
    expect(r.grupos.length).toBeGreaterThan(0);
    for (const g of r.grupos) expect(g.linhas.some((l) => l.lugar === 1)).toBe(true);
  });
});

describe("provasModel — a marca de um rapaz nas provas", () => {
  it("escalão pelo ano civil (o do Manuel muda a 1 de Janeiro de 2027)", () => {
    expect(escalaoNaData(2014, "2026-12-31")).toBe("sub12");
    expect(escalaoNaData(2014, "2027-01-01")).toBe("sub14");
    expect(escalaoNaData(2018, "2027-05-01")).toBeNull(); // Sub-10 não é escalão da página
  });
  it("o escalão que a prova não tem sobe (Circuito Portugal Golf: Sub-12 → Sub-14)", () => {
    const p = {
      id: "x", circ: "cpg", nome: "Prova", campo: "campo-x", ini: "2027-02-20", fim: "2027-02-21",
      escaloes: ["sub14", "sub16"], sobe: { sub12: "sub14" },
      marcas: { sub12m: null, sub14m: { nome: "Amarelas", metros: 5564 }, sub16m: { nome: "Brancas", metros: 5979 } },
    } as unknown as Prova;
    const [m] = marcasDoRapazNoCampo([p], "campo-x", 2015, "2026-12-10");
    expect(m.esc).toBe("sub14");
    expect(m.marca.nome).toBe("Amarelas");
    expect(marcasDoRapazNoCampo([p], "outro", 2015, "2026-12-10")).toEqual([]);
    expect(marcasDoRapazNoCampo([p], "campo-x", 2015, "2027-03-01")).toEqual([]); // já decorreu
  });
  it("Quinta do Peru em 2027: o Manuel (Sub-14) joga das Amarelas nas duas provas", () => {
    const D = semCircuitosDeFora(JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData);
    const ms = marcasDoRapazNoCampo(D.provas, "quinta-do-peru", 2014, "2026-12-10");
    expect(ms.map((m) => m.prova.circ)).toEqual(expect.arrayContaining(["cpg", "dt"]));
    for (const m of ms) {
      expect(m.esc).toBe("sub14");
      expect(m.marca.nome).toMatch(/amarelas/i);
    }
    expect(anoDasProximasProvas(D.provas, "2026-12-10")).toBe(2027);
  });
});
