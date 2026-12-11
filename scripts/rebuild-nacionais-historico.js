#!/usr/bin/env node
/**
 * rebuild-nacionais-historico.js
 *
 * Pipeline COMPLETO em Node, sem browser:
 *   1. Lê targets do fpg-nacionais-historico.json existente; se vazio,
 *      bootstrap via TournamentsLST + chunk5 hardcoded.
 *   2. ClassifLST por torneio → todos os players + roundScores.
 *   3. ScoreCard por player → federated_code.
 *   4. Cross-ref federados.json + federados-inativos.json → country + dob real.
 *   5. Save state incremental em .rebuild-nacionais-state.json.
 *   6. Escreve fpg-nacionais-historico.json directamente.
 *
 * Persistência: se script interrompido, retoma exactamente onde parou.
 * Protecção: NÃO sobrescreve historico se 0 torneios processados (mantém o anterior).
 *
 * --novos [--dry-run] (11/12/2026): procura na FPG (TournamentsLST do clube 000, todas as
 *   épocas) os Nacionais de Jovens/Clubes que ainda NÃO estão no ficheiro e junta-os, sem
 *   tocar nos que lá estão (os de 2026 têm inscrições e draws juntados à mão). Foi assim que
 *   entraram o Nacional de Jovens 2004 e o de Clubes 2010, que a primeira recolha deixou de
 *   fora porque os nomes vinham abreviados («CAMP. NACIONAL DE JOVENS SUB-12», «Camp. Nac.
 *   de Clubes»). A página «Histórico de Resultados» de competicoes.fpg.pt é só uma janela
 *   para esta mesma lista (iframe tournaments.asp, clube 000); nada antes de 2004.
 *
 * Pedidos pelo caminho público da FPG (scripts/lib/fpg-session.js); as cookies, se houver,
 * só como plano B.
 */

const fs = require("fs");
const path = require("path");
const { lisbonCivilDayStr } = require("../lib/helpers");
const { criarRoteador } = require("./lib/fpg-session");
const { writeJsonGuarded } = require("./lib/shrink-guard");

const ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(ROOT, "public", "data");
const HISTORICO_PATH = path.join(DATA_DIR, "fpg-nacionais-historico.json");
const FEDERADOS_PATH = path.join(DATA_DIR, "federados.json");
const FEDERADOS_INATIVOS_PATH = path.join(ROOT, "data-archive", "federados-inativos.json");
const STATE_PATH = path.join(DATA_DIR, ".rebuild-nacionais-state.json");
const COOKIES_PATH = path.join(ROOT, "api", ".scoring-datagolf-cookies.json");

// Cookies: só plano B — o caminho público não expira (ver scripts/lib/fpg-session.js).
let COOKIES = null;
try { COOKIES = JSON.parse(fs.readFileSync(COOKIES_PATH, "utf8")).cookieHeader || null; } catch { /* sem cookies: só o público */ }
const BASE = "https://scoring.datagolf.pt";
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "X-Requested-With": "XMLHttpRequest",
  Origin: BASE,
  Referer: BASE + "/pt/tournaments.aspx",
};

async function dgPostCookies(pathname, body, qs) {
  const res = await fetch(`${BASE}/pt/${pathname}${qs ? "?" + qs : ""}`, {
    method: "POST",
    headers: { ...HEADERS, Cookie: COOKIES },
    body: JSON.stringify(body),
  });
  const j = res.ok ? await res.json().catch(() => null) : null;
  const d = j && j.d;
  if (!d || d.Result !== "OK") {
    const e = new Error(`${pathname}: HTTP ${res.status}, Result=${d ? d.Result : "?"}`);
    e.status = 500; // o roteador tenta então o caminho público
    throw e;
  }
  return { Records: d.Records || [], TotalRecordCount: d.TotalRecordCount || 0, Result: "OK" };
}

const rot = criarRoteador({ dgPost: COOKIES ? dgPostCookies : undefined, info: (m) => console.log("[fpg] " + m) });

let _logFirstError = true;
/** Um pedido à FPG → `{ ok, records }`. `ok: false` = o pedido FALHOU (≠ lista vazia). */
async function api(pathname, body, qs) {
  try {
    const r = await rot.post(pathname, body, qs);
    return { ok: true, records: r.Records || [] };
  } catch (e) {
    if (_logFirstError) {
      console.error("[API ERROR]", pathname, "->", e.message);
      _logFirstError = false;
    }
    return { ok: false, records: [] };
  }
}

