/** A /provas desenha-se com os dados reais: cada prova aberta (as três abas do campo), as três vistas. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import { filtrarProvas, juntarEgr, juntarInternacionais, type AbaCampo, type AoVivo, type ProvasData, type ProvasEgr, type ProvasIntl } from "../../../data/provas/provasModel";
import { Comparar, Frequencia, Lista } from "../ProvasVistas";

// As de Portugal com os internacionais (fase 2) e as do EGR, como a página as mostra.
const D = juntarEgr(
  juntarInternacionais(JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData, JSON.parse(lerDadoPublico("provas-intl-2027.json")) as ProvasIntl),
  JSON.parse(lerDadoPublico("provas-egr-2027.json")) as ProvasEgr);
const av = JSON.parse(lerDadoPublico("resultados-ao-vivo.json")) as AoVivo;
const hoje = "2026-12-08";
// Com as «sem data de 2027» (o filtro da página esconde-as por omissão).
const ps = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: true, aberta: null, semData: true }, hoje);
const calc = { drive: "200", segunda: "150", setDrive: () => {}, setSegunda: () => {} };
const desenhar = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);

describe("/provas — desenho com os dados reais", () => {
  it("calendário: todas as provas, com o quadro do Ranking Nacional", () => {
    const h = desenhar(<Lista D={D} ps={ps} av={av} hoje={hoje} ano={2027} escs={[]} comRN aberta={null} abrir={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("pv-rn");
    expect((h.match(/class="pv-prova/g) || []).length).toBe(ps.length);
  });
  it("cada prova aberta, nas três abas do campo", () => {
    // Sem campo, as abas não mudam nada: desenha-se uma vez.
    for (const p of ps) for (const aba of (p.campo ? ["buracos", "refs", "pja"] : ["buracos"]) as AbaCampo[]) {
      const h = desenhar(<Lista D={D} ps={[p]} av={av} hoje={hoje} ano={2027} escs={["sub14"]} comRN={false} aberta={p.id} abrir={() => {}}
        aba={aba} setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
      expect(h, p.id).toContain("pv-analise");
      if (p.fora) expect(h, p.id).toContain("Da pesquisa dos internacionais");
      if (p.egr) expect(h, p.id).toContain("/egr/evt/" + p.egr.quadros[0].id);
      if (p.inscritos) expect(h, p.id).toContain("/FPG/torneio/" + p.inscritos.quadros[0].tkey);
      if (p.campo && aba === "buracos" && D.campos[p.campo].tees.length) expect(h, p.id).toContain("Depois do drive");
    }
  }, 60_000); // ~270 desenhos: sob a carga do npm test passa dos 5 s
  it("os internacionais entram no calendário, com o escalão do Manuel", () => {
    const intl = ps.filter((p) => p.id.startsWith("intl-"));
    expect(intl.length).toBeGreaterThan(70);
    const h = desenhar(<Lista D={D} ps={intl} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={null} abrir={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("Manuel em 2027");
    expect(h).toContain("por publicar");
  });
  it("as do EGR entram no calendário, com os quadros de 2026", () => {
    const egr = ps.filter((p) => p.circ === "egr");
    expect(egr.length).toBeGreaterThan(150);
    const h = desenhar(<Lista D={D} ps={egr} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={null} abrir={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("EGR 2026");
    expect(h).toContain("pv-circ-egr");
    // Só rapazes: sai quem só tem quadros de raparigas, fica quem não diz o sexo.
    const so = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: true, aberta: null, sexo: "M", semData: true }, hoje);
    expect(so.length).toBeLessThan(ps.length);
    expect(so.every((p) => !p.sexos?.length || p.sexos.includes("M"))).toBe(true);
    expect(so.filter((p) => !p.sexos?.length).length).toBe(ps.filter((p) => !p.sexos?.length).length);
  });
  it("comparar e frequência", () => {
    expect(desenhar(<Comparar D={D} ps={ps} escs={[]} />)).toContain("Média real");
    expect(desenhar(<Frequencia D={D} ps={ps} hoje={hoje} irPara={() => {}} />)).toContain("pv-ir");
  });
});
