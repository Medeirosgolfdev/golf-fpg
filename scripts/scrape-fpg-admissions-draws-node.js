#!/usr/bin/env node
/**
 * scripts/scrape-fpg-admissions-draws-node.js (2026-04-22)
 * ═════════════════════════════════════════════════════════════════════════
 * Substitui os browser-scripts:
 *   - browser-scrape-fpg-admissions-draws.js (F12 em scoring.datagolf.pt)
 *   - browser-scrape-fpg-draws-only.js       (F12 em scoring-pt.datagolf.pt)
 *   - scrape-fpg-admissions-draws.js         (legacy Node, não funcionava)
 *
 * Usa o gateway canónico linkpage.aspx (ack universal) em modo Node puro,
 * com cookies de scoring.fpg.pt capturadas pelo refresh-all-cookies.js.
 *
 * URLs (ambos redirigem para as páginas alvo com sessão aquecida):
 *   admissions: /lists/linkpage.aspx?page=admissions&club=X&tourn=Y&ack=XH256YF450
 *   draw:       /lists/linkpage.aspx?page=draw&club=X&tourn=Y&round=N&ack=8428ACK987
 *
 * SCOPE: scripts/fpg-admissions-scope.json (333 torneios)
 *
 * OUTPUT: public/data/fpg-admissions-draws.json
 *   Formato idêntico ao gerado por merge-fpg-admissions-draws.js — mantém
 *   compatibilidade total com a UI existente.
 *
 * MERGE LOGIC (aditivo, preserva bons):
 *   - Nunca descarta dados bons existentes
 *   - Rejeita admissions/draws "_suspect" (tcode reutilizado pela FPG:
 *     data da página difere da esperada por >30 dias)
 *   - Substitui vazio por bom; nunca bom por vazio
 *
 * COOKIES:
 *   FPG_ADMISSIONS_COOKIES (env) OU api/.fpg-admissions-cookies.json
 *
 * USAGE:
 *   node scripts/scrape-fpg-admissions-draws-node.js            # full scope
 *   node scripts/scrape-fpg-admissions-draws-node.js --tcodes 10941,10937,10935
 *   node scripts/scrape-fpg-admissions-draws-node.js --tcodes 10576 --ccode 004  # club != 000
 *   node scripts/scrape-fpg-admissions-draws-node.js --tcodes 004:10576,000:10941 # ccode por torneio
 *   node scripts/scrape-fpg-admissions-draws-node.js --since 2026-01-01  # só torneios >= esta data
 *   node scripts/scrape-fpg-admissions-draws-node.js --year 2026
 *   node scripts/scrape-fpg-admissions-draws-node.js --concurrency 3     # default
 *
 * EXIT CODES (compatíveis com GitHub Actions):
 *   0 — há novidades / dados novos (faz commit)
 *   1 — erro fatal (workflow falha)
 *   2 — sem novidades (não commita, mas não é erro)
 * ═════════════════════════════════════════════════════════════════════════
 */
"use strict";

const fs = require("fs");
const { writeAtomic } = require("./lib/atomic-write");
const path = require("path");
const { parseAdmissions, parseAdmissionsPt, parseDraw } = require("./fpg-admissions-draw-parser.js");
const { lisbonCivilDayStr } = require("../lib/helpers");
const { Sessao, BASE_PT } = require("./lib/fpg-session.js");
const { juntarDesistentes } = require("./lib/desistentes.cjs");
// Nomes das séries do Drive e do Circuito Portugal Golf (ex-AQUAPOR): a mesma regra do site.
const { DRIVE_NOME_RE, CPG_NOME_RE } = require("./lib/drive-points.cjs");
const { torneiosFuturosDoIndice } = require("./lib/fpg-eventos.js");

/* ── Paths ──────────────────────────────────────────────────────────────── */
const REPO = path.resolve(__dirname, "..");
const SCOPE_FILE  = path.join(__dirname, "fpg-admissions-scope.json");
const OUT_FILE    = path.join(REPO, "public", "data", "fpg-admissions-draws.json");
const BACKUP_FILE = path.join(REPO, "data-archive", "fpg-admissions-draws.backup.json");

/* ── CLI ────────────────────────────────────────────────────────────────── */
const args = process.argv.slice(2);
function argVal(flag, def) {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : def;
}
// --ccode: club code default aplicado a TODOS os tcodes que não tragam o seu
// próprio prefixo. Ex: --ccode 004 --tcodes 10576  →  club=004.
const DEFAULT_CCODE = (() => {
  const v = argVal("--ccode", null);
  return v ? String(v).trim().padStart(3, "0") : null;
})();
// --tcodes aceita "10576", "004:10576" ou "004/10576" (ccode por torneio).
// O ccode por-torneio sobrepõe-se ao --ccode global; ambos se sobrepõem ao scope.
const FILTER_TCODE_SPECS = (argVal("--tcodes", "") || "")
  .split(",").map(s => s.trim()).filter(Boolean)
  .map(tok => {
    const m = tok.match(/^(?:(\d{1,4})[:/])?(\d+)$/);
    if (!m) { console.warn(`[adm-draws] --tcodes: token ignorado "${tok}"`); return null; }
    return {
      ccode: m[1] ? String(m[1]).padStart(3, "0") : DEFAULT_CCODE,  // null = herdar do scope
      tcode: m[2],
    };
  })
  .filter(Boolean);
const FILTER_TCODES = FILTER_TCODE_SPECS.map(s => s.tcode);
let   FILTER_SINCE  = argVal("--since", null);
// Aceitar sintaxe "Nd" (N dias atrás) além de YYYY-MM-DD. Exemplo: --since 4d
if (FILTER_SINCE && /^\d+d$/i.test(FILTER_SINCE)) {
  const days = parseInt(FILTER_SINCE, 10);
  const isoDate = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);
  console.log(`[adm-draws] --since ${FILTER_SINCE} → ${isoDate}`);
  FILTER_SINCE = isoDate;
}
const FILTER_YEAR   = argVal("--year", null);
/* --force-adm: a lista de inscritos nova GANHA mesmo que tenha MENOS jogadores
 * do que a guardada. Por omissão o merge recusa descidas (protege contra fontes
 * parciais/falhadas), mas isso também bloqueia dois casos legítimos:
 *   • desistências reais (o torneio passa de 15 para 12 inscritos);
 *   • re-scrapes para CORRIGIR dados já guardados — foi o caso do fix dos
 *     handicaps plus (2026-07-18): os valores estavam errados mas a contagem
 *     era igual ou maior, por isso o merge dava "inalterado" e nada mudava.
 * Só usar com --tcodes (escolha explícita), como a trava de congelamento. */
const FORCE_ADM     = process.argv.includes("--force-adm");
const CONCURRENCY   = parseInt(argVal("--concurrency", "3"), 10);
// --max-rounds: override EXPLÍCITO do utilizador. Quando não passado, o script
// deteta o nº de rondas por torneio (via t.rounds conhecido ou sondagem dinâmica).
const MAX_ROUNDS_EXPLICIT = process.argv.includes("--max-rounds");
const MAX_ROUNDS    = parseInt(argVal("--max-rounds", "4"), 10);
// Tecto de segurança para a sondagem dinâmica (FPG não tem >4 rondas em juvenis/absolutos).
const HARD_CAP_ROUNDS = 6;
const DELAY_MS      = parseInt(argVal("--delay", "150"), 10);
const AUTO_EXTEND   = args.includes("--auto-extend");

