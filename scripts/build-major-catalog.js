/**
 * scripts/build-major-catalog.js
 *
 * Gera `public/data/major-catalog.json` — o ÍNDICE leve da página /major.
 *
 * PORQUÊ: a MajorPage pedia ~127 ficheiros (~14.6 MB) no arranque (incl. ~48
 * pedidos 404 por adivinhar anos que não existem), só para desenhar a lista
 * lateral. Este catálogo dá à lista toda a metadata de que precisa (nome, campo,
 * datas, nº de jogadores/escalões/rondas, Manuel/PT) num único ficheiro pequeno.
 * O detalhe de cada torneio (scorecards) passa a carregar LAZY, só ao clicar
 * (ver `loadDivisions` na MajorPage). Mesmo padrão do FFG/England.
 *
 * O catálogo é DERIVADO dos ficheiros de dados existentes (glob) — sem
 * adivinhar anos → sem 404s. Para bjgt/eowagr, as datas de ronda não vivem nos
 * ficheiros bluegolf (vêm do BLUEGOLF_FILES de src/data/major/bluegolf.ts), por isso há um pequeno
 * mapa ROUND_DATES aqui (eventos históricos, estáveis).
 *
 * Correr:  node scripts/build-major-catalog.js
 * Deve correr sempre que um ficheiro de dados MAJOR muda (ver workflows).
 *
 * ⚠ A metadata da lista (name/playerCount/etc.) calcula-se SÓ aqui (a página
 * usa-a tal como vem). Os ids têm de bater com o `jobEntryId` de
 * src/data/major/jobFile.ts — é por eles que a página encontra o ficheiro.
 */

const fs = require("fs");
const path = require("path");
const { writeJsonAtomic } = require("./lib/atomic-write");
const { writeJsonGuarded } = require("./lib/shrink-guard");

const DATA_DIR = path.join(__dirname, "..", "public", "data");
const OUT = path.join(DATA_DIR, "major-catalog.json");

