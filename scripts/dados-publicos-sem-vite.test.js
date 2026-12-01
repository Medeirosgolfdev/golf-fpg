import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Trava (01/12/2026): os testes leem os dados de `public/data` pelo
 * `scripts/lib/dados-publicos.js` (`lerDadoPublico`, `listarDadosPublicos`),
 * nunca pelo Vite (`.json?raw` ou `import.meta.glob(..., { query: "?raw" })`).
 * Pelo Vite, cada ficheiro era transformado e ficava guardado no processo
 * principal do vitest: chegou aos 2,9 GB e o `npm test` morria sem resultado
 * («JavaScript heap out of memory»). Lidos do disco: 179 MB e metade do tempo.
 */
function ficheiros(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) ficheiros(p, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) out.push(p);
  }
  return out;
}

describe("dados de public/data nos testes", () => {
  it("nenhum ficheiro do src os carrega pelo Vite (?raw / import.meta.glob com ?raw)", () => {
    const maus = [];
    for (const f of ficheiros(path.join(__dirname, "..", "src"))) {
      const s = fs.readFileSync(f, "utf8");
      const rel = path.relative(process.cwd(), f);
      if (/public\/data\/[^"'`]*\?raw/.test(s)) maus.push(rel + " (.json?raw)");
      for (const m of s.matchAll(/import\.meta\.glob\(([^;]*?)\)/g)) {
        if (m[1].includes("public/data") && m[1].includes("?raw")) maus.push(rel + " (import.meta.glob ?raw)");
      }
    }
    expect(maus).toEqual([]);
  });
});
