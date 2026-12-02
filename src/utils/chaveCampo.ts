/**
 * src/utils/chaveCampo.ts — a chave de um nome de campo, para juntar os vários nomes do MESMO campo
 * que as fontes usam («PGA National Resort- Fazio Course», «PGA National Golf Club - Fazio» e
 * «PGA National (Fazio)» dão todos «pga national fazio»). Usada pela análise da dificuldade dos
 * campos USKids (scripts/dificuldade-campos/uskids.js) e pela vista «Dificuldade real» da /campos.
 *
 * ⚠ O Node carrega este ficheiro com `require` (corre TypeScript): só tipos e funções — nada de
 * imports, `enum` nem `namespace` (scripts/chave-campo-loader.test.js).
 */

/** Palavras que não distinguem campos. */
const GENERICAS = new Set(["golf", "club", "course", "resort", "the", "gc", "cc", "and", "de", "of", "country", "links"]);

/** «PGA National Resort- Fazio Course» → «pga national fazio». */
export function chaveCampo(nome: string | null | undefined): string {
  return String(nome ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/&/g, " ").replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && !GENERICAS.has(w)).join(" ");
}

/** Duas chaves do mesmo campo escrito de outra forma: o mesmo nº de palavras e cada uma é igual à
 *  outra ou começa-a, com ≥ 4 letras («pga national champ» = «pga national champion»). */
export function chavesDoMesmoCampo(a: string, b: string): boolean {
  if (a === b) return true;
  const A = a.split(" "), Bt = b.split(" ");
  if (A.length !== Bt.length) return false;
  return A.every((w, i) => w === Bt[i] || (Math.min(w.length, Bt[i].length) >= 4 && (w.startsWith(Bt[i]) || Bt[i].startsWith(w))));
}