/* ── Helpers de nome (espelho de src/utils/normName.ts + constants/manuel.ts) ── */
function normName(s) {
  return String(s || "")
    .trim().toLowerCase()
    .replace(/[-'’.·/]+/g, " ")
    .replace(/\s+/g, " ").trim()
    .normalize("NFD").replace(/[̀-ͯ]/g, "");
}
/** vetKey — espelho de src/utils/normName.ts: chave tolerante à ordem nome/apelido
 *  (Doral escreve "Apelido, Nome", GolfGenius "Nome Apelido"). Ordena os tokens. */
function vetKey(s) {
  return normName(s).replace(/,/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
}
/** EUA em qualquer variante — para o filtro "esconder americanos" da tab. */
function isUsaCountry(c) {
  const s = String(c || "").trim().toLowerCase();
  return s === "usa" || s === "us" || s === "u.s.a." || s === "u.s." ||
    s === "united states" || s === "united states of america" || s === "estados unidos";
}
function isManuelByName(name) {
  const n = normName(name);
  if (!/\bmanuel\b/.test(n)) return false;
  if (!/\bmedeiros\b/.test(n)) return false;
  if (/\b(joao|antonio|jose|pedro|miguel|ricardo|luis|carlos)\b/.test(n)) return false;
  return true;
}
function isPtCountry(c) {
  const s = String(c || "").trim();
  return /portugal/i.test(s) || /^(pt|prt|por)$/i.test(s);
}

/* ── IO ── */
// Um ficheiro de dados que não se lê é um ERRO, nunca «uma prova que não existe»
// (11/11/2026): saltá-lo em silêncio tirava a prova da /major sem ninguém dar por
// isso — e é o que acontece com um JSON com marcadores de conflito do git. Os
// ilegíveis juntam-se aqui e o script acaba em erro SEM gravar o catálogo.
const ILEGIVEIS = [];
function readJson(file) {
  let txt;
  try { txt = fs.readFileSync(path.join(DATA_DIR, file), "utf8"); }
  catch (e) { ILEGIVEIS.push(`${file}: não se conseguiu ler (${e.message})`); return null; }
  try { return JSON.parse(txt.charCodeAt(0) === 0xfeff ? txt.slice(1) : txt); }
  catch (e) { ILEGIVEIS.push(`${file}: JSON inválido (${String(e.message).slice(0, 120)})`); return null; }
}
/** A pasta de dados tem de se ler: se não der, o script rebenta (não há catálogo «vazio»). */
function listFiles(re) {
  return fs.readdirSync(DATA_DIR).filter((f) => re.test(f));
}

/* ── Datas de ronda bjgt/eowagr (não estão nos ficheiros; espelham URLS) ── */
const ROUND_DATES = {
  "bjgt:2024": ["20 Fev", "21 Fev", "22 Fev"],
  "bjgt:2026": ["25 Fev", "26 Fev", "27 Fev"],
  "eowagr:2025": ["11 Ago", "12 Ago", "13 Ago"],
  "eowagr:2026": ["28 Jul", "29 Jul", "30 Jul"],
  "fcg:2025": ["14 Jul", "15 Jul", "16 Jul"],
  "fcg:2026": ["13 Jul", "14 Jul", "15 Jul"],
  // bjgt:2025 não tem datas de ronda (roundDates undefined nas URLS).
};

/* ── Intervalo de datas (start→end) para eventos bluegolf a decorrer, cuja
   contagem de rondas ainda não está fechada. Só alimenta dateStart/dateEnd —
   NÃO afecta roundsCount (esse vem do nº real de rondas nos dados). ── */
const BLUEGOLF_DATE_RANGE = {
  "jwgc:2026": { start: "6 Jul", end: "9 Jul" }, // Torrey Pines - South, La Jolla CA
  "fcgint:2026": { start: "29 Jun", end: "3 Jul" }, // 19th FCG International — Pala Mesa Resort, Fallbrook CA
};

/* ── Fallback de datas ISO para torneios sem datas nos dados nem em round.date
   (curadas à mão; datas oficiais dos eventos). Só usadas quando nada mais dá. ── */
const FALLBACK_DATES = {
  // Junior Orange Bowl — Biltmore GC, Coral Gables. Slot FIXO 3–6 de JANEIRO do
  // ano da edição (NÃO Dezembro): 59ª=3-6 Jan 2023, 61ª terminou 6 Jan 2025,
  // 62ª=3-6 Jan 2026 (amateurgolf). O ficheiro orangebowl_YYYY é a edição de
  // Janeiro desse ano (já com resultados). Fontes não trazem round.date → hardcode.
  "job:2023": { dateStart: "2023-01-03", dateEnd: "2023-01-06" },
  "job:2024": { dateStart: "2024-01-03", dateEnd: "2024-01-06" },
  "job:2025": { dateStart: "2025-01-03", dateEnd: "2025-01-06" },
  "job:2026": { dateStart: "2026-01-03", dateEnd: "2026-01-06" },
  // Daily Mail WJGC 2025 (BJGT) — sem datas de ronda nos ficheiros bluegolf.
  // Datas das voltas oficiais dos portugueses na FPG (22/10/2026): Raparigas
  // 10-11 a 19-21/02 (Sabrina Crisóstomo), Rapazes 10-11 a 25-27/02 (Manuel).
  // Antes estava 05-06/04, sem fonte.
  "bjgt:2025": { dateStart: "2025-02-19", dateEnd: "2025-02-27" },
};

/* ── Meses em inglês (round.date dos JobFiles/doral: "Fri, December 19") ── */
const MONTHS_EN = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
/** "Fri, December 19" (+ ano do ficheiro) → "2025-12-19". */
function parseRoundDateISO(s, year) {
  if (!s || !year) return null;
  const m = /([A-Za-z]+)\s+(\d{1,2})/.exec(String(s).replace(/^[A-Za-z]+,\s*/, ""));
  if (!m) return null;
  const mon = MONTHS_EN[m[1].toLowerCase()];
  if (!mon) return null;
  return `${year}-${String(mon).padStart(2, "0")}-${String(+m[2]).padStart(2, "0")}`;
}
/* ── Meses PT abreviados (ROUND_DATES / BLUEGOLF_DATE_RANGE: "25 Fev", "6 Jul") ── */
const MONTHS_PT = {
  jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6,
  jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12,
};
/** "25 Fev" (+ ano) → "2026-02-25" ISO. Uniformiza as datas bluegolf com as
 *  restantes fontes (todas ISO) — sem isto a sidebar não ordena por data. */
function ptDateToIso(s, year) {
  if (!s || !year) return undefined;
  const m = /^\s*(\d{1,2})\s+([A-Za-zçÇ]+)/.exec(String(s));
  if (!m) return undefined;
  const mon = MONTHS_PT[m[2].toLowerCase().slice(0, 3)];
  if (!mon) return undefined;
  return `${year}-${String(mon).padStart(2, "0")}-${String(+m[1]).padStart(2, "0")}`;
}
/** Deriva {dateStart,dateEnd} ISO do campo round.date de uma lista de jogadores. */
function deriveDatesFromRounds(players, year) {
  const iso = [];
  for (const p of players || []) for (const r of (p.rounds || [])) {
    const d = parseRoundDateISO(r.date, year);
    if (d) iso.push(d);
  }
  if (!iso.length) return {};
  iso.sort();
  const dateStart = iso[0];
  const dateEnd = iso[iso.length - 1] !== dateStart ? iso[iso.length - 1] : undefined;
  return { dateStart, dateEnd };
}

/* ── Acumuladores ── */
const entries = [];
// vetKey -> registo do jogador (para o toggle Veteranos E a tab de ranking).
const vet = new Map();

/** Conta cada jogador UMA vez por torneio-edição (dedup por vetKey, tolerante à
 *  ordem nome/apelido). Acumula detalhe (anos, séries, entradas, país) para o
 *  ranking de "internacionalizações" (public/data/major-veterans.json). */
function addVet(entryId, series, year, players) {
  const seen = new Set();
  for (const p of players) {
    const nm = p && p.name;
    const k = vetKey(nm);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    let r = vet.get(k);
    if (!r) { r = { name: nm, entries: new Set(), years: new Set(), series: new Set(), countries: new Map(), pt: false, usa: false }; vet.set(k, r); }
    if (String(nm).length > String(r.name).length) r.name = nm; // variante mais completa
    r.entries.add(entryId);
    r.years.add(year);
    r.series.add(series);
    const co = String((p && p.country) || "").trim();
    if (co) r.countries.set(co, (r.countries.get(co) || 0) + 1);
    if (isPtCountry(co) || isManuelByName(nm)) r.pt = true;
    if (isUsaCountry(co)) r.usa = true;
  }
}

const maxRounds = (players) =>
  players.reduce((m, p) => Math.max(m, Array.isArray(p.rounds) ? p.rounds.length : 0), 0);

/* ═══════════════════════════════════════════════════════════════════════
   1) BLUEGOLF — bjgt (brjgt*) + eowagr (eowagr25_contest*)
   Cada ficheiro = 1 escalão. Agrupar por (série, ano).
   ═══════════════════════════════════════════════════════════════════════ */
function buildBluegolf() {
  const files = [
    ...listFiles(/^brjgt.*\.json$/).map((f) => ({ file: f, series: "bjgt" })),
    ...listFiles(/^eowagr\d+_contest\d+\.json$/).map((f) => ({ file: f, series: "eowagr" })),
    ...listFiles(/^fcg\d+_.*\.json$/).map((f) => ({ file: f, series: "fcg" })),
    ...listFiles(/^jwgc\d+_.*\.json$/).map((f) => ({ file: f, series: "jwgc" })),
    // FCG International (Pala Mesa) — prova FCG diferente do Callaway World: série própria.
    ...listFiles(/^fcgint\d+_.*\.json$/).map((f) => ({ file: f, series: "fcgint" })),
    // BJGT Classics (provas de um dia): cada evento é um torneio → id `bjgtcl:ano:evento`.
    ...listFiles(/^bjgtcl\d+_.*\.json$/).map((f) => ({ file: f, series: "bjgtcl" })),
  ];
  const byKey = new Map(); // `${series}:${year}` -> { series, year, datas[] }
  for (const { file, series } of files) {
    const d = readJson(file);
    if (!d || !Array.isArray(d.players)) continue;
    const year = Number(d.year);
    if (!year) continue;
    if (series === "bjgtcl" && !d.event) throw new Error(`${file}: ficheiro bjgtcl sem «event»`);
    const key = series === "bjgtcl" ? `${series}:${year}:${d.event}` : `${series}:${year}`;
    if (!byKey.has(key)) byKey.set(key, { series, year, divs: [] });
    byKey.get(key).divs.push(d);
  }
  for (const [key, { series, year, divs }] of byKey) {
    // players "válidos" = com total e pelo menos uma ronda (espelha normalizeBlueGolf).
    const validOf = (d) => d.players.filter((p) => p.total != null && Array.isArray(p.rounds) && p.rounds.length > 0);
    const allValid = divs.flatMap(validOf);
    const allPlayers = divs.flatMap((d) => d.players);
    const rawName = (divs.find((d) => d.tournament)?.tournament || "").replace(/\s*[-–]\s*(boys|girls|u\d|sub|\d+-\d+\b|\d+\/under).*$/i, "").trim();
    const seriesLabel = series === "eowagr" ? "EU" : series === "fcg" ? "FCG" : series === "fcgint" ? "FCG International" : series === "jwgc" ? "JWGC" : series === "bjgtcl" ? "BJGT Classic" : "BJGT";
    const rd = ROUND_DATES[key];
    // BJGT Classics: a data (um dia) vem no próprio ficheiro (`date`, ISO).
    const dia = series === "bjgtcl" ? divs.find((d) => d.date)?.date : undefined;
    const dr = dia ? null : BLUEGOLF_DATE_RANGE[key];
    const rawCourse = divs.find((d) => d.course)?.course || "";
    entries.push({
      id: key,
      source: series,
      series: seriesLabel,
      year,
      name: rawName || `${seriesLabel} ${year}`,
      // Campo do ficheiro quando o há (Villa Padierna…); o país só como
      // recurso — o cabeçalho dizia «📍 Espanha» (14/10/2026).
      course: rawCourse || (series === "eowagr" ? "França" : series === "jwgc" || series === "fcg" || series === "fcgint" ? "USA" : series === "bjgtcl" ? "Inglaterra" : "Espanha"),
      dateStart: dia || (dr ? ptDateToIso(dr.start, year) : rd ? ptDateToIso(rd[0], year) : undefined),
      dateEnd: dia || (dr ? ptDateToIso(dr.end, year) : rd && rd.length > 1 ? ptDateToIso(rd[rd.length - 1], year) : undefined),
      roundsCount: (rd && rd.length) || maxRounds(allValid) || undefined,
      playerCount: allValid.length,
      divisionCount: divs.length,
      hasManuel: allPlayers.some((p) => isManuelByName(p.name)),
      hasPt: allPlayers.some((p) => isPtCountry(p.country) || isManuelByName(p.name)),
    });
    addVet(key, series, year, allValid);
  }
  // Edições por jogar com a lista de inscritos da BlueGolf (bjgtinscritos_<ano>.json,
  // ver BLUEGOLF_INSCRITOS em src/data/major/bluegolf.ts): entram como o Doral com
  // aceites — sem resultados, com os inscritos como field.
  for (const file of listFiles(/^bjgtinscritos_\d{4}\.json$/)) {
    const d = readJson(file);
    if (!d || !Array.isArray(d.divisions)) throw new Error(`${file}: ilegível ou sem divisions`);
    const year = Number(d.year);
    const key = `${d.series}:${year}`;
    if (byKey.has(key)) continue; // já há resultados: a entrada é a dos resultados
    const aceites = d.divisions.flatMap((dv) => dv.accepted || []);
    entries.push({
      id: key,
      source: d.series,
      series: "BJGT",
      year,
      name: d.tournament,
      course: d.course || "Espanha",
      dateStart: d.startDate,
      dateEnd: d.endDate,
      playerCount: aceites.length,
      divisionCount: d.divisions.length,
      hasManuel: aceites.some((p) => isManuelByName(p.name)),
      hasPt: aceites.some((p) => isPtCountry(p.country) || isManuelByName(p.name)),
    });
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   2) DORAL — ftm_doral_<ano>.json (RawGG: divisions[].players[])
   ═══════════════════════════════════════════════════════════════════════ */
function buildDoral() {
  for (const file of listFiles(/^ftm_doral_\d+\.json$/)) {
    const d = readJson(file);
    if (!d || !Array.isArray(d.divisions)) continue;
    const year = Number(d.year) || Number((file.match(/(\d{4})/) || [])[1]);
    if (!year) continue;
    const players = d.divisions.flatMap((dv) => dv.players || []);
    const valid = players.filter((p) => p.total != null);
    // Lista de aceites (scrape-doral-aceites.js): antes de haver resultados o
    // torneio lista-se com os aceites (como o preField dos GolfGenius).
    const aceites = d.divisions.flatMap((dv) => dv.accepted || []);
    const datas = deriveDatesFromRounds(players, year);
    entries.push({
      id: `doral:${year}`,
      source: "doral",
      series: "Doral",
      year,
      name: d.tournament || `Doral ${year}`,
      // várias divisões = vários campos → "USA" (o Doral é
      // sempre multi-campo Red Tiger/Golden Palm/…).
      course: d.divisions.length > 1 ? "USA" : undefined,
      ...(datas.dateStart || !d.startDate ? datas : { dateStart: d.startDate, dateEnd: d.endDate || undefined }),
      roundsCount: maxRounds(valid) || undefined,
      playerCount: valid.length || aceites.length,
      divisionCount: d.divisions.length,
      hasManuel: players.some((p) => isManuelByName(p.name)) || aceites.some((p) => isManuelByName(p.name)),
      hasPt: [...players, ...aceites].some((p) => isPtCountry(p.country) || isManuelByName(p.name)),
      escalao: d.divisions.length === 1 ? d.divisions[0].division : undefined,
    });
    addVet(`doral:${year}`, "doral", year, valid);
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   3) GOLFGENIUS / JobFile — job, fm, fsga, uajt, mexnacional, icopa,
      interzonas, avtrophy. Cada ficheiro = 1 torneio com divisions[].
   ═══════════════════════════════════════════════════════════════════════ */
const GG_SOURCES = [
  { prefix: "orangebowl_", source: "job", series: "JOB", name: (f, y) => `Junior Orange Bowl ${y}`, course: (f) => f.course || undefined, union: false },
  { prefix: "ftm_fm_", source: "fm", series: "FM", name: (f, y) => `Future Masters Golf ${y}`, course: (f) => f.course || "Dothan Country Club", union: true },
  { prefix: "fsga_", source: "fsga", series: "FSGA", name: (f, y) => f.tournament || `FSGA ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "uajt_", source: "uajt", series: "UA", name: (f, y) => f.tournament || `UA ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "mexnacional_", source: "mexnacional", series: "MÉX", name: (f, y) => f.tournament || `MÉX ${y}`, course: (f) => f.course || undefined, union: true },
  // O título do GG só leva o ano em algumas edições ("2025 'Champion of…'" vs
  // "'Champion of…'") → tirar o prefixo para a lista não misturar os dois (o
  // ano já é coluna própria).
  { prefix: "uaworlds_", source: "uaworlds", series: "UA Worlds", name: (f, y) => (f.tournament || `UA Worlds ${y}`).replace(/^d{4}s+/, ""), course: (f) => f.course || undefined, union: true },
  { prefix: "coc_", source: "coc", series: "CoC", name: (f, y) => (f.tournament || `Champion of Champions ${y}`).replace(/^\d{4}\s+/, ""), course: (f) => f.course || undefined, union: true },
  // preField: o scraper semeia o campo (roster + tee sheets) ANTES de haver
  // scores → listar o torneio logo que haja draws publicados, não só scores.
  { prefix: "reidtrophy_", source: "reidtrophy", series: "Reid Trophy", name: (f, y) => f.tournament ? `${f.tournament} ${y}` : `Reid Trophy ${y}`, course: (f) => f.course || "Porters Park", union: true, preField: true },
  // Faldo Junior Tour Madeira (Santo da Serra) — preField: campo e draws dos tee
  // sheets; HCP dos portugueses pelos federados FPG (o GG não o publica).
  { prefix: "faldomadeira_", source: "faldomadeira", series: "Faldo Madeira", name: (f, y) => `${f.tournament || "Faldo Junior Tour Madeira"} ${y}`, course: (f) => f.course || "Clube de Golf Santo da Serra", union: true, preField: true },
  // The Amundi Evian Juniors Cup (França, Sub-14 M+F) — preField: o campo e o
  // draw da R1 saem dos tee sheets ("Départs") antes de haver leaderboard.
  { prefix: "evianjc_", source: "evianjc", series: "Evian JC", name: (f, y) => `${f.tournament || "The Amundi Evian Juniors Cup"} ${y}`, course: (f) => f.course || "Evian Resort Golf Club", union: true, preField: true },
  { prefix: "icopa_", source: "icopa", series: "Bobby Díaz", name: (f, y) => f.tournament || `Bobby Díaz ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "interzonas_", source: "interzonas", series: "Interzonas", name: (f, y) => f.tournament || `Interzonas ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "avtrophy_", source: "avtrophy", series: "BEL U14", name: (f, y) => f.tournament || `BEL U14 ${y}`, course: (f) => f.course || undefined, union: true },
  // EGA European Team Championships (GolfBox, mesmo JobFile do avtrophy).
  { prefix: "ebtc2_", source: "ebtc2", series: "ETC Boys", name: (f, y) => f.tournament || `ETC Boys ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "egtc_", source: "egtc", series: "ETC Girls", name: (f, y) => f.tournament || `ETC Girls ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "elg_", source: "elg", series: "ETC Ladies", name: (f, y) => f.tournament || `ETC Ladies ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "eatc_", source: "eatc", series: "ETC Men", name: (f, y) => f.tournament || `ETC Men ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "eatc2_", source: "eatc2", series: "ETC Men 2", name: (f, y) => f.tournament || `ETC Men 2 ${y}`, course: (f) => f.course || undefined, union: true },
  { prefix: "eym_", source: "eym", series: "Young Masters", name: (f, y) => f.tournament || `European Young Masters ${y}`, course: (f) => f.course || undefined, union: true },
  // Estonian Junior Open (Estonian Golf Association, GolfBox) — Boys/Girls U12-U21.
  { prefix: "ejo_", source: "ejo", series: "EST Jr Open", name: (f, y) => f.tournament || `Estonian Junior Open ${y}`, course: (f) => f.course || undefined, union: true },
  // Estonian Junior Tour — circuito de 6 etapas/ano (multi-evento): 1 ficheiro
  // por etapa (ejt{n}_{ano}.json) e o id ganha o nº da etapa (`ejt:{ano}:{n}`,
  // lido do f.stop que o scraper escreve a partir do scope).
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ prefix: `ejt${n}_`, source: "ejt", stop: n, series: "EST Jr Tour", name: (f, y) => f.tournament || `Estonian Junior Tour ${y} — ${n}`, course: (f) => f.course || undefined, union: true })),
  // Optimist Intl Junior Championship (GolfGenius) — 3 fases/ano por escalões
  // (optimist{n}_{ano}.json, id `optimist:{ano}:{n}` via f.stop, como o ejt).
  // Faldo Junior Tour Europa (GolfGenius) — as etapas com força WAGR ≥ 20
  // (faldo{n}_{ano}.json, id `faldo:{ano}:{n}`, como o ejt/optimist).
  ...Array.from({ length: 12 }, (_, i) => i + 1).map((n) => ({ prefix: `faldo${n}_`, source: "faldo", stop: n, series: "Faldo Europa", name: (f, y) => f.tournament || `Faldo Junior Tour ${y} — ${n}`, course: (f) => f.course || undefined, union: true, preField: true })),
  // Rock Golf League (ex-Robert Rock JGT, GolfGenius) — provas WAGR U12–U21 em La
  // Manga, Al Hamra e St Andrews (rockleague{n}_{ano}.json, id `rockleague:{ano}:{n}`).
  ...[1, 2, 3, 4].map((n) => ({ prefix: `rockleague${n}_`, source: "rockleague", stop: n, series: "Rock Golf League", name: (f, y) => f.tournament || `Rock Golf League ${y} — ${n}`, course: (f) => f.course || undefined, union: true })),
  // Hurricane Junior Golf Tour (ShotStat, scrape-shotstat.js) — hjgt{n}_{ano}.json, id
  // `hjgt:{ano}:{n}`; preField: os horários saem antes dos resultados.
  ...[1].map((n) => ({ prefix: `hjgt${n}_`, source: "hjgt", stop: n, series: "HJGT", name: (f, y) => f.tournament || `HJGT ${y} — ${n}`, course: (f) => f.course || undefined, union: true, preField: true })),
  ...[1, 2, 3].map((n) => ({ prefix: `optimist${n}_`, source: "optimist", stop: n, series: "Optimist Intl", name: (f, y) => f.tournament || `Optimist Intl Junior Championship ${y} — Phase ${n}`, course: (f) => f.course || undefined, union: true })),
];

const hasScores = (p) => Array.isArray(p.rounds) && p.rounds.some((r) => Array.isArray(r.scores) && r.scores.length > 0);

/** Jogadores distintos de um JobFile: mesmo nome + mesmas pancadas por volta
 *  = a mesma pessoa repetida noutra divisão. */
function pessoas(players) {
  const voltas = (p) => (p.roundGross && p.roundGross.length ? p.roundGross : (p.rounds || []).map((r) => r.gross)).join(",");
  return new Set(players.map((p) => `${String(p.name || "").toLowerCase().replace(/\s+/g, " ").trim()}|${voltas(p) || p.total}`)).size;
}

function buildGgJob() {
  for (const src of GG_SOURCES) {
    const re = new RegExp(`^${src.prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\d+\\.json$`);
    for (const file of listFiles(re)) {
      const f = readJson(file);
      if (!f || !Array.isArray(f.divisions)) continue;
      const year = Number(f.year) || Number((file.match(/(\d{4})/) || [])[1]);
      if (!year) continue;
      const players = f.divisions.flatMap((dv) => dv.players || []);
      // playerCount: "union" (total OU rondas com scores) para fm/gg em curso;
      // só `total != null` para o JOB (como sempre foi no JOB).
      let valid = players.filter((p) => (p.total != null) || (src.union && hasScores(p)));
      const scored = valid;
      // preField: fontes cujo scraper semeia o campo pré-torneio (roster + tee
      // sheets) → o torneio lista-se logo que os draws estão publicados, com o
      // playerCount = inscritos (senão só aparecia após os primeiros scores).
      if (valid.length === 0 && src.preField && f.divisions.some((dv) => dv.draws && Object.keys(dv.draws).length)) {
        valid = players;
      }
      // Só a lista de inscritos (Junior Orange Bowl, scrape-orangebowl-inscritos.js).
      if (valid.length === 0) valid = f.divisions.flatMap((dv) => dv.accepted || []);
      // Torneio ainda sem campo/scores (ex: evento futuro por começar) → não listar.
      if (valid.length === 0) continue;
      // Circuitos multi-evento/ano (Estonian Junior Tour): id com o nº da etapa.
      const stop = Number(f.stop) || src.stop || null;
      const entryId = stop ? `${src.source}:${year}:${stop}` : `${src.source}:${year}`;
      entries.push({
        id: entryId,
        source: src.source,
        series: src.series,
        year,
        name: src.name(f, year),
        course: src.course(f),
        // Datas: GolfBox (ebtc2/egtc/avtrophy) traz startDate/endDate ISO no topo;
        // os GolfGenius não, mas têm round.date por ronda ("Fri, June 30") → derivar.
        ...(f.startDate
          ? { dateStart: f.startDate, dateEnd: f.endDate || undefined }
          : deriveDatesFromRounds(players, year)),
        sourceUrl: f.source || undefined,
        roundsCount: maxRounds(valid) || undefined,
        // Cada pessoa uma vez: o GG repete o jogador no escalão e nas gerais
        // («Overall», «(WAGR)») — a Brocket Hall do Faldo dava 564 em vez de 244.
        playerCount: pessoas(valid),
        divisionCount: f.divisions.length,
        hasManuel: players.some((p) => isManuelByName(p.name)),
        hasPt: [...players, ...valid].some((p) => isPtCountry(p.country) || isManuelByName(p.name)),
        escalao: f.divisions.length === 1 ? f.divisions[0].division : undefined,
      });
      // Veteranos só com quem tem SCORES — um campo semeado (preField) ainda
      // não jogou e não deve contar como "presença" no índice.
      addVet(entryId, src.source, year, scored);
    }
  }
}

/* ── Run ── */
buildBluegolf();
buildDoral();
buildGgJob();

// Fallback final: torneios sem datas nos dados nem em round.date (JOB, WJGC 2025)
// recebem as datas oficiais curadas — só quando ainda não têm nenhuma.
for (const e of entries) {
  if ((e.dateStart || e.dateEnd) || !FALLBACK_DATES[e.id]) continue;
  e.dateStart = FALLBACK_DATES[e.id].dateStart;
  e.dateEnd = FALLBACK_DATES[e.id].dateEnd;
}

// Torneios ocultados da /major (sem PT/rivais conhecidos — só ocupam espaço).
// PT feminino joga o European LADIES' Team (fonte elg), não o Girls (egtc).
// PT masculino joga a Div. 2 (fonte eatc2), não a Div. 1 (eatc).
const HIDE_IDS = new Set(["egtc:2026", "eatc:2026"]);
{
  const before = entries.length;
  for (let i = entries.length - 1; i >= 0; i--) if (HIDE_IDS.has(entries[i].id)) entries.splice(i, 1);
  if (entries.length !== before) console.log(`  (ocultados ${before - entries.length} torneio(s): ${[...HIDE_IDS].join(", ")})`);
}

// ── WAGR: que provas do catálogo contam para o ranking mundial (pill «WAGR» nas cartas) ──
// Ligação feita À MÃO a 08/12/2026 (data + nome no public/data/wagr/wagr-events-list.json):
// a correspondência automática por palavras enganava-se (ex.: o JWGC casava com o UA Worlds).
// Vários ids = a prova tem mais de um evento WAGR (ex.: geral + U16). Prova nova → acrescentar aqui.
const WAGR_DO_CATALOGO = {
  "coc:2026": ["271053"], "optimist:2026:3": ["271153"], "uaworlds:2026": ["266898"], "uajt:2026": ["275894"],
  "mexnacional:2026": ["267823"], "interzonas:2026": ["268939"], "bjgt:2026": ["268531"],
  "ejo:2026": ["271334", "271335"], "ejt:2026:6": ["271737"], "eatc2:2026": ["270660"], "ebtc2:2026": ["270662"],
  "eowagr:2026": ["271261"], "eym:2026": ["271002"], "faldo:2026:12": ["265836"], "faldo:2026:4": ["271259"],
  "faldo:2026:10": ["273450"], "faldo:2026:8": ["270587"], "faldo:2026:3": ["273444"], "faldo:2026:6": ["271285"],
  "faldo:2026:1": ["274649"], "faldo:2026:7": ["273454"], "faldomadeira:2026": ["275971"], "faldo:2026:2": ["269078"],
  "fcg:2026": ["270869"], "fm:2026": ["270320"], "job:2026": ["268254"], "rockleague:2026:1": ["274497"],
  "rockleague:2026:3": ["274506"], "jwgc:2026": ["270704"], "fcgint:2026": ["270515"],
  "coc:2025": ["259266"], "bjgt:2025": ["255922"], "doral:2025": ["262770"], "ejt:2025:7": ["260189", "260190"],
  "eowagr:2025": ["259521"], "eym:2025": ["259211"], "fcg:2025": ["259046"], "fm:2025": ["258381"],
  "icopa:2025": ["265257"], "job:2025": ["255516"], "optimist:2025:3": ["259398"], "rockleague:2025:1": ["255849"],
  "rockleague:2025:2": ["261882"], "rockleague:2025:3": ["264165"],
  "coc:2024": ["234848"], "doral:2024": ["231013"], "bjgt:2024": ["231718"], "ejo:2024": ["235144", "235145"],
  "ejt:2024:6": ["252248", "252249"], "eym:2024": ["234764"], "fm:2024": ["233863"], "job:2024": ["231367"],
  "optimist:2024:3": ["234837"], "rockleague:2024:1": ["231703"],
  "coc:2023": ["224997"], "doral:2023": ["221460"], "ejo:2023": ["224574", "224575"], "eym:2023": ["224769"],
  "fm:2023": ["223998"], "job:2023": ["221808"], "optimist:2023:3": ["224969"],
  "doral:2022": ["159460"], "ejo:2022": ["75399", "75400"], "eym:2022": ["75585"], "fm:2022": ["74895"],
};
{
  const raw = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "wagr", "wagr-events-list.json"), "utf8"));
  const lista = Array.isArray(raw) ? raw : (raw.events || Object.values(raw).find(Array.isArray) || []);
  const porId = new Map(lista.map((w) => [String(w.id), w]));
  const semEvento = [];
  for (const e of entries) {
    const ids = WAGR_DO_CATALOGO[e.id];
    if (!ids) continue;
    const evs = ids.map((id) => porId.get(id)).filter(Boolean);
    if (evs.length !== ids.length) semEvento.push(e.id);
    if (!evs.length) continue;
    // A força que se mostra é a do evento mais forte (o geral, quando há também um U16).
    const forte = evs.reduce((a, b) => ((b.power || 0) > (a.power || 0) ? b : a));
    e.wagr = { ids, power: Math.round((forte.power || 0) * 10) / 10 };
  }
  const orfaos = Object.keys(WAGR_DO_CATALOGO).filter((id) => !entries.some((e) => e.id === id));
  if (semEvento.length || orfaos.length) {
    console.error(`WAGR: ids sem evento na lista (${semEvento.join(", ") || "—"}) ou provas que já não estão no catálogo (${orfaos.join(", ") || "—"})`);
    process.exitCode = 1;
  }
}

