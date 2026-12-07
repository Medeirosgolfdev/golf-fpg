#!/usr/bin/env node
/**
 * build-pja-estilo.js — escreve `public/data/pja-estilo.css`: o aspecto da app
 * (tokens.css + as peças do App.css) para o separador «⛳ Provas Federação» do
 * site do ranking PJA, que é uma página à parte (ranking-pja/) e lê `/data/*`
 * da app. Pedido da Mariana, 30/11/2026: «quero o aspecto mais aproximado à
 * nossa página» — copia-se, não se redesenha: as regras saem dos ficheiros da
 * app a cada build, por isso uma mudança no App.css chega sozinha às duas.
 *
 * Tudo fica preso ao `body` (a página toda — ela: «faltam toquezinhos de design»,
 * o topo e o ranking tinham ainda o verde antigo): as variáveis do tokens.css (só o
 * tema claro — a página não tem tema escuro) e as regras do App.css cujos selectores
 * usam as classes de PECAS. Só --bg e --accent têm o mesmo nome na página: passam a
 * ser os da app (fundo e verde), de propósito.
 *
 * Gerado — NÃO vai para o git (.gitignore). Corre no `predev` e no `prebuild`.
 * À mão: node scripts/build-pja-estilo.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeAtomic } = require("./lib/atomic-write");

const ROOT = path.join(__dirname, "..");
const OUT_FILE = path.join(ROOT, "public", "data", "pja-estilo.css");
const ESCOPO = "body"; // a página toda (ranking e provas) com o aspecto da app

/** As peças da app usadas no separador (classes inteiras). */
const PECAS = [
  // pílulas: base, torneio, voltas, buracos, escalões, marca
  "p", "p-sm", "p-tourn", "p-round", "p-round-2", "p-round-3", "p-round-4", "hb", "hb9", "hb18",
  "p-sub10", "p-sub12", "p-sub14", "p-sub16", "p-sub18", "p-sub21", "p-senior", "p-tee", "p-tee-txt", "tee-bd-claro",
  // filtros (FilterPillRow / FilterPills) e separadores (TabRow)
  "tourn-tab", "tourn-tab-sm", "tourn-tab-muted", "filter-pill-row", "escalao-pills", "fp-pills",
  "segmented-toggle", "seg-btn", "seg-label", "seg-count", "seg-sm",
  // tabelas, cartão de buracos, KPIs, títulos, avisos
  "dtable", "dt-compact", "sc-table-modern", "sc-grid", "col-out", "col-in", "col-total", "hole-header", "par-label", "meta-row", "sep-row", "row-label",
  "kpi", "kpi-row", "kpi-lbl", "kpi-val", "kpi-sub", "kpi-xs",
  "h-xs", "h-sm", "h-md", "h-lg", "section-title", "section-title-icon", "section-title-sub",
  "notice", "notice-info", "notice-warn", "notice-row", "notice-icon", "muted", "score-delta", "u-ox-auto",
  // destaque das linhas nas classificações (Manuel, portugueses)
  "row-manuel", "row-portuguese",
];
const RE_PECA = new RegExp("\\.(?:" + PECAS.map((c) => c.replace(/[-]/g, "\\-")).join("|") + ")(?![\\w-])");

/** Partir uma lista de selectores pelas vírgulas de fora dos parênteses. */
function partirSelectores(s) {
  const out = []; let nivel = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") nivel++;
    if (ch === ")") nivel--;
    if (ch === "," && nivel === 0) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/** Os blocos de topo de um CSS: { sel, corpo } (regras) e { at, corpo } (@media…). */
function blocos(css) {
  const src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = []; let i = 0;
  while (i < src.length) {
    const a = src.indexOf("{", i);
    if (a < 0) break;
    const cab = src.slice(i, a).trim();
    let nivel = 1, j = a + 1;
    while (j < src.length && nivel > 0) { if (src[j] === "{") nivel++; else if (src[j] === "}") nivel--; j++; }
    const corpo = src.slice(a + 1, j - 1);
    if (cab.startsWith("@")) out.push({ at: cab, corpo });
    else if (cab) out.push({ sel: cab, corpo: corpo.trim() });
    i = j;
  }
  return out;
}

/** As regras do App.css com peças da app, presas ao separador. */
function regrasDaApp(css) {
  const out = [];
  for (const b of blocos(css)) {
    if (b.at) {
      if (!/^@media/.test(b.at)) continue;
      const dentro = regrasDaApp(b.corpo);
      if (dentro.length) out.push(b.at + " {\n" + dentro.map((r) => "  " + r).join("\n") + "\n}");
      continue;
    }
    const sels = partirSelectores(b.sel).filter((s) => RE_PECA.test(s));
    if (!sels.length) continue;
    out.push(sels.map((s) => ESCOPO + " " + s).join(", ") + " { " + b.corpo.replace(/\s+/g, " ").trim() + " }");
  }
  return out;
}

/** As variáveis do tokens.css (tema claro), no separador. */
function tokens(css) {
  const out = [];
  for (const b of blocos(css)) {
    if (b.at || !/^:root$/.test(b.sel.trim())) continue;
    out.push(ESCOPO + " {\n  " + b.corpo.replace(/\s*\n\s*/g, "\n  ") + "\n}");
  }
  return out;
}

/** Os @import do App.css (as letras da app: DM Sans e JetBrains Mono) e o resto sem eles. */
function importes(css) {
  const imps = [];
  const resto = css.replace(/@import\s+url\([^)]*\)[^;]*;/g, (m) => { imps.push(m.trim()); return ""; });
  return { imps, resto };
}

function gerar() {
  const tok = fs.readFileSync(path.join(ROOT, "src", "tokens.css"), "utf8");
  const { imps, resto: app } = importes(fs.readFileSync(path.join(ROOT, "src", "App.css"), "utf8"));
  const t = tokens(tok);
  const r = regrasDaApp(app);
  if (!t.length || r.length < 40) throw new Error(`peças da app não encontradas (tokens ${t.length}, regras ${r.length})`);
  if (!imps.length) throw new Error("o App.css já não importa as letras da app — rever o build-pja-estilo.js");
  return [
    ...imps, // têm de vir antes de qualquer regra
    "/* Gerado por scripts/build-pja-estilo.js a partir de src/tokens.css e src/App.css — não editar. */",
    ...t,
    // A base da app (letra, tamanho, cor) dentro do separador.
    `${ESCOPO} { font-family: var(--font-sans); font-size: var(--fs-14); line-height: var(--lh-normal); color: var(--text); -webkit-font-smoothing: antialiased; }`,
    ...r,
  ].join("\n") + "\n";
}

function main() {
  const css = gerar();
  const prev = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8") : null;
  if (prev !== css) writeAtomic(OUT_FILE, css);
  console.log(`[pja-estilo] ${(css.length / 1e3).toFixed(0)} KB · ${css.split("\n").length} linhas`);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error("[pja-estilo] " + e.message); process.exit(1); }
}
module.exports = { partirSelectores, blocos, regrasDaApp, tokens, importes, gerar, PECAS };
