import { describe, it, expect } from "vitest";
import { CPG_NOME_RE, ehProvaDoDrive, nomeDaSerieDrive, quadroDoCircuito, quadroDoEscalao, serieDriveDoNome } from "../../../constants/drivePoints";
import { divisaoDoQuadro } from "../driveSub12";
import { buildDriveSource } from "../driveSource";
import { DRIVE_CONFIG, buildDriveEntries, campoDoNome, quadroDoRotulo, rotuloDoQuadro, stripEscalaoFromName } from "../driveCircuitData";
import { isDriveOrAquapor } from "../../fpgUtils";
import { linkDoTorneioFpg, tournamentUrl } from "../../../utils/format";
import type { FpgTournamentData } from "../../nacional2026Loader";
import type { Tournament } from "../../fpgTypes";

/** Circuito Portugal Golf (10/12/2026): o antigo Circuito AQUAPOR, com o nome novo
 *  da FPG desde 2027 e cada torneio partido em 8 quadros (escalão × sexo). Os nomes
 *  são os da FPG (1.º torneio, Morgado do Reguengo, 09–10/01/2027). */
const QUADROS = [
  ["10948", "+ 18 H"], ["10949", "+ 18 S"], ["10950", "Sub18 H"], ["10951", "Sub18 S"],
  ["10952", "Sub16 H"], ["10953", "Sub16 S"], ["10954", "Sub14 H"], ["10955", "Sub14 S"],
] as const;
const nome = (q: string) => `1º Torneio Circuito Portugal Golf_Morgado ${q}`;

describe("Circuito Portugal Golf — os nomes", () => {
  it("é a série `aquapor` (o antigo AQUAPOR), pelos dois nomes", () => {
    expect(serieDriveDoNome(nome("Sub14 H"))).toBe("aquapor");
    expect(serieDriveDoNome("4º Torneio do Circuito Aquapor S")).toBe("aquapor");
    expect(serieDriveDoNome("1º Torneio do Circuito Portugal Golf- Morgado do Reguengo")).toBe("aquapor");
    expect(serieDriveDoNome("Drive Chall Tejo-Mosteiro")).toBe("challenge");
    expect(serieDriveDoNome("Final Drive Tour – Oeiras Green Valley / Academia")).toBe("tour");
    expect(serieDriveDoNome("Taça do Clube")).toBeNull();
    expect(CPG_NOME_RE.test("Circuito Portugal Golfista")).toBe(false);
    expect(ehProvaDoDrive(nome("+ 18 S"))).toBe(true);
    expect(isDriveOrAquapor({ name: nome("Sub16 S") } as Tournament)).toBe(true);
  });
  it("até 2026 chamava-se Circuito AQUAPOR", () => {
    expect(nomeDaSerieDrive("aquapor", 2026)).toBe("Circuito AQUAPOR");
    expect(nomeDaSerieDrive("aquapor", "2027")).toBe("Circuito Portugal Golf");
    expect(nomeDaSerieDrive("aquapor")).toBe("Circuito Portugal Golf");
    expect(nomeDaSerieDrive("challenge", 2026)).toBe("Drive Challenge");
    expect(nomeDaSerieDrive("tour", 2027)).toBe("Drive Tour");
  });
  it("cada quadro diz o escalão e o sexo", () => {
    expect(quadroDoCircuito(nome("Sub14 H"))).toEqual({ escalao: "Sub 14", sexo: "M" });
    expect(quadroDoCircuito(nome("+ 18 S"))).toEqual({ escalao: "+18", sexo: "F" });
    expect(quadroDoCircuito("4º Torneio do Circuito Aquapor S")).toBeNull();
    expect(stripEscalaoFromName(nome("Sub14 H"))).toBe("1º Torneio Circuito Portugal Golf_Morgado");
    expect(campoDoNome(nome("+ 18 H"))).toBe("Morgado");
  });
  it("os links dos quadros abrem na série Drive da /FPG", () => {
    expect(linkDoTorneioFpg("000-10954", nome("Sub14 H"))).toBe("/FPG/drive/torneio/000-10954");
    expect(linkDoTorneioFpg("007-10900", "Torneio do Clube")).toBe("/FPG/torneio/007-10900");
    expect(tournamentUrl("drive", "000", "10947")).toBe("/FPG/drive/torneio/000-10947");
  });
});