// Ordenar por ano desc, depois nome — só por estética do ficheiro (o shell reordena).
entries.sort((a, b) => (b.year - a.year) || String(a.name).localeCompare(String(b.name)));

// veteranIndex: só chaves com ≥2 presenças (o toggle usa threshold 3; ≥2 chega
// e poda milhares de one-offs → ficheiro muito mais pequeno). A chave é o vetKey
// (tokens ordenados) — o shell faz o lookup com o MESMO vetKey.
const veteranIndex = {};
for (const [k, r] of vet) if (r.entries.size >= 2) veteranIndex[k] = r.entries.size;

// Limpar undefined (JSON não os guarda, mas mantém o ficheiro enxuto).
for (const e of entries) for (const key of Object.keys(e)) if (e[key] === undefined) delete e[key];

const out = {
  generatedAt: new Date().toISOString(),
  source: "build-major-catalog.js",
  total: entries.length,
  veteranIndex,
  entries,
};

if (ILEGIVEIS.length) {
  console.error(`❌ build-major-catalog: ${ILEGIVEIS.length} ficheiro(s) de dados ilegíveis — o catálogo NÃO foi gravado:`);
  for (const m of ILEGIVEIS) console.error(`   · ${m}`);
  console.log(`::error::build-major-catalog: ${ILEGIVEIS.length} ficheiro(s) ilegíveis (${ILEGIVEIS[0]})`);
  process.exit(1);
}
// Guarda anti-encolhimento: um catálogo com menos de metade dos torneios do que
// está em disco não se grava (salvo --force) e o script acaba em erro.
const gravado = writeJsonGuarded(OUT, out, { count: (o) => (o.entries || []).length, failOnRefuse: true });
if (!gravado.written) process.exit(1);

