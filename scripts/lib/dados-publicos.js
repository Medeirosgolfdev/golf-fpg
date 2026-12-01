/**
 * scripts/lib/dados-publicos.js
 *
 * Para os testes que precisam dos DADOS REAIS de `public/data`: lê o ficheiro
 * do disco, no processo do próprio teste.
 *
 * Porquê (01/12/2026): os testes liam estes ficheiros pelo Vite
 * (`import x from ".../public/data/y.json?raw"` e `import.meta.glob(..., { query: "?raw" })`).
 * O Vite trata cada ficheiro como código: transforma-o, junta-lhe um mapa e
 * guarda tudo no processo PRINCIPAL do vitest até ao fim. Com os ficheiros
 * grandes (uskids-results ~32 MB, fpg-admissions-draws ~22 MB, federados ~19 MB…)
 * o processo principal chegava aos 2,9 GB e, no tecto normal do Node (~4 GB),
 * o `npm test` morria sem resultado. Lido daqui (179 MB no principal), o texto
 * é o mesmo e a memória vai-se com o processo do teste.
 *
 * Só para testes. O código do site lê os dados por `fetch`.
 */
"use strict";

const fs = require("fs");
const path = require("path");

const DIR = path.join(__dirname, "..", "..", "public", "data");

/** O texto de um ficheiro de `public/data` (ex.: "jovens_2026.json", "nextcaddy/68358.json"). */
function lerDadoPublico(rel) {
  return fs.readFileSync(path.join(DIR, rel), "utf8");
}

/** Os nomes dos ficheiros da raiz de `public/data` que casam com `re`, por ordem. */
function listarDadosPublicos(re) {
  return fs.readdirSync(DIR).filter((n) => re.test(n)).sort();
}

module.exports = { lerDadoPublico, listarDadosPublicos };
