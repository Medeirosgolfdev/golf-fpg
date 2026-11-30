import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

/** O federados-lite.json tem exactamente o que os hooks useFedBirthdates/
 *  useFedGenders/useFedCountries/useFedHcp montavam do federados.json inteiro. */
const require = createRequire(import.meta.url);
const { buildLite, hcpDoHistorico, aplicarHistoricos } = require("./build-federados-lite.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const dn = (iso) => `/Date(${Date.parse(iso)})/`;

/** Pasta `output/` de faz-de-conta: { fed: { lastRun, whs: [...] } }. */
function outputFalso(jogadores) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "fed-lite-"));
  for (const [fed, j] of Object.entries(jogadores)) {
    fs.mkdirSync(path.join(dir, fed));
    if (j.lastRun !== undefined) fs.writeFileSync(path.join(dir, fed, "summary.json"), JSON.stringify({ fed, lastRun: j.lastRun }));
    if (j.whs !== undefined) fs.writeFileSync(path.join(dir, fed, "whs.json"), typeof j.whs === "string" ? j.whs : JSON.stringify(j.whs));
  }
  return dir;
}

describe("federados-lite — HCP do histórico WHS quando é mais recente (30/11/2026)", () => {
  it("índice = new_handicap da volta mais recente, como a ficha", () => {
    expect(hcpDoHistorico([
      { hcp_date: dn("2026-11-07"), new_handicap: 11.3 },
      { hcp_date: dn("2026-11-29"), new_handicap: 8.5 },
      { hcp_date: dn("2026-11-22"), new_handicap: 8.5 },
    ])).toBe(8.5);
    expect(hcpDoHistorico([{ hcp_date: dn("2026-11-29"), new_handicap: 99 }])).toBeNull();
    expect(hcpDoHistorico([])).toBeNull();
    expect(hcpDoHistorico(null)).toBeNull();
  });

  it("troca só quando o histórico foi apanhado depois da lista", () => {
    const dir = outputFalso({
      // Harry: lista de 26/11 com 11.3, histórico de 30/11 com 8.5 → 8.5
      54264: { lastRun: "2026-11-30T08:14:39Z", whs: [{ hcp_date: dn("2026-11-22"), new_handicap: 8.5 }, { hcp_date: dn("2026-11-07"), new_handicap: 11.3 }] },
      // histórico mais velho do que a lista → fica o da lista
      11111: { lastRun: "2026-11-20T08:00:00Z", whs: [{ hcp_date: dn("2026-11-19"), new_handicap: 20.1 }] },
      // não está na lista mas tem histórico recente → entra
      22222: { lastRun: "2026-11-29T08:00:00Z", whs: [{ hcp_date: dn("2026-11-28"), new_handicap: 30.4 }] },
      // sem summary.json → fica o da lista
      33333: { whs: [{ hcp_date: dn("2026-11-28"), new_handicap: 5 }] },
    });
    fs.mkdirSync(path.join(dir, "assets")); // pastas que não são federados (build do Vite) ignoram-se
    const h = { 54264: 11.3, 11111: 19.0, 33333: 7.2 };
    const trocados = aplicarHistoricos(h, "2026-11-26T01:01:12.152Z", dir);
    expect(h).toEqual({ 54264: 8.5, 11111: 19.0, 22222: 30.4, 33333: 7.2 });
    expect(trocados.sort()).toEqual(["22222", "54264"]);
  });

  it("sem data na lista não troca nada", () => {
    const dir = outputFalso({ 54264: { lastRun: "2026-11-30T08:14:39Z", whs: [{ hcp_date: dn("2026-11-22"), new_handicap: 8.5 }] } });
    const h = { 54264: 11.3 };
    expect(aplicarHistoricos(h, undefined, dir)).toEqual([]);
    expect(h).toEqual({ 54264: 11.3 });
  });

  it("histórico ilegível é erro, nunca «sem histórico»", () => {
    const dir = outputFalso({ 54264: { lastRun: "2026-11-30T08:14:39Z", whs: "{ truncado" } });
    expect(() => aplicarHistoricos({ 54264: 11.3 }, "2026-11-26T01:01:12.152Z", dir)).toThrow(/ilegíveis/);
  });
});

describe("federados-lite", () => {
  it("os mesmos quatro mapas que as regras antigas", () => {
    const feds = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/federados.json"), "utf8"));
    const lite = buildLite(feds);
    const b = {}, s = {}, c = {}, h = {};
    for (const p of feds.players) {
      const fed = String(p.federation_code || p.fed || "");
      const dob = p.birthdate || p.dt_aniv || p.dob || "";
      if (fed && typeof dob === "string" && /^\d{4}-\d{2}-\d{2}/.test(dob)) b[fed] = dob.slice(0, 10);
      const g = String(p.gender || p.sex || "").toUpperCase();
      if (fed && (g === "M" || g === "F")) s[fed] = g;
      const cc = (p.country_prefix || "").toUpperCase().trim().slice(0, 2);
      if (fed && cc && cc !== "PT" && !cc.startsWith("@")) c[fed] = cc;
      const raw = p.hcp_index ?? p.hcp_exact;
      const v = typeof raw === "number" ? raw : parseFloat(raw);
      if (fed && Number.isFinite(v) && v <= 54) h[fed] = v;
    }
    expect(lite.b).toEqual(b); expect(lite.s).toEqual(s); expect(lite.c).toEqual(c); expect(lite.h).toEqual(h);
    expect(Object.keys(b).length).toBeGreaterThan(10000);
  }, 60000);
});
