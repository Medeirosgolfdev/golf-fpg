import { describe, it, expect } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { clubeNaData } = require("./pairings-build.js");

/** Clube de um companheiro quando o draw não o traz: o da data da ronda, não o
 *  primeiro de sempre (30/11/2026 — Salvador Ivo de Carvalho «Paço do Lumiar»,
 *  o clube de 2018, nos pares de 2026; é do Estoril). */
describe("pairings-build — clubeNaData", () => {
  const idx = new Map([["43968", [
    { data: "2018-09-08", clube: "Paço do Lumiar" },
    { data: "2024-04-06", clube: "Vilamoura, C. G" },
    { data: "2026-10-31", clube: "Estoril" },
  ]]]);

  it("usa o clube mais recente até ao dia da ronda", () => {
    expect(clubeNaData(idx, "43968", "2026-11-28")).toBe("Estoril");
    expect(clubeNaData(idx, "43968", "2025-02-22")).toBe("Vilamoura, C. G");
    expect(clubeNaData(idx, "43968", "2018-09-08")).toBe("Paço do Lumiar");
  });

  it("antes da primeira inscrição usa a primeira; sem data usa a mais recente", () => {
    expect(clubeNaData(idx, "43968", "2017-01-01")).toBe("Paço do Lumiar");
    expect(clubeNaData(idx, "43968", null)).toBe("Estoril");
  });

  it("federado desconhecido → null", () => {
    expect(clubeNaData(idx, "99999", "2026-11-28")).toBeNull();
    expect(clubeNaData(idx, null, "2026-11-28")).toBeNull();
  });
});
