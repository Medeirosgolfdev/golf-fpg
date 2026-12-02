/**
 * scripts/dificuldade-campos/listar-torneios.js — lista os torneios da FPG jogados num campo
 * (TournamentsLST com o filtro CourseName, um ano de cada vez). Só leitura na FPG.
 *
 *   node scripts/dificuldade-campos/listar-torneios.js --termos "Santo da Serra,Porto Santo" --anos 2024,2025,2026
 *
 * Junta ao data-archive/dificuldade-campos/torneios-fpg.json (chave clube/código) — o que já
 * lá estava fica. O `scoring` de cada torneio é o que dá a modalidade às voltas do site.
 */
"use strict";
const fs = require("fs");
const { criarSessaoLista } = require("../lib/fpg-session.js");
const { lisbonCivilDayStr } = require("../../lib/helpers");
const { writeJsonGuarded } = require("../lib/shrink-guard");
const { TORNEIOS_FPG, ANOS } = require("./comum");

const args = process.argv.slice(2);
const val = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const termos = String(val("--termos", "")).split(",").map((s) => s.trim()).filter(Boolean);
const anos = String(val("--anos", ANOS.join(","))).split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  if (!termos.length) { console.error("Falta --termos «Campo A,Campo B»"); process.exitCode = 1; return; }
  const antes = fs.existsSync(TORNEIOS_FPG) ? JSON.parse(fs.readFileSync(TORNEIOS_FPG, "utf8")) : [];
  const porChave = new Map(antes.map((x) => [x.ccode + "/" + x.tcode, x]));
  let s = await criarSessaoLista();
  for (const t of termos) {
    let n = 0;
    for (const ano of anos) {
      for (let start = 0; ; start += 100) {
        const body = { ClubCode: "0", dtIni: `${ano}-01-01`, dtFim: `${ano}-12-31`, CourseName: t, TournCode: "", TournName: "", jtStartIndex: String(start), jtPageSize: "100", jtSorting: "started_at DESC" };
        const qs = `jtStartIndex=${start}&jtPageSize=100&jtSorting=${encodeURIComponent("started_at DESC")}`;
        let r = await s.postPageMethod("tournaments.aspx/TournamentsLST", body, { queryString: qs });
        if (!r.ok) { await sleep(2000); s = await criarSessaoLista(); r = await s.postPageMethod("tournaments.aspx/TournamentsLST", body, { queryString: qs }); }
        // Um pedido que falha não se grava como «não tem»: pára e acaba em erro.
        if (!r.ok) { console.error("FALHOU", t, ano, start, r.status); process.exitCode = 1; return; }
        for (const x of r.records) {
          porChave.set(x.club_code + "/" + x.code, { termo: t, ccode: x.club_code, tcode: String(x.code), name: x.description, campo: x.course_description,
            date: lisbonCivilDayStr(parseInt((x.started_at || "").match(/\d+/)?.[0] || "0")), rounds: x.rounds, scoring: x.scoring, competition: x.competition, teams: x.teams });
          n++;
        }
        if (r.records.length < 100) break;
        await sleep(200);
      }
      await sleep(200);
    }
    console.log(t, "→", n, "torneios");
  }
  const out = [...porChave.values()].sort((a, b) => a.date.localeCompare(b.date) || a.tcode.localeCompare(b.tcode));
  const w = writeJsonGuarded(TORNEIOS_FPG, out, { count: (d) => d.length, maxDrop: 0.05, label: "torneios-fpg" });
  console.log("total", out.length, w.written ? "(gravado)" : "(não gravado)");
  if (!w.written) process.exitCode = 1;
})();
