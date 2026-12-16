import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { torneiosDoEvento, termosDoEvento, torneiosFuturosDoIndice } = require("./fpg-eventos.js");
const { DRIVE_NOME_RE, CPG_NOME_RE } = require("./drive-points.cjs");

/** Pedaço da página do 1.º Torneio do Circuito Portugal Golf (competicoes.fpg.pt, 12/12/2026):
 *  os `href` vêm com `&amp;`, um link por quadro. */
const HTML = `
<h2 class="uk-h2 uk-margin-small-bottom">Termos da Competição</h2>
<dl><dd><p><a href="https://competicoes.fpg.pt/wp-content/uploads/2026/07/1-Torneio-Circuito-Portugal-Golf.pdf" target="_blank">Consulte aqui:</a></p></dd></dl>
</div><div>
<h2 class="uk-h2 uk-margin-small-bottom"> Inscrições</h2>
<p><a href="https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&amp;club=000&amp;tourn=10954&amp;ack=XH256YF450" target="_blank">Sub 14 H:</a></p>
<p><a href="https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&#038;club=000&#038;tourn=10955&#038;ack=XH256YF450" target="_blank">Sub 14 S:</a></p>
<p><a href="https://scoring.fpg.pt/lists/linkpage.aspx?page=draw&amp;club=000&amp;tourn=10954&amp;round=1&amp;ack=8428ACK987">Draw</a></p>
`;

describe("fpg-eventos — página de evento da FPG", () => {
  it("um torneio por quadro, com o rótulo e o ack de cada página (lê os &amp;)", () => {
    expect(torneiosDoEvento(HTML)).toEqual([
      { ccode: "000", tcode: "10954", rotulo: "Sub 14 H", ackInscricoes: "XH256YF450", ackDraw: "8428ACK987", ackClassif: null },
      { ccode: "000", tcode: "10955", rotulo: "Sub 14 S", ackInscricoes: "XH256YF450", ackDraw: null, ackClassif: null },
    ]);
  });

  it("os Termos da Competição são o 1.º link dessa secção", () => {
    expect(termosDoEvento(HTML)).toBe("https://competicoes.fpg.pt/wp-content/uploads/2026/07/1-Torneio-Circuito-Portugal-Golf.pdf");
  });

  it("sem secção de Termos nem links do scoring → nada", () => {
    const outra = `<h2>Inscrições</h2><p><a href="https://example.com/x.pdf">PDF</a></p>`;
    expect(termosDoEvento(outra)).toBeNull();
    expect(torneiosDoEvento(outra)).toEqual([]);
  });
});

describe("torneiosFuturosDoIndice — torneios Drive futuros pelo calendário da FPG (16/12/2026)", () => {
  // Pedaço do índice real (public/data/fpg-eventos.json de 16/12/2026).
  const indice = { eventos: [
    { titulo: "Final Drive Tour – Oeiras Green Valley", inicio: "2026-11-07", fim: "2026-11-08",
      torneios: [{ ccode: "000", tcode: "10947", rotulo: "Inscrições", ackInscricoes: "XH256YF450" }] },
    { titulo: "2º Torneio Drive Challenge Sul – Millenium", inicio: "2027-01-24", fim: "2027-01-24", torneios: [
      { ccode: "988", tcode: "10322", rotulo: "Sub 18", ackInscricoes: "OFN5C41NF0" },
      { ccode: "988", tcode: "10326", rotulo: "Sub 10", ackInscricoes: null } ] },
    { titulo: "3º Torneio Drive Challenge Sul – Amendoeira", inicio: "2027-02-14", fim: "2027-02-14", torneios: [
      { ccode: "988", tcode: "10326", rotulo: "Sub 18", ackInscricoes: "OFN5C41NF0" } ] },
    { titulo: "Campeonato Nacional de Jovens Pitch & Putt", inicio: "2027-04-03", fim: "2027-04-04",
      torneios: [{ ccode: "000", tcode: "10990", rotulo: "Inscrições", ackInscricoes: "XH256YF450" }] },
  ] };
  const r = torneiosFuturosDoIndice(indice, [DRIVE_NOME_RE, CPG_NOME_RE], "2026-12-16");

  it("só os Drive que ainda não acabaram, com a data do evento e o ack do link", () => {
    expect(r.map(t => `${t.ccode}/${t.tcode} ${t.date}`)).toEqual(["988/10322 2027-01-24", "988/10326 2027-02-14"]);
    expect(r[0]).toMatchObject({ name: "2º Torneio Drive Challenge Sul – Millenium - Sub 18", ack: "OFN5C41NF0", expectedYear: 2027, _src: "fpg-eventos" });
  });

  it("tcode repetido noutro evento: fica o link com ack (o «Sub 10» sem ack do Millenium era engano)", () => {
    expect(r[1].name).toBe("3º Torneio Drive Challenge Sul – Amendoeira - Sub 18");
  });

  it("o nome diz a série e a região à /FPG/drive", () => {
    for (const t of r) expect(DRIVE_NOME_RE.test(t.name)).toBe(true);
  });
});
