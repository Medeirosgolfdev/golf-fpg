/**
 * courseAliases.ts — Normalização de nomes de campo
 *
 * A FPG ocasionalmente publica nomes de campo com sufixos específicos do
 * torneio (ex: "PGA Aroeira No.2 - CNJ FPG" para o Campeonato Nacional Jovens).
 * Sem normalização, esses sufixos fazem com que rondas do mesmo campo apareçam
 * agrupadas separadamente na CamposPage e na sidebar de campos da JogadoresPage.
 *
 * Esta função canoniza o nome para o nome usado em `master-courses.json`,
 * unificando o histórico do campo.
 *
 * Adicionar novos aliases sempre que a FPG inventar uma variante. O matching é
 * por regex — preserva o radical do nome e remove só o sufixo.
 *
 * Exemplos:
 *   "PGA  Aroeira No.2 - CNJ FPG"  → "PGA  Aroeira No.2"
 *   "PGA Aroeira No.2 — CNJ FPG"   → "PGA  Aroeira No.2"  (en-dash variant)
 *   "Quinta do Lago South - CN"    → "Quinta do Lago South"  (hipotético)
 *
 * Usado em:
 *   - FPGPage `loadAllFiles` (normaliza ao carregar pull-torneios*.json)
 *   - KIDSdataLoader `processPullTorneios` (idem)
 *   - Qualquer outro loader que leia dados do scrape FPG
 *   - Scripts Node: `scripts/lib/course-aliases.cjs` e `lib/course-aliases.js`
 *     carregam ESTE ficheiro (o Node ≥ 22.18 corre TypeScript), como o
 *     `scripts/lib/whs.cjs` faz com o whsCalc.ts. Até 2026-10-20 havia 3 cópias
 *     à mão da tabela de aliases, que já tinham divergido.
 *
 * ⚠ Por isso este ficheiro só pode ter sintaxe que o Node sabe apagar (tipos,
 * interfaces, `type`) — nada de `enum`/`namespace` — e NÃO importa outros
 * ficheiros do `src` (`scripts/course-aliases-loader.test.js` parte se falhar).
 */

/**
 * Sufixos comuns que a FPG adiciona ao nome do campo durante torneios e que
 * queremos remover para unificar agrupamento.
 *
 * Cada padrão é tentado sequencialmente. O primeiro que casa é aplicado.
 */
const SUFFIX_PATTERNS: RegExp[] = [
  // " - CNJ FPG", " — CNJ FPG", "- CNJ" (Campeonato Nacional Jovens)
  /\s*[-–—]\s*CNJ(?:\s+FPG)?\s*$/i,
  // " - CN FPG", " - CN" (Campeonato Nacional adulto)
  /\s*[-–—]\s*CN(?:\s+FPG)?\s*$/i,
  // " - CNS FPG", " - CNS" (Campeonato Nacional Seniores)
  /\s*[-–—]\s*CNS(?:\s+FPG)?\s*$/i,
];

/**
 * Mapeamento explícito de nomes alternativos → nome canónico do campo.
 * Match case-insensitive e tolerante a whitespace múltiplo (a key é normalizada
 * para lowercase + colapso de espaços antes do lookup).
 *
 * Adicionar aqui sempre que descobrirmos que dois nomes referem o mesmo
 * percurso físico. Verificado para "Aroeira Challenge" — 292 rondas em 91
 * jogadores entre Jul-2021 e Jan-2025, todas com par/SI/metros idênticos
 * ao "PGA Aroeira No.2" config antiga (rotação +12 aplicada automaticamente
 * por rotateAroeira2RecordIfNeeded).
 */