const ACK_ADMISSIONS = "XH256YF450";
const ACK_DRAW       = "8428ACK987";
const ACK_TOURNLIST  = "XH256YF45T";  // entry-gate scoring-pt.datagolf.pt
// O ack universal não abre todos os clubes: o 985/10246 (Final Drive Tour 2026)
// dá Param_Errors?Err=400 com ele e só entra com o ack do link da própria FPG.
// Esses acks vivem no scope (campo `ack` da entrada) e só valem para as inscrições.

/* ── Cookies ────────────────────────────────────────────────────────────── */
const { loadCookieHeader } = require("./lib/cookies");
const COOKIE = loadCookieHeader({
  envVars: ["FPG_ADMISSIONS_COOKIES"],
  file: path.join(REPO, "api", ".fpg-admissions-cookies.json"),
  label: "[adm-draws]",
});
// Fallback: scoring.datagolf.pt (para torneios que param-error em scoring.fpg.pt)
const COOKIE_DG = loadCookieHeader({
  envVars: ["DATAGOLF_SCORING_COOKIES"],
  file: path.join(REPO, "api", ".scoring-datagolf-cookies.json"),
  label: "[adm-draws/datagolf]",
  exitOnFail: false,  // opcional — não abortar se não tiver cookies datagolf
}) || null;

/* ── Scope (construído em main para suportar --auto-extend async) ───────── */
if (!fs.existsSync(SCOPE_FILE)) {
  console.error(`[adm-draws] ERRO: scope em falta: ${SCOPE_FILE}`);
  process.exit(1);
}
const manualScope = JSON.parse(fs.readFileSync(SCOPE_FILE, "utf8"));
console.log(`[adm-draws] Scope manual: ${manualScope.length} torneios`);

/* ── HTTP ───────────────────────────────────────────────────────────────── */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const BASE_HEADERS = {
  "User-Agent": UA,
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "pt-PT,pt;q=0.9,en-US;q=0.8,en;q=0.7",
  "Accept-Encoding": "gzip, deflate, br",
  "Cookie": COOKIE,
  "Upgrade-Insecure-Requests": "1",
  "Referer": "https://scoring.fpg.pt/",
};

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

/* Warmup único do entry-gate scoring-pt.datagolf.pt — necessário antes de
 * tentar URLs directas (tournAdmissions.aspx). Feito no máximo uma vez por run. */
let _dgWarmupDone = false;
async function ensureDgWarmup() {
  if (_dgWarmupDone || !COOKIE_DG) return;
  const warmupUrl = `https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=${ACK_TOURNLIST}`;
  try {
    const r = await fetch(warmupUrl, {
      headers: { ...BASE_HEADERS, "Cookie": COOKIE_DG, "Referer": "https://scoring.datagolf.pt/" },
      redirect: "follow",
    });
    await r.text();
    console.log(`[adm-draws] datagolf warmup HTTP ${r.status}`);
    _dgWarmupDone = true;
  } catch (e) {
    console.warn(`[adm-draws] datagolf warmup falhou: ${e.message}`);
  }
}

async function fetchLinkpage(ccode, tcode, page, round, ackAdmissions) {
  const ack = page === "admissions" ? (ackAdmissions || ACK_ADMISSIONS) : ACK_DRAW;
  // 1) scoring.fpg.pt/lists/linkpage.aspx (caminho canónico)
  let url = `https://scoring.fpg.pt/lists/linkpage.aspx?page=${page}&club=${ccode}&tourn=${tcode}&ack=${ack}`;
  if (round) url += `&round=${round}`;
  try {
    const res = await fetch(url, { headers: BASE_HEADERS, redirect: "follow" });
    const txt = await res.text();
    const paramErr = /Param_Errors|Err=999|<title>Param Error/.test(txt);
    if (!paramErr) return { ok: res.ok, status: res.status, html: txt, paramErr, url };

    if (COOKIE_DG) {
      // 2) scoring.datagolf.pt/pt/linkpage.aspx (domínio gémeo)
      const urlDg = `https://scoring.datagolf.pt/pt/linkpage.aspx?page=${page}&club=${ccode}&tourn=${tcode}&ack=${ack}${round ? `&round=${round}` : ""}`;
      try {
        const resDg = await fetch(urlDg, {
          headers: { ...BASE_HEADERS, "Cookie": COOKIE_DG, "Referer": "https://scoring.datagolf.pt/" },
          redirect: "follow",
        });
        const txtDg = await resDg.text();
        const paramErrDg = /Param_Errors|Err=999|<title>Param Error/.test(txtDg);
        if (!paramErrDg) {
          console.log(`[adm-draws] fallback linkpage datagolf.pt: ${ccode}/${tcode} ${page}`);
          return { ok: resDg.ok, status: resDg.status, html: txtDg, paramErr: false, url: urlDg };
        }
      } catch { /* continua para tentativa 3 */ }

      // 3) URL directa tournAdmissions.aspx / draw.asp (para ccodes que não suportam linkpage)
      //    Requer warmup do entry-gate primeiro (seta DG_Lists_URL server-side).
      await ensureDgWarmup();
      let urlDirect;
      if (page === "admissions") {
        urlDirect = `https://scoring.datagolf.pt/pt/tournAdmissions.aspx?ccode=${ccode}&tcode=${tcode}`;
      } else {
        // draws: scoring-pt.datagolf.pt/scripts/draw.asp
        urlDirect = `https://scoring-pt.datagolf.pt/scripts/draw.asp?club=${ccode}&tourn=${tcode}&round_number=${round || 1}&LANG_TXT=PT&ack=${ACK_TOURNLIST}`;
      }
      try {
        const resDirect = await fetch(urlDirect, {
          headers: { ...BASE_HEADERS, "Cookie": COOKIE_DG, "Referer": "https://scoring.datagolf.pt/" },
          redirect: "follow",
        });
        const txtDirect = await resDirect.text();
        const paramErrDirect = /Param_Errors|Err=999|<title>Param Error/.test(txtDirect);
        if (!paramErrDirect) console.log(`[adm-draws] fallback directo: ${ccode}/${tcode} ${page}`);
        return { ok: resDirect.ok, status: resDirect.status, html: txtDirect, paramErr: paramErrDirect, url: urlDirect };
      } catch (e3) { /* todas as tentativas falharam */ }
    }

    return { ok: res.ok, status: res.status, html: txt, paramErr, url };
  } catch (e) {
    return { ok: false, error: e.message, url };
  }
}

/* ── Suspect detection ──────────────────────────────────────────────────── */
function daysBetween(a, b) {
  if (!a || !b) return null;
  const pa = Date.parse(a), pb = Date.parse(b);
  if (isNaN(pa) || isNaN(pb)) return null;
  return Math.round(Math.abs(pa - pb) / 86400000);
}
function markSuspect(parsed, expectedDate) {
  if (!parsed || parsed.error) return parsed;
  if (!parsed.date || !expectedDate) return parsed;
  const d = daysBetween(parsed.date, expectedDate);
  if (d != null && d > 30) {
    parsed._suspect = true;
    parsed._suspectDays = d;
  }
  return parsed;
}

