/**
 * routes.ts — Mapeamentos URL ↔ estado da FPGPage.
 *
 * URL canónica:
 *   /FPG                      → torneios, sem filtro de série
 *   /FPG/jovens               → tab Jovens
 *   /FPG/sto                  → tab Santo da Serra
 *   /FPG/clubes               → tab Clubes (o antigo ?ct=ccode-tcode → /FPG/torneio/ccode-tcode)
 *   /FPG/pja                  → tab PJA
 *   /FPG/inscricoesAbertas    → modo INSCRIÇÕES ABERTAS (todos os clubes; 23/11/2026)
 *   /FPG/rankingPJA           → modo Ranking PJA (fora da barra desde 23/11/2026; o URL continua)
 *   /FPG/rankingSub12         → modo Ranking Sub-12 (idem)
 *   /FPG/classificacoes       → modo CLASSIFICAÇÕES (calendário dos jogadores de referência)
 *   /FPG/jovens/inscritosCN   → tab Jovens com painel de inscrições aberto
 *   /FPG/drive                → série Drive (Tour, Challenge, Circuito Portugal Golf): a
 *                               DrivePage, página à parte (só carrega os dados do Drive
 *                               quando se abre) com os mesmos separadores (FpgSeparadores)
 */
// Mapa URL-segment ↔ seriesFilter — usado para sincronizar URL e estado.
export type SeriesKey = "" | "circuit" | "santo" | "clubes" | "jovens";
export const URL_TO_FILTER: Record<string, SeriesKey> = {
  jovens:  "jovens",
  clubes:  "clubes",
  sto:     "santo",
  santo:   "santo",    // alias
  pja:     "circuit",
  circuit: "circuit",  // alias
};

// Vistas da /FPG. Na barra: Torneios · Inscrições abertas · Classificações. Os rankings
// PJA e Sub-12 saíram da barra a 23/11/2026 (pedido da Mariana); os URLs continuam a abrir.
export type FpgNavMode = "torneios" | "inscricoes-abertas" | "ranking-pja" | "ranking-sub12" | "classificacoes";
// Mapa URL-segment ↔ navMode.
// ⚠ As chaves têm de ser lowercase porque `urlSeg = params.filter.toLowerCase()`.
// Para preservar leitura natural na URL ("rankingPJA"), usamos redirect no lookup.
export const URL_TO_NAV: Record<string, FpgNavMode> = {
  inscricoesabertas: "inscricoes-abertas",
  rankingpja:     "ranking-pja",
  rankingsub12:   "ranking-sub12",
  classificacoes: "classificacoes",
};
// URLs geradas — mantemos o case "camelCase" para leitura, mas o comparison
// com urlSeg é sempre lowercase.
export const NAV_TO_URL: Record<FpgNavMode, string> = {
  "torneios":       "",
  "inscricoes-abertas": "inscricoesAbertas",
  "ranking-pja":    "rankingPJA",
  "ranking-sub12":  "rankingSub12",
  "classificacoes": "classificacoes",
};
export const FILTER_TO_URL: Record<SeriesKey, string> = {
  "":        "",
  jovens:    "jovens",
  clubes:    "clubes",
  santo:     "sto",
  circuit:   "pja",
};
// Atalhos que abrem directamente JOVENS com o painel de inscrições (case-insensitive)
export const INSCRITOS_SHORTCUTS = new Set(["inscritoscn", "inscritos"]);

/** Links antigos de Clubes: `/FPG/clubes?ct={ccode}-{tcode}` (a selecção vivia
 *  num parâmetro) → `/FPG/torneio/{ccode}-{tcode}`, como os outros torneios.
 *  Fica o resto da query; a aba (`tab`) mantém-se, menos a antiga «individual»
 *  (hoje são as abas normais de resultados). Saem também `year` e `manuel`, os
 *  filtros exteriores que só serviam a lista antiga. Sem `ct` (ou fora de
 *  /FPG/clubes) → null. */
export function clubesCtRedirect(urlSeg: string, search: string): string | null {
  if (urlSeg.toLowerCase() !== "clubes") return null;
  const sp = new URLSearchParams(search);
  const ct = (sp.get("ct") || "").trim();
  if (!/^[^-\s]+-[^-\s]+$/.test(ct)) return null;
  sp.delete("ct");
  sp.delete("year");
  sp.delete("manuel");
  if (sp.get("tab") === "individual") sp.delete("tab");
  const q = sp.toString();
  return `/FPG/torneio/${ct}${q ? `?${q}` : ""}`;
}

/** Os separadores de série da barra da /FPG. O «Drive» não é um `SeriesKey`: é a
 *  página /FPG/drive (DrivePage), que mostra a mesma barra (10/12/2026). */
export type SerieDaBarra = SeriesKey | "drive";
export const SERIES_DA_BARRA: { key: SerieDaBarra; label: string }[] = [
  { key: "",        label: "Todos" },
  { key: "jovens",  label: "🏆 Jovens" },
  { key: "clubes",  label: "🏅 Clubes" },
  { key: "santo",   label: "⛳ STO" },
  { key: "circuit", label: "🏆 PJA" },
  { key: "drive",   label: "🏁 Drive" },
];
/** O endereço de um separador de série. */
export function urlDaSerie(key: SerieDaBarra): string {
  if (key === "drive") return "/FPG/drive";
  return FILTER_TO_URL[key] ? `/FPG/${FILTER_TO_URL[key]}` : "/FPG";
}