const COURSE_NAME_ALIASES: Record<string, string> = {
  // Nome FPG histórico até 19-Jan-2025; mesmo percurso físico do No.2 cfg antiga.
  "aroeira challenge": "PGA  Aroeira No.2",
  // Nomes históricos do PGA Aroeira No.1 (par[] = Cfg-NO1). Confirmado em 488
  // jogadores: 350 rondas "Pines Classic" (2021-2024) + 250 rondas "Aroeira I"
  // (2004-2024) com par idêntico ao No.1 actual (41 rondas Nov-2024+).
  "aroeira pines classic": "PGA  Aroeira No.1",
  "aroeira i": "PGA  Aroeira No.1",

  // ── Nomes legados / genéricos de campos PT (2026-06-13) ────────────────
  // Estes nomes apareciam como campos duplicados na CamposPage/Simulador,
  // separados dos combos canónicos do master-courses. Cada destino foi
  // confirmado por par[] idêntico (e, no caso do Pinheiros Altos, pela
  // nomenclatura oficial PT↔EN: Oliveiras=Olives, Pinheiros=Pines, Sobreiros=Corks).

  // Oceânico O'Connor (Amendoeira) → nome actual O'Connor Jnr Course (par exacto).
  "oceânico o'connor": "O'Connor Jnr Course",
  "oceanico o'connor": "O'Connor Jnr Course",

  // Oceânico Faldo → Faldo Course (mesmo campo, Amendoeira). 2026-06-13.
  "oceânico faldo": "Faldo Course",
  "oceanico faldo": "Faldo Course",

  // Morgado do Reguengo Golfe → Morgado Golf (par exacto).
  "morgado do reguengo golfe": "Morgado Golf",

  // Montebelo: nome genérico / "A-B" → combo Caramulo (1-18) (par exacto).
  "montebelo": "Montebelo Caramulo (1-18)",
  "montebelo a-b": "Montebelo Caramulo (1-18)",

  // Vila Sol: nomenclatura antiga sem o sufixo (10-27/19-9/1-18) → combos master.
  "vila sol (challenge / prestige)": "Vila Sol - Challenge / Prestige (10-27)",
  "vila sol (prestige / prime)": "Vila Sol - Prestige / Prime (19-9)",
  "vila sol (prime / challenge)": "Vila Sol - Prime / Challenge (1-18)",
  "vila sol 1 (prime / challenge)": "Vila Sol - Prime / Challenge (1-18)",

  // Pinheiros Altos: nomes PT dos nines → combos master (EN). Par exacto.
  "pinheiros altos": "Pinheiros Altos-Corks/Olives",
  "pinheiros altos-oliveiras/pinheiros": "Pinheiros Altos-Olives/Pines",
  "pinheiros altos-pinheiros/sobreiros": "Pinheiros Altos-Pines/Corks",

  // Penha Longa - Atlântico (combo North+South) → Atlantic Championship (par exacto).
  "penha longa - atlântico": "Penha Longa Atlantic Championship",
  "penha longa - atlantico": "Penha Longa Atlantic Championship",

  // Palmares: nome genérico → combo Lagos-Praia (o mais jogado).
  "palmares golf": "Palmares Golf Lagos - Praia",

  // ── Duplicados pipeline (nome cru da ronda) vs extraCourses (nome curado) ──
  // O nome cru com que a ronda chega (ex: "Golden Palm") é fundido com a
  // entrada rica do extraCourses ("Trump Doral - Golden Palm"). 2026-06-13.
  "golden palm": "Trump Doral - Golden Palm",
  "red tiger": "Trump Doral - Red Tiger",
  "silver fox": "Trump Doral - Silver Fox",
  // San Roque (Cádis), 18/11/2026: o «San Roque Golf Resort» dos cartões de 2024
  // (Triple A European Masters) é o New Course — metros e SI iguais aos das
  // Blancas, só o par do cartão vinha desalinhado. O Old é o do The San Roque Club.
  "san roque golf resort": "San Roque - New Course",
  "san roque golf & resort": "San Roque - New Course",
  "the san roque club": "San Roque - Old Course",
  "the san roque club - old course": "San Roque - Old Course",
  // Campos com nome novo, provados pelos metros iguais buraco a buraco em todos
  // os tees e pelas datas seguidas das voltas (18/11/2026):
  // Paço do Lumiar (voltas até 01/2025) = THE ONE Hills Lisbon City Golf (desde 04/2025);
  // Palmela Village Golf (2015) = Arrábida Resort & Golf Academy (Brancas 3596 m).
  "paço do lumiar": "THE ONE Hills Lisbon City Golf",
  "palmela village golf": "Arrábida Resort & Golf Academy",
  "blue monster": "Trump Doral - Blue Monster",
  // Le Touquet: o clube chama-se «Golf du Touquet»; os dois percursos com o mesmo
  // nome de clube (18/11/2026 — antes «Le Touquet Golf Club - La Forêt» e «Golf Du…»).
  "golf du touquet la foret": "Golf du Touquet - La Forêt",
  "le touquet golf club - la forêt": "Golf du Touquet - La Forêt",
  "golf du touquet - la mer": "Golf du Touquet - La Mer",
  "golf du touquet la mer": "Golf du Touquet - La Mer",
  // País colado ao nome do campo (18/11/2026): mostra-se só o nome do campo.
  "county louth irlanda": "County Louth Golf Club",
  "fontanals - espanha": "Fontanals Golf",
  "cinder ridge golf course - usa": "Cinder Ridge Golf Course",

  // ── Variantes de nome do MESMO campo (typos / sufixos) ──
  "toya golf & country wroclaw": "Toya Golf & Country Club Wroclaw",
  "real club de golf el prat. barcelona": "Real Club de Golf El Prat",
  "sedgefleld country club - donald ross course": "Sedgefield Country Club",
  "glen golf course": "Glen Golf Club",
  "chantilly vineuil new": "Golf de Chantilly Parcours de Vineul",
  "vierumakki": "Vierumäki Golf Club",
  "454golf du médoc": "Golf du Médoc",
  "pga catalunya resort, spain": "PGA Catalunya Resort",
  // ELTC 2026: o mesmo campo registado com e sem «(Irlanda)» (2026-10-30).
  "pga national slieve russell golf (irlanda)": "PGA National Slieve Russell Golf",
  // Holiday Classic USKids 2026: nome no cartão WHS do Manuel (21/12/2026); par igual
  // buraco a buraco ao do Fazio do extraCourses. A 27/12 fez falhar a auditoria de campos.
  "pga national - fazio course": "PGA National Golf Club - Fazio",
  // Mesmo campo com o nome escrito de outra maneira pelos clubes (2026-10-30):
  // Andalucía 2026 (Parador Málaga), European Young Masters 2026 (El Saler) e
  // Super Bock Ladies Open 2025 (Vidago Palace, campo FPG — ficam os tees FPG).
  "parador, málaga": "Parador Málaga del Golf",
  "parador malaga espanha": "Parador Málaga del Golf",
  "parador de el saler, spain": "Parador De El Saler",
  "vidago palace golf": "Vidago Palace",
  // R&A Girls' Amateur 2026 — gralha do clube no nome do campo.
  "cragielaw": "Craigielaw Golf Club",
  // Revisão de todos os campos (2026-10-30): mesmo campo com outro nome —
  // pares (e SI/CR quando há) iguais buraco a buraco.
  "porters park golf clun": "Porters Park Golf Club",
  "porterspark gc": "Porters Park Golf Club",
  "costa navarino grécia": "Costa Navarino Hills",
  "costa navarina, grécia": "Costa Navarino Hills",
  "club zaudín golf - sevilha": "Club Zaudín Golf",
  "campeonato internacional espanha sub 18 masculino": "Club Zaudín Golf",
  "campeonato andalucia sub 16 y sub 18 mas. y femen.": "Parador Málaga del Golf",
  "campeonato internacional de andalucia sub18 e sub1": "Parador Málaga del Golf",
  "castro marim-guadiana+atlantico drive (par)": "Castro Marim-Guadiana+Atlântico",
  "el saler, valencia": "Parador De El Saler",
  "terre del consoli golf club": "Terre Dei Consoli Golf Club",
  "salamanca golf & country club - zarapicos": "Zarapicos Golf & Country Club",

  // ── Nomes curtos FPG p/ campos PT do master (2026-06-13) ──
  // Estavam só na cópia dos scripts: o pipeline já gravava o nome canónico,
  // mas a app deixava passar o curto (unificado a 2026-10-20).
  "tróia": "Troia Golf",
  "troia": "Troia Golf",
  "porto santo": "Porto Santo Golfe",
  "santo estevão": "Santo Estevão Golf",
  "santo estevao": "Santo Estevão Golf",

  // ── NOVO 2026-08-20 — Oeiras remodelado e renomeado "Oeiras Green Valley" ──
  // A FPG continua a escrever só "Oeiras" no campo das voltas; sem o alias, o
  // rename no master-courses.json orfanava as 638 voltas nossas (124 jogadores).
  "oeiras": "Oeiras Green Valley",
  "oeiras golf": "Oeiras Green Valley",

  // ── NOVO 2026-07-07 — Paris Invitational (Golf Val d'Europe Disneyland) ──
  // Apenas para variantes de "GOLF VAL D'EUROPE" — NÃO fazer alias para "INTERNACIONAL"
  // porque esse é genérico para TODOS os torneios internacionais
  // Canónico = nome CURTO "Val d'Europe" (decisão 2026-07-07: o nome completo
  // "Golf Paris Val d'Europe Disneyland - RED/BLUE" é demasiado extenso nas
  // listagens). O campo em extraCourses.ts mantém o nome completo — o alias
  // longo→curto abaixo garante que ambos resolvem para a mesma chave.
  "golf val d'europe": "Val d'Europe",
  "golf val d´europe": "Val d'Europe",
  "golf val deurope": "Val d'Europe",
  "val d'europe": "Val d'Europe",
  "val d´europe": "Val d'Europe",
  "val deurope": "Val d'Europe",
  "golf paris val d'europe disneyland - red/blue": "Val d'Europe",
};