describe("Circuito Portugal Golf — os 8 quadros são UMA prova", () => {
  const idx = new Map<string, FpgTournamentData>(QUADROS.map(([tcode, q]) => [`000-${tcode}`, {
    ccode: "000", tcode, name: nome(q), date: "2027-01-09",
    admissions: { name: nome(q), date: "2027-01-09", totalInscritos: tcode === "10954" ? 1 : 0, reservas: 0, status: "Inscrições em curso", rounds: 1, tcode, ccode: "000",
      players: tcode === "10954" ? [{ pos: 1, fed: "52884", nome: "Manuel Medeiros", clube: "Santo da Serra", hcp: 6.4 }] : [] },
  } as unknown as FpgTournamentData]));
  const src = buildDriveSource([], idx);
  const ents = buildDriveEntries(src);

  it("entram pelas inscrições, na série do antigo AQUAPOR", () => {
    expect(src).toHaveLength(8);
    expect(src.every(t => t.series === "aquapor")).toBe(true);
  });
  it("uma entrada, com um separador por escalão e sexo, pela ordem dos escalões", () => {
    expect(ents).toHaveLength(1);
    const e = ents[0];
    expect(e.series).toBe("Circuito Portugal Golf");
    expect(e.name).toBe("1º Torneio Circuito Portugal Golf – Morgado");
    expect(e.divisions!.map(d => d.tabLabel)).toEqual([
      "Sub 14 Masculino", "Sub 14 Feminino", "Sub 16 Masculino", "Sub 16 Feminino",
      "Sub 18 Masculino", "Sub 18 Feminino", "+18 Masculino", "+18 Feminino",
    ]);
    expect(e.divisions!.map(d => d.sex)).toEqual(["M", "F", "M", "F", "M", "F", "M", "F"]);
    // cada separador é o seu quadro da FPG
    expect(e.divisions![0].results?.tcode).toBe("10954");
    expect(e.hasManuel).toBe(true);
  });
  it("o AQUAPOR do Morgado de 2026 é a edição anterior (mesma prova, nome antigo)", () => {
    const [aq2026] = buildDriveEntries([{ name: "1º Torneio do Circuito Aquapor-Morgado Golf", ccode: "000", tcode: "10874",
      date: "2026-01-17", campo: "Morgado Golf", series: "aquapor", region: "nacional", players: [] } as unknown as Tournament]);
    expect(aq2026.series).toBe("Circuito AQUAPOR");
    expect(DRIVE_CONFIG.editionKey!(aq2026)).toBe(DRIVE_CONFIG.editionKey!(ents[0]));
    expect(DRIVE_CONFIG.editionKey!(ents[0])).toBe("Circuito Portugal Golf|morgado");
  });
});

describe("Circuito Portugal Golf — a edição anterior de cada quadro", () => {
  // AQUAPOR do Morgado de 2026: um só torneio, rapazes e raparigas de todos os escalões.
  const ESC: Record<string, string> = { A: "Sub 14", B: "Sub 12", C: "Sub 16", D: "Sub 21", E: "Sub 14", F: "Sub 14" };
  const jog = (name: string, sex: "M" | "F", gross: number) => ({ name, sex, grossTotal: gross, pos: 0, roundScores: [{ round: 1, gross }] });
  const [aq2026] = buildDriveEntries([{ name: "1º Torneio do Circuito Aquapor-Morgado Golf", ccode: "000", tcode: "10874",
    date: "2026-01-17", campo: "Morgado Golf", series: "aquapor", region: "nacional",
    players: [jog("A", "M", 80), jog("B", "M", 78), jog("C", "M", 70), jog("D", "M", 69), jog("E", "F", 85), jog("F", "M", 90)] } as unknown as Tournament]);
  const quadro = (label: string) => divisaoDoQuadro(aq2026.divisions!, label, (p) => ESC[p.name])?.results?.players.map(p => `${p.pos} ${p.name}`);

  it("o separador diz o quadro", () => {
    expect(rotuloDoQuadro({ escalao: "+18", sexo: "F" })).toBe("+18 Feminino");
    expect(quadroDoRotulo("Sub 14 Masculino")).toEqual({ escalao: "Sub 14", sexo: "M" });
    expect(quadroDoRotulo("Masculino")).toBeNull();
  });
  it("cada escalão joga num quadro: os mais novos no Sub 14, os maiores de 18 no +18", () => {
    expect(["Sub 10", "Sub 12", "Sub 14", "Sub 16", "Sub 18", "Sub 21", "Absoluto", ""].map(quadroDoEscalao))
      .toEqual(["Sub 14", "Sub 14", "Sub 14", "Sub 16", "Sub 18", "+18", "+18", null]);
  });
  it("Sub 14 Masculino de 2026 = os rapazes Sub 14 e mais novos desse torneio, com os lugares refeitos", () => {
    expect(quadro("Sub 14 Masculino")).toEqual(["1 B", "2 A", "3 F"]);
    expect(quadro("Sub 14 Feminino")).toEqual(["1 E"]);
    expect(quadro("+18 Masculino")).toEqual(["1 D"]);
    expect(quadro("Sub 18 Feminino")).toBeUndefined();
  });
});
