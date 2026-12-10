/* ═══════════════════════════════════════════════════════
   DRIVE TOUR / DRIVE CHALLENGE — Tabelas de pontos do ranking e nomes das séries
   ─────────────────────────────────────────────────────────
   FONTE ÚNICA DE VERDADE (espelho Node: scripts/lib/drive-points.cjs —
   manter sincronizado).

   ⚠ Descoberta 2026-07-10 (comparação empírica com o RankingsClassifLST
   oficial, todas as zonas/escalões, via scripts/verify-drive-rankings.js):
   as séries têm tabelas DIFERENTES no 8º lugar —
     · TOUR:      8º = 38 (12 amostras oficiais) e 20º = 18
     · CHALLENGE: 8º = 35 (112 amostras oficiais)
   ⚠ 2026-09-10: as FINAIS do Challenge usam a tabela do TOUR (8º = 38), não a
   do Challenge — 16/16 oitavos lugares nas Finais oficiais valem 57 = 38×1.5,
   enquanto a fase regular do Challenge dá 35 em 137/137. Apanhado pelo
   drive-ranking-vs-oficial.test.js na Final do Norte Sub 12 (4 Set 2026).
   ═══════════════════════════════════════════════════════ */

const BASE: Record<number, number> = {
  1: 250, 2: 165, 3: 94, 4: 75, 5: 64, 6: 53, 7: 45,
  9: 33, 10: 30, 11: 27, 12: 26, 13: 24, 14: 23,
  15: 22, 16: 21, 17: 20, 18: 19, 19: 18,
  20: 18,  // observado nos oficiais em AMBAS as séries (RDTN26 + DC_NOR_*)
};

export const DRIVE_POINTS_TOUR: Record<number, number> = {
  ...BASE, 8: 38,
};

export const DRIVE_POINTS_CHALLENGE: Record<number, number> = {
  ...BASE, 8: 35,
};

/** Tabela das Finais regionais (antes do ×1.5) — igual à do Tour. */
export const DRIVE_POINTS_FINAL: Record<number, number> = {
  ...BASE, 8: 38,
};

/** Retro-compat: tabela "default" (= Challenge). Preferir drivePoints(pos, series). */
export const DRIVE_POINTS = DRIVE_POINTS_CHALLENGE;

/** Pontos do ranking para uma posição final, conforme a série.
 *  `series`: "final" → tabela das Finais; "tour" | "aquapor" → tabela Tour;
 *  resto → Challenge. Posições fora da tabela → 0. */
export function drivePoints(pos: number | string | null, series?: string | null): number {
  if (pos == null) return 0;
  const n = Number(pos);
  if (isNaN(n) || n <= 0) return 0;
  const table = series === "final" ? DRIVE_POINTS_FINAL
    : (series === "tour" || series === "aquapor") ? DRIVE_POINTS_TOUR
    : DRIVE_POINTS_CHALLENGE;
  return table[n] ?? 0;
}

/* ── Finais ──────────────────────────────────────────────────────────────
   Descoberto 2026-07-19 (código RFDC_26M18G, ranking final Madeira Sub 18):
   o Drive Challenge tem DOIS rankings por zona/escalão —
     · `DC_*`   = FASE REGULAR: melhores 4 provas, as Finais NÃO entram
     · `RFDC_*` = RANKING FINAL: total da fase regular + a Final a ×1.5
   Verificado: 1º 250→375 · 2º 165→248 (247,5) · 3º 94→141 · 4º 75→113 (112,5)
   · 8º 38→57 (tabela das Finais, ver cabeçalho).
   Arredondamento a meio para cima (Math.round). ────────────────────────── */
export const FINAL_WEIGHT = 1.5;

/** A prova é uma Final (regional ou nacional)? */
export function isFinalEvent(name: string | null | undefined): boolean {
  return /\bfinal\b/i.test(String(name || ""));
}

/** Final NACIONAL — não entra nos rankings regionais (nem na fase regular,
 *  nem no ranking final da zona). */
export function isNacionalFinal(name: string | null | undefined): boolean {
  return isFinalEvent(name) && /nacional/i.test(String(name || ""));
}

/** Pontos de uma Final: tabela das Finais × 1.5, arredondado.
 *  O `series` é ignorado (mantido por compatibilidade de assinatura). */
export function finalPoints(pos: number | string | null, _series?: string | null): number {
  return Math.round(drivePoints(pos, "final") * FINAL_WEIGHT);
}

