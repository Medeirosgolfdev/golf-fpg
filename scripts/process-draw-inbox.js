#!/usr/bin/env node
/**
 * process-draw-inbox.js — o "percurso" dos draws CGSS: largar o PDF em
 * C:\golf-fpg\draws-inbox\ e NÃO fazer mais nada.
 * ═══════════════════════════════════════════════════════════════════════════
 * Corre de 15 em 15 min por Windows Scheduled Task ("GolfFPG-DrawInbox",
 * registada por scripts/setup-draw-inbox-task.ps1). Para cada *.pdf na pasta:
 *
 *   1. git: os 2 JSON sem nada por gravar, o GitHub trazido e o main do PC avançado só por
 *      fast-forward (scripts/lib/git-publicar.js → preparar). Se os 2 JSON do PC não forem os
 *      do GitHub, o PDF fica na pasta para a próxima passagem. (Até 10/12/2026 era
 *      `git pull --rebase --autostash` — mexia no trabalho das outras conversas na pasta.)
 *   2. `node scripts/add-cgss-draw.js --pdf <pdf> --strict-cgss --update` —
 *      extrai o draw, atribui o placeholder 9xxxx seguinte, resolve feds,
 *      escreve entrada + stub. (--strict-cgss: PDFs de outros organizadores,
 *      ex. PXO Porto Santo, são recusados para tratamento manual. --update:
 *      "DRAW ATUALIZADO" substitui, o draw do 2.º dia junta-se como volta 2;
 *      exit 2 = já estava igual → processados/ sem commit.)
 *      Os PDFs chegam aqui à mão ou pelo scripts/outlook-draw-inbox.ps1
 *      (tarefa "GolfFPG-DrawsEmail", que os tira do Outlook).
 *   3. `npx vitest run` (sanidade) e commit+push SÓ dos 2 JSON (git-publicar → publicarSoDestes:
 *      commit num índice à parte por cima do origin/main; nem o índice nem os commits locais de
 *      outras conversas vão com ele — 10/12/2026).
 *   4. Move o PDF para draws-inbox/processados/. Em erro: move para
 *      draws-inbox/erros/ + escreve <nome>.log com o output completo e avisa
 *      por email (issue no GitHub, aberta até se resolver — avisarFalha).
 *
 * A partir daí a GitHub Action update-cgss-draw.yml (auto-descobridora) trata
 * dos resultados no dia do torneio, do re-chaveamento placeholder→real e da
 * reconciliação de feds — e manda o aviso por email (issue auto-fechada).
 *
 * Registo de tudo em draws-inbox/inbox-log.txt. Lock simples (lockdir) evita
 * corridas sobrepostas; PDFs com mtime <60s são deixados para a próxima
 * passagem (podem ainda estar a ser gravados/sincronizados).
 *
 * USO manual: node scripts/process-draw-inbox.js [--once <pdf>]
 * EXIT: 0 sempre que o ciclo corre (mesmo com PDFs em erro — ficam em erros/).
 * ═══════════════════════════════════════════════════════════════════════════
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { preparar, publicarSoDestes } = require("./lib/git-publicar.js");

const REPO = path.resolve(__dirname, "..");
const INBOX = path.join(REPO, "draws-inbox");
const DONE = path.join(INBOX, "processados");
const ERR = path.join(INBOX, "erros");
const LOG = path.join(INBOX, "inbox-log.txt");
const LOCK = path.join(INBOX, ".lock");

for (const d of [INBOX, DONE, ERR]) fs.mkdirSync(d, { recursive: true });

const ts = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const log = (msg) => {
  const line = `[${ts()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG, line + "\n");
};

/* ── lock (lockdir atómico; locks com >30 min são considerados órfãos) ──── */
try {
  fs.mkdirSync(LOCK);
} catch {
  try {
    const age = Date.now() - fs.statSync(LOCK).mtimeMs;
    if (age < 30 * 60 * 1000) process.exit(0); // outra corrida a decorrer
    fs.rmdirSync(LOCK);
    fs.mkdirSync(LOCK);
  } catch { process.exit(0); }
}
const unlock = () => { try { fs.rmdirSync(LOCK); } catch { /* já removido */ } };

/** Aviso por email quando um PDF vai para erros/ (pendente de 25/10: «um PDF em
 *  erros\ não avisa ninguém»). Pelo mesmo canal do resumo diário: uma issue no
 *  GitHub, que o GitHub manda por email à dona do repo; fica aberta até se
 *  resolver. Usa o `gh` autenticado neste PC; se falhar, fica só o registo. */
function avisarFalha(base, motivo) {
  const corpo = [
    `O PDF **${base}** não foi lido e ficou em \`draws-inbox/erros/\` (${ts()}).`,
    "",
    `Motivo: \`${String(motivo || "?").slice(0, 300)}\``,
    "",
    `O registo completo está em \`draws-inbox/erros/${base}.log\`. Depois de corrigir o leitor, voltar a pôr o PDF em \`draws-inbox/\` (ou \`node scripts/process-draw-inbox.js --once <pdf>\`).`,
  ].join("\n");
  try {
    execFileSync("gh", ["issue", "create", "--repo", "Medeirosgolfdev/golf-fpg", "--title", `⚠ Draw do CGSS não lido: ${base}`, "--body", corpo], { cwd: REPO, stdio: "pipe", timeout: 60000 });
    log(`✉ ${base}: aviso enviado (issue no GitHub → email).`);
  } catch (e) {
    log(`⚠ ${base}: o aviso por email falhou (${String(e.message || e).split("\n")[0]}) — fica só este registo.`);
  }
}
process.on("exit", unlock);