/* ── Inscritos PÚBLICOS (sem cookies) ───────────────────────────────────────
   `scoring-pt.datagolf.pt/scripts/admissions.asp` é o gémeo público da
   tournAdmissions.aspx: responde a fetch simples, sem cookies e com qualquer
   um dos acks universais (medido 2026-08-20 nos 4 acks conhecidos, todos com a
   mesma resposta). Traz menos campos (sem posição de inscrição, data de
   registo, VAC nem reservas), por isso é FALLBACK e nunca primeira escolha —
   mas salva o scrape quando as cookies de `scoring.fpg.pt` expiram, que é o
   estado normal entre refrescos manuais. */
async function fetchAdmissionsPt(ccode, tcode) {
  const url = `https://scoring-pt.datagolf.pt/scripts/admissions.asp?club=${ccode}&tourn=${tcode}&LANG_TXT=PT&ack=${ACK_ADMISSIONS}`;
  try {
    const res = await fetch(url, { headers: BASE_HEADERS, redirect: "follow" });
    const html = await res.text();
    const paramErr = /Param_Errors|Err=999|<title>Param Error/.test(html);
    return { ok: res.ok, status: res.status, html, paramErr, url };
  } catch (e) {
    return { ok: false, error: e.message, url };
  }
}

/* ── Inscritos pela sessão PÚBLICA completa (sem cookies) ───────────────────
   Medido 2026-10-22 (985/10246, Final Drive Tour): o `admissions.asp` público
   passou a responder só com o gate JavaScript `datalinkpt.html` (o `fetch`
   simples já não traz a tabela). O browser monta então o
   `1PreparePage.aspx?page=admissions`, que emite a sessão e redirecciona para a
   própria `tournAdmissions.aspx` — a MESMA página das cookies, com todos os
   campos (posição, registo, reservas). Reconstruímos esse passo como nas
   listas/WHS do `lib/fpg-session.js`. */
