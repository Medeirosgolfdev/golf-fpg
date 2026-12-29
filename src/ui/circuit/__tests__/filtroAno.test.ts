import { describe, it, expect } from "vitest";
import { anoPorOmissao, passaFiltroAno, passaJanelaFuturos, proximoAJogar } from "../filtroAno";
import { fimDoMesSeguinte } from "../../../utils/dias";
import { FPG_CONFIG } from "../../../pages/fpg/fpgCircuitData";

describe("passaFiltroAno", () => {
  it("«todos» deixa passar todos os anos, também os futuros (a janela é à parte)", () => {
    expect(passaFiltroAno(2027, "all", null)).toBe(true);
    expect(passaFiltroAno(2024, "all", null)).toBe(true);
    expect(passaFiltroAno(null, "all", null)).toBe(true);
  });
  it("escolhendo 2027 no filtro, as de 2027 aparecem", () => {
    expect(passaFiltroAno(2027, "2027", null)).toBe(true);
    expect(passaFiltroAno(2026, "2027", null)).toBe(false);
  });
  it("agrupador dos anos antigos", () => {
    expect(passaFiltroAno(2021, "__old__", 2022)).toBe(true);
    expect(passaFiltroAno(2022, "__old__", 2022)).toBe(false);
    expect(passaFiltroAno(null, "__old__", 2022)).toBe(false);
  });
});

describe("ano aberto por omissão", () => {
  it("«current» sem provas do ano novo abre no anterior, nunca vazia", () => {
    expect(anoPorOmissao("current", [2026, 2025], 2027)).toBe("2026");
    expect(anoPorOmissao("current", [2027, 2026], 2027)).toBe("2027");
    expect(anoPorOmissao("current", [2027, 2026], 2026)).toBe("2026");
    expect(anoPorOmissao("current", [], 2027)).toBe("2027");
  });
  it("sem `defaultYear` → todos; ano escrito → esse", () => {
    expect(anoPorOmissao(undefined, [2026], 2027)).toBe("all");
    expect(anoPorOmissao("2025", [2026], 2027)).toBe("2025");
  });
});

describe("janela das futuras (até ao fim do mês seguinte)", () => {
  it("o limite é o último dia do mês seguinte", () => {
    expect(fimDoMesSeguinte("2026-12-20")).toBe("2027-01-31");
    expect(fimDoMesSeguinte("2027-01-01")).toBe("2027-02-28");
    expect(fimDoMesSeguinte("2027-01-31")).toBe("2027-02-28");
    expect(fimDoMesSeguinte("2028-01-15")).toBe("2028-02-29");
    expect(fimDoMesSeguinte("2026-11-30")).toBe("2026-12-31");
  });
  it("a 20/12/2026 vê-se até 31/01/2027; depois não, até carregar no botão (limite null)", () => {
    const limite = fimDoMesSeguinte("2026-12-20");
    expect(passaJanelaFuturos("2027-01-10", limite)).toBe(true);
    expect(passaJanelaFuturos("2027-01-31", limite)).toBe(true);
    expect(passaJanelaFuturos("2027-02-01", limite)).toBe(false);
    expect(passaJanelaFuturos("2024-05-01", limite)).toBe(true);
    expect(passaJanelaFuturos(undefined, limite)).toBe(true);
    expect(passaJanelaFuturos("2027-09-03", null)).toBe(true);
  });
  it("a /FPG usa a janela", () => {
    expect(FPG_CONFIG.filters?.futurosAteFimDoMesSeguinte).toBe(true);
  });
});

describe("proximoAJogar (a /FPG abre o próximo a jogar)", () => {
  const k = (e: { d: string }) => e.d;
  // do mais recente para o mais antigo, como a barra lateral
  const lista = [{ d: "20270127" }, { d: "20261228" }, { d: "20261227" }, { d: "20261212" }];
  it("o mais próximo que ainda não passou", () => {
    expect(proximoAJogar(lista, "20261220", k)?.d).toBe("20261227");
  });
  it("o que acaba hoje ainda conta (a decorrer)", () => {
    expect(proximoAJogar(lista, "20261227", k)?.d).toBe("20261227");
    expect(proximoAJogar(lista, "20261228", k)?.d).toBe("20261228");
  });
  it("sem nenhum por jogar → undefined (o shell abre o mais recente)", () => {
    expect(proximoAJogar(lista, "20270201", k)).toBeUndefined();
  });
  it("a /FPG usa-o", () => {
    expect(FPG_CONFIG.abrirPorOmissao).toBe("proximo");
  });
});
