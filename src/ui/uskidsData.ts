/**
 * uskidsData.ts — All USKids data constants (consolidated)
 *
 * Merged from:
 *   - uskidsConstants.ts (escalão ordering, keyword arrays, regional championships)
 *   - uskidsTournamentData.ts (tee lookup, tournament links)
 *
 * Functions and React helpers live in uskidsHelpers.ts.
 */

import { compareEscalaoRaw } from "../data/model/escalao";
import { BKC26, HOLIDAY25, type RatingEstimado } from "../data/uskids/ratingsEstimados";
import type { TeeInfo } from "./uskidsTypes";

/* ═══════════════════════════════════════════════════════════════
   ESCALÃO ORDERING
   ═══════════════════════════════════════════════════════════════ */


export const ESCALOES_DESTAQUE_USKIDS = new Set([
  "Boys 9", "Boys 10", "Boys 11", "Boys 12", "Boys 13", "Boys 13-14",
]);

export function sortEscaloes<T extends { nome: string }>(arr: T[]): T[] {
  // Ordem única dos escalões (data/model/escalao): rapazes e depois raparigas, cada um pela idade.
  return [...arr].sort((a, b) => compareEscalaoRaw(a.nome, b.nome, { source: "uskids", sexFirst: true }));
}

/* ═══════════════════════════════════════════════════════════════
   KEYWORD ARRAYS (region / circuit classification)
   ═══════════════════════════════════════════════════════════════ */

export const USA_KEYWORDS = [
  "jekyll", "state invitational", "state championship", "state open",
  "tennessee", "florida", "texas", "california", "georgia", "virginia",
  "wisconsin", "nevada", "arkansas", "ohio", "oklahoma", "missouri",
  "mississippi", "hawaii", "illinois", "north carolina", "northwest",
  "palmer foundation", "van horn cup", "world championship", "world van horn",
  "canadian invitational",
];

export const EURO_KEYWORDS = [
  "european championship", "european van horn", "europe", "marco simone",
  "venice", "rome", "terre dei consoli", "irish open", "paris invitational",
  "nordic", "al hamra",
];

export const NON_USKIDS_KEYWORDS = [
  "greatgolf", "great golf", "quinta do lago", "qdl", "figo",
  "doral", "wjgc", "bjgt", "daily mail",
];

/* ═══════════════════════════════════════════════════════════════
   REGIONAL CHAMPIONSHIPS
   ═══════════════════════════════════════════════════════════════ */

