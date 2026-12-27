import { describe, it, expect } from "vitest";
import { lerDadoPublico } from "../../../../scripts/lib/dados-publicos.js";
import type { Tournament } from "../../../data/fpgTypes";
import { buildDisplayList, isDriveOrAquapor } from "../../../data/fpgUtils";
import { dedupDisplayTournaments } from "../../../data/fpgPageLoader";
import { isClubesMatchPlay } from "../../../data/clubesFormats";
import { buildEventGroups } from "../../../ui/InscricoesComponents";
import { buildFpgEntries, buildClubesEntries, fpgRepDivision, resolveFpgTkey } from "../fpgCircuitData";
import { separarPeloTcodeReal } from "../fpgPastEditions";
import { clubesCtRedirect } from "../routes";
const jovens2026Raw = lerDadoPublico("jovens_2026.json");
const clubes2026Raw = lerDadoPublico("CLUBES2026.json");

/**
 * Passo 8 da FPGPage: o torneio aberto sai só do URL, pelo CircuitShell
 * (`resolveFpgTkey` sobre as entradas da vista) — sem `selected`/`cur` nem os
 * efeitos de sincronização da lista antiga. Estes são os deep-links que têm de
 * continuar a abrir no sítio certo, com os dados reais.
 */
const jovens = (JSON.parse(jovens2026Raw) as { tournaments: Tournament[] }).tournaments
  .map(t => ({ ...t, _jovensYear: "2026" }));
const clubes = (JSON.parse(clubes2026Raw) as { tournaments: Tournament[] }).tournaments
  .map(t => ({ ...t, series: "clubes", _clubesYear: "2026" }));

/** A vista «Todos» como a FPGPage a monta (aqui sem os pull-torneios). */
function todosEntries(ts: Tournament[]) {
  const displayList = buildDisplayList(dedupDisplayTournaments(ts, jovens));
  return buildFpgEntries(buildEventGroups(
    displayList.filter(t => !isDriveOrAquapor(t) && !isClubesMatchPlay(t)), { mergeEditions: true }));
}

describe("deep-links da /FPG", () => {
  it("/FPG/torneio/007-11011 (Regional de Jovens da Madeira) abre no escalão Sub 14", () => {
    const sel = resolveFpgTkey(todosEntries([]), "007-11011");
    expect(sel.divKey).toBe("007-11011");
    const entry = todosEntries([]).find(e => e.id === sel.id)!;
    // Evento multi-escalão: Sub 10&12 + Sub 14 a 24 numa só entrada.
    expect(entry.divisions!.map(d => d.key)).toEqual(expect.arrayContaining(["007-11010", "007-11011"]));
    expect(entry.divisions!.find(d => d.key === sel.divKey)!.escalao).toBe("Sub 14");
  });

  it("/FPG/clubes?ct=059-10685 → /FPG/torneio/059-10685, que vive na vista Clubes", () => {
    expect(clubesCtRedirect("clubes", "?ct=059-10685")).toBe("/FPG/torneio/059-10685");
    // Em «Todos» não está (match play) — a página passa para Clubes…
    expect(resolveFpgTkey(todosEntries(clubes), "059-10685").id).toBeUndefined();
    // …onde resolve na entrada certa.
    const sel = resolveFpgTkey(buildClubesEntries(clubes), "059-10685");
    expect(sel.divKey).toBe("059-10685");
  });
});

// 27/12/2026: com os resultados da 1.ª volta, o U12 e o U14 fundiam-se com a prova real por
// terem o mesmo nome: perdiam o escalão (a prova abria no Sub 16) e o endereço antigo.
describe("Quinta do Lago Junior Open 2026 — provisórias com resultados da FPG", () => {
  const nome = (u: string) => `Quinta do Lago Junior Open 2026 - ${u}`;
  const base = { ccode: "962", date: "2026-12-27", campo: "Quinta do Lago Laranjal" };
  const prov = (tcode: string, real: string, n: number, quem: string) => ({
    ...base, tcode, name: nome(`U${n}`), escalao: `Sub ${n}`, _tcodeFpg: real, players: [], playerCount: 1,
    _sourceFile: "fpg-admissions-draws.json", _admissions: { players: [{ nome: quem }] },
  }) as unknown as Tournament;
  const real = (tcode: string, u: string, quem: string[]) => ({
    ...base, tcode, name: nome(u), escalao: null, playerCount: quem.length,
    players: quem.map((name, i) => ({ name, pos: i + 1, grossTotal: 70 + i, roundScores: [{ round: 1, gross: 70 + i }] })),
  }) as unknown as Tournament;
  const reais = [real("10086", "U21 & U16", ["Oscar Lent", "Dan Rowley"]), real("10087", "U14", ["Mihir Pasura"]), real("10088", "U12", ["Joe Short"])];
  const provs = [prov("90921", "10086", 21, "Oscar Lent"), prov("90916", "10086", 16, "Dan Rowley"), prov("90914", "10087", 14, "Mihir Pasura"), prov("90912", "10088", 12, "Joe Short")];
  const [entrada, ...resto] = buildFpgEntries(buildEventGroups(
    buildDisplayList(separarPeloTcodeReal(dedupDisplayTournaments(reais, provs))), { mergeEditions: true }));

  it("uma só entrada, do Sub 12 ao Sub 21, cada um com os seus resultados, e abre no Sub 12", () => {
    expect(resto).toEqual([]);
    expect(entrada.divisions!.map(d => [d.key, d.escalao, d.results!.players.map(p => p.name).join()])).toEqual([
      ["962-90912", "Sub 12", "Joe Short"], ["962-90914", "Sub 14", "Mihir Pasura"], ["962-90916", "Sub 16", "Dan Rowley"], ["962-90921", "Sub 21", "Oscar Lent"],
    ]);
    expect(fpgRepDivision(entrada.divisions!)!.key).toBe("962-90912");
  });

  it("os endereços com o código provisório e com o da FPG abrem o escalão certo", () => {
    const abre = (k: string) => resolveFpgTkey([entrada], k).divKey;
    expect(["962-90912", "962-10088", "962-90914", "962-10087", "962-90921", "962-10086"].map(abre)).toEqual(
      ["962-90912", "962-90912", "962-90914", "962-90914", "962-90921", "962-90916"]);
  });
});
