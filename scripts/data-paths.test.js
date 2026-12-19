import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

/**
 * Todos os caminhos fixos "/data/…" que o código do site pede têm de existir em
 * public/data — senão dão 404 em produção (a auditoria de 20/10/2026 encontrou
 * 5 assim, em Clubes, Aroeira e LGPIDF). Caminhos montados em template
 * (`/data/egr/players/egr_${id}.json`) não se conseguem verificar aqui.
 */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function caminhos() {
  const out = new Map();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "__tests__") walk(p); continue; }
      if (!/\.tsx?$/.test(e.name) || e.name.startsWith(".fuse_hidden")) continue;
      for (const m of fs.readFileSync(p, "utf8").matchAll(/["'`](\/data\/[^"'`?#\s]+)/g)) {
        // template, pasta ou prefixo (`/data/pull-torneios` + "000.json") — não verificáveis
        if (m[1].includes("${") || !/\.[a-z]+$/i.test(m[1])) continue;
        if (!out.has(m[1])) out.set(m[1], path.relative(ROOT, p).split(path.sep).join("/"));
      }
    }
  };
  walk(path.join(ROOT, "src"));
  return out;
}

/** Gerados no predev/prebuild (fora do git): numa cópia acabada de clonar ainda
 *  não existem. Verifica-se antes que o gerador corre no prebuild. */
const GERADOS_NO_BUILD = {
  "/data/uskids-campos-escalao.json": "build-uskids-campos-escalao.js",
  "/data/fpg-files-index.json": "build-fpg-files-index.js",
  "/data/ffg-list-index.json": "build-ffg-list-index.js",
  "/data/federados-lite.json": "build-federados-lite.js",
  "/data/fpg-admissions-draws-drive.json": "build-drive-admissions.js",
  "/data/course-hole-field.json": "build-course-hole-field.js",
  "/data/egr/egr-fontes-ricas.json": "build-egr-fontes-ricas.js",
  "/data/pja-provas-2027.json": "build-pja-provas.js",
};

/** Gerados fora do git que os TESTES lêem (`lerDadoPublico`): o `pretest` gera-os antes do
 *  `npm test`. Sem isso o `npm test` passa no PC (o ficheiro ficou lá do `predev`) e falha na
 *  CI e em qualquer cópia acabada de clonar — CI vermelha de 08/12 a 09/12/2026 com o
 *  `pja-provas-2027.json`. O `pretest` gera também o `federados-lite.json`, que o
 *  `build-pja-provas.js` lê (sexo dos federados), pela mesma ordem do `prebuild`. */
const GERADOS_NO_PRETEST = {
  "pja-provas-2027.json": "build-pja-provas.js",
};

/** Nomes dos ficheiros de public/data que o .gitignore deixa fora do git (sem curingas). */
function foraDoGit() {
  return new Set(fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8").split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("/public/data/") && !/[*?[\]!]/.test(l))
    .map((l) => l.slice("/public/data/".length)));
}

/** Ficheiros de public/data que os testes lêem por `lerDadoPublico("…")` → o 1.º teste que o lê. */
function lidosPelosTestes() {
  const out = new Map();
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== "node_modules" && e.name !== "_archive") walk(p); continue; }
      if (!/\.(test|realdata)\.[cm]?[jt]sx?$/.test(e.name) && !/[\\/]__tests__[\\/]/.test(p)) continue;
      if (!/\.[cm]?[jt]sx?$/.test(e.name)) continue;
      for (const m of fs.readFileSync(p, "utf8").matchAll(/lerDadoPublico\(\s*["'`]([^"'`$]+)["'`]/g)) {
        if (!out.has(m[1])) out.set(m[1], path.relative(ROOT, p).split(path.sep).join("/"));
      }
    }
  };
  for (const d of ["src", "scripts", "lib"]) if (fs.existsSync(path.join(ROOT, d))) walk(path.join(ROOT, d));
  return out;
}

describe("caminhos /data/ do site", () => {
  it("existem em public/", () => {
    const emFalta = [...caminhos()]
      .filter(([u]) => !(u in GERADOS_NO_BUILD) && !fs.existsSync(path.join(ROOT, "public", u)))
      .map(([u, f]) => `${u} (${f})`);
    expect(emFalta).toEqual([]);
  });

  it("os gerados no build têm o gerador no prebuild", () => {
    const { prebuild } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).scripts;
    for (const script of Object.values(GERADOS_NO_BUILD)) expect(prebuild).toContain(script);
  });

  it("os gerados fora do git que os testes lêem têm o gerador no pretest", () => {
    const fora = foraDoGit();
    const semGerador = [...lidosPelosTestes()]
      .filter(([f]) => fora.has(f) && !(f in GERADOS_NO_PRETEST))
      .map(([f, t]) => `${f} (${t})`);
    expect(semGerador).toEqual([]);
    const { pretest } = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).scripts;
    for (const script of Object.values(GERADOS_NO_PRETEST)) expect(pretest).toContain(script);
  });
});
