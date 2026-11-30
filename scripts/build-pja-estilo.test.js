import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const e = require("./build-pja-estilo.js");

// O separador «Provas Federação» do site do ranking PJA copia o aspecto da app:
// as regras saem do tokens.css e do App.css, presas ao body.
describe("build-pja-estilo", () => {
  it("parte selectores pelas vírgulas de fora dos parênteses", () => {
    expect(e.partirSelectores(":is(.a, .b) th, .c")).toEqual([":is(.a, .b) th", ".c"]);
  });

  it("fica só com as regras das peças, presas ao separador, também dentro de @media", () => {
    const css = ".p { color: red; }\n.outra { x: 1 }\n/* .p comentário */\n.p-sm, .q { y: 2 }\n@media (max-width: 600px) { .tourn-tab { z: 3 } .nada { w: 4 } }\n.pill { k: 5 }";
    const r = e.regrasDaApp(css);
    expect(r).toEqual([
      "body .p { color: red; }",
      "body .p-sm { y: 2 }",
      "@media (max-width: 600px) {\n  body .tourn-tab { z: 3 }\n}",
    ]);
  });

  it("as variáveis do :root passam para o separador", () => {
    expect(e.tokens(":root {\n --a: 1;\n}\n[data-theme=dark] { --a: 2; }")).toEqual(["body {\n  --a: 1;\n}"]);
  });

  it("o ficheiro gerado traz as peças da app (escalões, marcas, voltas, filtros, tabelas, cartão)", () => {
    const css = e.gerar();
    for (const s of [".p-sub14", ".p-tee", ".p-round-2", ".hb18", ".tourn-tab-sm", ".filter-pill-row", ".segmented-toggle", ".dtable", ".sc-table-modern", ".kpi-val"]) {
      expect(css, s).toContain("body " + s);
    }
    expect(css).toMatch(/body \{[\s\S]*--accent:/);
    // A letra da app (DM Sans) vem primeiro — um @import depois de uma regra não conta.
    expect(css.startsWith("@import url(")).toBe(true);
    expect(css).toContain("DM+Sans");
  });

  it("tira os @import antes de partir as regras", () => {
    const { imps, resto } = e.importes("@import url('https://x/y?family=A');\n.p { a: 1 }");
    expect(imps).toEqual(["@import url('https://x/y?family=A');"]);
    expect(e.regrasDaApp(resto)).toEqual(["body .p { a: 1 }"]);
  });
});
