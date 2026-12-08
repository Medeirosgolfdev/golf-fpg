/** A /provas desenha-se com os dados reais: cada prova aberta (as três abas do campo), as três vistas. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import { filtrarProvas, juntarInternacionais, type AbaCampo, type AoVivo, type ProvasData, type ProvasIntl } from "../../../data/provas/provasModel";
import { Comparar, Frequencia, Lista } from "../ProvasVistas";

// As de Portugal com os internacionais (fase 2), como a página as mostra.
const D = juntarInternacionais(JSON.parse(lerDadoPublico("pja-provas-2027.json")) as ProvasData, JSON.parse(lerDadoPublico("provas-intl-2027.json")) as ProvasIntl);
const av = JSON.parse(lerDadoPublico("resultados-ao-vivo.json")) as AoVivo;
const hoje = "2026-12-08";
const ps = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: true, aberta: null }, hoje);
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
    for (const p of ps) for (const aba of ["buracos", "refs", "pja"] as AbaCampo[]) {
      const h = desenhar(<Lista D={D} ps={[p]} av={av} hoje={hoje} ano={2027} escs={["sub14"]} comRN={false} aberta={p.id} abrir={() => {}}
        aba={aba} setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
      expect(h, p.id).toContain("pv-analise");
      if (p.fora) expect(h, p.id).toContain("Da pesquisa dos internacionais");
      if (p.campo && aba === "buracos" && D.campos[p.campo].tees.length) expect(h, p.id).toContain("Depois do drive");
    }
  }, 60_000); // ~270 desenhos: sob a carga do npm test passa dos 5 s
  it("os internacionais entram no calendário, com o escalão do Manuel", () => {
    const intl = ps.filter((p) => p.id.startsWith("intl-"));
    expect(intl.length).toBeGreaterThan(70);
    const h = desenhar(<Lista D={D} ps={intl} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={null} abrir={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("Manuel em 2027");
    expect(h).toContain("por confirmar");
  });
  it("comparar e frequência", () => {
    expect(desenhar(<Comparar D={D} ps={ps} escs={[]} />)).toContain("Média real");
    expect(desenhar(<Frequencia D={D} ps={ps} hoje={hoje} irPara={() => {}} />)).toContain("pv-ir");
  });
});
