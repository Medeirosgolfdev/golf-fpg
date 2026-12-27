/**
 * src/utils/teeRegulation.ts
 * ═══════════════════════════════════════════════════════════════════════
 * Regras de "área de partida" (tee de saída) por torneio.
 *
 * Alguns torneios definem o tee no regulamento em função do ESCALÃO + SEXO
 * do jogador — e essa regra difere da tabela FPG genérica. Como esses
 * torneios costumam ser multi-escalão (Sub10→Sub25 na mesma prova), o tee
 * TEM de ser calculado POR JOGADOR (do escalão dele à data + sexo), não do
 * escalão global do torneio.
 *
 * Uma `TeeRule` mapeia (nº do escalão, sexo) → nome da cor do tee
 * ("Brancas", "Amarelas", "Roxas", …). O nome é depois resolvido para uma
 * cor real por `getTeeHex`/`TeeDot` (ver shared/tee-colors.json).
 *
 * O `AdmissionsTab` usa a regra quando o TournamentDetail lha passa
 * (resolvida por ccode/tcode em `teeRuleFor`). Sem regra, cai no
 * comportamento genérico (`teeNameFor`, definido neste módulo).
 * ═══════════════════════════════════════════════════════════════════════
 */

import { norm } from "./format";
import { serieDriveDoNome } from "../constants/drivePoints";

export type TeeSex = "M" | "F";

/** (nº do escalão — 10/12/14/16/18/21/24…, ou null p/ absoluto; sexo) → cor do tee. */
export type TeeRule = (subNum: number | null, sex?: TeeSex) => string | undefined;

/** Tee genérico da FPG por escalão+sexo (fallback quando não há TeeRule própria).
 *  Sub10→Verdes · Sub12→Vermelhas · Sub14 M→Amarelas/F→Vermelhas · Sub16/18 M→Brancas/F→Azuis. */
export function teeNameFor(escalao?: string, sex?: TeeSex): string | undefined {
  if (!escalao) return undefined;
  const n = norm(escalao);
  if (/sub\s*10/.test(n)) return "Verdes";
  if (/sub\s*12/.test(n)) return "Vermelhas";
  if (/sub\s*14/.test(n)) return sex === "F" ? "Vermelhas" : "Amarelas";
  if (/sub\s*16/.test(n) || /sub\s*18/.test(n)) return sex === "F" ? "Azuis" : "Brancas";
  return undefined;
}

/** Extrai o nº do escalão de um label "Sub 14" → 14. "Absoluto"/sem nº → null. */
export function parseSubNumber(escalao?: string | null): number | null {
  if (!escalao) return null;
  const m = /(\d{1,2})/.exec(escalao);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * VIII Miramar Internacional Open U25 (CGM) — regulamento MJO 2026, ponto d):
 *   Sub25/Sub18/Sub16 — Homens → Brancas ; Senhoras → Amarelas
 *   Sub14 — Homens → Amarelas ; Senhoras → Vermelhas
 *   Sub12 — Homens e Senhoras → Vermelhas
 *   Sub10 — Homens e Senhoras → Roxas
 */
export const MIRAMAR_U25_TEE_RULE: TeeRule = (n, sex) => {
  if (n != null && n <= 10) return "Roxas";
  if (n != null && n <= 12) return "Vermelhas";
  if (n != null && n <= 14) return sex === "F" ? "Vermelhas" : "Amarelas";
  // Sub16/18/21/24 (e absoluto ≤25 = null) → Homens Brancas / Senhoras Amarelas
  return sex === "F" ? "Amarelas" : "Brancas";
};

/**
 * 2nd Castro Marim Portuguese International U14 Championship (Quinta do Vale,
 * 3-6/12/2026) — Termos de Competição da FPG, ponto c): «played from the
 * Tee 54 (Boys) and Tee 47 (Girls)», com Course Rating M 70,6 / L 72,4 e
 * Slope M 127 / L 128 (5500 m / 5000 m arredondados). No campo são:
 *   Rapazes (todos os escalões, também os Sub12) → Amarelas (5487 m, CR 70,6, Slope 127)
 *   Raparigas → Vermelhas (4789 m, CR 72,4, Slope 128 — rating de senhoras)
 */
export const CASTRO_MARIM_U14_TEE_RULE: TeeRule = (_n, sex) => (sex === "F" ? "Vermelhas" : "Amarelas");

/**
 * Quinta do Lago Junior Open 2026 (Laranjal, 27-29/12/2026) — Terms of
 * Competition do clube, «Teeing Areas»:
 *   U21 e U16 — Boys Black  ; Girls Gold
 *   U14       — Boys Gold   ; Girls Silver
 *   U12       — Boys Silver ; Girls Green
 * No scoring da FPG os tees do Laranjal chamam-se Pretas, Douradas, Brancas,
 * Laranjas e Verdes: o «Silver» dos Termos é o «Brancas» (nos draws de 2024 e
 * 2025 — 962/10067-10069 e 10078-10080 — as raparigas U14 e os rapazes U12
 * saíram das Brancas, com a mesma escada de tees).
 */