/** Quantas provas contam para o ranking (as melhores). Medido no oficial:
 *  o Gonçalo Gouveia tinha 6 provas e o total = as 4 melhores. */
export const RANKING_BEST_N = 4;

/** Gross sentinela da FPG (999, 1044, 1080…) = "sem cartão": não pontua. */
export function hasCard(gross: number | null | undefined): boolean {
  return typeof gross === "number" && gross > 0 && gross < 900;
}

export interface FieldEntry {
  fed: string;
  pos: number | string | null;
  gross: number | null;
  sex?: string | null;
}

/** Lugar e pontos de cada jogador numa prova AQUAPOR: o ranking oficial
 *  (RCAH/RCAS) classifica DENTRO do sexo, por gross, e os empatados partilham
 *  o lugar e os pontos. Sem sexo conhecido fica num grupo à parte. */
export function aquaporPlaces(field: FieldEntry[]): Map<string, { pos: number; pts: number }> {
  const out = new Map<string, { pos: number; pts: number }>();
  const scored = field.filter(p => p.fed && hasCard(p.gross));
  for (const sex of ["M", "F", ""]) {
    const grupo = scored.filter(p => (p.sex || "") === sex);
    if (!grupo.length) continue;
    const ord = [...grupo].sort((a, b) => (a.gross as number) - (b.gross as number));
    let i = 0;
    while (i < ord.length) {
      let j = i + 1;
      while (j < ord.length && ord[j].gross === ord[i].gross) j++;
      const pts = sharedPoints(i + 1, j - i, "aquapor");
      for (let k = i; k < j; k++) out.set(ord[k].fed, { pos: i + 1, pts });
      i = j;
    }
  }
  return out;
}

/** Pontos de UM torneio, por federado — com as regras oficiais de empate.
 *  · Aquapor: classifica DENTRO do sexo e empates partilham lugar/pontos.
 *  · Challenge/Tour: usa a posição já desempatada por countback no scrape;
 *    se ainda assim duas partilharem lugar, dividem os pontos.
 *  · Numa Final (`tournName`) usa a tabela das Finais — sem o nome o 8º
 *    lugar de uma Final sai com 35 em vez de 38. */
export function tournamentPoints(
  field: FieldEntry[],
  series?: string | null,
  tournName?: string | null,
): Map<string, number> {
  const out = new Map<string, number>();
  const scored = field.filter(p => p.fed && hasCard(p.gross));

  if (series === "aquapor") {
    for (const [fed, x] of aquaporPlaces(field)) out.set(fed, x.pts);
    return out;
  }

  const tabela = isFinalEvent(tournName) ? "final" : series;
  const porPos = new Map<string, FieldEntry[]>();
  for (const p of scored) {
    const k = String(p.pos);
    if (!porPos.has(k)) porPos.set(k, []);
    porPos.get(k)!.push(p);
  }
  for (const [, grupo] of porPos) {
    const pts = sharedPoints(grupo[0].pos, grupo.length, tabela);
    for (const p of grupo) out.set(p.fed, pts);
  }
  return out;
}

export interface RankingResultLike {
  pos: number | string | null;
  pts?: number | null;
  series?: string | null;
  tournName?: string | null;
}

/** Total do ranking COMO A FPG o calcula:
 *  melhores-N da fase regular + as Finais regionais a ×1.5.
 *  A Final NACIONAL não entra em ranking regional nenhum. */
export function rankingTotal(results: RankingResultLike[], bestN: number = RANKING_BEST_N): number {
  const regulares: number[] = [];
  let finais = 0;
  for (const r of results) {
    if (isNacionalFinal(r.tournName)) continue;
    const final = isFinalEvent(r.tournName);
    const base = r.pts ?? drivePoints(r.pos, final ? "final" : r.series);
    if (!base) continue;
    if (final) finais += Math.round(base * FINAL_WEIGHT);
    else regulares.push(base);
  }
  const melhores = regulares.sort((a, b) => b - a).slice(0, bestN).reduce((s, x) => s + x, 0);
  return Math.round((melhores + finais) * 10) / 10;
}

/** Empate não desfeito pelo countback: os `count` jogadores partilham a posição
 *  e recebem a MÉDIA dos pontos dos lugares ocupados (pos..pos+count-1).
 *  Confirmado no oficial: 2 empatados no 14º → (23+22)/2 = 22,5 cada. */