async function getClassif(ccode, tcode) {
  const body = {
    Classi: "1", tclub: ccode, tcode: tcode,
    classiforder: "1", classiftype: "I", classifroundtype: "A", scoringtype: "1",
    round: "4", members: "0", playertypes: "0", gender: "0",
    minagemen: "0", maxagemen: "999", minageladies: "0", maxageladies: "999",
    minhcp: "-8", maxhcp: "99", idfilter: "-1",
    jtStartIndex: "0", jtPageSize: "200", jtSorting: "classif_pos ASC",
  };
  return api("classif.aspx/ClassifLST", body, "jtStartIndex=0&jtPageSize=200&jtSorting=classif_pos+ASC");
}

/** Cartão de um jogador; `null` = a FPG não o tem; `{ erro: true }` = o pedido falhou. */
async function getScoreCard(scoreId, ccode, tcode) {
  try {
    const r = await api("classifAgregate.aspx/ScoreCard", {
      score_id: scoreId, tclub: ccode, tcode: tcode,
      scoringtype: "1", classiftype: "I", classifround: "",
    });
    if (!r.ok) return { erro: true };
    const records = r.records;
    if (records.length === 0) return null;
    const fed = records[0].federated_code || null;
    // Extrair hole-by-hole para cada ronda
    const rounds = records.map((r) => {
      const scores = [], pars = [], si = [], meters = [];
      for (let i = 1; i <= 18; i++) {
        scores.push(parseInt(r["gross_" + i]) || 0);
        pars.push(parseInt(r["par_" + i]) || 0);
        si.push(parseInt(r["stroke_index_" + i]) || 0);
        meters.push(parseInt(r["meters_" + i]) || 0);
      }
      const grossTot = scores.reduce((s, x) => s + (x > 0 ? x : 0), 0);
      return {
        round: r.round_number,
        gross: grossTot,
        scores, pars, si, meters,
        courseRating: r.course_rating || null,
        slope: r.slope || null,
        teeName: r.tee_name || null,
        teeColorId: r.tee_color_id || null,
      };
    });
    return { fed, rounds, parTotal: records[0].par_total || null, nholes: records[0].nholes || null };
  } catch { return null; }
}

function loadFederadosIndex() {
  console.log("[load] federados.json + federados-inativos.json...");
  const active = JSON.parse(fs.readFileSync(FEDERADOS_PATH, "utf8")).players || [];
  const inactive = fs.existsSync(FEDERADOS_INATIVOS_PATH)
    ? JSON.parse(fs.readFileSync(FEDERADOS_INATIVOS_PATH, "utf8")).players || []
    : [];
  const idx = {};
  for (const p of active) if (p.federation_code) idx[p.federation_code] = p;
  for (const p of inactive) if (p.federation_code && !idx[p.federation_code]) idx[p.federation_code] = p;
  console.log("[load]   active:", active.length, "inactive:", inactive.length, "indexed:", Object.keys(idx).length);
  return idx;
}