export const QDL_JUNIOR_OPEN_TEE_RULE: TeeRule = (n, sex) => {
  if (n != null && n <= 12) return sex === "F" ? "Verdes" : "Brancas";
  if (n != null && n <= 14) return sex === "F" ? "Brancas" : "Douradas";
  return sex === "F" ? "Douradas" : "Pretas";
};

/**
 * Morgado International Junior Classic 2026 (Portugal Junior Tour, 4-6/12/2026) — os
 * Termos não dizem as marcas; vêm do draw da R1 no GolfBox (Tee Times, 03/12/2026):
 * rapazes U23 das Brancas, rapazes U14 e todas as raparigas (U23 e U14) das Azuis.
 * Mariana, 03/12/2026: «com o draw podes ver que os tees são as brancas e as azuis».
 */
export const MORGADO_PJT_TEE_RULE: TeeRule = (n, sex) =>
  sex === "F" || (n != null && n <= 14) ? "Azuis" : "Brancas";

/**
 * Provas da Global Junior Golf em Portugal 2026/27 (`gjgEmPortugal` em featuredTournaments.ts) —
 * info sheets e páginas da GJG lidos a 30/11/2026 e 09/12/2026: em TODAS, rapazes (também os U14)
 * das Brancas e raparigas das Azuis. No Algarve JI, Spring Junior Games e Juniors International os
 * U14 podem pedir outro tee, mas então não contam para o WAGR — a regra é a das Brancas.
 * Mariana, 09/12/2026: «porque é que puseste o tee das amarelas quando é das brancas?» — sem
 * regra, a coluna TEE caía na tabela da FPG pelo escalão da prova («Sub 14-23» → Amarelas).
 */
export const GJG_PT_TEE_RULE: TeeRule = (_n, sex) => (sex === "F" ? "Azuis" : "Brancas");

/** As provas GJG em Portugal: [ccode, tournamentid da GJG]. O tcode provisório é «9» + tid +
 *  sexo (1 rapazes, 2 raparigas, 0 sem sexo) — registam-se os três, para um separador que
 *  apareça depois (raparigas no Lisboa Junior Games, por ex.) já nascer com a regra. */
const GJG_PT_PROVAS: [string, number][] = [
  ["190", 426], ["000", 427], ["189", 478], ["189", 479], ["177", 436],
  ["177", 437], ["152", 438], ["059", 457], ["029", 459], ["029", 460],
];

/** A regra numa DIVISÃO de um só escalão: o escalão de cada jogador nunca fica abaixo
 *  do da divisão (quem joga acima do escalão sai do tee de cima; sem escalão conhecido,
 *  o da divisão). Na Quinta do Lago a Previsão dava as Brancas do Sub 12 do Manuel nas
 *  abas U14, U16 e U21, e a coluna TEE dava as Pretas a um U12 sem data (02/12/2026). */
export const naDivisao = (regra: TeeRule, escalaoDaDivisao: number): TeeRule =>
  (n, sex) => regra(n == null ? escalaoDaDivisao : Math.max(n, escalaoDaDivisao), sex);

/**
 * Registo de regras por torneio, chaveado por `{ccode}-{tcode}`.
 *
 * O Miramar 2026 já usa os tcodes REAIS descobertos nas Classifications da FPG
 * a 2026-08-19: U25 = 10652, Sub-10 = 10653.
 */
const TEE_RULES_BY_TOURNAMENT: Record<string, TeeRule> = {
  "003-10652": MIRAMAR_U25_TEE_RULE, // U25 (Sub12→Sub25) — tcode real
  "003-10653": MIRAMAR_U25_TEE_RULE, // Sub-10 (competição separada, 9 buracos/dia) → Roxas — tcode real
  // Castro Marim U14 2026 — tcodes PROVISÓRIOS das listas em PDF
  // (featuredTournaments.ts) e o REAL que a FPG abriu no scoring (10946,
  // rapazes e raparigas juntos). Os provisórios saem quando a prova passar
  // toda para o real.
  "000-90872": CASTRO_MARIM_U14_TEE_RULE, // Rapazes
  "000-90873": CASTRO_MARIM_U14_TEE_RULE, // Raparigas
  "000-10946": CASTRO_MARIM_U14_TEE_RULE, // tcode real
  // Morgado International Junior Classic 2026 (PJT) — tcodes PROVISÓRIOS (featuredTournaments.ts)
  "966-96601": MORGADO_PJT_TEE_RULE, // Rapazes (U23 Brancas, U14 Azuis)
  "966-96602": MORGADO_PJT_TEE_RULE, // Raparigas (Azuis)
  // Quinta do Lago Junior Open 2026 — tcodes PROVISÓRIOS da Entry List em PDF
  // (featuredTournaments.ts, com os reais da FPG em `tcodeReal`).
  // Uma divisão por escalão: o tee é sempre o do escalão da divisão ou acima.
  "962-90912": naDivisao(QDL_JUNIOR_OPEN_TEE_RULE, 12), // U12
  "962-90914": naDivisao(QDL_JUNIOR_OPEN_TEE_RULE, 14), // U14
  "962-90916": naDivisao(QDL_JUNIOR_OPEN_TEE_RULE, 16), // U16
  "962-90921": naDivisao(QDL_JUNIOR_OPEN_TEE_RULE, 21), // U21
  // Global Junior Golf em Portugal 2026/27 — tcodes PROVISÓRIOS (featuredTournaments.ts)
  ...Object.fromEntries(
    GJG_PT_PROVAS.flatMap(([cc, tid]) => [0, 1, 2].map((s): [string, TeeRule] => [`${cc}-9${tid}${s}`, GJG_PT_TEE_RULE])),
  ),
};

