/**
 * Filtro «Ano» do CircuitShell e a janela das provas futuras, em funções só.
 *
 * - `fYear` "all" → todos os anos. Entradas sem ano passam sempre.
 * - `fYear` "__old__" → os anos antes do `oldCutoff` (o agrupador «<ANO»).
 * - `fYear` "AAAA" → só esse ano (o ano inteiro, também as provas mais à frente).
 *
 * Janela das futuras (config `futurosAteFimDoMesSeguinte`; 20/12/2026 — substitui o
 * «anos futuros só escolhendo o ano», de 03/12): com todos os anos, as provas depois do
 * FIM DO MÊS SEGUINTE ficam escondidas, até carregar no botão «📅 Todas as futuras»
 * (Mariana, /FPG: «só mostra por default as provas até o final do mês seguinte (final de
 * janeiro, depois final de fevereiro…) mas tem de haver um botão para ver todas»).
 */
export function passaFiltroAno(
  year: number | null | undefined,
  fYear: string,
  oldCutoff: number | null,
): boolean {
  if (fYear === "all") return true;
  if (fYear === "__old__") return year != null && oldCutoff != null && year < oldCutoff;
  return String(year) === fYear;
}

/** Ano aberto por omissão (`defaultYear`). «current» = o ano de hoje; se ainda não houver
 *  nenhuma prova desse ano (primeiros dias de Janeiro), o mais recente antes dele — a
 *  página não pode abrir vazia. Ausente → "all". */
export function anoPorOmissao(def: string | undefined, anos: number[], anoHoje: number): string {
  if (!def) return "all";
  if (def !== "current") return def;
  const passados = anos.filter((a) => a <= anoHoje);
  return String(passados.length ? Math.max(...passados) : anoHoje);
}

/** A prova cabe na janela (até `limite`, o `fimDoMesSeguinte` de hoje — `utils/dias`)?
 *  Sem data passa sempre; `limite` null = sem janela. */
export function passaJanelaFuturos(dateStart: string | null | undefined, limite: string | null): boolean {
  if (!limite || !dateStart) return true;
  return dateStart.slice(0, 10) <= limite;
}

/** O próximo a jogar (`abrirPorOmissao: "proximo"`): numa lista do mais recente para o
 *  mais antigo, o último cuja data (`chave`: o fim, senão o início, AAAAMMDD) ainda não
 *  passou — a decorrer ou o mais próximo por jogar. Nenhum → undefined. */
export function proximoAJogar<T>(desc: T[], hoje: string, chave: (e: T) => string): T | undefined {
  let prox: T | undefined;
  for (const e of desc) {
    if (chave(e) >= hoje) prox = e;
    else break;
  }
  return prox;
}
