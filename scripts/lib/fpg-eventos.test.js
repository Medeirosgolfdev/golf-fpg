import { describe, it, expect } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { torneiosDoEvento, termosDoEvento } = require("./fpg-eventos.js");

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