/**
 * Drive Tour 2027 — Termos de Competição da FPG (competicoes.fpg.pt, «Drive-Tour-_-Termos-de-
 * Competicao_V1.pdf», lidos a 27/12/2026), «Marcas de saída», iguais nos torneios e na Final Regional:
 *   Sub 18 — Rapazes Brancas ; Raparigas Azuis   (o Sub 16 joga no Sub 18)
 *   Sub 14 — Rapazes Amarelas ; Raparigas Vermelhas
 *   Sub 12 e Sub 10 — Vermelhas
 * Mariana, 27/12/2026: «nos torneios do DRIVE não está a mostrar as distancias que cada idade joga».
 */
export const DRIVE_TOUR_2027_TEE_RULE: TeeRule = (n, sex) => {
  if (n != null && n <= 12) return "Vermelhas";
  if (n != null && n <= 14) return sex === "F" ? "Vermelhas" : "Amarelas";
  return sex === "F" ? "Azuis" : "Brancas";
};

/**
 * Drive Challenge 2027 — Termos de Competição da FPG («Termos-de-Competicao-Drive-Challenge-2027_I.pdf»,
 * publicados a 23/11/2026), «Marcas de saída» dos torneios e da Final Regional («sempre que as
 * condições do campo o permitam»):
 *   Sub 18 — Rapazes Amarelas ; Raparigas Vermelhas   (não há Sub 16: joga no Sub 18)
 *   Sub 14 — Rapazes Vermelhas ; Raparigas Verdes
 *   Sub 12 — Verdes
 *   Sub 10 — Roxas
 */
export const DRIVE_CHALLENGE_2027_TEE_RULE: TeeRule = (n, sex) => {
  if (n != null && n <= 10) return "Roxas";
  if (n != null && n <= 12) return "Verdes";
  if (n != null && n <= 14) return sex === "F" ? "Verdes" : "Vermelhas";
  return sex === "F" ? "Vermelhas" : "Amarelas";
};

/** Drive Challenge 2027 — Final Nacional (mesmos Termos, página da Final Nacional):
 *  Sub 18 — Rapazes Brancas ; Raparigas Vermelhas · Sub 14 — Rapazes Amarelas ; Raparigas Vermelhas ·
 *  Sub 12 — Vermelhas · Sub 10 — Roxas. */
export const DRIVE_CHALLENGE_FINAL_2027_TEE_RULE: TeeRule = (n, sex) => {
  if (n != null && n <= 10) return "Roxas";
  if (n != null && n <= 12) return "Vermelhas";
  if (n != null && n <= 14) return sex === "F" ? "Vermelhas" : "Amarelas";
  return sex === "F" ? "Vermelhas" : "Brancas";
};

/** A regra do Drive pelo NOME da prova (a série reconhece-se como em todo o site —
 *  `serieDriveDoNome`) e pela época: os Termos lidos são os de 2027, por isso só valem para
 *  provas de 2027 em diante (as de 2026 ficam na tabela genérica; os cartões dizem o tee jogado).
 *  Divisão de um só escalão no nome («…Madeira-Porto Santo-Sub18») → `naDivisao`. */
export function teeRuleDoDrive(nome?: string | null, data?: string | null): TeeRule | undefined {
  if (!nome || !data || data.slice(0, 4) < "2027") return undefined;
  const serie = serieDriveDoNome(nome);
  if (serie !== "tour" && serie !== "challenge") return undefined;
  const regra = serie === "tour" ? DRIVE_TOUR_2027_TEE_RULE
    : /\bfinal\s+nacional\b/i.test(nome) ? DRIVE_CHALLENGE_FINAL_2027_TEE_RULE
    : DRIVE_CHALLENGE_2027_TEE_RULE;
  const esc = /\bsub\s*-?\s*(\d{1,2})\b/i.exec(nome);
  return esc ? naDivisao(regra, parseInt(esc[1], 10)) : regra;
}

/** Resolve a regra de tees de um torneio (undefined = usar tabela genérica): primeiro a do
 *  próprio torneio (ccode-tcode), depois a do circuito pelo nome (Drive Tour / Drive Challenge). */
export function teeRuleFor(ccode?: string | null, tcode?: string | null, nome?: string | null, data?: string | null): TeeRule | undefined {
  const propria = ccode && tcode ? TEE_RULES_BY_TOURNAMENT[`${ccode}-${tcode}`] : undefined;
  return propria ?? teeRuleDoDrive(nome, data);
}
