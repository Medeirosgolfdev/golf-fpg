/**
 * scripts/scrape-shotstat.js — provas da plataforma ShotStat → JobFile da /major
 * (public/data/{slug}_{ano}.json). Hoje: Hurricane Junior Golf Tour (tournaments.hjgt.org).
 *
 * Node puro (fetch), sem browser nem login; um pedido de cada vez. A API é a que a própria
 * página usa (service.shotstat.com). A leitura está em scripts/lib/shotstat.js.
 *
 * Provas em scripts/shotstat-scope.json. Prova nova: acrescentar uma linha com o TournamentID
 * do endereço (Scoreboard?TournamentID=…); os escalões lêem-se da página.
 *
 * USO:
 *   node scripts/scrape-shotstat.js                 # as do scope que não estão `disabled`
 *   node scripts/scrape-shotstat.js --slug hjgt1 [--year 2026] [--dry-run] [--force]
 *
 * Exit: 0 gravou · 2 nada de novo · 1 erro.
 */
"use strict";
const fs = require("fs");
const path = require("path");
const S = require("./lib/shotstat.js");
const { writeJsonGuarded } = require("./lib/shrink-guard.js");

const API = "https://service.shotstat.com/Scoreboard";
const DATA = path.join(__dirname, "..", "public", "data");
const SCOPE = path.join(__dirname, "shotstat-scope.json");
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const PAUSA_MS = 150;

const arg = (n) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : null; };
const flag = (n) => process.argv.includes(n);
const pausa = () => new Promise((r) => setTimeout(r, PAUSA_MS));

async function pedir(url, opts = {}) {
  let erro;
  for (let i = 0; i < 3; i++) {
    await pausa();
    try {
      const r = await fetch(url, { ...opts, headers: { "User-Agent": UA, ...(opts.headers || {}) } });
      if (r.ok) return r;
      erro = new Error(`HTTP ${r.status} ${url}`);
      if (r.status === 403 || r.status === 404) break; // recusa ou não existe: não insistir
    } catch (e) { erro = e; }
  }
  throw erro;
}
const pedirJson = async (url) => (await pedir(url)).json();

/** Horários de todas as voltas (a página abre numa; as outras pedem-se pelo formulário dela). */
async function lerHorarios(site, id) {
  const r = await pedir(`${site}/Tournament/Pairings?TournamentID=${id}`);
  const cookie = (r.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const html = await r.text();
  const token = (/name="__RequestVerificationToken"[^>]*value="([^"]+)"/.exec(html) || [])[1];
  const nomeForm = S.decode((/id="TournamentName"[^>]*value="([^"]*)"/.exec(html) || [])[1]);
  const listas = [];
  for (const v of S.voltasDosHorarios(html)) {
    if (v.disabled) continue;
    let pagina = html;
    if (!v.selected) {
      if (!token) throw new Error("horários: a página não traz o token do formulário");
      pagina = await (await pedir(`${site}/Tournament/Pairings`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", Cookie: cookie },
        body: new URLSearchParams({
          __RequestVerificationToken: token, TournamentID: String(id), TournamentName: nomeForm,
          TournamentRoundIDSelected: v.id, CourseConfigurationIDSelected: "0", SortBy: "teetime", IsAdmin: "False",
        }),
      })).text();
    }
    const h = S.horarios(pagina);
    // A volta que a página diz ter tem de ser a pedida — senão o draw de uma ia para a outra.
    if (h.round !== v.round) throw new Error(`horários: pedi a volta ${v.round} e veio a ${h.round}`);
    if (h.grupos.length) listas.push({ round: v.round, date: v.date, grupos: h.grupos });
  }
  return listas;
}

