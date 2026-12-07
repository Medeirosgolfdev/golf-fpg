import { describe, it, expect } from "vitest";
import { buildPins, comparePinned, type PinCandidate } from "../pinnedPlayers";

const m12 = (fed: string, hcp: number | null, over: Partial<PinCandidate> = {}): PinCandidate =>
  ({ fed, hcp, escalao: "Sub-12", sex: "M", ...over });

describe("buildPins — top 5 do Nacional + 5 HCP mais baixos de cada escalão", () => {
  // Sub-12 M do Nacional 2026: 49085 (1.º), 52884 Manuel (2.º), 53645, 51180, 48946.
  const universo: PinCandidate[] = [
    m12("49085", 2.9), m12("52884", 6.2), m12("53645", 11.4), m12("51180", 10.8), m12("48946", 30),
    m12("60382", 4.7), m12("57904", 8), m12("51804", 8.7), m12("48046", 9.2), m12("53838", 12),
    m12("70001", 1, { inactive: true }), m12("70002", 99), m12("70003", 0.5, { escalao: "Absoluto" }),
  ];
  // Sub-10 F: só 2 com HCP abaixo de 54 → entram só esses (os 54 não empatam no 5.º).
  const meninas = buildPins([
    m12("80001", 40.6, { escalao: "Sub-10", sex: "F" }), m12("80002", 48.5, { escalao: "Sub-10", sex: "F" }),
    m12("80003", 54, { escalao: "Sub-10", sex: "F" }), m12("80004", 54, { escalao: "Sub-10", sex: "F" }),
  ]);
  const pins = buildPins(universo);

  it("entram os 5 HCP mais baixos, mesmo sem estarem no Nacional", () => {
    // 2.9, 4.7, 6.2 (Manuel), 8, 8.7 → o Joe Short (51804) entra; 9.2 e 12 não.
    expect(pins.get("60382")?.origem).toBe("hcp");
    expect(pins.get("57904")?.origem).toBe("hcp");
    expect(pins.get("51804")?.origem).toBe("hcp");
    expect(pins.has("48046")).toBe(false);
    // O Gabriel Costa (12.0) não entra pelo HCP — só como escolhido à mão (teste abaixo).
    expect(pins.get("53838")?.origem).toBe("escolha");
  });

  it("o Gabriel Costa (53838) entra como escolhido à mão, no Sub-12 M", () => {
    // Está no universo com 12.0 — fora dos 5 HCP mais baixos.
    expect(pins.get("53838")).toMatchObject({ origem: "escolha", group: pins.get("51804")!.group });
    // Mesmo sem estar no universo (lista filtrada/sem dados) continua fixado.
    expect(buildPins([]).get("53838")?.origem).toBe("escolha");
  });

  it("o Francisco Vilardell Carvalho (52856) fica fixado à mão, no Sub-14 M (07/12/2026)", () => {
    expect(buildPins([]).get("52856")?.origem).toBe("escolha");
  });

  it("quem está nas duas listas conta uma vez; o Nacional fica mesmo com HCP alto", () => {
    expect(pins.get("49085")?.origem).toBe("ambos");
    expect(pins.get("48946")?.origem).toBe("nacional");
    expect(pins.get("52884")).toMatchObject({ group: 0, origem: "ambos" });
  });

  it("inactivos, «Sem HCP» (99), HCP 54 e escalões de adultos não contam", () => {
    expect(pins.has("70001")).toBe(false);
    expect(pins.has("70002")).toBe(false);
    expect(pins.has("70003")).toBe(false);
    expect(meninas.has("80001")).toBe(true);
    expect(meninas.has("80002")).toBe(true);
    expect(meninas.has("80003")).toBe(false);
    expect(meninas.has("80004")).toBe(false);
  });

  it("empate no 5.º lugar → entram todos", () => {
    const p = buildPins([
      m12("1", 1, { escalao: "Sub-14" }), m12("2", 2, { escalao: "Sub-14" }), m12("3", 3, { escalao: "Sub-14" }),
      m12("4", 4, { escalao: "Sub-14" }), m12("5", 5, { escalao: "Sub-14" }), m12("6", 5, { escalao: "Sub-14" }),
      m12("7", 6, { escalao: "Sub-14" }),
    ]);
    expect(p.has("6")).toBe(true);
    expect(p.has("7")).toBe(false);
  });

  it("rapazes de todos os escalões antes das raparigas; dentro do escalão pelo HCP", () => {
    const p = buildPins([
      m12("10", 3, { escalao: "Sub-18" }), m12("11", 1, { sex: "F", escalao: "Sub-10" }),
      m12("12", 7), m12("13", 5),
    ]);
    const ordem = [
      { fed: "11", hcp: 1 }, { fed: "10", hcp: 3 }, { fed: "12", hcp: 7 }, { fed: "13", hcp: 5 },
    ].sort((a, b) => comparePinned(a, b, p)).map(x => x.fed);
    expect(ordem).toEqual(["13", "12", "10", "11"]);
  });
});
