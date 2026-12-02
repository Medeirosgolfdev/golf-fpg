/**
 * src/utils/chaveCampo.ts é carregado pelo Node (scripts/dificuldade-campos/uskids.js) e pelo site
 * (vista «Dificuldade real» da /campos): as duas pontas têm de dar a MESMA chave, senão o separador
 * «Este campo» não encontra o campo na análise da USKids. Corre um Node a sério, como o whs-loader.
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { chaveCampo, chavesDoMesmoCampo } from "../src/utils/chaveCampo";

describe("src/utils/chaveCampo.ts — Node e site dão a mesma chave", () => {
  const nomes = ["PGA National Resort- Fazio Course", "PGA National Golf Club - Fazio", "PGA National (Fazio)", "Pinehurst No. 8", "Golf Club Della Montecchia - White/Red"];
  it("o Node carrega o ficheiro e dá as mesmas chaves que o site", () => {
    const code = `const c=require('./src/utils/chaveCampo.ts');process.stdout.write(JSON.stringify(${JSON.stringify(nomes)}.map(c.chaveCampo)))`;
    const out = execFileSync(process.execPath, ["-e", code], { cwd: path.join(__dirname, ".."), encoding: "utf8" });
    expect(JSON.parse(out)).toEqual(nomes.map(chaveCampo));
  });
  it("junta os nomes do mesmo campo e não junta campos diferentes", () => {
    expect(new Set(nomes.slice(0, 3).map(chaveCampo)).size).toBe(1);
    expect(chaveCampo("PGA National - Match Course")).not.toBe(chaveCampo("PGA National Golf Club - Fazio"));
    expect(chavesDoMesmoCampo("pga national champ", "pga national champion")).toBe(true);
    expect(chavesDoMesmoCampo("pga national fazio", "pga national palmer")).toBe(false);
    expect(chavesDoMesmoCampo("pinehurst no 8", "pinehurst no 1")).toBe(false);
  });
});