/* ── Resolução por par[] para nomes ambíguos ──────────────────────────── */
// "Aroeira II" foi historicamente usado para BOTH PGA Aroeira No.1 e No.2 —
// algumas rondas têm par do No.1, outras do No.2. Resolver caso a caso pelo
// par[] é a única forma de não perder nenhuma ronda.
const AROEIRA_PAR_TO_COURSE: Record<string, string> = {
  // Cfg 2 (No.2 antiga, pré-renumeração)
  "[4,5,4,5,3,4,4,3,4,4,5,3,4,3,4,4,4,5]": "PGA  Aroeira No.2",
  // Cfg 1 (No.2 nova, pós-renumeração 2025)
  "[4,3,4,4,4,5,4,5,4,5,3,4,4,3,4,4,5,3]": "PGA  Aroeira No.2",
  // Par único do PGA Aroeira No.1
  "[5,4,4,3,4,4,4,3,5,5,4,4,4,3,5,3,4,4]": "PGA  Aroeira No.1",
};

/** Nomes ambíguos cujo destino correcto se decide pelo par[] da ronda. */
const AMBIGUOUS_AROEIRA_NAMES = new Set(["aroeira ii"]);

/**
 * Resolve um nome ambíguo (ex: "Aroeira II") para o nome canónico correcto
 * comparando o `pars[]` da ronda contra os pars conhecidos dos campos Aroeira.
 *
 * Devolve `name` inalterado se:
 *   - O nome não está na lista ambígua
 *   - `pars` está em falta ou tem tamanho ≠ 18
 *   - O par[] não bate com nenhum padrão conhecido
 */
