import { describe, it, expect } from "vitest";
import { eventoDoTorneio, linksDoEvento, type FpgEventosFile } from "../fpgEventos";
import { fpgAdmissionsUrl } from "../../utils/format";

const MORGADO = "https://competicoes.fpg.pt/evento/1o-torneio-do-circuito-portugal-golfe-morgado-do-reguengo/";
const TERMOS = "https://competicoes.fpg.pt/wp-content/uploads/2026/07/1-Torneio-Circuito-Portugal-Golf.pdf";

const FILE: FpgEventosFile = {
  generatedAt: "2026-12-12T12:00:00Z",
  eventos: [
    { url: "https://competicoes.fpg.pt/evento/antigo/", titulo: "Torneio antigo", inicio: "2019-03-02", fim: "2019-03-03", termos: null,
      torneios: [{ ccode: "000", tcode: "10954", rotulo: null, ackInscricoes: "XH256YF450" }] },
    { url: MORGADO, titulo: "1º Torneio do Circuito Portugal Golf- Morgado do Reguengo", inicio: "2027-01-09", fim: "2027-01-10", termos: TERMOS,
      torneios: [
        { ccode: "000", tcode: "10954", rotulo: "Sub 14 H", ackInscricoes: "XH256YF450" },
        { ccode: "000", tcode: "10955", rotulo: "Sub 14 S", ackInscricoes: "XH256YF450" },
      ] },
  ],
};

describe("fpgEventos — a página da prova no calendário da FPG", () => {
  it("encontra o evento pelo clube, tcode e data (a FPG reutiliza tcodes entre anos)", () => {
    expect(eventoDoTorneio(FILE, "000", "10954", "2027-01-09")?.evento.url).toBe(MORGADO);
    expect(eventoDoTorneio(FILE, "0", "10955", "09/01/2027")?.torneio.rotulo).toBe("Sub 14 S");
    expect(eventoDoTorneio(FILE, "000", "10954", "2019-03-02")?.evento.titulo).toBe("Torneio antigo");
  });

  it("data fora do evento, outro clube ou tcode repetido sem data → nada", () => {
    expect(eventoDoTorneio(FILE, "000", "10954", "2026-06-01")).toBeNull();
    expect(eventoDoTorneio(FILE, "007", "10954", "2027-01-09")).toBeNull();
    expect(eventoDoTorneio(FILE, "000", "10954", null)).toBeNull();
    expect(eventoDoTorneio(FILE, "000", "10955", null)?.evento.url).toBe(MORGADO);
    expect(eventoDoTorneio(null, "000", "10954", "2027-01-09")).toBeNull();
  });

  it("links: a página do evento e os Termos", () => {
    expect(linksDoEvento(eventoDoTorneio(FILE, "000", "10954", "2027-01-10"))).toEqual([
      { label: "página no calendário da FPG", url: MORGADO, icon: "🏆" },
      { label: "Termos da Competição", url: TERMOS, icon: "📋" },
    ]);
    expect(linksDoEvento(null)).toEqual([]);
  });
});

describe("fpgAdmissionsUrl — link das inscrições que abre sem sessão", () => {
  it("torneio da FPG (000): linkpage com o ack, como o link da página do evento", () => {
    expect(fpgAdmissionsUrl("000", "10955")).toBe("https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=000&tourn=10955&ack=XH256YF450");
  });
  it("torneio de clube: admissions.asp com o ack (o linkpage dá «Link address inválido»)", () => {
    expect(fpgAdmissionsUrl("4", "10588")).toBe("https://scoring-pt.datagolf.pt/scripts/admissions.asp?club=004&tourn=10588&LANG_TXT=PT&ack=XH256YF450");
  });
  it("clube com ack próprio, ou ack lido na página do evento: linkpage com esse ack", () => {
    expect(fpgAdmissionsUrl("985", "10246")).toContain("linkpage.aspx?page=admissions&club=985&tourn=10246&ack=K4KLCDCAAB");
    expect(fpgAdmissionsUrl("982", "10173", "ABC123")).toContain("club=982&tourn=10173&ack=ABC123");
  });
});