/* ── PDFs a processar ───────────────────────────────────────────────────── */
const args = process.argv.slice(2);
const onceIdx = args.indexOf("--once");
let pdfs;
if (onceIdx >= 0) {
  pdfs = [path.resolve(args[onceIdx + 1])];
} else {
  pdfs = fs.readdirSync(INBOX)
    .filter((f) => /\.pdf$/i.test(f))
    .map((f) => path.join(INBOX, f))
    .filter((p) => Date.now() - fs.statSync(p).mtimeMs > 60 * 1000); // ainda a gravar? fica p/ próxima
}
if (pdfs.length === 0) process.exit(0); // silencioso — corre de 15 em 15 min

const run = (cmd, cmdArgs, opts = {}) =>
  execFileSync(cmd, cmdArgs, { cwd: REPO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });

log(`inbox: ${pdfs.length} PDF(s) para processar.`);

const DATA_FILES = ["public/data/cgss-draws-manual.json", "public/data/pull-torneios001.json"];
const gitLog = (m) => log(`  git: ${m}`);

for (const pdf of pdfs) {
  const base = path.basename(pdf);
  let output = "";
  // git antes de cada PDF (o anterior pode ter deixado o main do PC atrás). Sem o GitHub, ou
  // com os 2 JSON do PC diferentes dos do GitHub, este PDF e os seguintes ficam para a próxima.
  try {
    const prep = preparar(REPO, DATA_FILES, { log: gitLog });
    if (prep.espera) { log(`… ${base}: fica para a próxima passagem — ${prep.espera}.`); break; }
  } catch (e) {
    log(`… ${base}: fica para a próxima passagem — ${String(e.message).split("\n")[0]}.`);
    break;
  }
  try {
    try {
      output = run("node", [path.join("scripts", "add-cgss-draw.js"), "--pdf", pdf, "--strict-cgss", "--update"]);
    } catch (e) {
      if (e.status !== 2) throw e;
      // exit 2 = esse draw já lá está tal e qual (ou o torneio já tem resultados)
      log(`= ${base}: nada a mudar — ${String(e.stdout || "").trim().split("\n").pop()}`);
      fs.renameSync(pdf, path.join(DONE, base));
      continue;
    }
    log(`✓ ${base}: draw gravado.`);
    log(output.trim().split("\n").map((l) => "    " + l).join("\n"));

    // sanidade antes do commit — se os testes partirem, reverter os 2 JSON.
    // Tenta duas vezes: a 02/10/2026 um teste da USKids sem nada a ver com os
    // draws estourou o tempo com o PC ocupado e bloqueou um draw que estava bom.
    let testes = null;
    for (let tentativa = 1; tentativa <= 2 && testes !== true; tentativa++) {
      try {
        run("npx", ["vitest", "run"], { shell: true, timeout: 300000 });
        testes = true;
      } catch (e) {
        testes = e;
        if (tentativa === 1) log(`⚠ ${base}: testes falharam — a repetir uma vez.`);
      }
    }
    if (testes !== true) {
      run("git", ["checkout", "--", ...DATA_FILES]);
      throw new Error("npm test falhou duas vezes depois da inserção — entrada revertida:\n" + (testes.stdout || testes.message));
    }

    // Os 2 JSON mudaram no GitHub enquanto se aplicava, ou o git falhou (rede, push recusado 3
    // vezes): desfaz e volta na próxima passagem — o PDF está bom, não vai para erros/.
    let pub;
    try {
      pub = publicarSoDestes(REPO, DATA_FILES,
        `data: draw CGSS via inbox (${base})\n\nInserido automaticamente por process-draw-inbox.js.\n\nCo-Authored-By: Claude Fable 5 <noreply@anthropic.com>`,
        { log: gitLog });
    } catch (e) {
      pub = { espera: `o git falhou (${String(e.message).split("\n")[0]})` };
    }
    if (pub.espera) {
      run("git", ["checkout", "--", ...DATA_FILES]);
      log(`… ${base}: fica para a próxima passagem — ${pub.espera}.`);
      break;
    }
    fs.renameSync(pdf, path.join(DONE, base));
    log(`✓ ${base}: committado e pushed → processados/.`);
  } catch (e) {
    // Os 2 JSON estavam limpos antes (preparar): o que ficou a meio desfaz-se.
    try { run("git", ["checkout", "--", ...DATA_FILES]); } catch { /* fica no registo abaixo */ }
    const detail = [output, e.stdout || "", e.stderr || "", e.message].filter(Boolean).join("\n");
    try { fs.renameSync(pdf, path.join(ERR, base)); } catch { /* --once fora do inbox */ }
    fs.writeFileSync(path.join(ERR, base + ".log"), `[${ts()}] ${base} FALHOU\n\n${detail}\n`);
    const motivo = String(detail).trim().split("\n").pop();
    log(`✗ ${base}: FALHOU → erros/${base} (+ .log). Motivo (1ª linha): ${motivo}`);
    avisarFalha(base, motivo);
  }
}
log("inbox: ciclo terminado.");