async function lerProva(ev) {
  const { site, tournamentId: id } = ev;
  const pagina = await (await pedir(`${site}/Scoreboard?TournamentID=${id}`)).text();
  const divs = [...pagina.matchAll(/tournamentdivisionbutton[^>]*data-id="(\d+)"[^>]*data-combined="False"[^>]*>([^<]+)</gi)]
    .map((m) => ({ id: m[1], nome: S.decode(m[2]).trim() }));
  if (!divs.length) throw new Error("sem escalões na página da classificação");

  const urlProva = `${site}/Tournament/TournamentDetails/0/x/${id}`;
  const si = S.siPorTee(await (await pedir(urlProva)).text());
  const listas = await lerHorarios(site, id);

  const divisions = [];
  const difs = [];
  let info = null;
  for (const d of divs) {
    const sb = await pedirJson(`${API}/GetInitialScoreboard?TournamentID=${id}&TournamentDivisionID=${d.id}&IsCombinedDivision=False`);
    info = info || sb.TournamentData;
    const hs = sb.TournamentData.RoundHeaderInfo || [];
    const h = hs[0] || {};
    const players = [];
    for (const s of sb.Scores || []) {
      const c = await pedirJson(`${API}/GetPlayerScorecard?TournamentID=${id}&TournamentDivisionID=${d.id}&UserID=${s.UserID}&RequestLocation=main`);
      const j = S.jogador(s, c, hs);
      difs.push(...S.diferencas(s, j).map((x) => ({ ...x, escalao: d.nome })));
      players.push(j);
    }
    // Par e metros do escalão = os do cartão, só quando todas as voltas são no mesmo campo e tee.
    const cartoes = new Map();
    for (const r of players.flatMap((p) => p.rounds)) cartoes.set(`${r.pars}|${r.meters}`, r);
    const unico = cartoes.size === 1 ? { ...[...cartoes.values()][0] } : null;
    if (unico) for (const r of players.flatMap((p) => p.rounds)) delete r.meters;
    // Tee partilhado por rapazes e raparigas com UM rating publicado: se é o do outro sexo
    // (scope `ratingDoOutroSexo`, conferido na base da USGA), não se grava como deste escalão.
    const outroSexo = (ev.ratingDoOutroSexo || []).includes(d.nome);
    divisions.push({
      division: d.nome,
      source: `${site}/Scoreboard?TournamentID=${id}&TournamentDivisionID=${d.id}&IsCombinedDivision=False`,
      tid: d.id,
      par: unico ? unico.pars : null,
      parTotal: h.Par || null,
      meters: unico ? unico.meters : null,
      si: (hs.every((x) => x.Tees === h.Tees && x.Yardage === h.Yardage) && si[`${h.Tees}|${h.Yardage}`]) || null,
      teeName: h.Tees || null,
      courseRating: outroSexo ? null : h.Rating || null,
      slope: outroSexo ? null : h.Slope || null,
      ...(outroSexo ? { ratingNota: `o organizador só publica ${h.Rating}/${h.Slope}, o rating de senhoras deste tee` } : {}),
      players,
      draws: S.drawsDoEscalao(listas, d.nome),
    });
    console.log(`  ${d.nome}: ${players.length} jogadores, ${players.reduce((t, p) => t + p.rounds.length, 0)} cartões`);
  }

  const [de, ate] = String(info.TournamentDates || "").split(" - ");
  const h = (info.RoundHeaderInfo || [])[0] || {};
  return {
    difs,
    ficheiro: {
      tournament: ev.name || info.TournamentName,
      year: ev.year,
      ...(ev.stop ? { stop: ev.stop } : {}),
      startDate: S.data(de).iso,
      endDate: S.data(ate || de).iso,
      source: `${site}/Scoreboard?TournamentID=${id}`,
      course: [h.CourseName, h.ConfigurationName].filter(Boolean).join(" - ") || null,
      links: [
        { label: "Página da prova", url: urlProva },
        { label: "Horários", url: `${site}/Tournament/Pairings?TournamentID=${id}` },
        ...(ev.links || []),
      ],
      divisions,
    },
  };
}

const cartoesDe = (f) => f.divisions.flatMap((d) => d.players).reduce((t, p) => t + p.rounds.length, 0);

async function main() {
  const scope = JSON.parse(fs.readFileSync(SCOPE, "utf8"));
  const slug = arg("--slug"), ano = arg("--year");
  const evs = scope.events.filter((e) => (slug ? e.slug === slug : !e.disabled) && (!ano || String(e.year) === ano));
  if (!evs.length) {
    console.log(slug ? `Sem provas no scope para --slug ${slug}` : "Sem provas activas no scope.");
    process.exitCode = slug ? 1 : 2;
    return;
  }
  let gravou = false, falhou = false;
  for (const ev of evs) {
    console.log(`${ev.slug} ${ev.year} — ${ev.name || ev.tournamentId}`);
    try {
      const { ficheiro, difs } = await lerProva(ev);
      for (const x of difs) console.log(`  ⚠ ${x.escalao} · ${x.nome} · volta ${x.volta}: cartão ${x.cartao}, classificação ${x.oficial}`);
      const out = path.join(DATA, `${ev.slug}_${ev.year}.json`);
      if (fs.existsSync(out) && fs.readFileSync(out, "utf8") === JSON.stringify(ficheiro, null, 2)) { console.log("  nada de novo"); continue; }
      if (flag("--dry-run")) { console.log(`  (dry-run) ${cartoesDe(ficheiro)} cartões`); continue; }
      const r = writeJsonGuarded(out, ficheiro, { count: cartoesDe, maxDrop: 0.1, failOnRefuse: true });
      if (r.written) { gravou = true; console.log(`  → ${path.basename(out)} (${r.next} cartões; antes ${r.prev ?? 0})`); } else falhou = true;
    } catch (e) {
      falhou = true;
      console.error(`  ERRO: ${e.message}`);
    }
  }
  process.exitCode = falhou ? 1 : gravou ? 0 : 2;
}

if (require.main === module) main();
