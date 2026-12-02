import { describe, it, expect, beforeAll } from "vitest";
import { useRealDataFetch } from "./realDataFetch";
import { loadDriveAdmissions, loadDriveData } from "../driveLoader";
import { attachDriveAdmissions, buildDriveSource, driveEntradaPorOmissao, driveTemGente, filterDriveSource, type DriveAdmissionsIndex } from "../driveSource";
import { buildDriveEntries } from "../driveCircuitData";
import type { Tournament } from "../../fpgTypes";
import type { CircuitEntry } from "../../../ui/circuit/types";

/**
 * Decisão B (22/10/2026): a /drive abre o torneio mais recente/próximo. Nesse
 * dia a Final Drive Tour de 07/11/2026 só existia na lista quando chegavam as
 * inscrições (`fpg-admissions-draws.json`), e escolher antes disso dava o
 * penúltimo — por isso o CircuitShell fica «a carregar» até elas chegarem.
 * Desde 02/12/2026 a regra é «o mais recente que já tem gente» (resultados ou
 * inscritos): a época seguinte só anunciada não passa à frente.
 *
 * Estes testes correm com os dados reais E com o dia de hoje: o que é de uma
 * data concreta fixa o ano à mão; o resto verifica a regra, nunca um ano (o
 * teste antigo esperava 2026 no Challenge e falhou a 02/12/2026).
 */
let raw: Tournament[] = [];
let idx: DriveAdmissionsIndex = new Map();
beforeAll(async () => {
  useRealDataFetch();
  raw = (await loadDriveData()).raw;
  idx = (await loadDriveAdmissions()).idx;
}, 120000);

type Serie = "tour" | "challenge" | "aquapor" | "all";

/** A lista da página, com ou sem as inscrições. Com elas faz-se o mesmo que a
 *  DrivePage (pendura-as nos torneios e junta os por jogar), em cópias, para o
 *  `raw` ficar como veio. */
const fonte = (comInscricoes: boolean): Tournament[] => {
  if (!comInscricoes) return buildDriveSource(raw, new Map());
  const copia = raw.map(t => ({ ...t }));
  attachDriveAdmissions(copia, idx);
  return buildDriveSource(copia, idx);
};

/** O torneio que a página abre: sem torneio no URL e sem ano (ou com o ano dado). */
const topOf = (src: Tournament[], series: Serie, year: string | null = null): CircuitEntry => {
  const e = driveEntradaPorOmissao(buildDriveEntries(filterDriveSource(src, { series, year, region: null })));
  expect(e).toBeDefined();
  return e!;
};

const temGente = (e: CircuitEntry) => (e.divisions ?? []).some(d => driveTemGente(d.results));

describe("abrir o torneio certo (decisão B)", () => {
  it("na época 2026 a Final Drive Tour de 07/11 é a que abre (com e sem as inscrições)", () => {
    // Até 07/11 a Final só existia pelas inscrições; desde esse dia tem resultados
    // nos mensais (000/10947), por isso abre primeiro mesmo sem elas.
    expect(idx.size).toBeGreaterThan(0);
    const sem = topOf(fonte(false), "tour", "2026");
    const com = topOf(fonte(true), "tour", "2026");
    expect(com.dateStart).toBe("2026-11-07");
    expect(com.name).toMatch(/Final Drive Tour/i);
    expect(sem.dateStart).toBe("2026-11-07");
  });

  // 02/12/2026: o Challenge (e «Todos») abria o «2º Torneio Drive Challenge Tejo -
  // Montado» de 27/02/2027 com 0 jogadores — a época 2027, só anunciada, passava à frente.
  for (const series of ["tour", "challenge", "aquapor", "all"] as const) {
    it(`${series}: abre o torneio mais recente com gente, nunca um só anunciado`, () => {
      const src = fonte(true);
      const com = topOf(src, series);
      expect(temGente(com)).toBe(true);
      const daSerie = buildDriveEntries(src.filter(t => series === "all" || (t.series || "tour") === series));
      const maisRecente = daSerie.filter(temGente).map(e => e.dateStart || "").sort().pop();
      expect(com.dateStart).toBe(maisRecente);
    });
  }
});
