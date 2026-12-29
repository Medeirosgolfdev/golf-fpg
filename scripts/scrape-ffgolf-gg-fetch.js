/**
 * scripts/scrape-ffgolf-gg-fetch.js
 *
 * Rota GolfGenius por `fetch` puro para os torneios FFG cujo `scrape-ffgolf.js`
 * (Playwright) devolve 0 jogadores. Causa (2026-07-04): a página `/pages/{gg_page}`
 * de alguns torneios (Internationaux U14, Grand Prix National U12…) embebe o
 * widget `next_round` em vez do leaderboard — o iframe não tem jogadores. Os
 * resultados vivem no widget `tournament_results` da league, que se busca por
 * `fetch` (o mesmo motor do scrape-golfgenius-node.js / scrape-fsga.js).
 *
 * Fluxo:
 *   1. discoverDivisions(/pages/{gg_page}, {gg_league}) → {title, lid, divisions}
 *   2. scrapeEdition() → JobFile (jogadores + rondas + par por campo, sem browser)
 *   3. converte JobFile → formato `ffgolf/{year}_{slug}.json` que a FFGPage lê
 *      (mesmo shape do scrape-ffgolf.js: course/courses/players/rounds).
 *
 * Só grava se houver jogadores (não cria ficheiros vazios). Complementa o
 * scrape-ffgolf.js: corre-se A SEGUIR, para os slugs que ele não conseguiu.
 *
 * USO:
 *   node scripts/scrape-ffgolf-gg-fetch.js                       # catálogo: só os sem ficheiro/vazios
 *   node scripts/scrape-ffgolf-gg-fetch.js --year 2026
 *   node scripts/scrape-ffgolf-gg-fetch.js --slug internationaux-de-france-u14-garcons-challenge-alexis-godillot
 *   node scripts/scrape-ffgolf-gg-fetch.js --force                # re-fetch mesmo com ficheiro já preenchido
 *     (provas acabadas há mais de 3 dias nunca se relêem, nem com --force; só pedindo-as por --slug)
 *   node scripts/scrape-ffgolf-gg-fetch.js --skip-scorecards      # rápido (só leaderboard)
 *
 * Exit codes: 0 = gravou algo, 2 = nada novo, 1 = erro.
 */
const fs = require("fs");
const { writeJsonGuarded } = require("./lib/shrink-guard");
const { ficheiroFechado, contarCartoes } = require("./lib/ffgolf-prova-fechada.js");
const path = require("path");
const { scrapeEdition, GG } = require("./scrape-fsga.js");
const { discoverDivisions } = require("./scrape-golfgenius-node.js");
const { applyCourseOverride } = require("./lib/ffgolf-course-overrides.js");
const { fetchCourseStats } = require("./lib/gg-course-stats.js");
const { preserveTeesheet } = require("./lib/ffgolf-teesheet-preserve.js");

/**
 * Enriquece `out.course`/`out.courses` com par+metros+SI REAIS do widget
 * course_statistics do GolfGenius. Escolhe como principal o tee cujo par TOTAL
 * bate com o par inferido dos scorecards (para os scores alinharem); se nenhum
 * bater, o tee mais longo. Todos os tees ficam em `courses[]`. Marca a origem.
 */
async function applyCourseStats(out, lid) {
  let tees;
  try { tees = await fetchCourseStats(lid); } catch { tees = []; }
  if (!tees || !tees.length) return;

  out.courses = tees.map((c) => ({
    teeName: c.teeName || "", courseName: out.course.name || "",
    par: c.par, meters: c.meters, si: c.si,
    parTotal: c.parTotal, metersTotal: c.metersTotal,
  }));

  const inferredParTotal = out.course.parTotal;
  const primary = tees.find((c) => c.parTotal === inferredParTotal) || tees[0];
  out.course.par = primary.par;
  out.course.meters = primary.meters;
  out.course.si = primary.si;
  out.course.parTotal = primary.parTotal;
  out.course.metersTotal = primary.metersTotal;
  if (primary.teeName) out.course.tee = primary.teeName;
  out.course.parSource = "course_analytics";
  out.course.metersSource = "course_analytics";
  console.log(`     📐 course_statistics: ${tees.length} tee(s) · principal ${out.course.tee || "?"} par ${primary.parTotal} · ${primary.metersTotal}m`);
}

const OUT_DIR = path.resolve(__dirname, "../public/data/ffgolf");
const CATALOG_PATH = path.resolve(__dirname, "../public/data/ffgolf-catalog.json");
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

const args = process.argv.slice(2);
const getArg = (n, d = null) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const yearArg = getArg("year") ? parseInt(getArg("year"), 10) : null;
const slugArg = getArg("slug");
const force = args.includes("--force");
const skipScorecards = args.includes("--skip-scorecards");

const sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
const toPos = (p) => { const n = parseInt(String(p.pos || "").replace(/^T/i, ""), 10); return isNaN(n) ? null : n; };
const GG_MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};
/** "Tue, July 22" (+ ano do torneio) → "2026-07-22". null se não parsear. */
function isoFromGgDate(txt, year) {
  if (!txt || !year) return null;
  const m = String(txt).match(/([A-Za-z]+)\s+(\d{1,2})\b/);
  if (!m) return null;
  const mon = GG_MONTHS[m[1].toLowerCase()];
  if (!mon) return null;
  const day = parseInt(m[2], 10);
  if (!(day >= 1 && day <= 31)) return null;
  return `${year}-${String(mon).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Soma dos gross das rondas — null se alguma ronda não tiver gross (total incerto). */
const grossSum = (rounds) =>
  rounds.length && rounds.every((r) => typeof r.gross === "number") ? sum(rounds.map((r) => r.gross)) : null;

/**
 * Provas que só publicam o ±par (GP National U12 2026): com uma única volta e o MESMO par
 * total em todos os tees, as pancadas são par + ±par — conferido com o EGR jogador a jogador
 * (29/12/2026). Com várias voltas, tees de pares diferentes ou sem par oficial não se deriva nada.
 */
function totaisDoPar(out) {
  const pares = new Set((out.courses || []).map((c) => c.parTotal).filter((n) => n > 0));
  if (pares.size !== 1 || !out.dateStart || out.dateStart !== out.dateEnd) return 0;
  const [par] = pares;
  let n = 0;
  for (const p of out.players) {
    if (p.total != null || p.toPar == null || p.rounds.length || p.roundScores.length) continue;
    p.total = par + p.toPar;
    p.roundScores = [p.total];
    n++;
  }
  if (n) out.rounds = Math.max(out.rounds, 1);
  return n;
}

/** JobFile (scrapeEdition) → formato ffgolf/{year}_{slug}.json (lido pela FFGPage). */
function jobfileToFfgolf(jf, t, lid) {
  const players = [];
  const seenId = new Set();
  for (const dv of jf.divisions || []) {
    for (const p of dv.players || []) {
      if (p.detailId && seenId.has(p.detailId)) continue; // dedup entre divisões
      if (p.detailId) seenId.add(p.detailId);
      const rounds = (p.rounds || []).map((r, i) => {
        const scores = Array.isArray(r.scores) ? r.scores : [];
        return {
          round: i + 1,
          gross: r.gross,
          scores,
          f9: scores.length >= 9 ? sum(scores.slice(0, 9)) : 0,
          b9: scores.length >= 18 ? sum(scores.slice(9, 18)) : 0,
          // Data da ronda ("Tue, July 22" nas header rows do scorecard GG). Sem
          // isto os ficheiros ffgolf/*.json ficavam SEM data nenhuma — e é a
          // data que faz a ordenação na /ffg e o guard anti-falso-gémeo.
          date: r.date || null,
          dateIso: isoFromGgDate(r.date, t.year),
        };
      });
      players.push({
        id: p.detailId || null,
        pos: toPos(p),
        name: p.name,
        // Nacionalidade: o motor (inferCountry) LÊ o país da afiliação quando
        // esta o traz ("… , ES" → ES) — isso é dado real e preserva-se. Mas
        // devolve "US" como RECURSO quando não consegue parsear, e o código
        // antigo virava esse "US" em "FR" por ser prova francesa. Ambos são
        // invenção: num tracker de um miúdo PT em provas estrangeiras, marcar
        // franceses/desconhecidos como FR (ou US) estraga o filtro 🇵🇹 PT.
        // → Mantém o país REAL; o recurso "US" fica VAZIO.
        country: (p.country && p.country !== "US") ? p.country : null,
        club: p.location || null,
        hcp: null,
        // Alguns eventos (CFJ U12 Garçons 2026) não publicam coluna "total" —
        // derivamos da soma dos gross das rondas. O `toPar` do GG é sempre
        // respeitado: é to-par a sério, contra o par REAL do campo, e é mais
        // fiável do que recalculá-lo com o par que inferimos dos marcadores
        // do scorecard (que pode estar errado — ver ffgolf-course-overrides).
        total: p.total ?? grossSum(rounds),
        toPar: p.toPar ?? null,
        roundScores: p.roundGross || [],
        division: dv.division,
        rounds,
      });
    }
  }
  players.sort((a, b) => (a.total == null ? 1 : b.total == null ? -1 : a.total - b.total));

  // Campo principal = divisão com par definido + mais jogadores.
  const withPar = (jf.divisions || []).filter((d) => Array.isArray(d.par) && d.par.length === 18);
  const mainDiv = [...withPar].sort((a, b) => (b.players?.length || 0) - (a.players?.length || 0))[0] || null;
  const par = mainDiv?.par || [];
  const course = {
    name: jf.course || "", tee: mainDiv?.teeName || "",
    par, meters: [], si: [],
    parTotal: mainDiv?.parTotal || (par.length ? sum(par) : 0), metersTotal: 0,
  };
  const courses = withPar.map((d) => ({
    teeName: d.teeName || "", courseName: jf.course || "",
    par: d.par, meters: [], si: [], parTotal: d.parTotal || sum(d.par), metersTotal: 0,
  }));
  const nRounds = players.reduce((m, p) => Math.max(m, p.roundScores.length, p.rounds.length), 0);

  // Datas do evento = min/max das datas das rondas de todos os jogadores.
  const allIso = players.flatMap((p) => p.rounds.map((r) => r.dateIso).filter(Boolean)).sort();

  const out = {
    tournament: jf.tournament || t.title || t.slug,
    slug: t.slug, year: t.year, section: t.section || "grands-prix-jeunes",
    // Sem cartões não há datas nas voltas: valem as do evento no GolfGenius. Sem data
    // nenhuma a prova nunca se dá por acabada (ffgolf-prova-fechada) e relia-se sempre.
    dateStart: allIso[0] || jf.startDate || null,
    dateEnd: allIso[allIso.length - 1] || jf.endDate || null,
    source: `${GG}/pages/${t.gg_page}`, gg_page: t.gg_page, gg_league: lid || t.gg_league || null,
    stats_page: null, scrapedAt: new Date().toISOString(),
    course, courses,
    rounds: nRounds,
    format: `${(jf.divisions || []).length} divisão(ões) via tournament_results (fetch)`,
    divisions: (jf.divisions || []).map((d) => d.division),
    players, events: [],
  };

  // ⚠ PROVENIÊNCIA DO PAR. Sem override, o par vem INFERIDO dos marcadores do
  // scorecard (círculo=birdie, quadrado=bogey): um buraco sem marcador em
  // jogador nenhum sai errado. Medido no CFJ U12 Garçons 2026: inferido dava
  // 75, o cartão oficial é 71 (errado nos buracos 2, 13, 14 e 17). Marcar a
  // origem para que ninguém a jusante o tome por dado oficial.
  out.course.parSource = "inferido-marcadores";
  out.course.metersSource = null; // o GG não expõe metros nesta rota

  // Cartão oficial (par + metros por buraco) ganha ao par inferido dos marcadores.
  const ov = applyCourseOverride(out);
  // Só é «cartão oficial» quando o override traz par/metros — um override só
  // com CR/Slope/PCC (para o SD) não substitui o course_statistics do GG.
  if (ov && ((Array.isArray(ov.par) && ov.par.length) || (Array.isArray(ov.meters) && ov.meters.length))) {
    out.course.parSource = "cartao-oficial";
    out.course.metersSource = "cartao-oficial";
    console.log(`     🗂  cartão oficial aplicado: ${out.course.tee || "?"} · par ${out.course.parTotal} · ${out.course.metersTotal}m`);
  } else {
    console.log(`     ⚠ par INFERIDO dos marcadores (${out.course.parTotal}) — sem cartão oficial; metros vazios`);
  }

  return out;
}

/**
 * Página GG com VÁRIAS provas empilhadas em cada ronda (Internationaux U14 2025:
 * «Boys - Garçons» e «Girls - Filles» no mesmo widget) — o discoverDivisions
 * agrupa pelo <select> de rondas e fica só com o 1.º v2tid, e as raparigas
 * saíam com os rapazes. Com `gg_event` no catálogo (texto do nome do evento GG)
 * escolhe-se o v2tid certo pelo nome. 22/10/2026.
 */
async function pickEventByName(t, lid) {
  const ua = { "User-Agent": "Mozilla/5.0" };
  const w = await (await fetch(`${GG}/leagues/${lid}/widgets/tournament_results?page_id=${t.gg_page}`, { headers: ua })).text();
  const v2s = [...new Set([...w.matchAll(/v2tournaments\/(\d+)/g)].map((m) => m[1]))];
  const want = String(t.gg_event).toLowerCase();
  for (const v2 of v2s) {
    try {
      const j = await (await fetch(`${GG}/v2tournaments/${v2}`, { headers: { ...ua, Accept: "application/json" } })).json();
      const name = String(j?.event?.name || "").replace(/\s+/g, " ").trim();
      if (name.toLowerCase().includes(want)) return { label: name, v2tid: v2 };
    } catch { /* evento sem JSON → seguinte */ }
  }
  return null;
}

function needsFetch(outPath) {
  if (!slugArg && ficheiroFechado(outPath)) return false; // prova acabada: o que está gravado fica
  if (force) return true;
  if (!fs.existsSync(outPath)) return true;
  try { return (JSON.parse(fs.readFileSync(outPath, "utf8")).players || []).length === 0; }
  catch { return true; }
}

if (require.main === module) (async () => {
  const cat = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  let list = (cat.tournaments || cat).filter((t) => t.gg_page);
  if (yearArg) list = list.filter((t) => t.year === yearArg);
  if (slugArg) list = list.filter((t) => t.slug === slugArg);

  console.log(`🇫🇷 FFG GolfGenius (fetch) — ${list.length} torneios GG no catálogo`);
  let saved = 0, skipped = 0, empty = 0, errors = 0;

  for (const t of list) {
    const outPath = path.join(OUT_DIR, `${t.year}_${t.slug}.json`);
    if (!needsFetch(outPath)) { skipped++; continue; }
    try {
      const disc = await discoverDivisions(`${GG}/pages/${t.gg_page}`, t.gg_league || undefined);
      if (!disc.divisions?.length) { console.log(`   ⚠ ${t.slug}: sem divisões`); empty++; continue; }
      // Dedup por v2tid: em torneios sem divisões reais, o <select> lista as RONDAS
      // (Qualification R1/R2/Final) e todas resolvem para o MESMO v2tid (o leaderboard
      // agregado). Sem isto, scrapávamos 3× e contávamos os jogadores 3×.
      const seenV2 = new Set();
      let divisions = disc.divisions.filter((d) => (seenV2.has(d.v2tid) ? false : seenV2.add(d.v2tid)));
      if (t.gg_event) {
        const ev = await pickEventByName(t, disc.lid);
        if (!ev) { console.log(`   ⚠ ${t.slug}: evento «${t.gg_event}» não encontrado na página`); empty++; continue; }
        console.log(`   🎯 gg_event «${t.gg_event}» → ${ev.label} (${ev.v2tid})`);
        divisions = [ev];
      }
      const jf = await scrapeEdition(
        { name: t.title || disc.title, year: t.year, divisions },
        { skipScorecards, soToPar: true, semEquipas: true }
      );
      const ffg = jobfileToFfgolf(jf, t, disc.lid);
      if (!ffg.players.length) { console.log(`   ⚠ ${t.slug}: 0 jogadores mesmo por tournament_results`); empty++; continue; }
      // Distâncias REAIS via course_statistics do GolfGenius (Node puro). Só
      // quando não há já cartão oficial curado (esse é autoritativo). Traz par
      // + metros + SI por buraco de cada tee — substitui o par inferido.
      if (ffg.course.metersSource !== "cartao-oficial") {
        await applyCourseStats(ffg, disc.lid);
        const derivados = ffg.course.parSource === "course_analytics" ? totaisDoPar(ffg) : 0;
        if (derivados) console.log(`     ➕ ${derivados} total(is) a partir do ±par (par ${ffg.course.parTotal})`);
      }
      // Preservar o enriquecimento do tee-sheet scraper (draws + hcp) — o
      // re-fetch do leaderboard não os traz e apagava-os (caso CFJ U12 2026).
      const kept = preserveTeesheet(outPath, ffg);
      if (kept.draws || kept.hcps) console.log(`     tee sheet preservado: ${kept.draws} ronda(s) de draw, ${kept.hcps} hcp(s)`);
      // O GolfGenius às vezes responde sem cartões (24/12/2026): nunca trocar cartões por vazio,
      // nem com --force (que aqui só quer dizer «reler»).
      if (!skipScorecards || contarCartoes(ffg)) {
        const g = writeJsonGuarded(outPath, ffg, { count: contarCartoes, maxDrop: 0.3, force: false, label: `${path.basename(outPath)} (cartões)` });
        if (!g.written) { errors++; continue; }
      } else if (fs.existsSync(outPath)) {
        console.log(`   skip ${t.slug}: --skip-scorecards não substitui um ficheiro que já existe`); skipped++; continue;
      } else writeJsonGuarded(outPath, ffg, { force: true });
      saved++;
      console.log(`   💾 ${t.year}_${t.slug}: ${ffg.players.length} jogadores${ffg.course.par.length ? " (par OK)" : ""}`);
    } catch (e) {
      errors++;
      console.log(`   ❌ ${t.slug}: ${String(e.message).slice(0, 80)}`);
    }
  }

  console.log(`\n✅ Gravados: ${saved} · Já OK/saltados: ${skipped} · Sem jogadores: ${empty} · Erros: ${errors}`);
  // Falhas sem nada gravado = erro (antes saía 2 e o workflow ficava verde).
  process.exit(saved > 0 ? 0 : errors > 0 ? 1 : 2);
})().catch((e) => { console.error("❌", e); process.exit(1); });

module.exports = { jobfileToFfgolf, totaisDoPar };
