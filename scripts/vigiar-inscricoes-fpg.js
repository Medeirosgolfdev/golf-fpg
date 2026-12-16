/**
 * scripts/vigiar-inscricoes-fpg.js
 *
 * Vigia o calendário da FPG (competicoes.fpg.pt) e diz que provas cujo título
 * bate com uma expressão já têm o link de INSCRIÇÕES na página do evento.
 * Pedido da Mariana (16/12/2026): «vai monitorizando e avisa-me quando abrirem
 * as inscrições do Drive Tour Norte». Quem avisa é o `vigiar-inscricoes.yml`,
 * que abre uma issue por prova (o GitHub manda o email) e nunca repete.
 *
 * USO:
 *   node scripts/vigiar-inscricoes-fpg.js --procura "Drive Tour Norte" --out /tmp/abertas.json
 *
 * Exit: 0 = há provas com inscrições (lista no --out) · 2 = nenhuma · 1 = erro.
 */
"use strict";

const fs = require("fs");
const { torneiosDoEvento } = require("./lib/fpg-eventos");

const API = "https://competicoes.fpg.pt/wp-json/tribe/events/v1/events";
const UA = "Mozilla/5.0 (golf-fpg vigia)";

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const PROCURA = arg("--procura");
const OUT = arg("--out");
if (!PROCURA) { console.error("Falta --procura"); process.exit(1); }

const hojeLisboa = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
const texto = (s) => String(s || "").replace(/<[^>]*>/g, " ").replace(/&#8211;/g, "–").replace(/&amp;|&#0?38;/g, "&").replace(/\s+/g, " ").trim();
const sem = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

async function pedir(url, accept) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: accept } });
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${url}`);
  return r.text();
}

(async () => {
  const qp = new URLSearchParams({ search: PROCURA, start_date: hojeLisboa(), per_page: "50", status: "publish" });
  let evs;
  try {
    evs = JSON.parse(await pedir(`${API}?${qp}`, "application/json")).events || [];
  } catch (e) {
    if (/HTTP 404/.test(e.message)) evs = []; // a API dá 404 quando não há eventos
    else throw e;
  }
  const palavras = sem(PROCURA).split(/\s+/);
  const alvo = evs.filter((e) => { const t = sem(texto(e.title)); return palavras.every((p) => t.includes(p)); });
  console.log(`[vigia] «${PROCURA}»: ${alvo.length} evento(s) no calendário`);

  const abertas = [];
  for (const ev of alvo) {
    const html = await pedir(ev.url, "text/html");
    const torneios = torneiosDoEvento(html).filter((t) => t.ackInscricoes);
    const titulo = texto(ev.title);
    console.log(`[vigia]  ${String(ev.start_date).slice(0, 10)} ${titulo}: ${torneios.length ? `INSCRIÇÕES (${torneios.map((t) => `${t.ccode}/${t.tcode}`).join(", ")})` : "ainda sem inscrições"}`);
    if (!torneios.length) continue;
    abertas.push({
      titulo,
      inicio: String(ev.start_date || "").slice(0, 10),
      url: ev.url,
      inscricoes: torneios.map((t) => ({
        ccode: t.ccode, tcode: t.tcode, rotulo: t.rotulo,
        link: `https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=${t.ccode}&tourn=${t.tcode}&ack=${t.ackInscricoes}`,
      })),
    });
  }
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(abertas, null, 2));
  process.exit(abertas.length ? 0 : 2);
})().catch((e) => { console.error(`[vigia] erro: ${e.message}`); process.exit(1); });
