/**
 * scripts/dificuldade-campos/buscar-cartoes.js — vai buscar à FPG os cartões dos jogadores com
 * HI ≤ 10 nos torneios individuais do torneios-fpg.json que o site ainda não tem. Só leitura na
 * FPG; um ficheiro por torneio em data-archive/dificuldade-campos/cartoes/ (retoma onde parou).
 *
 *   node scripts/dificuldade-campos/buscar-cartoes.js [--anos 2024,2025,2026] [--conc 3]
 *
 * Um torneio que falha não se grava (volta a pedir-se na próxima corrida).
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { Sessao } = require("../lib/fpg-session.js");
const { corpoClassif, queryClassif, posDoRegisto, idadeSexoDoRegisto } = require("../lib/fpg-classif.js");
const { writeJsonAtomic } = require("../lib/atomic-write.js");
const { DATA, CARTOES, TORNEIOS_FPG, MAX_HI, ANOS, RE_FICHEIROS_SITE, lerJson } = require("./comum");

const args = process.argv.slice(2);
const val = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const CONC = Number(val("--conc", "3")), DELAY = Number(val("--delay", "150"));
const anos = String(val("--anos", ANOS.join(","))).split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Torneios que o site já tem (cartões lidos dos ficheiros do site, não se pedem outra vez). */
function torneiosDoSite() {
  const tem = new Set();
  for (const f of fs.readdirSync(DATA).filter((f) => RE_FICHEIROS_SITE.test(f)))
    for (const t of lerJson(path.join(DATA, f)).tournaments || []) tem.add(t.ccode + "/" + t.tcode);
  return tem;
}

function buracos(rec) {
  const n = rec.nholes || 18, scores = [], pars = [], si = [], meters = [];
  for (let h = 1; h <= n; h++) {
    scores.push(rec[`gross_${h}`] != null ? Number(rec[`gross_${h}`]) : 0);
    pars.push(rec[`par_${h}`] != null ? Number(rec[`par_${h}`]) : 0);
    si.push(rec[`stroke_index_${h}`] != null ? Number(rec[`stroke_index_${h}`]) : 0);
    meters.push(rec[`meters_${h}`] != null ? Number(rec[`meters_${h}`]) : 0);
  }
  return { scores, pars, si, meters };
}

async function classif(s, t, volta, tipo) {
  const out = [];
  for (let ini = 0; ; ini += 150) {
    const body = { ...corpoClassif(t.ccode, t.tcode, { tipo, volta, inicio: ini, tamanho: 150 }), maxhcp: "99" };
    const r = await s.postPageMethod("classif.aspx/ClassifLST", body, { queryString: queryClassif({ inicio: ini, tamanho: 150 }) });
    if (!r.ok) return { erro: r.result || r.status, recs: out };
    out.push(...r.records);
    if (r.records.length < 150) break;
    await sleep(DELAY);
  }
  return { recs: out };
}

async function cartao(s, t, scoreId, agregado) {
  const qs = `score_id=${scoreId}&tclub=${t.ccode}&tcode=${t.tcode}&scoringtype=1&classiftype=I&classifround=${agregado ? "" : 1}`;
  const body = { score_id: String(scoreId), tclub: t.ccode, tcode: t.tcode, scoringtype: "1", classiftype: "I", classifround: agregado ? "" : "1" };
  const r = await s.postPageMethod(agregado ? "classifAgregate.aspx/ScoreCard" : "classif.aspx/ScoreCard", body, { queryString: qs });
  return r.ok ? r.records : null;
}

(async () => {
  fs.mkdirSync(CARTOES, { recursive: true });
  const tem = torneiosDoSite();
  const uniq = new Map();
  for (const x of lerJson(TORNEIOS_FPG))
    if (x.competition === "Individual" && !x.teams && anos.includes(x.date.slice(0, 4)) && !tem.has(x.ccode + "/" + x.tcode)) uniq.set(x.ccode + "-" + x.tcode, x);
  const fila = [...uniq.values()].filter((x) => !fs.existsSync(path.join(CARTOES, `${x.ccode}-${x.tcode}.json`))).sort((a, b) => b.date.localeCompare(a.date));
  console.log(`em falta: ${fila.length} torneios (anos ${anos.join(",")})`);
  let feitos = 0, nCartoes = 0, falhas = 0, i = 0;
  const t0 = Date.now();

  async function um(t) {
    const s = new Sessao();
    const a = await s.abrir("classif", t.ccode, t.tcode).catch(() => null);
    if (!a || !a.ok) { falhas++; return; }
    await sleep(DELAY);
    const c1 = await classif(s, t, 1, "D");
    if (c1.erro) { falhas++; return; }
    let n = t.rounds || 1;
    if (n <= 1) { await sleep(DELAY); const p = await classif(s, t, 2, "D"); if (p.erro) { falhas++; return; } if (p.recs.length) n = 2; }
    const recs = c1.recs.filter((r) => r.exact_hcp != null && Number(r.exact_hcp) <= MAX_HI && r.score_id && String(r.score_id) !== "0" && !["NS", "DQ", "WD"].includes(posDoRegisto(r)));
    const players = [];
    for (const r of recs) {
      await sleep(DELAY);
      const cs = await cartao(s, t, r.score_id, n > 1);
      if (!cs || !cs.length) continue;
      players.push({ name: (r.player_name || "").trim(), hcpExact: Number(r.exact_hcp), hcpPlay: r.play_hcp != null ? Number(r.play_hcp) : null, ...idadeSexoDoRegisto(r),
        fedCode: cs[0].federated_code || null,
        roundScores: cs.map((sc, k) => ({ round: k + 1, gross: sc.gross_total, ...buracos(sc), courseRating: sc.course_rating, slope: sc.slope, teeName: sc.tee_name, pcc: sc.cba ?? sc.pcc ?? null, course: sc.course_description, nholes: sc.nholes })) });
      nCartoes++;
    }
    writeJsonAtomic(path.join(CARTOES, `${t.ccode}-${t.tcode}.json`), { ...t, rounds: n, nClassif: c1.recs.length, players });
  }

  async function trabalhador() {
    while (i < fila.length) {
      const t = fila[i++];
      try { await um(t); } catch (e) { falhas++; }
      feitos++;
      if (feitos % 25 === 0 || feitos === fila.length) {
        const min = (Date.now() - t0) / 60000;
        console.log(`${feitos}/${fila.length} torneios · ${nCartoes} cartões HI≤${MAX_HI} · ${falhas} falhas · ${min.toFixed(1)} min`);
      }
    }
  }
  await Promise.all(Array.from({ length: CONC }, trabalhador));
  console.log("FIM", feitos, nCartoes, falhas);
  if (falhas) process.exitCode = 1;
})();