// ── major-veterans.json: ranking de "internacionalizações" (tab da /major) ──
// Um jogador por linha, ≥2 torneios internacionais. Carregado LAZY só quando a
// tab abre (não pesa no arranque da página). Ordenado por nº de torneios desc.
// País dominante para DISPLAY. Ignora lixo sem letras (várias fontes GG metem
// ano de graduação/estado no campo país — ex: "2028"). Os filtros de região da
// tab usam os booleanos pt/usa (robustos), não esta string.
const modeCountry = (m) => {
  let best = null, bestN = -1;
  for (const [c, n] of m) {
    if (!/[a-z]/i.test(c)) continue; // sem letras → não é país
    if (n > bestN) { best = c; bestN = n; }
  }
  return best;
};
const rankPlayers = [...vet.values()]
  .filter((r) => r.entries.size >= 2)
  .map((r) => ({
    name: r.name,
    country: modeCountry(r.countries) || undefined,
    pt: r.pt || undefined,
    usa: r.usa || undefined,
    tournaments: r.entries.size,
    years: r.years.size,
    seriesCount: r.series.size,
    series: [...r.series].sort(),
    detail: [...r.entries].sort(),
  }))
  .sort((a, b) => b.tournaments - a.tournaments || b.years - a.years || a.name.localeCompare(b.name));
for (const p of rankPlayers) for (const k of Object.keys(p)) if (p[k] === undefined) delete p[k];

const VET_OUT = path.join(DATA_DIR, "major-veterans.json");
writeJsonAtomic(VET_OUT, {
  generatedAt: new Date().toISOString(),
  source: "build-major-catalog.js",
  tournamentsTotal: entries.length,
  count: rankPlayers.length,
  players: rankPlayers,
});

const withM = entries.filter((e) => e.hasManuel).length;
console.log(`major-catalog.json: ${entries.length} torneios, ${Object.keys(veteranIndex).length} veteranos (≥2), ${withM} com Manuel`);
console.log(`  → ${OUT}`);
console.log(`major-veterans.json: ${rankPlayers.length} jogadores (≥2 torneios)`);
console.log(`  → ${VET_OUT}`);