export const REGIONAL_CHAMPIONSHIPS: Record<number, { shortName: string; location: string; urlUSKids?: string; past2026?: boolean }> = {
  20895: { shortName: "Sandestin Championship",   location: "Sandestin, FL",      urlUSKids: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/516801/sandestin-championship-2026", past2026: true },
  21004: { shortName: "Desert Shootout",           location: "Phoenix, AZ",        urlUSKids: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/516958/desert-shootout-2026", past2026: true },
  21133: { shortName: "Jekyll Island Cup",         location: "Jekyll Island, GA",  urlUSKids: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517061/jekyll-island-cup-2026" },
  21620: { shortName: "Texas Open",                location: "Horseshoe Bay, TX",  urlUSKids: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517558/texas-open-2026" },
  22037: { shortName: "Palmer Kids Invitational",   location: "Latrobe, PA",        urlUSKids: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517996/palmer-foundation-kids-invitational-2026" },
};

/* ═══════════════════════════════════════════════════════════════
   TOURNAMENT LINKS
   ═══════════════════════════════════════════════════════════════ */

export const LINKS_EXTRA: Record<number, { label: string; url: string }[]> = {
  // Página do torneio na USKids (20/11/2026, Mariana: «e também o link para a página do uskids»).
  23132: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/find-tournament/519224/spanish-open-2026" }],
  23670: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/519796/holiday-classic-2026" }],
  20175: [
    { label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/find-tournament/516026/rome-classic-2025/registration" },
    { label: "📄 Distâncias", url: "https://drive.google.com/file/d/14rQM4CQuN7d4VqWaYTewcrRAoSzCzrgv/view?usp=sharing" },
  ],
  19418: [
    { label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/find-tournament/515206/venice-open-2025/field" },
    { label: "📄 Distâncias", url: "https://tournaments.uskidsgolf.com/sites/default/files/venice_open_2025_tournament_distances_-_meters.pdf" },
  ],
  18438: [
    { label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/past-results?date%5Bvalue%5D%5Byear%5D=2025&tournament_id=514135" },
    { label: "📄 Distâncias", url: "https://drive.google.com/file/d/1AgicV6PnrYYc8AbA5CFPmttJOICzZVZm/view" },
  ],
  21080: [
    { label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/find-tournament/516989/marco-simone-invitational-2026" },
    { label: "📄 Distâncias", url: "https://drive.google.com/file/d/1AgicV6PnrYYc8AbA5CFPmttJOICzZVZm/view" },
    { label: "🏌️ Campo", url: "https://tournaments.uskidsgolf.com/node/514018" },
  ],
  21131: [
    { label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/international/find-tournament/517047/european-championship-2026" },
    { label: "ℹ️ Info jogadores ↗", url: "https://tournaments.uskidsgolf.com/player_info_hub_euc2026" },
  ],
  21239: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517160/2026-mississippi-state-invitational" }],
  21471: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517475/2026-hawaii-state-invitational" }],
  21133: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517061/jekyll-island-cup-2026" }],
  21620: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517558/texas-open-2026" }],
  22037: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/regional/find-tournament/517996/palmer-foundation-kids-invitational-2026" }],
  21610: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/world/find-tournament/517536/world-championship-2026" }],
  21628: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517562/2026-tennessee-spring-state-invitational" }],
  21629: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517563/2026-wisconsin-state-invitational" }],
  21631: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517628/2026-nevada-state-invitational" }],
  21650: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517647/2026-northwest-state-invitational" }],
  21722: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517714/2026-arkansas-state-invitational" }],
  21845: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517776/2026-florida-spring-state-invitational" }],
  21846: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517777/2026-northern-california-state-invitational" }],
  21847: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517778/2026-arizona-state-invitational" }],
  21848: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/517786/2026-north-carolina-state-invitational" }],
  22059: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518025/2026-illinois-state-invitational" }],
  22062: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518037/2026-georgia-state-invitational" }],
  22080: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518039/2026-oklahoma-state-invitational" }],
  22088: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518045/2026-ohio-state-invitational" }],
  22090: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518043/2026-missouri-state-invitational" }],
  22099: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518057/2026-texas-spring-state-invitational" }],
  22121: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518093/2026-washington-state-invitational" }],
  22122: [{ label: "USKids ↗", url: "https://tournaments.uskidsgolf.com/tournaments/state/find-tournament/518092/2026-virginia-state-invitational" }],
};

/* ═══════════════════════════════════════════════════════════════
   TEE LOOKUP (par + metres per flight per tournament)
   ═══════════════════════════════════════════════════════════════ */

// ── Paris Val d'Europe — par + metros por tee (RED/BLUE, par 72) ──
// Espelham os tees de extraCourses.ts (golfParisValDEurope). Reutilizados
// pelos dois Paris Invitational (2025 t=18975, 2026 t=21795) — setup idêntico.
const PARIS_PAR = [5,3,5,4,3,5,4,3,4, 4,4,4,3,5,3,4,4,5];
const PARIS_M_NOIRS  = [461,159,442,331,126,473,341,179,329, 326,283,393,198,542,151,294,373,475]; // Boys 13-18
const PARIS_M_BLEUS  = [408,124,387,282, 84,399,296,123,282, 287,242,351,155,485,118,258,326,422]; // Boys 12 / Girls 13-18
const PARIS_M_BOYS11 = [383,102,367,263, 84,374,253,105,249, 267,224,329,134,466,101,233,306,406]; // Boys 10-11
const PARIS_M_BOYS9  = [337, 90,328,236, 90,311,207,100,218, 226,196,264,117,350,101,216,277,320]; // Boys 9

// CR/Slope OFICIAIS do PDF USKids "SSS & SLOPE" — Golf Val d'Europe (Paris
// Invitational 2026; distâncias e setup idênticos aos de 2025):
//   Boys 13-18 → 72 / 131 (Noirs) · Boys 12 → 67.8 / 119 (Bleus)
//   Boys 10-11 → 66 / 115 (tee USKids Boys 11/10) · Girls 13-18 → 72.8 / 132 (Bleus F)
// Boys 9 e escalões menores não têm SSS publicado (SD fica "—").
const parisTees: Record<number, TeeInfo> = {
  2111: { campo: "Golf Paris Val d'Europe", tee: "Boys 15-18", par: PARIS_PAR, metros: PARIS_M_NOIRS,  cr: 72.0, slope: 131 },
  2106: { campo: "Golf Paris Val d'Europe", tee: "Boys 13-14", par: PARIS_PAR, metros: PARIS_M_NOIRS,  cr: 72.0, slope: 131 },
  2105: { campo: "Golf Paris Val d'Europe", tee: "Boys 12",    par: PARIS_PAR, metros: PARIS_M_BLEUS,  cr: 67.8, slope: 119 },
  2104: { campo: "Golf Paris Val d'Europe", tee: "Boys 11",    par: PARIS_PAR, metros: PARIS_M_BOYS11, cr: 66.0, slope: 115 },
  2103: { campo: "Golf Paris Val d'Europe", tee: "Boys 10",    par: PARIS_PAR, metros: PARIS_M_BOYS11, cr: 66.0, slope: 115 },
  2102: { campo: "Golf Paris Val d'Europe", tee: "Boys 9",     par: PARIS_PAR, metros: PARIS_M_BOYS9 },
};

// The Vale (British Kids Championship 2026, t=22885) — CR/Slope ESTIMADOS a partir
// dos tees oficiais do clube (src/data/uskids/ratingsEstimados.ts). Par e jardas
// vêm dos results. Boys 7 e 8 (9 buracos) sem rating → SD «—».
const est = (campo: string, tee: string, r: RatingEstimado): TeeInfo =>
  ({ campo, tee, par: [], metros: [], cr: r.cr, slope: r.slope, ratingNota: r.nota });
const VALE_WN = "The Vale Resort - Wales National Course";
const VALE_LAKE = "The Vale Resort - Lake Course";
const bkc26Tees: Record<number, TeeInfo> = {
  2111: est(VALE_WN, "Boys 15-18", BKC26.wnBoys1518),
  2106: est(VALE_WN, "Boys 13-14", BKC26.wnBoys1314),
  2105: est(VALE_WN, "Boys 12", BKC26.wnBoys12),
  2104: est(VALE_WN, "Boys 11 / 10", BKC26.wnBoys1011),
  2103: est(VALE_WN, "Boys 11 / 10", BKC26.wnBoys1011),
  2102: est(VALE_LAKE, "Boys 9", BKC26.lakeBoys9),
  2112: est(VALE_LAKE, "Girls 15-18", BKC26.lakeGirls1518),
  2121: est(VALE_LAKE, "Girls 13-14", BKC26.lakeGirls1314),
  2120: est(VALE_LAKE, "Girls 11-12", BKC26.lakeGirls1112),
  2119: est(VALE_LAKE, "Girls 11-12", BKC26.lakeGirls1112),
};

// Holiday Classic 2025 – PGA National (t=20878) — CR/Slope ESTIMADOS a partir dos
// tees da USGA (ratingsEstimados.ts, HOLIDAY25). Chaves = age_group dos results
// deste torneio (só traz Boys 9–12).
const PGA_FAZIO = "PGA National Golf Club - Fazio";
const PGA_MATCH = "PGA National Golf Club - Match";
const holiday25Tees: Record<number, TeeInfo> = {
  7: est(PGA_FAZIO, "Boys 12 (Tee 6)", HOLIDAY25.fazioBoys12),
  6: est(PGA_FAZIO, "Boys 11 (Tee 5)", HOLIDAY25.fazioBoys11),
  5: est(PGA_MATCH, "Boys 10 (Tee 4)", HOLIDAY25.matchBoys10),
  4: est(PGA_MATCH, "Boys 9 (Tee 3)", HOLIDAY25.matchBoys9),
};
// Holiday Classic 2026 (t=23670) — os mesmos tees de 2025 (jardas iguais buraco a buraco,
// conferidas a 21/12/2026), agora com todos os escalões de 18 buracos; os de 9 ficam sem
// rating (SD «—»). Chaves = age_group deste torneio (outra numeração da de 2025).
const PGA_PALMER = "PGA National Golf Club - Palmer";
const holiday26Tees: Record<number, TeeInfo> = {
  7: est(PGA_FAZIO, "Boys 12 (Tee 6)", HOLIDAY25.fazioBoys12),
  6: est(PGA_FAZIO, "Boys 11 (Tee 5)", HOLIDAY25.fazioBoys11),
  5: est(PGA_MATCH, "Boys 10 (Tee 4)", HOLIDAY25.matchBoys10),
  4: est(PGA_MATCH, "Boys 9 (Tee 3)", HOLIDAY25.matchBoys9),
  8: est(PGA_PALMER, "Boys 13-14", HOLIDAY25.palmerBoys1314),
  12: est(PGA_MATCH, "Girls 10", HOLIDAY25.matchGirls10),
  13: est(PGA_MATCH, "Girls 11", HOLIDAY25.matchGirls11),
  14: est(PGA_PALMER, "Girls 12", HOLIDAY25.palmerGirls12),
  15: est(PGA_PALMER, "Girls 13-14", HOLIDAY25.palmerGirls1314),
};

export const TEES_LOOKUP: Record<number, Record<number, TeeInfo>> = {
  // ── Holiday Classic 2025 – PGA National (ESTIMADOS) ──
  20878: holiday25Tees,
  // ── Holiday Classic 2026 – PGA National (ESTIMADOS) ──
  23670: holiday26Tees,
  // ── British Kids Championship 2026 – The Vale (ESTIMADOS) ──
  22885: bkc26Tees,
  // ── Paris Invitational 2026 & 2025 – Golf Paris Val d'Europe (RED/BLUE) ──
  21795: parisTees,
  18975: parisTees,
  // ── Rome Classic 2025 – Terre Dei Consoli (Championship Course) ───
  // CR/Slope OFICIAIS do PDF USKids "COURSE RATING AND S.R." (rome_classic_2025).
  20175: {
    2105: { campo: "Terre Dei Consoli Golf Club", tee: "Championship Course", par: [4,5,3,4,4,4,4,5,3, 4,5,4,3,4,4,3,5,4], metros: [255,442,125,298,293,315,327,380,106, 263,390,239,110,284,301,134,380,333], cr: 67.1, slope: 115 },
    2104: { campo: "Terre Dei Consoli Golf Club", tee: "Championship Course", par: [4,5,3,4,4,4,4,5,3, 4,5,4,3,4,4,3,5,4], metros: [193,390,119,266,254,282,270,350,94, 263,350,229,110,284,224,134,350,260], cr: 64.4, slope: 107 },
    2103: { campo: "Terre Dei Consoli Golf Club", tee: "Championship Course", par: [4,5,3,4,4,4,4,5,3, 4,5,4,3,4,4,3,5,4], metros: [193,390,119,266,254,282,270,350,94, 263,350,229,110,284,224,134,350,260], cr: 64.4, slope: 107 },
    2102: { campo: "Terre Dei Consoli Golf Club", tee: "Championship Course", par: [4,5,3,4,4,4,4,5,3, 4,5,4,3,4,4,3,5,4], metros: [193,350,119,200,254,247,236,330,90, 200,330,229,91,249,224,114,330,260], cr: 62.5, slope: 105 },
  },
  // ── Venice Open 2026 – mesmo venue/tees Longleaf de 2025 ─────────
  // Par/metros REAIS dos results 2026 (signupanytime). CR/Slope OFICIAIS do
  // PDF USKids "COURSE RATING & SLOPE 2026" (public/data/venice_open_2026_
  // course_rating_slope.pdf). Novidade 2026: TODOS os 9-12 jogam o White/Red
  // (em 2025 o B10 jogava Red/Green e o B9 Green/White); o B10 usa o tee do
  // B11 (mesmo rating 64.8/111). 9H Galzignano sem SSS → fora do lookup (SD "—").
  22243: {
    2105: { campo: "Golf Club Della Montecchia - White/Red", tee: "White+Red (Tee 5)", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [401,144,300,310,280,330,128,290,390, 304,150,410,280,283,310,310,144,410], cr: 67.6, slope: 118 },
    2104: { campo: "Golf Club Della Montecchia - White/Red", tee: "White+Red (Tee 4)", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [389,144,262,266,280,289,128,290,350, 255,122,330,230,265,283,290,115,325], cr: 64.8, slope: 111 },
    2103: { campo: "Golf Club Della Montecchia - White/Red", tee: "White+Red (Tee 4)", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [389,144,262,266,280,289,128,290,350, 255,122,330,230,265,283,290,115,325], cr: 64.8, slope: 111 },
    2102: { campo: "Golf Club Della Montecchia - White/Red", tee: "Boys 9", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [300,110,225,230,210,230,95,215,290, 210,115,294,204,235,252,258,85,289], cr: 61.0, slope: 103 },
    2111: { campo: "Golf Club Frassanelle", tee: "Boys 15-18", par: [4,5,4,4,3,5,4,3,4, 5,3,4,4,4,3,4,4,5], metros: [320,490,298,350,160,470,325,169,283, 479,150,255,385,357,146,310,326,479], cr: 70.7, slope: 129 },
    2114: { campo: "Golf Club Frassanelle", tee: "Boys 13", par: [4,5,4,4,3,5,4,3,4, 5,3,4,4,4,3,4,4,5], metros: [320,490,298,350,160,470,325,169,283, 479,150,255,385,357,146,310,326,479], cr: 70.7, slope: 129 },
    2115: { campo: "Golf Club Frassanelle", tee: "Boys 14", par: [4,5,4,4,3,5,4,3,4, 5,3,4,4,4,3,4,4,5], metros: [320,490,298,350,160,470,325,169,283, 479,150,255,385,357,146,310,326,479], cr: 70.7, slope: 129 },
    2112: { campo: "Golf Club Frassanelle", tee: "Girls 15-18", par: [4,5,4,4,3,5,4,3,4, 5,3,4,4,4,3,4,4,5], metros: [287,399,269,302,146,410,300,133,250, 427,126,234,333,315,105,257,277,395], cr: 71.7, slope: 126 },
    2121: { campo: "Golf Club Frassanelle", tee: "Girls 13-14", par: [4,5,4,4,3,5,4,3,4, 5,3,4,4,4,3,4,4,5], metros: [287,399,269,302,146,410,300,133,250, 427,126,234,333,315,105,257,277,395], cr: 71.7, slope: 126 },
    2118: { campo: "Golf Club Della Montecchia - White/Red", tee: "Girls 10", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [300,110,225,230,210,230,95,215,290, 210,115,294,204,235,252,258,85,289], cr: 65.1, slope: 105 },
    2119: { campo: "Golf Club Della Montecchia - White/Red", tee: "Girls 11", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [389,144,262,266,280,289,128,290,350, 255,122,330,230,265,283,290,115,325], cr: 69.8, slope: 115 },
    2120: { campo: "Golf Club Della Montecchia - White/Red", tee: "Girls 12", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [389,144,262,266,280,289,128,290,350, 255,122,330,230,265,283,290,115,325], cr: 69.8, slope: 115 },
  },
  // ── Venice Open 2025 – Golf Della Montecchia (Boys/Girls 9-12) + Frassanelle (13-18) ─
  // CR/Slope OFICIAIS do PDF USKids "COURSE RATING & SLOPE" (venice_open_2025_
  // course_rating_slope.pdf). 9H (Boys 8/7&U, Girls 9/8&U) sem SSS → SD "—".
  19418: {
    // Frassanelle Golf — escalões 13-18 (par/metros vêm dos results)
    2114: { campo: "Frassanelle Golf", tee: "Boys 13",     par: [], metros: [], cr: 70.7, slope: 129 },
    2115: { campo: "Frassanelle Golf", tee: "Boys 14",     par: [], metros: [], cr: 70.7, slope: 129 },
    2111: { campo: "Frassanelle Golf", tee: "Boys 15-18",  par: [], metros: [], cr: 70.7, slope: 129 },
    2121: { campo: "Frassanelle Golf", tee: "Girls 13-14", par: [], metros: [], cr: 71.7, slope: 126 },
    2112: { campo: "Frassanelle Golf", tee: "Girls 15-18", par: [], metros: [], cr: 71.7, slope: 126 },
    // Golf Della Montecchia — escalões 9-12
    2105: { campo: "Golf Della Montecchia", tee: "White+Red", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [401,145,300,310,280,330,128,290,390, 305,150,410,280,283,310,310,145,410], cr: 67.6, slope: 118 },
    2104: { campo: "Golf Della Montecchia", tee: "White+Red", par: [5,3,4,4,4,4,3,4,5, 4,3,5,4,4,4,4,3,5], metros: [389,145,262,266,280,289,128,290,350, 255,122,330,230,265,284,290,115,325], cr: 64.8, slope: 111 },
    2103: { campo: "Golf Della Montecchia", tee: "Red+Green", par: [4,3,5,4,4,4,4,3,5, 4,5,4,3,4,3,4,5,4], metros: [255,122,330,230,265,284,290,115,325, 263,350,287,120,250,103,244,340,250], cr: 63.3, slope: 106 },
    2102: { campo: "Golf Della Montecchia", tee: "Green+White", par: [4,5,4,3,4,3,4,5,4, 5,3,4,4,4,4,3,4,5], metros: [220,300,240,100,210,90,210,300,230, 300,110,225,230,210,230,95,215,290], cr: 60.5, slope: 100 },
    2120: { campo: "Golf Della Montecchia", tee: "Girls 12", par: [], metros: [], cr: 68.0, slope: 111 },
    2119: { campo: "Golf Della Montecchia", tee: "Girls 11", par: [], metros: [], cr: 68.0, slope: 112 },
    2118: { campo: "Golf Della Montecchia", tee: "Girls 10", par: [], metros: [], cr: 64.5, slope: 104 },
  },
  // ── El Prat (9H) ─────────────────────────────────────
  15573: {
    2102: { campo: "Real Club de Golf El Prat", tee: "Boys 9", par: [4,3,4,5,4,3,4,4,5], metros: [] },
  },
  // ── Spanish Open 2026 – The San Roque Club (Old Course) ──
  // Boys 12 = tee 5 (as Rojas da RFEG com os par 3 do 7 e do 12 mais compridos):
  // 4916 m, par 72, CR/Slope OFICIAIS 66.4/120 e metros por buraco do PDF USKids
  // (Golfe\Arquivo_GOLF\2026\2026-11-20_USKids_Spanish_Open_2026_Yardages_Metros.pdf).
  23132: {
    2105: { campo: "The San Roque Club - Old Course", tee: "Boys 12 (Tee 5)", par: [5,4,4,4,3,4,3,5,4, 4,4,3,4,5,4,3,5,4], metros: [403,326,271,287,110,262,125,389,309, 287,306,116,272,407,284,102,356,304], cr: 66.4, slope: 120 },
  },
  // ── Marco Simone 2025 ────────────────────────────────
  18438: {
    // CR/Slope OFICIAIS do PDF «US Kids 2025 Boys 9-11 & Girls 10-14»
    // (ReportTabellaEgaWHS_us_kids.pdf, já na base de campos — extraCourses.ts):
    // Gialli 65.5/114 = tee Boys 11/10 · Verdi 63.1/108 = Boys 9. Distâncias
    // iguais em 2025 e 2026. Boys 12 sem rating publicado (SD fica «—»).
    2105: { campo: "Marco Simone Golf & Country Club", tee: "Boys 12", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,349,302,113,266,258,152,375,382, 307,247,381,103,310,292,255,151,442] },
    2104: { campo: "Marco Simone Golf & Country Club", tee: "Boys 11", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,299,272,103,227,231,132,338,352, 267,219,356,91,270,237,225,133,404], cr: 65.5, slope: 114 },
    2103: { campo: "Marco Simone Golf & Country Club", tee: "Boys 10", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,299,272,103,227,231,132,338,352, 267,219,356,91,270,237,225,133,404], cr: 65.5, slope: 114 },
    2102: { campo: "Marco Simone Golf & Country Club", tee: "Boys 9",  par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [240,262,238,103,200,201,127,298,308, 234,219,291,91,236,225,190,133,354], cr: 63.1, slope: 108 },
  },
  // ── Marco Simone 2026 ────────────────────────────────
  21080: {
    // CR/Slope OFICIAIS do PDF «US Kids 2025 Boys 9-11 & Girls 10-14»
    // (ReportTabellaEgaWHS_us_kids.pdf, já na base de campos — extraCourses.ts):
    // Gialli 65.5/114 = tee Boys 11/10 · Verdi 63.1/108 = Boys 9. Distâncias
    // iguais em 2025 e 2026. Boys 12 sem rating publicado (SD fica «—»).
    2105: { campo: "Marco Simone Golf & Country Club", tee: "Boys 12", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,349,302,113,266,258,152,375,382, 307,247,381,103,310,292,255,151,442] },
    2104: { campo: "Marco Simone Golf & Country Club", tee: "Boys 11", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,299,272,103,227,231,132,338,352, 267,219,356,91,270,237,225,133,404], cr: 65.5, slope: 114 },
    2103: { campo: "Marco Simone Golf & Country Club", tee: "Boys 10", par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [274,299,272,103,227,231,132,338,352, 267,219,356,91,270,237,225,133,404], cr: 65.5, slope: 114 },
    2102: { campo: "Marco Simone Golf & Country Club", tee: "Boys 9",  par: [4,4,4,3,4,4,3,5,5, 4,4,5,3,4,4,4,3,5], metros: [240,262,238,103,200,201,127,298,308, 234,219,291,91,236,225,190,133,354], cr: 63.1, slope: 108 },
  },
  // ── European Championship 2026 — Multi-campo (East Lothian, Escócia) ─
  // CR/Slope OFICIAIS do PDF USKids EUC (course_rating_and_slope_-_euc_2025.pdf
  // + tabela enviada pela organização para EUC 2026; valores idênticos).
  // age_group → escalão (via uskids-field.json):
  //   2104=Boys 11, 2105=Boys 12, 2114=Boys 13, 2115=Boys 14, 2111=Boys 15-18,
  //   2120=Girls 12, 2121=Girls 13-14, 2112=Girls 15-18.
  //
  // SEM CR/Slope publicados (UI mostra "—"):
  //   2101=Boys 8, 2102=Boys 9, 2103=Boys 10, 2113=Boys 7 & Under,
  //   2116=Girls 8 & Under, 2117=Girls 9, 2118=Girls 10, 2119=Girls 11.
  // Para esses escalões, par/metros são lidos do uskids-results.json em runtime.
  21131: {
    // Boys 11 @ Craigielaw Golf Club, Tee 4 — par 72, 5218y / 4771m
    2104: {
      campo: "Craigielaw Golf Club",
      tee: "Boys 11",
      par: [4,5,3,5,5,3,4,3,4, 3,5,5,4,4,4,4,3,4],
      metros: [247,401,123,397,359,112,249,115,270, 122,416,338,304,322,251,301,124,320],
      cr: 66.9,
      slope: 118,
    },
    // Boys 12 @ Glen Golf Club, Tee 5 (=Red tee) — par 72, 5773y / 5280m
    2105: {
      campo: "Glen Golf Club",
      tee: "Boys 12",
      par: [4,4,4,3,4,5,4,5,3, 4,4,5,3,4,5,3,4,4],
      metros: [299,314,305,148,324,427,329,347,180, 311,292,395,117,294,365,164,342,327],
      cr: 68.3,
      slope: 119,
    },
    // Boys 13 @ Royal Musselburgh Golf Club — par/metros vão chegar nos resultados
    2114: {
      campo: "Royal Musselburgh Golf Club",
      tee: "Boys 13",
      par: [],
      metros: [],
      cr: 68.8,
      slope: 123,
    },
    // Boys 14 @ Glen Golf Club (mesmo campo que Boys 12, tee diferente)
    2115: {
      campo: "Glen Golf Club",
      tee: "Boys 14",
      par: [],
      metros: [],
      cr: 70.6,
      slope: 124,
    },
    // Boys 15-18 @ Musselburgh Golf Club
    2111: {
      campo: "Musselburgh Golf Club",
      tee: "Boys 15-18",
      par: [],
      metros: [],
      cr: 72.4,
      slope: 131,
    },
    // Girls 12 @ Glen Golf Club
    2120: {
      campo: "Glen Golf Club",
      tee: "Girls 12",
      par: [],
      metros: [],
      cr: 66.6,
      slope: 110,
    },
    // Girls 13-14 @ Musselburgh Golf Club
    2121: {
      campo: "Musselburgh Golf Club",
      tee: "Girls 13-14",
      par: [],
      metros: [],
      cr: 69.5,
      slope: 119,
    },
    // Girls 15-18 @ Royal Musselburgh Golf Club
    2112: {
      campo: "Royal Musselburgh Golf Club",
      tee: "Girls 15-18",
      par: [],
      metros: [],
      cr: 72.8,
      slope: 128,
    },
  },
};