export function sharedPoints(pos: number | string | null, count: number, series?: string | null): number {
  const n = Math.max(1, Number(count) || 1);
  if (n === 1) return drivePoints(pos, series);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += drivePoints(Number(pos) + i, series);
  // O oficial publica com 1 decimal (3 empatados no 12º → (26+24+23)/3 = 24,3).
  return Math.round((sum / n) * 10) / 10;
}

/* ── Nomes das séries (10/12/2026) ─────────────────────────────────────────
   Quem é do Drive e do Circuito Portugal Golf diz-se pelo NOME que a FPG dá à
   prova — um só sítio para o site e para os scrapers (scripts/lib/drive-points.cjs).
   O Circuito Portugal Golf é o antigo «Circuito AQUAPOR» (o nome da FPG até 2026):
   a mesma série, que por dentro continua a chamar-se `aquapor` (ficheiros
   `aquapor-data-*`, a chave da série). */

/** Drive Tour / Drive Challenge — `chall` como PREFIXO: os nomes longos vêm
 *  abreviados pela FPG em pontos arbitrários («Drive Chall Tejo-…», «Drive Challe …»). */
export const DRIVE_NOME_RE = /\bdrive\s+(tour\b|chall)/i;

/** Circuito Portugal Golf (2027–) ou Circuito AQUAPOR (até 2026). */
export const CPG_NOME_RE = /\baquapor\b|\bcircuito\s+portugal\s+golfe?(?![a-z])/i;  // «Golf_Morgado»: o «_» não faz fronteira

/** A série do Drive pelo nome: `aquapor` (Circuito Portugal Golf), `challenge`,
 *  `tour`, ou null quando não é nenhuma. */
export function serieDriveDoNome(nome: string | null | undefined): "tour" | "challenge" | "aquapor" | null {
  const n = String(nome || "");
  if (CPG_NOME_RE.test(n)) return "aquapor";
  if (DRIVE_NOME_RE.test(n)) return /\bchall/i.test(n) ? "challenge" : "tour";
  return null;
}

/** O nome de uma série do Drive numa época (cabeçalhos da lista e títulos da
 *  «Época»): o Circuito Portugal Golf chamava-se «Circuito AQUAPOR» até 2026. */
export function nomeDaSerieDrive(serie: string, ano?: number | string | null): string {
  if (serie === "challenge") return "Drive Challenge";
  if (serie !== "aquapor") return "Drive Tour";
  return ano != null && Number(ano) < 2027 ? "Circuito AQUAPOR" : "Circuito Portugal Golf";
}

/** Qualquer prova das séries da página do Drive (também as Finais e o
 *  «Road To Drive Challenge», que têm «drive» no nome). */
export function ehProvaDoDrive(nome: string | null | undefined): boolean {
  const n = String(nome || "");
  return /\bdrive\b/i.test(n) || CPG_NOME_RE.test(n);
}

/** Quadro do Circuito Portugal Golf: desde 2027 a FPG publica cada torneio em 8
 *  quadros, um por escalão e sexo — «1º Torneio Circuito Portugal Golf_Morgado
 *  Sub14 H», «… + 18 S» (H = masculino, S = senhoras). */
export function quadroDoCircuito(nome: string | null | undefined): { escalao: string; sexo: "M" | "F" } | null {
  const m = String(nome || "").match(/(?:\bsub\s*(\d{1,2})|\+\s*18)\s*([HS])\s*$/i);
  if (!m) return null;
  return { escalao: m[1] ? `Sub ${m[1]}` : "+18", sexo: m[2].toUpperCase() === "S" ? "F" : "M" };
}

/** Em que quadro do Circuito Portugal Golf joga quem é de um escalão (canónico,
 *  «Sub 12», «Sub 21», «Absoluto»…): os mais novos jogam no Sub 14 (Termos de
 *  2027: Sub 14 = nascidos a partir de 2013), os maiores de 18 no «+18».
 *  Sem escalão → null. */
export function quadroDoEscalao(escalao: string | null | undefined): string | null {
  const e = String(escalao || "").trim();
  if (!e) return null;
  const m = /^Sub (\d+)$/.exec(e);
  if (!m) return "+18";
  const n = Number(m[1]);
  return n <= 14 ? "Sub 14" : n <= 16 ? "Sub 16" : n <= 18 ? "Sub 18" : "+18";
}
