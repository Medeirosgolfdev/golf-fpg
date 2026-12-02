/**
 * scripts/dificuldade-campos/comum.js — constantes e caminhos partilhados da análise
 * «dificuldade real dos campos» (02/12/2026, a pedido da Mariana: «TEM QUE SER UMA COISA
 * FIDEDIGNA»). Ver LEIA-ME.md nesta pasta.
 */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const DATA = path.join(ROOT, "public", "data");
/** Dados de entrada da análise (fora do deploy). Os cartões em bruto ficam fora do git. */
const ARQ = path.join(ROOT, "data-archive", "dificuldade-campos");
const CARTOES = path.join(ARQ, "cartoes");
const TORNEIOS_FPG = path.join(ARQ, "torneios-fpg.json");
const VOLTAS = path.join(ARQ, "voltas.json");
const SAIDA = path.join(DATA, "campos-dificuldade.json");

/** Só voltas de jogadores com HI ≤ 10 (pedido dela, 01/12/2026: «10 pode contar»). */
const MAX_HI = 10;
/** Janela da análise: os anos em que se foram buscar os cartões à FPG. */
const ANOS = ["2024", "2025", "2026"];
/** Ficheiros do site com torneios e cartões. */
const RE_FICHEIROS_SITE = /^(drive-data-\d{4}-\d{2}|pull-torneios\d{3}|jovens_\d{4})\.json$/;

function lerJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

/** Os campos do master no formato da análise (nome, par, tees físicos com metros e ratings por sexo). */
function camposDoMaster() {
  const b = require(path.join(ROOT, "scripts", "build-pja-provas.js"));
  const master = lerJson(path.join(DATA, "master-courses.json"));
  const todos = {};
  for (const c of master.courses || []) todos[c.courseKey] = b.campoDoMaster(c);
  return todos;
}

module.exports = { ROOT, DATA, ARQ, CARTOES, TORNEIOS_FPG, VOLTAS, SAIDA, MAX_HI, ANOS, RE_FICHEIROS_SITE, lerJson, camposDoMaster };
