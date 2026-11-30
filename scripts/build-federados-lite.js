#!/usr/bin/env node
/**
 * build-federados-lite.js — escreve `public/data/federados-lite.json`: do
 * `federados.json` (~19 MB, toda a base FPG) só o que as páginas de torneios
 * usam por federado — nascimento, sexo, país (fora PT) e HCP:
 *
 *   { "_gerado": "...", "b": { fed: "AAAA-MM-DD" }, "s": { fed: "M"|"F" },
 *     "c": { fed: "ES" }, "h": { fed: 12.3 } }
 *
 * Os quatro mapas são exactamente os que os hooks `useFedBirthdates`,
 * `useFedGenders`, `useFedCountries` e `useFedHcp` (ui/InscricoesComponents)
 * montavam do ficheiro inteiro — mesmos filtros. Quem precisa de nomes, clubes
 * ou do registo todo (/jogadores, Draws, nomes→federado da /rfeg, scripts)
 * continua a ler o `federados.json`.
 *
 * HCP: a lista de federados só se descarrega à quarta (update-federados.yml);
 * o histórico WHS de cada jogador seguido (`output/{fed}/whs.json`) todos os
 * dias. Quando o histórico foi apanhado DEPOIS da lista (`summary.json`
 * `lastRun` > `generated` do federados.json), o HCP é o desse histórico — o
 * mesmo índice da ficha (`new_handicap` da volta mais recente, como o
 * `HCP_INFO.current` do lib/process-data.js). Pedido da Mariana, 30/11/2026:
 * o Harry Seabrook (54264) tinha 11.3 na lista de 26/11 e 8.5 na ficha.
 *
 * Gerado — NÃO vai para o git (.gitignore). Corre no `predev` e no `prebuild`
 * (o Vercel corre o `npm run build`). Sem data no ficheiro: só muda quando os
 * dados mudam. À mão: node scripts/build-federados-lite.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { writeAtomic } = require("./lib/atomic-write");
const { parseDotNetDate } = require("../lib/helpers");

const DATA_DIR = path.join(__dirname, "..", "public", "data");
const IN_FILE = path.join(DATA_DIR, "federados.json");
const OUT_FILE = path.join(DATA_DIR, "federados-lite.json");
const OUTPUT_DIR = path.join(__dirname, "..", "output");

/** O índice actual de um histórico WHS (`whs.json`): o `new_handicap` da volta
 *  mais recente — a mesma regra do `HCP_INFO.current` (lib/process-data.js), que
 *  é o «Índice» da ficha. null se não houver um valor válido (≤ 54). */
function hcpDoHistorico(rows) {
  if (!Array.isArray(rows) || !rows.length) return null;
  const quando = (r) => {
    const d = parseDotNetDate(r && (r.played_at || r.hcp_date));
    return d ? d.getTime() : 0;
  };
  const maisRecente = [...rows].sort((a, b) => quando(b) - quando(a))[0];
  const raw = maisRecente && maisRecente.new_handicap;
  const v = typeof raw === "number" ? raw : parseFloat(raw);
  return Number.isFinite(v) && v <= 54 ? v : null;
}

/** Troca no mapa `h` o HCP da lista pelo do histórico de cada jogador seguido,
 *  quando o histórico é mais recente do que a lista (`lastRun` > `geradoEm`).
 *  Ficheiro ilegível é erro (lança, com a lista), nunca «sem histórico».
 *  Devolve os federados trocados. */
function aplicarHistoricos(h, geradoEm, outputDir = OUTPUT_DIR) {
  const trocados = [];
  const lista = Date.parse(geradoEm || "");
  if (!Number.isFinite(lista) || !fs.existsSync(outputDir)) return trocados;
  const ilegiveis = [];
  const ler = (f) => {
    if (!fs.existsSync(f)) return undefined;
    try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { ilegiveis.push(f); return undefined; }
  };
  for (const fed of fs.readdirSync(outputDir)) {
    if (!/^\d+$/.test(fed)) continue;
    const sum = ler(path.join(outputDir, fed, "summary.json"));
    const lastRun = Date.parse((sum && sum.lastRun) || "");
    if (!Number.isFinite(lastRun) || lastRun <= lista) continue;
    const v = hcpDoHistorico(ler(path.join(outputDir, fed, "whs.json")));
    if (v == null) continue;
    if (h[fed] !== v) trocados.push(fed);
    h[fed] = v;
  }
  if (ilegiveis.length) throw new Error(`[federados-lite] ficheiros ilegíveis: ${ilegiveis.join(", ")}`);
  return trocados;
}

/** O registo do federados.json → os quatro mapas (as regras dos hooks). */
function buildLite(feds) {
  const out = { _gerado: "scripts/build-federados-lite.js", b: {}, s: {}, c: {}, h: {} };
  const items = (feds && (feds.players || feds.federados || feds.records || (Array.isArray(feds) ? feds : []))) || [];
  for (const p of items) {
    const fed = String(p.federation_code || p.fed || "");
    if (!fed) continue;
    const dob = p.birthdate || p.dt_aniv || p.dob || "";
    if (typeof dob === "string" && /^\d{4}-\d{2}-\d{2}/.test(dob)) out.b[fed] = dob.slice(0, 10);
    const g = String(p.gender || p.sex || "").toUpperCase();
    if (g === "M" || g === "F") out.s[fed] = g;
    const cc = String(p.country_prefix || "").toUpperCase().trim().slice(0, 2);
    if (cc && cc !== "PT" && !cc.startsWith("@")) out.c[fed] = cc;
    const raw = p.hcp_index ?? p.hcp_exact;
    const v = typeof raw === "number" ? raw : parseFloat(raw);
    if (Number.isFinite(v) && v <= 54) out.h[fed] = v;
  }
  return out;
}

function main() {
  // Ilegível é erro (nunca «vazio»): sem o ficheiro, o build pára.
  const feds = JSON.parse(fs.readFileSync(IN_FILE, "utf8"));
  const lite = buildLite(feds);
  const n = Object.keys(lite.b).length;
  if (n === 0) {
    console.error("[federados-lite] federados.json sem datas de nascimento — não gravado");
    process.exit(1);
  }
  let trocados;
  try { trocados = aplicarHistoricos(lite.h, feds.generated); }
  catch (e) { console.error(e.message + " — não gravado"); process.exit(1); }
  console.log(`[federados-lite] HCP de ${trocados.length} jogador(es) trocado pelo histórico WHS (mais recente do que a lista de ${String(feds.generated || "?").slice(0, 10)})${trocados.length ? ": " + trocados.join(", ") : ""}`);
  const json = JSON.stringify(lite) + "\n";
  const prev = fs.existsSync(OUT_FILE) ? fs.readFileSync(OUT_FILE, "utf8") : null;
  if (prev !== json) writeAtomic(OUT_FILE, json);
  console.log(`[federados-lite] ${n} nascimentos · ${Object.keys(lite.s).length} sexos · ${Object.keys(lite.c).length} países · ${Object.keys(lite.h).length} HCP · ${(json.length / 1e6).toFixed(2)} MB`);
}

if (require.main === module) main();
module.exports = { buildLite, hcpDoHistorico, aplicarHistoricos };
