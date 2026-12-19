/** A /provas desenha-se com os dados reais: cada prova aberta (as três abas do campo), as três vistas. */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import { filtrarProvas, manuelNaProva, nosMesmosDias, juntarEgr, juntarInternacionais, type AbaCampo, type AoVivo, type ProvasData, type ProvasEgr, type ProvasIntl } from "../../../data/provas/provasModel";
import { Comparar, Frequencia, Lista, Wagr } from "../ProvasVistas";
import { linkDoTorneioFpg } from "../../../utils/format";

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
    const h = desenhar(<Lista D={D} ps={ps} av={av} hoje={hoje} ano={2027} escs={[]} comRN aberta={null} abrir={() => {}} irPara={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("pv-rn");
    expect((h.match(/class="pv-prova/g) || []).length).toBe(ps.length);
  });
  it("cada prova aberta, nas três abas do campo", () => {
    // Sem campo, as abas não mudam nada: desenha-se uma vez.
    for (const p of ps) for (const aba of (p.campo ? ["buracos", "refs", "pja"] : ["buracos"]) as AbaCampo[]) {
      const h = desenhar(<Lista D={D} ps={[p]} av={av} hoje={hoje} ano={2027} escs={["sub14"]} comRN={false} aberta={p.id} abrir={() => {}} irPara={() => {}}
        aba={aba} setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
      expect(h, p.id).toContain("pv-analise");
      if (p.fora) expect(h, p.id).toContain("Da pesquisa dos internacionais");
      if (p.egr) expect(h, p.id).toContain("/egr/evt/" + p.egr.quadros[0].id);
      // O mesmo link da página: o Drive vai para /FPG/drive/torneio/…, o resto para /FPG/torneio/…
      if (p.inscritos) expect(h, p.id).toContain(linkDoTorneioFpg(p.inscritos.quadros[0].tkey, p.inscritos.quadros[0].nome));
      if (p.campo && aba === "buracos" && D.campos[p.campo].tees.length) expect(h, p.id).toContain("Depois do drive");
    }
  }, 180_000); // ~270 desenhos: sob a carga do npm test passa dos 5 s (63 s a 19/12/2026)
  it("os internacionais entram no calendário, com o escalão do Manuel", () => {
    const intl = ps.filter((p) => p.id.startsWith("intl-"));
    expect(intl.length).toBeGreaterThan(70);
    const h = desenhar(<Lista D={D} ps={intl} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={null} abrir={() => {}} irPara={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("Manuel em 2027");
    expect(h).toContain("por publicar");
  });
  it("as do EGR entram no calendário, com os quadros de 2026", () => {
    const egr = ps.filter((p) => p.circ === "egr");
    expect(egr.length).toBeGreaterThan(150);
    const h = desenhar(<Lista D={D} ps={egr} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={null} abrir={() => {}} irPara={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(h).toContain("EGR 2026");
    expect(h).toContain("pv-circ-egr");
    // Só rapazes: sai quem só tem quadros de raparigas, fica quem não diz o sexo.
    const so = filtrarProvas(D.provas, { escs: [], circs: [], wagr: false, passadas: true, aberta: null, sexo: "M", semData: true }, hoje);
    expect(so.length).toBeLessThan(ps.length);
    expect(so.every((p) => !p.sexos?.length || p.sexos.includes("M"))).toBe(true);
    expect(so.filter((p) => !p.sexos?.length).length).toBe(ps.filter((p) => !p.sexos?.length).length);
  });
  it("fase 3: WAGR com a força, o Manuel na prova, as provas nos mesmos dias e a /major", () => {
    // Vista WAGR: só as que contam, com a força da última edição e o escalão do Manuel.
    const h = desenhar(<Wagr D={D} ps={ps} ano={2027} irPara={() => {}} />);
    expect(h).toContain("Escalão do Manuel");
    expect(h).toContain("Campeonato Nacional de Jovens");
    expect(h).not.toContain("Drive Challenge");
    // Provas de Portugal: a força vem da lista do WAGR de 2026 (nome igual); o Manuel é Sub-14 em 2027.
    const cnj = D.provas.find((p) => p.nome === "Campeonato Nacional de Jovens")!;
    expect(cnj.wagrForca).toMatchObject({ ano: 2026, nome: "Campeonato Nacional de Jovens" });
    expect(manuelNaProva(cnj, 2027)).toMatchObject({ esc: "Sub-14", marca: cnj.marcas!.sub14m!.nome, metros: cnj.marcas!.sub14m!.metros });
    // O WJGC e o GJG Madeira calham nos mesmos dias; cada um aparece na análise do outro.
    const wjgc = D.provas.find((p) => p.id === "intl-daily-mail-wjgc-bjgt")!, gjg = D.provas.find((p) => p.id === "gjg-2027-02-26-gjg-madeira-juniors-international-2027")!;
    expect(nosMesmosDias(wjgc, D.provas).map((p) => p.id)).toContain(gjg.id);
    expect(nosMesmosDias(gjg, D.provas).map((p) => p.id)).toContain(wjgc.id);
    for (const p of D.provas) expect(nosMesmosDias(p, D.provas).every((o) => o.id !== p.id && o.ini! <= (p.fim || p.ini!) && (o.fim || o.ini!) >= p.ini!), p.id).toBe(true);
    const aberto = desenhar(<Lista D={D} ps={[wjgc]} av={av} hoje={hoje} ano={2027} escs={[]} comRN={false} aberta={wjgc.id} abrir={() => {}} irPara={() => {}}
      aba="buracos" setAba={() => {}} marca={null} setMarca={() => {}} calc={calc} />);
    expect(aberto).toContain("Nos mesmos dias");
    expect(aberto).toContain("GJG Madeira Juniors International");
    expect(aberto).toContain('href="/major/bjgt/');
    // Toda a ligação à /major aponta para uma edição que o catálogo tem.
    const cat = JSON.parse(lerDadoPublico("major-catalog.json")).entries as { source: string; year: number }[];
    const comMajor = D.provas.filter((p) => p.major);
    expect(comMajor.length).toBeGreaterThan(10);
    for (const p of comMajor) expect(cat.some((e) => e.source === p.major!.source && e.year === p.major!.ano), p.id).toBe(true);
  });
  it("comparar e frequência", () => {
    expect(desenhar(<Comparar D={D} ps={ps} escs={[]} />)).toContain("Média real");
    expect(desenhar(<Frequencia D={D} ps={ps} hoje={hoje} irPara={() => {}} />)).toContain("pv-ir");
  });
});