const CHUNK5_EXTRAS = [
  { ccode: "000", tcode: "10164", date: "2018-11-10", name: "Grande Final Drive Tour Sub 12 -Montado" },
  { ccode: "000", tcode: "10163", date: "2018-11-10", name: "Grande Final Drive Tour Sub 14-Feminino-Montado" },
  { ccode: "000", tcode: "10162", date: "2018-11-10", name: "Grande Final Drive Tour Sub 14-Masculino-Montado" },
  { ccode: "000", tcode: "10161", date: "2018-11-10", name: "Grande Final Drive Tour Sub 16-Feminino-Montado" },
  { ccode: "000", tcode: "10160", date: "2018-11-10", name: "Grande Final Drive Tour Sub 16-Masculino-Montado" },
  { ccode: "000", tcode: "10159", date: "2018-11-10", name: "Grande Final Drive Tour Sub 18-Feminino-Montado" },
  { ccode: "000", tcode: "10158", date: "2018-11-10", name: "Grande Final Drive Tour Sub 18-Masculino-Montado" },
  { ccode: "000", tcode: "10260", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 12" },
  { ccode: "000", tcode: "10259", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 14 S" },
  { ccode: "000", tcode: "10258", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 14 H" },
  { ccode: "000", tcode: "10257", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 16 S" },
  { ccode: "000", tcode: "10256", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 16 H" },
  { ccode: "000", tcode: "10255", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 18 S" },
  { ccode: "000", tcode: "10254", date: "2019-11-02", name: "Grande Final Drive Tour - Montado - Sub 18 H" },
  { ccode: "000", tcode: "10464", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 12" },
  { ccode: "000", tcode: "10463", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 14 & 12 S" },
  { ccode: "000", tcode: "10462", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 14 H" },
  { ccode: "000", tcode: "10461", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 16 S" },
  { ccode: "000", tcode: "10460", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 16 H" },
  { ccode: "000", tcode: "10459", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 18 S" },
  { ccode: "000", tcode: "10458", date: "2021-11-20", name: "Grande Final Drive Tour CN Jovens Sub 18 H" },
  { ccode: "000", tcode: "10579", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub18 S" },
  { ccode: "000", tcode: "10578", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub18 H" },
  { ccode: "000", tcode: "10577", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub16 S" },
  { ccode: "000", tcode: "10576", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub16 H" },
  { ccode: "000", tcode: "10575", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub14 S" },
  { ccode: "000", tcode: "10574", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub14 H" },
  { ccode: "000", tcode: "10573", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub12 S" },
  { ccode: "000", tcode: "10572", date: "2022-11-12", name: "Grande Final Drive Tour CN Jovens Sub12 H" },
  { ccode: "000", tcode: "10689", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub18 S" },
  { ccode: "000", tcode: "10688", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub18 H" },
  { ccode: "000", tcode: "10687", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub16 S" },
  { ccode: "000", tcode: "10686", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub16 H" },
  { ccode: "000", tcode: "10685", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub14 S" },
  { ccode: "000", tcode: "10684", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub14 H" },
  { ccode: "000", tcode: "10683", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub12 S" },
  { ccode: "000", tcode: "10682", date: "2023-11-04", name: "Grande Final Drive Tour CN Jovens - Sub12 H" },
  { ccode: "000", tcode: "10807", date: "2024-11-23", name: "Final Nacional Drive Tour Sub-18 S" },
  { ccode: "000", tcode: "10806", date: "2024-11-23", name: "Final Nacional Drive Tour Sub-18 H" },
  { ccode: "000", tcode: "10805", date: "2024-11-23", name: "Final Nacional Drive Tour Sub 16 S" },
  { ccode: "000", tcode: "10804", date: "2024-11-23", name: "Final Nacional Drive Tour Sub-16 H" },
  { ccode: "000", tcode: "10803", date: "2024-11-23", name: "Final Nacional Drive Tour Sub-14 S" },
  { ccode: "000", tcode: "10802", date: "2024-11-23", name: "Final Nacional Drive Tour Sub-14 H" },
  { ccode: "988", tcode: "10256", date: "2025-06-27", name: "Campeonato Nacional de Jovens Sub 10 H" },
  { ccode: "988", tcode: "10255", date: "2025-06-27", name: "Campeonato Nacional de Jovens Sub 12 S" },
  { ccode: "988", tcode: "10254", date: "2025-06-27", name: "Campeonato Nacional de Jovens Sub 12 H" },
];

async function fetchTargetsFromFPG() {
  console.log("[bootstrap] a procurar via TournamentsLST (clube 000, todas as épocas)...");
  const all = [];
  // Todas as páginas (eram 475 a 11/12/2026; o tecto antigo de 500 cortaria as mais antigas).
  for (let start = 0; start < 10000; start += 100) {
    const r = await api(
      "tournaments.aspx/TournamentsLST",
      {
        ClubCode: "000", dtIni: "", dtFim: "", CourseName: "",
        TournCode: "", TournName: "Sub",
        jtStartIndex: String(start), jtPageSize: "100",
        jtSorting: "started_at DESC",
      },
      "jtStartIndex=" + start + "&jtPageSize=100&jtSorting=started_at%20DESC",
    );
    // Uma lista que falha a meio não passa por «não há mais torneios».
    if (!r.ok) throw new Error("TournamentsLST falhou (jtStartIndex=" + start + ")");
    all.push(...r.records);
    if (r.records.length < 100) break;
  }
  function categorize(n) {
    // Os nomes antigos vêm abreviados («CAMP. NACIONAL DE JOVENS SUB-12», 2004;
    // «Camp. Nac. de Clubes Sub-18 - 2010»): por extenso antes de comparar.
    const t = (n || "").toLowerCase()
      .replace(/\bcamp\.\s*/g, "campeonato ")
      .replace(/\bnac\.\s*/g, "nacional ");
    if (/drive\s+challenge/.test(t)) return null;
    if (/drive\s+tour/.test(t)) return null;
    if (/^drive\s/.test(t)) return null;
    if (/campeonato\s+nacional.*de\s+clubes/.test(t)) return "Clubes";
    if (/campeonato\s+nacional.*(jovens|sub)/.test(t)) return "Jovens";
    return null;
  }
  const targets = all
    .filter((t) => categorize(t.description))
    .map((t) => {
      const m = String(t.started_at).match(/\/Date\((\d+)/);
      return {
        ccode: t.club_code, tcode: t.code,
        date: m ? lisbonCivilDayStr(parseInt(m[1])) : null, // meia-noite Lisboa; UTC dava dia -1 no verão
        name: t.description, campo: t.course_description || "",
        circuit: "FPG-NAC", escalao: "", tipo: categorize(t.description),
      };
    });
  for (const e of CHUNK5_EXTRAS) {
    targets.push({ ...e, campo: "", circuit: "FPG-NAC", escalao: "", tipo: "Jovens" });
  }
  console.log("[bootstrap] " + targets.length + " torneios (TournamentsLST: " + all.length + " + chunk5: " + CHUNK5_EXTRAS.length + ")");
  return targets;
}

async function loadTargets() {
  if (fs.existsSync(HISTORICO_PATH)) {
    try {
      const h = JSON.parse(fs.readFileSync(HISTORICO_PATH, "utf8"));
      const tournaments = h.tournaments || [];
      if (tournaments.length > 0) {
        return tournaments.map((t) => ({
          ccode: t.ccode, tcode: t.tcode, name: t.name, date: t.date,
          campo: t.campo || "", circuit: t.circuit || "FPG-NAC",
          escalao: t.escalao || "", tipo: t.tipo || "Jovens",
        }));
      }
    } catch {}
  }
  return await fetchTargetsFromFPG();
}

function loadState() {
  if (!fs.existsSync(STATE_PATH)) return { tournaments: {} };
  try {
    const s = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    // Cleanup: remover entries com 0 players (de runs falhados anteriores)
    const cleaned = {};
    let pruned = 0;
    for (const [k, v] of Object.entries(s.tournaments || {})) {
      if (v && (v.players || []).length > 0) {
        cleaned[k] = v;
      } else {
        pruned++;
      }
    }
    if (pruned > 0) {
      console.log("[state] auto-cleanup: removidas " + pruned + " entries vazias do state file");
    }
    return { tournaments: cleaned };
  } catch { return { tournaments: {} }; }
}
function saveState(state) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(state));
}

function detectEscalao(name) {
  const m = (name || "").match(/sub\s*-?\s*(\d{1,2})/i);
  return m ? "Sub-" + m[1] : "";
}

async function processTournament(t) {
  const { ok, records } = await getClassif(t.ccode, t.tcode);
  if (!ok) throw new Error("ClassifLST falhou");
  const players = [];
  for (const p of records) {
    const rs = [];
    ["classif_r1", "classif_r2", "classif_r3", "classif_r4"].forEach((k, i) => {
      const v = String(p[k] || "").trim();
      if (v && v !== "0" && /^\d+$/.test(v)) {
        rs.push({ round: i + 1, gross: parseInt(v), scores: [], pars: [] });
      }
    });
    players.push({
      scoreId: p.score_id, pos: parseInt(p.classif_pos) || null,
      name: p.player_name, club: p.player_club_description,
      grossTotal: parseInt(p.gross_total) || (p.classif_total ? parseInt(p.classif_total) : null),
      toPar: typeof p.to_par_total === "string" ? parseInt(p.to_par_total) || 0 : p.to_par_total,
      hcpExact: p.exact_hcp, hcpPlay: p.play_hcp,
      fedCode: null,
      sex: p.player_gender === "M" || p.player_gender === "F" ? p.player_gender : null,
      age: p.player_age, course: t.campo,
      roundScores: rs,
    });
  }
  let cardErrors = 0;
  for (let i = 0; i < players.length; i += 5) {
    const batch = players.slice(i, i + 5);
    const cards = await Promise.all(batch.map(async (p) => [p, await getScoreCard(p.scoreId, t.ccode, t.tcode)]));
    for (const [p, sc] of cards) {
      if (sc && sc.erro) { cardErrors++; continue; }
      if (!sc) continue;
      if (sc.fed) p.fedCode = sc.fed;
      if (sc.parTotal) p.parTotal = sc.parTotal;
      if (sc.nholes) p.nholes = sc.nholes;
      // Substituir roundScores pelos hole-by-hole (já tinha só gross + arrays vazios)
      if (sc.rounds && sc.rounds.length > 0) p.roundScores = sc.rounds;
    }
  }
  // Cartões que falharam não ficam gravados como «sem cartão»: a prova fica para a próxima corrida.
  if (cardErrors > 0) throw new Error(cardErrors + " cartões falharam");
  const maxRounds = players.reduce((m, p) => Math.max(m, (p.roundScores || []).length), 1);
  return {
    name: t.name, ccode: t.ccode, tcode: t.tcode, date: t.date,
    campo: t.campo, circuit: t.circuit,
    escalao: t.escalao || detectEscalao(t.name), tipo: t.tipo,
    rounds: maxRounds, playerCount: players.length, players,
  };
}

function enrichWithFederados(tournament, federadosIdx) {
  const tournYear = parseInt((tournament.date || "").slice(0, 4));
  for (const p of tournament.players || []) {
    if (p.fedCode) {
      const fp = federadosIdx[p.fedCode];
      if (fp) {
        if (fp.birthdate) p.dob = fp.birthdate;
        if (fp.country_prefix) p.country = fp.country_prefix;
        if (fp.gender && !p.sex) p.sex = fp.gender;
        continue;
      }
    }
    if (typeof p.age === "number" && p.age > 0 && tournYear) {
      const yob = tournYear - p.age;
      if (yob >= 1980 && yob <= 2030) p.dob = (yob + "-06-01");
    }
  }
}

async function main() {
  const targets = await loadTargets();
  if (targets.length === 0) {
    console.error("[ABORT] 0 targets — verifica cookies");
    process.exit(1);
  }
  const federadosIdx = loadFederadosIndex();
  const state = loadState();

  console.log("[run] " + targets.length + " torneios alvo, " + Object.keys(state.tournaments).length + " já feitos");
  const pending = targets.filter((t) => !state.tournaments[t.ccode + "/" + t.tcode]);
  console.log("[run] pendentes: " + pending.length);

  let processed = 0;
  let emptyCount = 0;
  const start = Date.now();
  for (const t of pending) {
    try {
      const result = await processTournament(t);
      if ((result.players || []).length === 0) {
        emptyCount++;
        if (emptyCount <= 3) console.warn("  [empty] " + t.ccode + "/" + t.tcode);
        if (emptyCount >= 5) {
          console.error("\n[ABORT] 5+ torneios vazios — cookies expirados?");
          break;
        }
        continue;
      }
      emptyCount = 0;
      enrichWithFederados(result, federadosIdx);
      state.tournaments[t.ccode + "/" + t.tcode] = result;
      processed++;
      if (processed % 5 === 0) {
        const elapsed = ((Date.now() - start) / 1000).toFixed(1);
        const rate = processed / parseFloat(elapsed);
        const eta = Math.ceil((pending.length - processed) / rate);
        const totFeds = Object.values(state.tournaments).reduce((s, t) => s + (t.players || []).filter((p) => p.fedCode).length, 0);
        const totCountry = Object.values(state.tournaments).reduce((s, t) => s + (t.players || []).filter((p) => p.country).length, 0);
        console.log("  [" + processed + "/" + pending.length + "] " + t.ccode + "/" + t.tcode + " (" + t.date + ") — " + elapsed + "s, ETA " + eta + "s | feds:" + totFeds + " country:" + totCountry);
        saveState(state);
      }
    } catch (e) {
      console.warn("  [warn] " + t.ccode + "/" + t.tcode + " falhou: " + e.message);
    }
  }
  saveState(state);

  // Filtrar torneios sem players (e.g. Sub-10 F 2026 com tcode 10944 e 0 inscritos)
  const tournaments = Object.values(state.tournaments)
    .filter((t) => (t.players || []).length > 0)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  if (tournaments.length === 0) {
    console.error("[ABORT] 0 torneios processados");
    process.exit(1);
  }

  const { lastUpdated, ...resto } = totais(tournaments);
  gravar({ lastUpdated, source: "rebuild-nacionais-historico.js", ...resto, tournaments });
}

/** Cabeçalho do ficheiro: data (ISO — a página lê os 10 primeiros caracteres) e contagens. */
function totais(tournaments) {
  const totalPlayers = tournaments.reduce((s, t) => s + (t.players || []).length, 0);
  const totalScorecards = tournaments.reduce((s, t) => s + (t.players || []).reduce((s2, p) => s2 + (p.roundScores || []).length, 0), 0);
  const withFed = tournaments.reduce((s, t) => s + (t.players || []).filter((p) => p.fedCode).length, 0);
  const withCountry = tournaments.reduce((s, t) => s + (t.players || []).filter((p) => p.country).length, 0);
  return {
    lastUpdated: new Date().toISOString(),
    totalTournaments: tournaments.length,
    totalPlayers, totalScorecards,
    enrichmentStats: {
      playersWithFed: withFed,
      playersWithCountry: withCountry,
      coverage: ((withFed / totalPlayers) * 100).toFixed(1) + "%",
    },
  };
}

function gravar(out) {
  const w = writeJsonGuarded(HISTORICO_PATH, out, {
    count: (d) => (d.tournaments || []).length, maxDrop: 0.05, label: "fpg-nacionais-historico", failOnRefuse: true,
  });
  if (!w.written) return;
  console.log("\n[ok] " + out.totalTournaments + " torneios escritos");
  console.log("     " + out.totalPlayers + " jogadores | " + out.totalScorecards + " scorecards");
  console.log("     " + out.enrichmentStats.playersWithFed + " com fedCode (" + out.enrichmentStats.coverage + ") | " +
    out.enrichmentStats.playersWithCountry + " com country");
}

/**
 * --novos: junta os Nacionais que a FPG tem e o ficheiro não. Os que já lá estão ficam
 * exactamente como estão (inscrições, draws e notas juntados à mão incluídos).
 */
async function juntarNovos({ dryRun }) {
  // Ilegível é erro, nunca «vazio» (senão ia tudo como novo).
  const h = JSON.parse(fs.readFileSync(HISTORICO_PATH, "utf8"));
  const existentes = h.tournaments || [];
  if (existentes.length === 0) throw new Error("fpg-nacionais-historico.json sem torneios — correr sem --novos");
  const tem = new Set(existentes.map((t) => t.ccode + "/" + t.tcode));
  const alvos = (await fetchTargetsFromFPG()).filter((t) => !tem.has(t.ccode + "/" + t.tcode));
  console.log("[novos] " + alvos.length + " na FPG e não no ficheiro:");
  for (const t of alvos) console.log("   " + t.date + " " + t.ccode + "/" + t.tcode + " [" + t.tipo + "] " + t.name + " — " + t.campo);
  if (dryRun || alvos.length === 0) {
    if (alvos.length === 0) process.exitCode = 2; // nada de novo
    return;
  }
  const federadosIdx = loadFederadosIndex();
  const novos = [];
  let falhas = 0;
  for (const t of alvos) {
    try {
      const r = await processTournament(t);
      if ((r.players || []).length === 0) { console.log("   [vazio] " + t.ccode + "/" + t.tcode + " — a FPG não tem classificação; fica de fora"); continue; }
      enrichWithFederados(r, federadosIdx);
      novos.push(r);
      console.log("   [ok] " + t.ccode + "/" + t.tcode + " " + r.name + ": " + r.players.length + " jogadores");
    } catch (e) {
      falhas++;
      console.warn("   [falhou] " + t.ccode + "/" + t.tcode + ": " + e.message + " — fica para a próxima corrida");
    }
  }
  if (falhas) process.exitCode = 1;
  if (novos.length === 0) return;
  // Mais recentes primeiro, como o resto do ficheiro (sort estável: a ordem dos outros não mexe).
  const tournaments = [...existentes, ...novos].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  // Mesmas chaves, pela mesma ordem (o _consolidationNote fica onde estava).
  gravar({ ...h, ...totais(tournaments), tournaments });
}

const ARGS = process.argv.slice(2);
if (ARGS.includes("--novos")) {
  juntarNovos({ dryRun: ARGS.includes("--dry-run") }).catch((e) => { console.error("[ERRO]", e.message); process.exitCode = 1; });
} else {
  main();
}