export function resolveAroeiraIIByPar(name: string, pars: number[] | null | undefined): string {
  if (!name || !AMBIGUOUS_AROEIRA_NAMES.has(aliasKey(name))) return name;
  if (!pars || pars.length !== 18) return name;
  return AROEIRA_PAR_TO_COURSE[JSON.stringify(pars)] || name;
}

/** Normaliza key para lookup em COURSE_NAME_ALIASES. */
function aliasKey(s: string): string {
  return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Normalização para comparar nomes (sem acentos, só letras/dígitos). */
export function norm(s: string | null | undefined): string {
  return String(s || "").trim().normalize("NFKD")
    .replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim();
}

/* ─────────────────────────────────────────────────────────────────────────
 * Santo da Serra — 3 nines (Machico/Desertas/Serras), cada um par 36.
 *
 * A FPG mistura as combinações 18H em buckets que não correspondem ao que
 * foi realmente jogado (e.g. `Serras-Machico` pode conter `Machico+Serras`,
 * `Serras+Machico` OU `Serras+Serras`). E rondas 9H ficam etiquetadas com
 * o nome de um nine mas o par[] mostra que jogaram outro.
 *
 * Resolvemos por par[] em runtime (loaders TS + pipeline Node), produzindo
 * buckets canónicos:
 *   9H  → "Santo da Serra - {Nine}"
 *   18H → "Santo da Serra - {A}+{B}"  (ordem alfabética, F9/B9 colapsados)
 *   18H → "Santo da Serra - Serras×2" (caso especial: jogou-se Serras 2×)
 * ───────────────────────────────────────────────────────────────────────── */
const SDS_NINES: Record<string, string> = {
  "[4,4,5,3,4,4,5,3,4]": "Machico",
  "[4,5,4,4,4,3,5,3,4]": "Desertas",
  "[5,4,4,4,3,4,4,3,5]": "Serras",
};
const SDS_BASE = "Santo da Serra";

function _identifyNine(parsArr9: number[]): string | null {
  if (!Array.isArray(parsArr9) || parsArr9.length !== 9) return null;
  return SDS_NINES[JSON.stringify(parsArr9)] || null;
}

/** Reconhece qualquer variante "Santo da Serra"/"Sto da Serra"/"S. da Serra". */
function isSantoDaSerraName(name: string | null | undefined): boolean {
  return /santo\s+da\s+serra|sto\.?\s+da\s+serra|s\.\s*da\s+serra/i.test(String(name || ""));
}

/**
 * Resolve o nome canónico de uma ronda no Santo da Serra pelo par[]:
 *   9H  → "Santo da Serra - {Nine}"
 *   18H → "Santo da Serra - {A}+{B}" ou "Santo da Serra - Serras×2"
 *
 * Devolve `name` inalterado se não é Santo da Serra ou par é desconhecido.
 */
export function resolveSantoDaSerraByPar(name: string, pars: number[] | null | undefined): string {
  if (!isSantoDaSerraName(name)) return name;
  if (!Array.isArray(pars)) return canonicalSantoDaSerraNameOnly(name);

  if (pars.length === 9) {
    const nine = _identifyNine(pars);
    return nine ? `${SDS_BASE} - ${nine}` : canonicalSantoDaSerraNameOnly(name);
  }

  if (pars.length === 18) {
    const f9 = _identifyNine(pars.slice(0, 9));
    const b9 = _identifyNine(pars.slice(9, 18));
    if (!f9 || !b9) return canonicalSantoDaSerraNameOnly(name);
    if (f9 === b9) return `${SDS_BASE} - ${f9}×2`;
    const [a, b] = [f9, b9].sort();
    return `${SDS_BASE} - ${a}+${b}`;
  }

  return canonicalSantoDaSerraNameOnly(name);
}

/** Percursos de 18 do Santo da Serra pela ordem em que se jogam (nomes da FPG). */
const SDS_LAYOUTS = ["Machico-Desertas", "Desertas-Serras", "Serras-Machico"];

/**
 * Nome para MOSTRAR de um campo. O bucket do Santo da Serra é alfabético
 * («Machico+Serras») porque serve de chave nos dados; no ecrã aparece pela
 * ordem dos buracos, como a FPG o escreve («Serras-Machico»). Os outros campos
 * ficam como estão. «NONE» (rondas importadas sem campo) mostra-se «—».
 */
export function courseDisplayName(name: string): string {
  if (/^\s*none\s*$/i.test(String(name || ""))) return "—";
  const m = /^Santo da Serra - ([A-Za-z]+)(?:\+([A-Za-z]+)|×2)$/.exec(String(name || ""));
  if (!m) return name;
  const [, a, b] = m;
  if (!b) return `${SDS_BASE} - ${a}-${a}`;
  const layout = SDS_LAYOUTS.find(l => l === `${a}-${b}` || l === `${b}-${a}`);
  return `${SDS_BASE} - ${layout ?? `${a}-${b}`}`;
}

/**
 * Fallback para rondas Santo da Serra sem par[]: canoniza só pelo nome,
 * ordenando os nines alfabeticamente em 18H. Não consegue corrigir nines
 * mal-etiquetados em 9H.
 */
export function canonicalSantoDaSerraNameOnly(name: string): string {
  if (!isSantoDaSerraName(name)) return name;
  const m = String(name).match(/-\s*([A-Za-zÀ-ÿ]+)\s*[-/]\s*([A-Za-zÀ-ÿ]+)\s*$/);
  if (m) {
    const a = m[1].trim();
    const b = m[2].trim();
    if (a.toLowerCase() === b.toLowerCase()) return `${SDS_BASE} - ${a}×2`;
    const [first, second] = [a, b].sort((x, y) => x.localeCompare(y, "pt"));
    return `${SDS_BASE} - ${first}+${second}`;
  }
  const m2 = String(name).match(/-\s*([A-Za-zÀ-ÿ]+)\s*$/);
  if (m2) return `${SDS_BASE} - ${m2[1].trim()}`;
  return name;
}

/**
 * Devolve o nome canónico do campo:
 *   1) Remove sufixos de torneio (CNJ FPG, CN, CNS).
 *   2) Faz lookup em COURSE_NAME_ALIASES para resolver nomes históricos.
 *
 * Devolve string vazia/null/undefined inalterada.
 */
export function canonicalCourseName<T extends string | null | undefined>(name: T): T {
  if (!name || typeof name !== "string") return name;
  let out: string = name;
  for (const re of SUFFIX_PATTERNS) {
    if (re.test(out)) {
      out = out.replace(re, "").trim();
      break;
    }
  }
  // Resolver alias histórico (ex: "Aroeira Challenge" → "PGA  Aroeira No.2")
  const alias = COURSE_NAME_ALIASES[aliasKey(out)];
  if (alias) out = alias;
  return (out as unknown as T);
}

// ─────────────────────────────────────────────────────────────────────────────
// PGA Aroeira No.2 — renumeração de buracos (15 Fev → ~22 Nov 2025)
// ─────────────────────────────────────────────────────────────────────────────
//
// O Aroeira No.2 foi reconfigurado em algum ponto entre 15/Fev/2025 e 22/Nov/2025.
// O que era o BURACO 1 da config antiga é agora o BURACO 7 da config nova
// (deslocamento de +6 com wrap-around).
//
// Algumas rondas continuam a vir da FPG na sequência ANTIGA (notavelmente o
// Campeonato Nacional Jovens de 30 Abr / 1 Mai 2026, marcado pela FPG com
// "PGA Aroeira No.2 - CNJ FPG"). Para que o histórico fique alinhado com a
// numeração actual, rotacionamos esses arrays +12 posições:
//
//   newArr[i] = oldArr[(i + 12) % 18]
//   ⟺ newArr = oldArr.slice(12).concat(oldArr.slice(0, 12))
//
// Verificado matematicamente:
//   - par antiga rodada +12 = par nova (18/18 ✓)
//   - SI antiga rodada +12 = SI nova (18/18 ✓)
//   - metros antiga rodada +12 = metros nova, mesmo tee AMARELAS (18/18 ao metro ✓)
//
// Detecção: a config antiga começa por par 4-5-4-5-3-4 (par 18 = 5).
// A config nova começa por 4-3-4-4-4-5 (par 18 = 3).

/** Padrão de pars da config ANTIGA do PGA Aroeira No.2 */
export const AROEIRA2_OLD_PAR = [4, 5, 4, 5, 3, 4, 4, 3, 4, 4, 5, 3, 4, 3, 4, 4, 4, 5];

/** Roda um array N posições para a esquerda (wrap-around). */
function rotateLeft<T>(arr: T[], n: number): T[] {
  if (!arr || arr.length !== 18) return arr;
  return arr.slice(n).concat(arr.slice(0, n));
}

/**
 * Versão para o formato `HOLES` do `playerDataLoader` (campos curtos: g/p/si/m).
 * Mutates input. Idempotente. Devolve `true` se rotação foi aplicada.
 */
export function rotateAroeira2HolesIfNeeded(holes: {
  g?: (number | null)[];
  p?: (number | null)[];
  si?: (number | null)[];
  m?: (number | null)[];
  _rotated?: number;
}): boolean {
  const p = holes?.p;
  if (!p || p.length !== 18) return false;
  for (let i = 0; i < 18; i++) {
    if (p[i] !== AROEIRA2_OLD_PAR[i]) return false;
  }
  holes.p = rotateLeft(holes.p!, 12);
  if (holes.g && holes.g.length === 18) holes.g = rotateLeft(holes.g, 12);
  if (holes.si && holes.si.length === 18) holes.si = rotateLeft(holes.si, 12);
  if (holes.m && holes.m.length === 18) holes.m = rotateLeft(holes.m, 12);
  holes._rotated = 12;
  return true;
}

/**
 * Versão para o formato `Scorecard` da FPG (campos indexados par_1..par_18,
 * gross_1..gross_18, meters_1..meters_18, stroke_index_1..stroke_index_18).
 * Mutates input. Idempotente. Devolve `true` se rotação aplicada.
 *
 * Após rotação, marca `sc._rotated = 12` para a UI poder mostrar a nota.
 */
export function rotateAroeira2ScorecardIfNeeded(sc: Record<string, unknown>): boolean {
  // Construir array de pars 1..18
  const pars: number[] = [];
  for (let i = 1; i <= 18; i++) {
    const v = sc[`par_${i}`];
    if (typeof v !== "number" && typeof v !== "string") return false;
    pars.push(Number(v));
  }
  if (pars.length !== 18) return false;
  for (let i = 0; i < 18; i++) {
    if (pars[i] !== AROEIRA2_OLD_PAR[i]) return false;
  }
  // Rotacionar 4 séries paralelas
  const fields = ["par", "gross", "meters", "stroke_index"];
  for (const f of fields) {
    const arr: unknown[] = [];
    for (let i = 1; i <= 18; i++) arr.push(sc[`${f}_${i}`]);
    if (arr.every(v => v == null)) continue; // série não presente
    const rot = arr.slice(12).concat(arr.slice(0, 12));
    for (let i = 0; i < 18; i++) sc[`${f}_${i + 1}`] = rot[i];
  }
  // Também rotacionar net_1..net_18 e stbnet_1..stbnet_18 e bogey_1..bogey_18 e stbgross_1..stbgross_18 se existirem
  const optFields = ["net", "stbnet", "stbgross", "bogey"];
  for (const f of optFields) {
    const arr: unknown[] = [];
    let any = false;
    for (let i = 1; i <= 18; i++) {
      const v = sc[`${f}_${i}`];
      if (v != null) any = true;
      arr.push(v);
    }
    if (!any) continue;
    const rot = arr.slice(12).concat(arr.slice(0, 12));
    for (let i = 0; i < 18; i++) sc[`${f}_${i + 1}`] = rot[i];
  }
  sc._rotated = 12;
  return true;
}

/**
 * Nome usado pelo pipeline Node (lib/process-data.js) para a mesma rotação:
 * os registos da FPG (par_1..par_18, gross_1.., …) são o formato `Scorecard`.
 */
export const rotateAroeira2RecordIfNeeded = rotateAroeira2ScorecardIfNeeded;

/* ─────────────────────────────────────────────────────────────────────────
 * Resolução por par[] → courseKey do master-courses.json
 * (usado pelo scripts/build-course-players.js; vinha da cópia em
 * scripts/lib/course-aliases.cjs — unificado aqui a 2026-10-20)
 * ───────────────────────────────────────────────────────────────────────── */

/* Ribagolfe I/II por par (decisão 2026-06-13: resolver por par, sem assumir
 * I=Lakes/II=Oaks). Pars extraídos de master-courses.json. */
const RIBAGOLFE_PAR_TO_KEY: Record<string, string> = {
  "[4,5,4,4,3,5,4,3,4,4,4,5,4,4,3,5,3,4]": "ribagolfe-lakes",
  "[5,4,3,4,3,4,4,5,4,4,4,3,5,4,3,4,4,5]": "ribagolfe-oaks",
};
export function resolveRibagolfeKeyByPar(name: string | null | undefined, pars: number[] | null | undefined): string | null {
  if (!/^\s*ribagolfe\b/i.test(String(name || ""))) return null;
  if (!Array.isArray(pars) || pars.length !== 18) return null;
  return RIBAGOLFE_PAR_TO_KEY[JSON.stringify(pars)] || null;
}
// Fallback por nome (voltas sem scorecard). I=Lakes / II=Oaks VERIFICADO por par:
// 459 voltas resolvidas por par são 100% consistentes (I→Lakes 273, II→Oaks 186).
const RIBAGOLFE_NAME_TO_KEY: Record<string, string> = { i: "ribagolfe-lakes", ii: "ribagolfe-oaks" };
/* Guardizela mudou de desenho em 2026 (cartão FPG 107-1): o actual é um 9
 * buracos par 36 (4,4,3,4,3,5,5,4,4); o antigo era par 31 (4,4,3,4,3,4,3,3,3),
 * hoje «guardizela-antigo». Uma volta de 9 ou de 18 vai para o desenho do seu
 * par; sem par fica pelo nome (o actual). 30/10/2026. */
const GUARDIZELA_NINE_TO_KEY: Record<string, string> = {
  "[4,4,3,4,3,5,5,4,4]": "guardizela",
  "[4,4,3,4,3,4,3,3,3]": "guardizela-antigo",
};
export function resolveGuardizelaKeyByPar(name: string | null | undefined, pars: number[] | null | undefined): string | null {
  if (!/^\s*guardizela\b/i.test(String(name || "")) || !Array.isArray(pars)) return null;
  if (pars.length === 9) return GUARDIZELA_NINE_TO_KEY[JSON.stringify(pars)] || null;
  if (pars.length === 18) {
    const f = GUARDIZELA_NINE_TO_KEY[JSON.stringify(pars.slice(0, 9))];
    return f && f === GUARDIZELA_NINE_TO_KEY[JSON.stringify(pars.slice(9))] ? f : null;
  }
  return null;
}

export function resolveRibagolfeKeyByName(name: string | null | undefined): string | null {
  const m = String(name || "").match(/^\s*ribagolfe\s+(i{1,2})\b/i);
  return m ? (RIBAGOLFE_NAME_TO_KEY[m[1].toLowerCase()] || null) : null;
}

/* Santo da Serra — 3 nines (par 36 cada) → combos do master. */
const SDS_NINE_ID: Record<string, string> = {
  "[4,4,5,3,4,4,5,3,4]": "machico",
  "[4,5,4,4,4,3,5,3,4]": "desertas",
  "[5,4,4,4,3,4,4,3,5]": "serras",
};
// Chave = nines ordenados alfabeticamente, separados por "|".
const SDS_COMBO_KEY: Record<string, string> = {
  "desertas|serras": "santo-da-serra-desertas-serras",
  "desertas|machico": "santo-da-serra-machico-desertas",
  "machico|serras": "santo-da-serra-serras-machico",
  "serras|serras": "santo-da-serra-serras-serras",
};
// 9 buracos de loop único → combo onde esse nine é o FRONT-nine (F9).
const SDS_NINE_KEY: Record<string, string> = {
  "serras": "santo-da-serra-serras-serras",
  "desertas": "santo-da-serra-desertas-serras",
  "machico": "santo-da-serra-machico-desertas",
};
function _sdsNine(p9: number[]): string | null {
  return (Array.isArray(p9) && p9.length === 9) ? (SDS_NINE_ID[JSON.stringify(p9)] || null) : null;
}
export function resolveSantoDaSerraKeyByPar(name: string | null | undefined, pars: number[] | null | undefined): string | null {
  if (!isSantoDaSerraName(name) || !Array.isArray(pars)) return null;
  if (pars.length === 9) {
    const n = _sdsNine(pars);
    return n ? (SDS_NINE_KEY[n] || null) : null;
  }
  if (pars.length === 18) {
    const f = _sdsNine(pars.slice(0, 9)), b = _sdsNine(pars.slice(9, 18));
    if (!f || !b) return null;
    const [a, c] = [f, b].sort();
    return SDS_COMBO_KEY[`${a}|${c}`] || null;
  }
  return null;
}
// Fallback sem par: parsear os nomes dos nines do próprio nome e ordenar.
export function resolveSantoDaSerraKeyByName(name: string | null | undefined): string | null {
  if (!isSantoDaSerraName(name)) return null;
  const m = String(name).match(/-\s*([A-Za-zÀ-ÿ]+)\s*[-+/]\s*([A-Za-zÀ-ÿ]+)\s*$/);
  if (m) {
    const [a, b] = [m[1].toLowerCase(), m[2].toLowerCase()].sort();
    return SDS_COMBO_KEY[`${a}|${b}`] || null;
  }
  const m2 = String(name).match(/-\s*([A-Za-zÀ-ÿ]+)\s*$/);
  if (m2) return SDS_NINE_KEY[m2[1].toLowerCase()] || null;
  return null;
}

/** O courseKey do master para uma volta de 18/9 buracos pelo par[] (Santo da
 *  Serra, multi-loop, Ribagolfe) — a ordem dos nines não conta. Mesma ordem
 *  do scripts/build-course-players.js; null quando o par não decide. */
export function resolveCourseKeyByPar(name: string | null | undefined, pars: number[] | null | undefined): string | null {
  return resolveSantoDaSerraKeyByPar(name, pars) || resolveMultiloopKeyByPar(name, pars) || resolveRibagolfeKeyByPar(name, pars) || resolveGuardizelaKeyByPar(name, pars);
}

/** O courseKey do master só pelo NOME (Santo da Serra «Desertas-Serras»,
 *  multi-loop, Ribagolfe I/II), para quando não há par[] — ex. uma prova que
 *  ainda não se jogou. null quando o nome não decide. */
export function resolveCourseKeyByName(name: string | null | undefined): string | null {
  return resolveSantoDaSerraKeyByName(name) || resolveMultiloopKeyByName(name) || resolveRibagolfeKeyByName(name);
}

/* Campos multi-loop PT (Vila Sol, Pinheiros Altos, Castro Marim): a FPG nomeia
 * por UM nine ou por um combo cuja ordem não bate com o master. Resolve-se o
 * combo pelo par[] dos DOIS nines. Assinaturas extraídas de master-courses.json. */
interface Multiloop {
  re: RegExp;
  nines: Record<string, string>;
  combos: Record<string, string>;
  singleNine: Record<string, string>;
}
const MULTILOOP: Multiloop[] = [
  {
    re: /vila\s*sol/i,
    nines: {
      "[4,5,4,3,5,3,4,4,4]": "challenge",
      "[5,3,4,4,5,4,3,4,4]": "prestige",
      "[4,4,4,3,4,5,3,5,4]": "prime",
    },
    combos: {
      "challenge|prestige": "vila-sol-challenge-prestige-10-27",
      "prestige|prime": "vila-sol-prestige-prime-19-9",
      "challenge|prime": "vila-sol-prime-challenge-1-18",
    },
    singleNine: {
      "challenge": "vila-sol-challenge-prestige-10-27",
      "prestige": "vila-sol-prestige-prime-19-9",
      "prime": "vila-sol-prime-challenge-1-18",
    },
  },
  {
    re: /pinheiros\s*altos/i,
    nines: {
      "[4,3,4,4,3,4,5,5,4]": "corks",
      "[4,4,5,5,3,4,4,3,4]": "olives",
      "[4,3,4,5,4,5,4,4,3]": "pines",
    },
    combos: {
      "corks|olives": "pinheiros-altos-corksolives",
      "olives|pines": "pinheiros-altos-olivespines",
      "corks|pines": "pinheiros-altos-pinescorks",
    },
    singleNine: {
      "corks": "pinheiros-altos-corksolives",
      "olives": "pinheiros-altos-olivespines",
      "pines": "pinheiros-altos-pinescorks",
    },
  },
  {
    re: /castro\s*marim/i,
    nines: {
      "[4,4,4,3,4,4,4,3,5]": "atlantico",
      "[4,3,4,5,5,3,4,4,4]": "grouse",
      "[4,3,5,5,4,4,3,4,4]": "guadiana",
    },
    combos: {
      "atlantico|grouse": "castro-marim-atlanticogrouse",
      "grouse|guadiana": "castro-marim-grouseguadiana",
      "atlantico|guadiana": "castro-marim-guadianaatlantico",
    },
    singleNine: {
      "atlantico": "castro-marim-atlanticogrouse",
      "grouse": "castro-marim-grouseguadiana",
      "guadiana": "castro-marim-guadianaatlantico",
    },
  },
];
export function resolveMultiloopKeyByPar(name: string | null | undefined, pars: number[] | null | undefined): string | null {
  if (!Array.isArray(pars)) return null;
  const s = String(name || "");
  for (const m of MULTILOOP) {
    if (!m.re.test(s)) continue;
    if (pars.length === 9) {
      const nine = m.nines[JSON.stringify(pars)];
      return nine ? (m.singleNine[nine] || null) : null;
    }
    if (pars.length === 18) {
      const f = m.nines[JSON.stringify(pars.slice(0, 9))];
      const b = m.nines[JSON.stringify(pars.slice(9, 18))];
      if (!f || !b) return null;
      const [a, c] = [f, b].sort();
      return m.combos[`${a}|${c}`] || null;
    }
    return null;
  }
  return null;
}
// Fallback por nome (voltas sem scorecard): nines presentes no nome (sem
// acentos) → 1 nine = singleNine, 2 nines = combo.
export function resolveMultiloopKeyByName(name: string | null | undefined): string | null {
  const s = norm(name);
  for (const m of MULTILOOP) {
    if (!m.re.test(String(name || ""))) continue;
    const present = Object.keys(m.singleNine).filter((n) => s.includes(n));
    if (present.length === 1) return m.singleNine[present[0]];
    if (present.length === 2) {
      const [a, b] = present.slice().sort();
      return m.combos[`${a}|${b}`] || null;
    }
    return null;
  }
  return null;
}
