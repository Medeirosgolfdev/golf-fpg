import { describe, expect, it } from "vitest";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import {
  anoDasProximasProvas, escalaoNaData, marcasDoRapazNoCampo,
  atacarDefender, escreverEndereco, faltaAoGreen, filtrarProvas, fmtTP, lerEndereco, metrosDaMarca, precoCurto,
  resultadosDaProva, resumoDistancias, semCircuitosDeFora, wagrPill, type AoVivo, type Prova, type ProvasData, quadroDeInscricao } from "../provasModel";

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