async function fetchAdmissionsSessaoPublica(ccode, tcode) {
  try {
    const s = new Sessao({ base: BASE_PT });
    await s.get("https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=" + ACK_TOURNLIST);
    const r = await s.get(`${BASE_PT}/1PreparePage.aspx?user=fpguser&page=admissions&ccode=${ccode}&tcode=${tcode}&pagelang=PT`);
    const ok = r.status === 200 && /tournAdmissions\.aspx/i.test(r.url || "") &&
               !/Runtime Error|Server Error in|Param_Errors|Err=999/i.test(r.html);
    return { ok, html: r.html };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* ── Scrape uma admissions ──────────────────────────────────────────────── */
async function scrapeAdmissions(t) {
  const r = await fetchLinkpage(t.ccode, t.tcode, "admissions", null, t.ack);
  const primary = (r.ok && !r.paramErr) ? markSuspect(parseAdmissions(r.html), t.date) : null;
  if (primary && !primary.error && (primary.players?.length ?? 0) > 0) return primary;

  // Sessão pública completa (1PreparePage) — mesma página e mesmos campos das cookies.
  const sp = await fetchAdmissionsSessaoPublica(t.ccode, t.tcode);
  if (sp.ok) {
    const parsedSp = markSuspect(parseAdmissions(sp.html), t.date);
    if (!parsedSp.error && (parsedSp.players?.length ?? 0) > 0) {
      console.log(`[adm-draws] sessão pública (1PreparePage): ${t.ccode}/${t.tcode} · ${parsedSp.players.length} inscritos`);
      return parsedSp;
    }
  }

  // Caminho autenticado falhou ou veio vazio → tentar o gémeo público.
  const pt = await fetchAdmissionsPt(t.ccode, t.tcode);
  if (pt.ok && !pt.paramErr) {
    const parsedPt = markSuspect(parseAdmissionsPt(pt.html), t.date);
    if (!parsedPt.error && (parsedPt.players?.length ?? 0) > 0) {
      console.log(`[adm-draws] fallback admissions.asp (público): ${t.ccode}/${t.tcode} · ${parsedPt.players.length} inscritos`);
      return parsedPt;
    }
  }

  if (primary) return primary;   // lista vazia legítima (torneio sem inscritos)
  return { error: r.paramErr ? "param-errors" : `http-${r.status || "err"}`, players: [] };
}

/* ── Scrape draws — deteta o nº de rondas ───────────────────────────────────
   Tecto de rondas a sondar, por ordem de prioridade:
     1) --max-rounds explícito (override do utilizador)
     2) t.rounds conhecido (vem do pull-torneios/tracking via auto-extend)
     3) sondagem dinâmica até HARD_CAP, parando na 1ª ronda "não publicada"
        (param-error ou grupos vazios) que surja DEPOIS de já termos apanhado
        rondas — isto é o fim da sequência. Erros HTTP transitórios (5xx/rede)
        NÃO terminam a sondagem (tenta-se a ronda seguinte).
   ─────────────────────────────────────────────────────────────────────────── */
async function scrapeDraws(t) {
  const out = {};
  const known = Number(t.rounds);
  const dynamic = !MAX_ROUNDS_EXPLICIT && !(Number.isFinite(known) && known > 0);
  const ceiling = MAX_ROUNDS_EXPLICIT ? MAX_ROUNDS
                : (Number.isFinite(known) && known > 0) ? Math.min(known, HARD_CAP_ROUNDS)
                : HARD_CAP_ROUNDS;

  let got = 0;
  for (let round = 1; round <= ceiling; round++) {
    const r = await fetchLinkpage(t.ccode, t.tcode, "draw", round);
    // Erro HTTP transitório (não é param-error): saltar esta ronda mas continuar.
    if (!r.ok && !r.paramErr) continue;
    const parsed = (!r.paramErr) ? parseDraw(r.html) : { error: "param-errors" };
    const published = parsed && !parsed.error && parsed.groups && parsed.groups.length > 0;
    if (!published) {
      // Ronda não publicada. Em modo dinâmico, se já apanhámos rondas, é o fim
      // da sequência → parar (evita sondar rondas inexistentes desnecessariamente).
      if (dynamic && got > 0) break;
      continue;
    }
    out[round] = markSuspect(parsed, t.date);
    got++;
    await sleep(DELAY_MS);
  }
  return out;
}

/* ── Concurrency pool ───────────────────────────────────────────────────── */
async function runPool(items, workerFn, concurrency) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const i = idx++;
      try {
        const r = await workerFn(items[i], i);
        results[i] = r;
      } catch (e) {
        results[i] = { error: e.message };
      }
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

/* ── Merge aditivo (preserva dados bons existentes) ─────────────────────── */
function admScore(a, tournDate) {
  if (!a || a.error) return 0;
  if (a._suspect) return -1;
  return a.players?.length ?? 0;
}
function drawsScore(d, tournDate) {
  if (!d) return 0;
  let total = 0, suspect = false;
  for (const dr of Object.values(d)) {
    if (dr?._suspect) suspect = true;
    if (dr?.groups?.length > 0) total += dr.groups.length;
  }
  return suspect ? -1 : total;
}
function cleanSuspectAdm(a, tournDate) {
  if (!a || a.error) return a;
  if (a._suspect) {
    return { error: `dados suspect apagados: tcode reutilizado (${a._suspectDays}d de delta)`, players: [] };
  }
  return a;
}
function cleanSuspectDraws(draws, tournDate) {
  if (!draws) return {};
  const out = {};
  for (const [r, d] of Object.entries(draws)) {
    if (!d || d._suspect) continue;
    out[r] = d;
  }
  return out;
}

/* ── Congelamento de draws de eventos passados ──────────────────────────────
   Os draws de um torneio NÃO mudam depois de o evento ocorrer (o jogo já foi
   jogado). Passados >2 dias do fim do evento, congelamos: não voltamos a
   scrapeá-lo. Isto poupa requests E elimina o risco de sobrescrever um draw bom
   quando a FPG reutiliza o tcode num torneio novo.
   O fim do evento é estimado a partir do nº de rondas já capturadas
   (date + (maxRound-1)). Só congela quando JÁ existem draws na base — assim um
   evento passado que NUNCA teve draw capturado ainda pode ser backfilled. */
const DRAW_FREEZE_BUFFER_DAYS = 2;
function addDaysISO(iso, n) {
  const d = new Date(String(iso) + "T00:00:00Z");
  if (isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function drawsAreFrozen(prevEntry, scopeDate) {
  if (!prevEntry || !prevEntry.draws) return false;
  if (prevEntry._manual) return true;  // curado à mão → sempre congelado
  const roundNums = Object.entries(prevEntry.draws)
    .filter(([, d]) => (d?.groups?.length ?? 0) > 0)
    .map(([r]) => Number(r))
    .filter(Number.isFinite);
  if (roundNums.length === 0) return false;  // sem draws → permite backfill
  const startDate = prevEntry.date || scopeDate;
  const endDate = addDaysISO(startDate, Math.max(...roundNums) - 1);
  if (!endDate) return false;
  const cutoff = addDaysISO(endDate, DRAW_FREEZE_BUFFER_DAYS);
  const today = new Date().toISOString().slice(0, 10);
  return today > cutoff;
}

/* ═════════════════════════════════════════════════════════════════════════
   AUTO-EXTEND — expande scope manual com 2 fontes extra:
     Fonte 2 (passiva): JSONs locais gerados por outros workflows
                        (drive-data, jovens, pull-torneios, SdS)
     Fonte 3 (activa):  POST a TournamentsLST com warmup obrigatório ao
                        entry-gate, filtrado por INCLUDES/EXCLUDES
   Devolve array normalizado: [{ccode, tcode, date, name, expectedYear, _src}]
   ═════════════════════════════════════════════════════════════════════════ */

/* Filtros da Fonte 3 (TournamentsLST): */
const INCLUDE_RX = [
  /\bjunior\b/i,
  /\bPJA\b/i,
  /\bjovens?\b/i,
  /\bsub[-\s]?(10|12|14|16|18|25)\b/i,
  // Drive/Aquapor (2026-07-10): descoberta automática dos torneios FUTUROS do
  // circuito Drive — a DrivePage injecta-os na sidebar (auto-detecção por nome
  // em fpg-admissions-draws.json) com tabs Inscrições/Draw + live. Os passados
  // já vinham via Fonte 2 (drive-data-*/aquapor-data-* mensais).
  // /chall/ como prefixo: nomes longos vêm abreviados em pontos arbitrários
  // ("Drive Chall Tejo-…", "Drive Challe Tejo-Power…"). Circuito Portugal Golf
  // = o antigo AQUAPOR (2027–).
  DRIVE_NOME_RE,
  CPG_NOME_RE,
];
const INCLUDE_CCODES = new Set(["007"]);  // Santo da Serra: qualquer torneio
const EXCLUDE_RX = [
  /\bflint?stones?\b/i,
  /quarta.?feira.*europeia/i,
];

function matchesIncludes(name, ccode) {
  if (INCLUDE_CCODES.has(String(ccode).padStart(3, "0"))) return true;
  return INCLUDE_RX.some(rx => rx.test(name || ""));
}
function matchesExcludes(name) {
  return EXCLUDE_RX.some(rx => rx.test(name || ""));
}

/* Parsear timestamp .NET "/Date(1772323200000)/" → YYYY-MM-DD.
   Meia-noite em hora de Lisboa — toISOString() dava dia -1 no verão. */
function dotNetToIsoDate(s) {
  if (!s) return null;
  const m = String(s).match(/\d+/);
  if (!m) return null;
  const ms = parseInt(m[0], 10);
  if (!Number.isFinite(ms)) return null;
  return lisbonCivilDayStr(ms);
}

/* Fonte 2: scan de JSONs locais (torneios já descobertos por outros workflows).
   Aceita filtro `sinceDate` para evitar carregar histórico irrelevante. */
function scanLocalJsons(sinceDate = null) {
  const DATA_DIR = path.join(REPO, "public", "data");
  const patterns = [
    /^drive-data-\d{4}-\d{2}\.json$/,
    /^aquapor-data-\d{4}-\d{2}\.json$/,
    /^jovens_\d{4}\.json$/,
    /^pull-torneios.*\.json$/,
    /^santo-da-serra-tournaments\.json$/,
  ];
  const seen = new Map();
  let files = [];
  try { files = fs.readdirSync(DATA_DIR).filter(f => patterns.some(rx => rx.test(f))); }
  catch { return []; }

  let totalRead = 0, totalKept = 0;
  for (const f of files) {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf8"));
      const arr = Array.isArray(j) ? j : (j.tournaments || j.torneios || []);
      for (const t of arr) {
        totalRead++;
        const ccode = String(t.ccode || t.club_code || "").padStart(3, "0");
        const tcode = String(t.tcode || t.code || "");
        const name  = t.name || t.description || t.nome || "";
        const date  = t.date || t.data || dotNetToIsoDate(t.started_at);
        const rounds = Number(t.rounds || t.nrounds || t.numRounds) || null;
        if (!ccode || !tcode || !date) continue;
        // Filtro temporal interno — evita carregar histórico irrelevante
        if (sinceDate && date < sinceDate) continue;
        const key = `${ccode}/${tcode}`;
        // Preserva o mais recente se duplicado (datas podem divergir entre fontes)
        if (!seen.has(key) || (seen.get(key).date || "") < date) {
          seen.set(key, {
            ccode, tcode, name, date,
            ...(rounds ? { rounds } : {}),
            expectedYear: date.slice(0, 4),
            _src: `json:${f}`,
          });
          totalKept++;
        }
      }
    } catch (e) {
      console.warn(`[adm-draws] scanLocalJsons: falhou a ler ${f}: ${e.message}`);
    }
  }
  if (sinceDate) {
    console.log(`[adm-draws] auto-extend Fonte 2: ${seen.size} torneios (filtro interno date >= ${sinceDate}; ${totalRead} examinados)`);
  }
  return [...seen.values()];
}

/* Fonte 3: POST a TournamentsLST com warmup obrigatório + filtros */
async function scanFpgTournamentsLst() {
  const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
  // Scoring.datagolf.pt é o domínio gémeo; usar cookies do .scoring-datagolf-cookies.json
  let dgCookie = "";
  try {
    if (process.env.DATAGOLF_SCORING_COOKIES) {
      dgCookie = process.env.DATAGOLF_SCORING_COOKIES;
    } else {
      const fp = path.join(REPO, "api", ".scoring-datagolf-cookies.json");
      if (fs.existsSync(fp)) {
        const j = JSON.parse(fs.readFileSync(fp, "utf8"));
        if (j.cookieHeader) dgCookie = j.cookieHeader;
      }
    }
  } catch { /* ignora */ }
  if (!dgCookie) {
    console.warn("[adm-draws] auto-extend Fonte 3 skipped — sem cookies scoring.datagolf.pt");
    return [];
  }

  // 1) WARMUP obrigatório via entry-gate (documentado CLAUDE.md):
  //    scoring-pt.datagolf.pt seta cookies nos dois subdomínios + valida sessão
  const warmupUrl = `https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=${ACK_TOURNLIST}`;
  try {
    const r = await fetch(warmupUrl, {
      headers: {
        "User-Agent": UA, "Cookie": dgCookie,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-PT,pt;q=0.9",
      },
      redirect: "follow",
    });
    await r.text();
    console.log(`[adm-draws] auto-extend warmup entry-gate HTTP ${r.status}`);
  } catch (e) {
    console.warn(`[adm-draws] auto-extend warmup falhou: ${e.message} — abortar Fonte 3`);
    return [];
  }

  // Helper: chamada paginada a TournamentsLST. Devolve array de records.
  async function callTournamentsLst({ clubCode, dtIni }) {
    const all = [];
    let startIndex = 0;
    const pageSize = 200;
    while (true) {
      const qs = `jtStartIndex=${startIndex}&jtPageSize=${pageSize}&jtSorting=` + encodeURIComponent("started_at DESC");
      const body = {
        ClubCode: String(clubCode),
        dtIni: dtIni || "",
        dtFim: "",
        CourseName: "", TournCode: "", TournName: "",
        jtStartIndex: String(startIndex), jtPageSize: String(pageSize), jtSorting: "started_at DESC",
      };
      try {
        const r = await fetch(`https://scoring.datagolf.pt/pt/tournaments.aspx/TournamentsLST?${qs}`, {
          method: "POST",
          headers: {
            "User-Agent": UA,
            "Content-Type": "application/json; charset=utf-8",
            "X-Requested-With": "XMLHttpRequest",
            "Accept": "application/json, text/javascript, */*; q=0.01",
            "Origin": "https://scoring.datagolf.pt",
            "Referer": "https://scoring.datagolf.pt/pt/tournaments.aspx",
            "Cookie": dgCookie,
          },
          body: JSON.stringify(body),
        });
        if (!r.ok) return all;
        const j = await r.json();
        const d = j.d || j;
        if (d.Result !== "OK") return all;
        const page = d.Records || [];
        all.push(...page);
        if (page.length < pageSize) break;  // esgotou
        startIndex += pageSize;
        if (startIndex >= 2000) break;  // limite de segurança (10 páginas)
      } catch { return all; }
    }
    return all;
  }

  // 2) Query PRINCIPAL — todos os clubes, últimos N dias
  const defaultDaysBack = 30;
  const filterDaysBack = FILTER_SINCE
    ? Math.max(defaultDaysBack, Math.ceil((Date.now() - new Date(FILTER_SINCE).getTime()) / 86400000))
    : defaultDaysBack;
  const dtIni = new Date(Date.now() - filterDaysBack * 86400000).toISOString().slice(0, 10);
  let records = await callTournamentsLst({ clubCode: "0", dtIni });
  console.log(`[adm-draws] TournamentsLST (ClubCode=0, dtIni=${dtIni}): ${records.length} torneios`);

  // 2b) Queries DEDICADAS por ccode em INCLUDE_CCODES — apanha TODOS os
  //     torneios desses clubes, sem filtro temporal, com paginação. Importante
  //     para clubes com muitos torneios semanais (ex: CGSS Santo da Serra)
  //     que ficariam truncados pela query principal.
  for (const ccode of INCLUDE_CCODES) {
    const extra = await callTournamentsLst({ clubCode: ccode, dtIni: "" });
    console.log(`[adm-draws] TournamentsLST (ClubCode=${ccode}, sem filtro): ${extra.length} torneios`);
    records = records.concat(extra);
  }

  // 3) Deduplicar por ccode/tcode (queries principal + dedicadas podem sobrepor-se)
  const seenKey = new Set();
  const uniqueRecords = [];
  for (const rec of records) {
    const k = `${rec.club_code}/${rec.code}`;
    if (seenKey.has(k)) continue;
    seenKey.add(k);
    uniqueRecords.push(rec);
  }

  // 4) Filtrar por INCLUDE/EXCLUDE
  const out = [];
  let inc = 0, exc = 0;
  for (const rec of uniqueRecords) {
    const ccode = String(rec.club_code || "").padStart(3, "0");
    const tcode = String(rec.code || "");
    const name  = rec.description || "";
    const date  = dotNetToIsoDate(rec.started_at);
    if (!ccode || !tcode || !date) continue;
    if (matchesExcludes(name)) { exc++; continue; }
    if (!matchesIncludes(name, ccode)) continue;
    inc++;
    out.push({
      ccode, tcode, name, date,
      expectedYear: date.slice(0, 4),
      _src: "tournamentsLst",
    });
  }
  console.log(`[adm-draws] auto-extend Fonte 3: ${records.length} torneios do TournamentsLST (${uniqueRecords.length} únicos) → ${inc} incluídos (${exc} excluídos)`);
  return out;
}

/* Fonte 4: PROBE de tcodes sequenciais — descoberta de torneios FUTUROS dos
   organizadores Drive/Aquapor.
   A TournamentsLST NÃO devolve torneios futuros (confirmado 2026-07-10 via
   scripts/probe-tournlist-future.js: max(started_at) = hoje; ClubCode=982
   parava no 6º Drive Challenge de 28/06 na véspera do 7º). Mas cada
   organizador aloca tcodes SEQUENCIALMENTE (Madeira: 5º=10212-16,
   6º=10227-31, 7º=10232-36) e a página de admissions passa a existir mal as
   inscrições abrem. Estratégia: para cada ccode "organizador Drive" (≥2
   torneios com nome drive/aquapor no scope∪base), sondar admissions dos
   tcodes acima do máximo conhecido até PROBE_MISS_STOP falhas consecutivas
   (tecto PROBE_AHEAD). Página válida → entra no scope com a data REAL da
   página (passa o filtro --since do cron e alinha com o markSuspect). */
const DRIVE_ORG_NAME_RX = [DRIVE_NOME_RE, CPG_NOME_RE];
const PROBE_AHEAD = 20;      // tecto de sondagem acima do máximo conhecido
const PROBE_MISS_STOP = 5;   // pára após N tcodes seguidos sem página válida
const PROBE_GAP_BACK = 12;   // backfill de buracos ABAIXO do máximo (ex: 10232
                             // quando 10233/34 foram scrapados à mão primeiro)

async function scanDriveFutureProbes(known) {
  // Universo conhecido = entries do scope (manual + fontes 2/3) + base em disco
  const all = [...known];
  try {
    const base = JSON.parse(fs.readFileSync(OUT_FILE, "utf8"));
    for (const t of (base.tournaments || [])) {
      all.push({ ccode: t.ccode, tcode: t.tcode, name: t.name || "" });
    }
  } catch { /* sem base ainda */ }

  // Organizadores: ccodes com ≥2 torneios de nome Drive/Aquapor
  const byOrg = new Map();  // ccode → { count, maxT }
  for (const t of all) {
    if (!DRIVE_ORG_NAME_RX.some(rx => rx.test(t.name || ""))) continue;
    const ccode = String(t.ccode || "").padStart(3, "0");
    const tc = parseInt(String(t.tcode), 10);
    if (!ccode || !Number.isFinite(tc)) continue;
    const o = byOrg.get(ccode) || { count: 0, maxT: 0 };
    o.count++;
    if (tc > o.maxT) o.maxT = tc;
    byOrg.set(ccode, o);
  }
  const orgs = [...byOrg.entries()].filter(([, o]) => o.count >= 2);
  if (orgs.length === 0) return [];
  console.log(`[adm-draws] Fonte 4: a sondar ${orgs.length} organizadores Drive (${orgs.map(([c, o]) => `${c}>${o.maxT}`).join(", ")})`);

  const haveKey = new Set(all.map(t => `${String(t.ccode).padStart(3, "0")}/${t.tcode}`));
  const out = [];
  for (const [ccode, o] of orgs) {
    let found = 0;
    const probeOne = async (tc) => {
      const tcode = String(tc);
      if (haveKey.has(`${ccode}/${tcode}`)) return null;  // já conhecido
      const r = await fetchLinkpage(ccode, tcode, "admissions");
      const parsed = (r.ok && !r.paramErr && r.html) ? parseAdmissions(r.html) : null;
      const valid = parsed && !parsed.error && (parsed.name || (parsed.players?.length ?? 0) > 0);
      await sleep(DELAY_MS);
      if (!valid) return false;
      found++;
      out.push({
        ccode, tcode,
        name: parsed.name || `Torneio ${tcode}`,
        date: parsed.date || null,  // null → markSuspect salta a validação
        expectedYear: (parsed.date || "").slice(0, 4) || new Date().getFullYear(),
        _src: "probe-drive-future",
      });
      return true;
    };
    // (1) Backfill de buracos abaixo do máximo — sem miss-stop (torneios
    //     conhecidos intercalam com desconhecidos; probeOne salta os conhecidos).
    for (let tc = Math.max(1, o.maxT - PROBE_GAP_BACK); tc < o.maxT; tc++) {
      await probeOne(tc);
    }
    // (2) Para a frente do máximo — com miss-stop (fim da sequência alocada).
    let misses = 0;
    for (let tc = o.maxT + 1; tc <= o.maxT + PROBE_AHEAD && misses < PROBE_MISS_STOP; tc++) {
      const res = await probeOne(tc);
      if (res === true) misses = 0;
      else if (res === false) misses++;
      // res === null (já conhecido) não conta como miss nem reset
    }
    if (found > 0) console.log(`[adm-draws] Fonte 4 probe ${ccode}: +${found} novos (máximo conhecido era ${o.maxT})`);
  }
  if (out.length > 0) {
    console.log(`[adm-draws] auto-extend Fonte 4 (probe drives futuros): ${out.length} torneios → ${out.map(t => `${t.ccode}/${t.tcode} ${t.date || "s/data"}`).join(", ")}`);
  }
  return out;
}

/* Fonte 5: o calendário da FPG (índice public/data/fpg-eventos.json, gerado todas as
   noites pelo build-fpg-eventos.js) — 16/12/2026. Os torneios Drive e do Circuito
   Portugal Golf aparecem lá meses antes, com a DATA do evento e um link de inscrições
   (com o ack certo) por quadro. A Fonte 4 só os adivinha pelos tcodes seguintes e
   grava-os sem data (a /FPG/drive não os punha em ano nenhum: só 3 dos 6 Drive
   Challenge de 2027 tinham sido apanhados, e nenhum aparecia). Índice ilegível é erro. */
function scanFpgEventosFuturos(sinceDate) {
  const f = path.join(REPO, "public", "data", "fpg-eventos.json");
  if (!fs.existsSync(f)) {
    console.warn("[adm-draws] auto-extend Fonte 5: sem public/data/fpg-eventos.json — saltada");
    return [];
  }
  const indice = JSON.parse(fs.readFileSync(f, "utf8"));   // ilegível → erro (não é «vazio»)
  const desde = sinceDate || lisbonCivilDayStr(Date.now());
  const out = torneiosFuturosDoIndice(indice, [DRIVE_NOME_RE, CPG_NOME_RE], desde);
  console.log(`[adm-draws] auto-extend Fonte 5 (calendário da FPG): ${out.length} quadros Drive/Circuito desde ${desde}`);
  return out;
}

async function buildAutoExtendedScope(manual, sinceDate = null) {
  const local = scanLocalJsons(sinceDate);
  const fpg = await scanFpgTournamentsLst();
  if (!sinceDate) {
    console.log(`[adm-draws] auto-extend Fonte 2 (JSONs locais): ${local.length} torneios`);
  }
  // Union deduplicada por ccode/tcode. Scope manual tem prioridade (preserva
  // campos extra como expectedYear que vieram do browser-script original).
  const byKey = new Map();
  for (const t of manual) {
    byKey.set(`${t.ccode}/${t.tcode}`, { ...t, _src: t._src || "manual" });
  }
  let addedLocal = 0, addedFpg = 0, addedProbe = 0;
  for (const t of local) {
    const k = `${t.ccode}/${t.tcode}`;
    if (!byKey.has(k)) { byKey.set(k, t); addedLocal++; }
  }
  for (const t of fpg) {
    const k = `${t.ccode}/${t.tcode}`;
    if (!byKey.has(k)) { byKey.set(k, t); addedFpg++; }
  }
  // Fonte 5: calendário da FPG — entra antes da sonda (que assim não os volta a
  // adivinhar) e completa o que já lá estava sem data nem ack.
  let addedEventos = 0;
  for (const t of scanFpgEventosFuturos(sinceDate)) {
    const k = `${t.ccode}/${t.tcode}`;
    const cur = byKey.get(k);
    if (!cur) { byKey.set(k, t); addedEventos++; continue; }
    if (cur.date == null && t.date) cur.date = t.date;
    if (!cur.ack && t.ack) cur.ack = t.ack;
  }
  // Fonte 4: probe de tcodes futuros dos organizadores Drive/Aquapor
  const probes = await scanDriveFutureProbes([...byKey.values()]);
  for (const t of probes) {
    const k = `${t.ccode}/${t.tcode}`;
    if (!byKey.has(k)) { byKey.set(k, t); addedProbe++; }
  }
  console.log(`[adm-draws] auto-extend total: ${byKey.size} torneios (manual=${manual.length} + local=${addedLocal} novos + fpg=${addedFpg} novos + calendário=${addedEventos} + probe=${addedProbe} futuros)`);
  return [...byKey.values()];
}

/* ── Main ───────────────────────────────────────────────────────────────── */
(async () => {
  console.log(`[adm-draws] Concurrency=${CONCURRENCY} MaxRounds=${MAX_ROUNDS_EXPLICIT ? MAX_ROUNDS : `auto(≤${HARD_CAP_ROUNDS})`} Delay=${DELAY_MS}ms AutoExtend=${AUTO_EXTEND}`);

  // 1) Construir scope base (manual, opcionalmente expandido).
  //    Passa FILTER_SINCE para as fontes auto-descobertas limitarem o que
  //    trazem (evita carregar histórico irrelevante de drive-data).
  let scope = AUTO_EXTEND
    ? await buildAutoExtendedScope(manualScope, FILTER_SINCE)
    : manualScope.slice();

  // Ler base actual cedo — necessária para a trava de congelamento (saltar
  // eventos passados) e, mais abaixo, para o merge aditivo.
  const base = fs.existsSync(OUT_FILE)
    ? (() => { try { return JSON.parse(fs.readFileSync(OUT_FILE, "utf8")); } catch { return { tournaments: [] }; } })()
    : { tournaments: [] };
  const baseIdx = new Map();
  for (const t of (base.tournaments || [])) baseIdx.set(`${t.ccode}-${t.tcode}`, t);
  console.log(`[adm-draws] Base actual: ${base.tournaments?.length ?? 0} torneios`);

  // 2) Aplicar filtros CLI sobre o scope.
  //    --tcodes é terminal: quando indicado, --since/--year são ignorados
  //    (o utilizador nomeou explicitamente os torneios que quer).
  if (FILTER_TCODE_SPECS.length > 0) {
    // ⚠ Match no scope por (ccode, tcode) — NUNCA por tcode isolado quando o
    // spec traz ccode explícito. A FPG reutiliza tcodes ENTRE CLUBES
    // (982/10233 ≠ 988/10233): herdar a data do clube errado fazia o
    // markSuspect apagar dados BONS como "tcode reutilizado" (bug descoberto
    // 2026-07-10 nos Drive Challenge Sul remarcados por mau tempo).
    const byKey = new Map();
    const byTcode = new Map();
    for (const t of scope) {
      byKey.set(`${String(t.ccode).padStart(3, "0")}/${String(t.tcode)}`, t);
      if (!byTcode.has(String(t.tcode))) byTcode.set(String(t.tcode), t);
    }
    // Sem --auto-extend, o calendário da FPG (Fonte 5, ficheiro local) dá na mesma a
    // data e o ack dos torneios futuros pedidos pelo número (16/12/2026).
    if (!AUTO_EXTEND) {
      for (const t of scanFpgEventosFuturos(null)) {
        const k = `${t.ccode}/${t.tcode}`;
        if (!byKey.has(k)) byKey.set(k, t);
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    scope = FILTER_TCODE_SPECS.map(spec => {
      const existing = spec.ccode
        ? (byKey.get(`${spec.ccode}/${spec.tcode}`) ?? null)  // só o MESMO clube
        : (byTcode.get(spec.tcode) ?? null);
      // ccode resolvido: explícito (token ou --ccode) > scope > "000" default.
      const ccode = spec.ccode || existing?.ccode || "000";
      if (!existing && !spec.ccode) {
        console.warn(`[adm-draws] tcode ${spec.tcode} não está no scope — a usar ccode=000 (passa --ccode para outro club)`);
      }
      return {
        ccode,
        tcode: spec.tcode,
        // Nome/data reais vêm da página FPG no scrape; estes são só placeholders.
        // NOTA: "date" in (existing||{}) preserva date:null → markSuspect salta a
        // validação em torneios sem data conhecida. Sem entrada no scope para
        // ESTE (ccode,tcode) → date: null (o utilizador nomeou o torneio
        // explicitamente; não sabemos a data e validar contra "hoje" gerava
        // falsos _suspect em eventos a >30 dias).
        name: existing?.name || `Torneio ${spec.tcode}`,
        date: existing ? ("date" in existing ? existing.date : today) : null,
        expectedYear: existing?.expectedYear || Number(today.slice(0, 4)),
        _src: spec.ccode ? "cli" : (existing?._src || "scope"),
        ...(existing?.ack ? { ack: existing.ack } : {}),
      };
    });
    console.log(`[adm-draws] Filtro --tcodes: ${scope.length} torneios (${scope.map(t => `${t.ccode}/${t.tcode}`).join(", ")})`);
  } else {
    if (FILTER_SINCE) {
      // Entradas com data DESCONHECIDA (date: null) NUNCA são filtradas: são o
      // padrão documentado para torneios futuros acabados de adicionar ao scope
      // (a data real só se sabe depois do primeiro scrape). Sem esta excepção
      // `null >= "YYYY-MM-DD"` é sempre false em JS, por isso o cron
      // (--since 4d) saltava-as em silêncio para sempre — foi o que aconteceu
      // ao Amendoeira 179/10604-10606, cujas inscrições ficaram congeladas nos
      // valores do scrape manual inicial enquanto a FPG já tinha mais inscritos.
      const before = scope.length;
      scope = scope.filter(t => t.date == null || t.date >= FILTER_SINCE);
      const semData = scope.filter(t => t.date == null).length;
      console.log(`[adm-draws] Filtro --since ${FILTER_SINCE}: ${scope.length} torneios (de ${before})`
        + (semData ? ` — inclui ${semData} sem data conhecida` : ""));
    }
    if (FILTER_YEAR) {
      scope = scope.filter(t => String(t.expectedYear) === String(FILTER_YEAR));
      console.log(`[adm-draws] Filtro --year ${FILTER_YEAR}: ${scope.length} torneios`);
    }
    // TRAVA DE CONGELAMENTO — eventos terminados há >2 dias têm draws FINAIS
    // (o jogo já foi jogado; os draws não mudam). Não os voltar a scrapear: evita
    // gastar requests e elimina o risco de sobrescrever um draw bom quando a FPG
    // reutiliza o tcode. Backfill continua permitido para eventos passados que
    // NUNCA tiveram draw capturado. `--tcodes` (escolha explícita) ignora a trava.
    const beforeFreeze = scope.length;
    scope = scope.filter(t => !drawsAreFrozen(baseIdx.get(`${t.ccode}-${t.tcode}`), t.date));
    if (scope.length < beforeFreeze) {
      console.log(`[adm-draws] Trava de congelamento: ${beforeFreeze - scope.length} eventos passados (draws finais) saltados`);
    }
  }
  if (scope.length === 0) {
    console.error("[adm-draws] Scope vazio após filtros — nada para scrapar");
    process.exit(2);  // sem novidades
  }

  console.log(`[adm-draws] A começar scrape de ${scope.length} torneios...`);

  // (base + baseIdx já carregados acima — usados pela trava de congelamento e o merge)

  // Scrape tudo em paralelo
  const t0 = Date.now();
  const scraped = await runPool(scope, async (t, i) => {
    const [admissions, draws] = await Promise.all([
      scrapeAdmissions(t),
      scrapeDraws(t),
    ]);
    const admCount = admissions.players?.length ?? 0;
    const drawCount = Object.values(draws).reduce((s, d) => s + (d.groups?.length ?? 0), 0);
    const suspect = admissions._suspect || Object.values(draws).some(d => d._suspect);
    const progress = `[${i + 1}/${scope.length}]`;
    const suspectFlag = suspect ? " ⚠ SUSPECT" : "";
    const errFlag = admissions.error ? ` (adm:${admissions.error})` : "";
    console.log(`${progress} ${t.ccode}/${t.tcode} · adm=${admCount} drawGroups=${drawCount}${suspectFlag}${errFlag}  — ${t.name?.slice(0, 50) || ""}`);
    return { tournament: t, admissions, draws };
  }, CONCURRENCY);

  const dt = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[adm-draws] Scrape terminado em ${dt}s`);

  // Merge aditivo — por cada torneio do scope actualizar só se o novo é melhor que o base
  let improved = 0, unchanged = 0, kept = 0;
  for (const s of scraped) {
    const { tournament, admissions, draws } = s;
    const key = `${tournament.ccode}-${tournament.tcode}`;
    const prev = baseIdx.get(key) || { ...tournament, admissions: null, draws: {} };

    // TRAVA MANUAL — entradas curadas à mão (`_manual: true`) nunca são tocadas
    // pelo scraper. Protege draws/admissions inseridos manualmente contra a
    // reutilização de tcodes pela FPG: um tcode antigo reaproveitado num torneio
    // novo traz um draw "legítimo" (nScore > 0) que de outra forma ganharia ao
    // nosso (linha do merge `if (nScore > 0) finalDraws[r] = nD`). Mantém-se prev
    // tal e qual (já está em baseIdx) e salta-se este torneio.
    if (prev && prev._manual) {
      kept++;
      continue;
    }

    // ADMISSIONS: comparar scores; novo wins se >= anterior E não é suspect
    let newAdm = cleanSuspectAdm(admissions, tournament.date);
    const prevAdm = prev.admissions;
    // Quem estava inscrito e já não está fica na lista como «desistente»
    // (src/data/desistentes.ts). Só entre listas do MESMO torneio (mesma data).
    if (newAdm?.players?.length && !newAdm.error && prevAdm?.players?.length && !prevAdm.error
        && newAdm.date && newAdm.date === prevAdm.date) {
      const j = juntarDesistentes(prevAdm.players, newAdm.players);
      if (j) {
        newAdm = { ...newAdm, players: j.players };
        if (j.saidas.length) console.log(`[adm-draws] ${key}: desinscreveram-se ${j.saidas.map(p => p.nome).join(", ")}`);
      } else {
        console.warn(`[adm-draws] ${key}: saem demasiados de uma vez — ninguém marcado como desistente (fonte parcial?)`);
      }
    }
    const nAdm = admScore(newAdm, tournament.date);
    const pAdm = admScore(prevAdm, tournament.date);
    // Com --force-adm a lista nova ganha desde que não seja vazia/suspect
    // (nAdm > 0) — ver comentário na definição da flag.
    const finalAdm = (FORCE_ADM && nAdm > 0) ? newAdm
                   : (nAdm >= pAdm && nAdm > 0) ? newAdm
                   : (pAdm > 0 ? prevAdm : newAdm);  // mantém o actual se o novo é pior/vazio

    // DRAWS: merge ronda a ronda (cada ronda pode vir de scrape diferente)
    const newDraws = cleanSuspectDraws(draws, tournament.date);
    const prevDraws = prev.draws || {};
    const finalDraws = {};
    // União de todas as rondas presentes (novo OU base). NÃO hardcodar 1-3:
    // torneios de 4 rondas (ex: Campeonato Nacional Absoluto) perderiam a R4.
    const roundKeys = [...new Set([...Object.keys(newDraws), ...Object.keys(prevDraws)])]
      .sort((a, b) => Number(a) - Number(b));
    for (const r of roundKeys) {
      const nD = newDraws[r];
      const pD = prevDraws[r];
      const nScore = nD?.groups?.length ?? 0;
      const pScore = pD?.groups?.length ?? 0;
      if (nScore > 0) finalDraws[r] = nD;
      else if (pScore > 0) finalDraws[r] = pD;
    }

    // Medir se houve improvement
    const changedAdm = JSON.stringify(finalAdm) !== JSON.stringify(prevAdm);
    const changedDraws = JSON.stringify(finalDraws) !== JSON.stringify(prevDraws);
    if (changedAdm || changedDraws) improved++;
    else unchanged++;
    if (nAdm < pAdm || (nAdm === 0 && pAdm > 0)) kept++;  // preservámos dados antigos contra um novo vazio/suspect

    // Preferir o nome REAL da FPG (vindo da página de admissions/draws) sobre
    // o nome do scope manual. Alguns scopes têm nomes genéricos tipo
    // "Campeonato Nacional Jovens 10935" — a página FPG dá o escalão correcto
    // ("Sub 18 H", etc.). Também apanhar nome vindo dos draws se admissions
    // vazia. Fallback: scope manual ou entrada existente.
    const bestName = (finalAdm && finalAdm.name)
      || (Object.values(finalDraws || {})[0]?.name)
      || (prev && prev.name && prev.name !== `Campeonato Nacional Jovens ${tournament.tcode}` ? prev.name : null)
      || tournament.name;
    // Preferir data REAL do servidor (FPG) em vez da do scope. Scope tem datas
    // genéricas tipo "2026-05-01" para todos os Nacionais; a FPG dá data exacta.
    const bestDate = (finalAdm && finalAdm.date)
      || (Object.values(finalDraws || {})[0]?.date)
      || tournament.date;
    // Campo: as páginas públicas (draw.asp/admissions.asp) publicam-no no bloco
    // de meta; a FPGPage mostra-o nos torneios injectados só com inscrições.
    const bestCampo = (finalAdm && finalAdm.campo)
      || (Object.values(finalDraws || {})[0]?.campo)
      || prev.campo
      || null;
    baseIdx.set(key, {
      ccode: tournament.ccode,
      tcode: tournament.tcode,
      name: bestName,
      date: bestDate,
      expectedYear: tournament.expectedYear,
      ...(bestCampo ? { campo: bestCampo } : {}),
      admissions: finalAdm,
      draws: finalDraws,
    });
  }

  // Preservar torneios da base que não estavam no scope actual (não se mexe neles)
  const tournaments = [...baseIdx.values()].sort((a, b) => (a.date || "").localeCompare(b.date || ""));

  const output = {
    scrapedAt: new Date().toISOString(),
    total: tournaments.length,
    source: "scrape-fpg-admissions-draws-node.js (linkpage cross-domain)",
    tournaments,
  };

  console.log(`[adm-draws] Merge: ${improved} melhorados · ${unchanged} inalterados · ${kept} preservados contra novo vazio/suspect`);

  // Backup antes de escrever
  if (fs.existsSync(OUT_FILE)) {
    fs.copyFileSync(OUT_FILE, BACKUP_FILE);
  }

  // Só escreve se algo mudou
  if (improved === 0) {
    console.log(`[adm-draws] ✓ Sem novidades — ficheiro não actualizado (exit 2)`);
    process.exit(2);
  }

  // Escrita atómica (temp + rename) — evita truncate em interrupção.
  const _tmp = OUT_FILE + ".tmp";
  writeAtomic(_tmp, JSON.stringify(output, null, 2));
  fs.renameSync(_tmp, OUT_FILE);
  console.log(`[adm-draws] ✓ Gravado ${OUT_FILE}  (${tournaments.length} torneios, ${improved} melhorados)`);
  console.log(`[adm-draws] ✓ Backup em ${BACKUP_FILE}`);
  process.exit(0);
})().catch(e => {
  console.error("[adm-draws] ERRO fatal:", e);
  process.exit(1);
});
