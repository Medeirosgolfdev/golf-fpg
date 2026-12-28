/**
 * scripts/lib/shotstat.js — leitura (pura, sem rede) das provas da plataforma ShotStat
 * (Hurricane Junior Golf Tour — tournaments.hjgt.org) para o formato JobFile da /major.
 *
 * O que vem de onde:
 *   - GetInitialScoreboard  → jogadores, país, ano de fim do liceu, lugar, totais, campo/tee por volta
 *   - GetPlayerScorecard    → par, jardas e pancadas por buraco de cada volta
 *   - página da prova (HTML) → SI por buraco de cada tee
 *   - Pairings (HTML)       → horários de cada volta
 *
 * Quem pede as páginas é o scrape-shotstat.js.
 */
"use strict";
const { countryToIso2 } = require("../aggregator/util/names.js");

const DIAS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MESES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const JARDA = 0.9144;

const ENT = { amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">" };
const decode = (s) => String(s || "")
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
const texto = (html) => decode(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

const titulo = (s) => s.toLowerCase().replace(/(^|[\s\-'’(])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

/** «Kang, Lucas» → «Lucas Kang»; tudo em maiúsculas («LIN, AIDEN XINYU») → «Aiden Xinyu Lin». */
function nome(cru) {
  const s = decode(cru).replace(/\s+/g, " ").trim();
  const i = s.indexOf(",");
  const n = i > 0 ? `${s.slice(i + 1).trim()} ${s.slice(0, i).trim()}` : s;
  return /\p{Ll}/u.test(n) ? n : titulo(n);
}

/** «12/26/2026» → { iso: "2026-12-26", label: "Sat, December 26" }. */
function data(mdy) {
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(mdy || "");
  if (!m) return { iso: null, label: null };
  const d = new Date(Date.UTC(+m[3], +m[1] - 1, +m[2]));
  return { iso: d.toISOString().slice(0, 10), label: `${DIAS[d.getUTCDay()]}, ${MESES[d.getUTCMonth()]} ${d.getUTCDate()}` };
}

/** País ISO do jogador. A ficha traz «USA» por omissão: com o estado «INT» (fora dos EUA)
 *  a própria fonte contradiz-se («Milano, INT», USA) e fica SEM país — nunca se adivinha. */
function pais(s) {
  const p = String(s.m_CountryName || "").trim();
  const iso = countryToIso2(p) || null;
  if (iso === "US" && String(s.m_State || "").trim().toUpperCase() === "INT") return null;
  return iso;
}

const localidade = (s) => String(s.HomeTownDisplay || s.CityState || "")
  .replace(/\s+,/g, ",").replace(/,\s*INT\s*$/, "").trim();

/** Uma volta do GetPlayerScorecard → volta do JobFile; null se ainda não tem buracos jogados.
 *  Buraco por jogar = 0 (o marcador que o resto do site já entende). */
function volta(r, header) {
  const hs = [...(r.Scores || [])].sort((a, b) => a.HoleNumber - b.HoleNumber);
  const scores = hs.map((h) => (h.Score > 0 ? h.Score : 0));
  if (!scores.some((x) => x > 0)) return null;
  const pars = hs.map((h) => (h.Par > 0 ? h.Par : null));
  return {
    day: r.RoundNumber,
    scores,
    gross: scores.reduce((a, b) => a + b, 0),
    date: data(header && header.RoundDate).label || undefined,
    startingHole: r.StartHole || 1,
    pars,
    meters: hs.map((h) => (h.Yardage > 0 ? Math.round(h.Yardage * JARDA) : null)),
  };
}

/** Classificação + cartão → jogador do JobFile. */
function jogador(s, cartao, headers) {
  const rounds = ((cartao && cartao.Rounds) || [])
    .map((r) => volta(r, headers.find((h) => h.RoundNumber === r.RoundNumber)))
    .filter(Boolean)
    .sort((a, b) => a.day - b.day);
  const completas = rounds.filter((r) => r.scores.every((x) => x > 0));
  const fechado = rounds.length > 0 && completas.length === rounds.length;
  const comPar = rounds.every((r) => r.pars.every((p) => p != null));
  const toPar = rounds.length && comPar
    ? rounds.reduce((t, r) => t + r.scores.reduce((a, x, i) => a + (x > 0 ? x - r.pars[i] : 0), 0), 0)
    : null;
  const grad = Number(s.m_HSGradYear);
  return {
    // Quem não chegou a jogar (DNS) fica na lista, sem lugar nem voltas: não conta como participação.
    pos: rounds.length ? String(s.Position || "") : "",
    ...(rounds.length ? {} : { status: String(s.Position || "") || undefined }),
    name: nome(s.Player),
    country: pais(s),
    location: localidade(s) || undefined,
    detailId: String(s.UserID),
    toPar,
    total: fechado ? rounds.reduce((t, r) => t + r.gross, 0) : null,
    roundGross: completas.map((r) => r.gross),
    rounds,
    ...(grad > 2000 && grad < 2050 ? { gradYear: grad } : {}),
  };
}

/** Voltas completas cujo total da classificação não bate com a soma do cartão. */
function diferencas(s, j) {
  return j.rounds.filter((r) => r.scores.every((x) => x > 0))
    .map((r) => ({ nome: j.name, volta: r.day, cartao: r.gross, oficial: Number(s[`m_Round${r.day}`]) }))
    .filter((d) => d.oficial > 0 && d.oficial !== d.cartao);
}

/** Página da prova → { «Girls 14-18/Boys 12-13|5733»: [SI × 18] }. */
function siPorTee(html) {
  const out = {};
  const re = /courseteeheader["'][^>]*>([\s\S]*?)<\/div>\s*<table[^>]*>([\s\S]*?)<\/table>/gi;
  for (let m; (m = re.exec(html));) {
    const h = /^(.*?)\s*-\s*Par\s+\d+\s*-\s*(\d+)\s*Yards/i.exec(texto(m[1]));
    const linha = /<th>\s*Handicap\s*<\/th>([\s\S]*?)<\/tr>/i.exec(m[2]);
    if (!h || !linha) continue;
    const si = [...linha[1].matchAll(/<td>\s*(\d+)\s*<\/td>/gi)].map((x) => +x[1]);
    if (si.length === 18 && new Set(si).size === 18) out[`${h[1].trim()}|${h[2]}`] = si;
  }
  return out;
}

/** Botões das voltas nos horários → [{ round, id, date, selected }]. */
function voltasDosHorarios(html) {
  return [...html.matchAll(/<button class="sitebutton roundnumber([^"]*)"[^>]*title="([^"]*)"[^>]*data-id="(\d+)"[^>]*>\s*Round #(\d+)/gi)]
    .map((m) => ({ round: +m[4], id: m[3], date: m[2], selected: /\bselected\b/.test(m[1]), disabled: /\bdisabled\b/.test(m[1]) }));
}

/** Horários de uma volta → { round, grupos: [{ time, startHole, players: [{ name, division }] }] }. */
function horarios(html) {
  const cab = /pairingsroundheader["'][^>]*>\s*Round\s+(\d+)\s+Pairings/i.exec(html);
  const grupos = [];
  const re = /<div class="teetime">([\s\S]*?)<\/div>\s*<ul class="teetimepairingplayers">([\s\S]*?)<\/ul>/gi;
  for (let m; (m = re.exec(html));) {
    const t = texto(m[1]);
    const players = [...m[2].matchAll(/<li class="playercard"[\s\S]*?<\/li>/gi)].map(([li]) => ({
      name: nome(texto((/pairingparticipant["'][^>]*>([\s\S]*?)<\/span>/i.exec(li) || [])[1])),
      division: texto((/teetimeplayerdivision["'][^>]*>([\s\S]*?)<span/i.exec(li) || [])[1]),
    })).filter((p) => p.name);
    if (players.length) {
      grupos.push({
        time: (/\d{1,2}:\d{2}\s*[AP]M/i.exec(t) || [""])[0],
        startHole: Number((/Tee\s*#(\d+)/i.exec(t) || [])[1]) || null,
        players,
      });
    }
  }
  return { round: cab ? +cab[1] : null, grupos };
}

/** Os grupos em que joga alguém do escalão, no formato `draws` do JobFile. */
function drawsDoEscalao(listas, divisao) {
  const out = {};
  for (const { round, date, grupos } of listas) {
    const meus = grupos.filter((g) => g.players.some((p) => p.division === divisao));
    if (!meus.length) continue;
    const label = data(date).label;
    out[String(round)] = {
      round,
      label: `Round ${round}${label ? ` (${label})` : ""}`,
      ...(label ? { date: label } : {}),
      groups: meus.map((g) => ({ time: g.time, startHole: g.startHole, players: g.players.map((p) => ({ name: p.name })) })),
    };
  }
  return out;
}

module.exports = { decode, nome, data, pais, localidade, volta, jogador, diferencas, siPorTee, voltasDosHorarios, horarios, drawsDoEscalao };
