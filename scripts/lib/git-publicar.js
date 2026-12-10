/**
 * scripts/lib/git-publicar.js — publicar no GitHub SÓ uns ficheiros, sem tocar no trabalho das
 * outras conversas do Claude que estejam na mesma pasta (10/12/2026).
 *
 * Porquê: as tarefas do Agendador que gravam no repositório (USKids da consola, draws CGSS por
 * email) faziam `git commit` no índice partilhado e `pull --rebase --autostash`. A 10/12/2026 a
 * dos USKids levou, junto com os dados, as renomeações que outra conversa tinha preparado no
 * índice (commit 9143872b87), e o main publicado deixou de compilar até essa conversa gravar o
 * resto. E o autostash pode deixar o trabalho alheio preso no stash.
 *
 * Como:
 *  - preparar: os ficheiros não podem ter alterações por gravar; traz o GitHub (fetch) e avança o
 *    main do PC SÓ por fast-forward (nunca rebase nem stash — com commits locais por enviar ou
 *    ficheiros alheios no caminho, o main fica como está); e os ficheiros do PC têm de ser os do
 *    GitHub, senão o que se aplicar por cima apagava o que lá entrou entretanto → { espera }.
 *  - publicarSoDestes: commit num ÍNDICE À PARTE (GIT_INDEX_FILE) — a árvore do origin/main com
 *    estes ficheiros do PC por cima → commit-tree → push <sha>:refs/heads/main. Vai esse commit e
 *    mais nada: nem o que outra conversa preparou no índice, nem commits locais por enviar. Push
 *    recusado (o GitHub avançou) → traz outra vez e refaz por cima (3 vezes); se estes ficheiros
 *    mudaram no GitHub a meio → { espera } (quem chamou desfaz o que aplicou e tenta mais tarde).
 *    Enviado → repõe os ficheiros no PC e avança o main por fast-forward, que os traz de volta.
 *
 * Só para ficheiros que o repositório já tem (os dados que as tarefas actualizam).
 *
 * CLI (para os .ps1 do Agendador):
 *   node scripts/lib/git-publicar.js preparar <ficheiros…>
 *   node scripts/lib/git-publicar.js publicar --msg <texto> <ficheiros…>
 *     [--repo <pasta>] (por omissão a raiz deste repositório)
 *   Saída: 0 = pronto / enviado («SHA: …») · 2 = esperar («ESPERA: motivo») · 1 = erro («ERRO: …»).
 */
"use strict";
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const REMOTO = "origin";
const RAMO = "main";
const GH = `${REMOTO}/${RAMO}`;

function corre(repo, args, env) {
  const r = spawnSync("git", ["-C", repo, ...args], {
    encoding: "utf8",
    env: env ? { ...process.env, ...env } : process.env,
  });
  if (r.error) throw r.error;
  return { status: r.status, out: (r.stdout || "").trim(), err: (r.stderr || "").trim() };
}
function exige(repo, args, env) {
  const r = corre(repo, args, env);
  if (r.status !== 0) throw new Error(`git ${args[0]} falhou (${r.status}): ${r.err || r.out}`);
  return r.out;
}
const dormir = (ms) => { if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/** `git fetch origin main`, com tentativas (outra conversa a fazer fetch ao mesmo tempo falha às vezes). */
function trazerGithub(repo, { tentativas = 3, esperaMs = 30000, log = () => {} } = {}) {
  for (let i = 1; i <= tentativas; i++) {
    const r = corre(repo, ["fetch", "-q", REMOTO, RAMO]);
    if (r.status === 0) return;
    if (i === tentativas) throw new Error(`git fetch falhou (${tentativas} tentativas): ${r.err}`);
    log(`git fetch falhou — tento outra vez daqui a ${Math.round(esperaMs / 1000)} s (${i}/${tentativas}): ${r.err}`);
    dormir(esperaMs);
  }
}

/** O main do PC avança até ao origin/main SÓ por fast-forward. Devolve se avançou (ou já lá estava). */
function avancarMain(repo, { log = () => {} } = {}) {
  if (corre(repo, ["merge-base", "--is-ancestor", "HEAD", GH]).status !== 0) {
    log("o main do PC tem commits por enviar (de outra conversa) — não o avanço.");
    return false;
  }
  if (corre(repo, ["merge", "--ff-only", "-q", GH]).status !== 0) {
    log("fast-forward recusado (ficheiros por gravar de outra conversa no caminho) — o main do PC fica para depois.");
    return false;
  }
  return true;
}

/** Os ficheiros no main do PC (HEAD) são iguais aos do origin/main? */
function iguaisAoGithub(repo, ficheiros) {
  const r = corre(repo, ["diff", "--quiet", "HEAD", GH, "--", ...ficheiros]);
  if (r.status === 0) return true;
  if (r.status === 1) return false;
  throw new Error(`git diff falhou (${r.status}): ${r.err}`);
}

/** Linhas do `git status --porcelain` destes ficheiros (alterações por gravar, no índice ou não). */
function porGravar(repo, ficheiros) {
  const out = exige(repo, ["status", "--porcelain", "--", ...ficheiros]);
  return out ? out.split(/\r?\n/) : [];
}

/** Antes de aplicar seja o que for a estes ficheiros: { ok: true } ou { espera: motivo }. */
function preparar(repo, ficheiros, { log = () => {}, esperaMs } = {}) {
  const sujos = porGravar(repo, ficheiros);
  if (sujos.length) return { espera: `há alterações por gravar nestes ficheiros: ${sujos.join("; ")}` };
  trazerGithub(repo, { log, esperaMs });
  avancarMain(repo, { log });
  if (!iguaisAoGithub(repo, ficheiros)) {
    return { espera: "estes ficheiros no PC não são os do GitHub (o main do PC está atrás e não pôde avançar)" };
  }
  return { ok: true };
}

/** Commit, num índice à parte, da árvore do origin/main com estes ficheiros do PC por cima. Devolve o sha. */
function commitSoDestes(repo, ficheiros, msg) {
  const idx = path.join(os.tmpdir(), `git-publicar-${process.pid}-${Date.now()}.idx`);
  try {
    const env = { GIT_INDEX_FILE: idx };
    exige(repo, ["read-tree", GH], env);
    exige(repo, ["update-index", "--add", "--remove", "--", ...ficheiros], env);
    const tree = exige(repo, ["write-tree"], env);
    const sha = exige(repo, ["commit-tree", tree, "-p", GH, "-m", msg]);
    if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error(`git commit-tree devolveu «${sha}»`);
    return sha;
  } finally {
    fs.rmSync(idx, { force: true });
  }
}

/**
 * Publica estes ficheiros (tal como estão no PC) num commit por cima do origin/main e envia-o.
 * { ok: true, sha } ou { espera: motivo } (os ficheiros mudaram no GitHub — quem chamou desfaz o
 * que aplicou). Erro de git → exceção.
 */
function publicarSoDestes(repo, ficheiros, msg, { tentativas = 3, log = () => {}, esperaMs } = {}) {
  // Só ficheiros que o repositório já tem: um novo ficava no PC sem estar no índice e o
  // fast-forward do fim recusava-se a escrevê-lo por cima. Ficheiros novos gravam-se à mão.
  const fora = ficheiros.filter((f) => corre(repo, ["ls-files", "--error-unmatch", "--", f]).status !== 0);
  if (fora.length) throw new Error(`estes ficheiros não estão no repositório: ${fora.join(", ")}`);
  for (let i = 1; i <= tentativas; i++) {
    if (i > 1) trazerGithub(repo, { log, esperaMs });
    if (!iguaisAoGithub(repo, ficheiros)) {
      return { espera: "estes ficheiros mudaram no GitHub enquanto se aplicavam" };
    }
    const sha = commitSoDestes(repo, ficheiros, msg);
    const r = corre(repo, ["push", "-q", REMOTO, `${sha}:refs/heads/${RAMO}`]);
    if (r.status === 0) {
      log(`enviado ${sha.slice(0, 10)}`);
      corre(repo, ["checkout", "--", ...ficheiros]);
      try { avancarMain(repo, { log }); } catch (e) { log(`depois do envio: ${e.message} — o main do PC avança na próxima.`); }
      return { ok: true, sha };
    }
    const linha = r.err.split(/\r?\n/).find((l) => l.includes("rejected")) || r.err.split(/\r?\n/)[0];
    log(`push recusado (${i}/${tentativas}): ${linha}`);
  }
  throw new Error(`git push recusado ${tentativas} vezes`);
}

module.exports = { trazerGithub, avancarMain, iguaisAoGithub, porGravar, preparar, commitSoDestes, publicarSoDestes };

if (require.main === module) {
  // As opções podem vir em qualquer sítio; o 1.º argumento que não é opção é o comando.
  const args = process.argv.slice(2);
  let repo = path.resolve(__dirname, "..", "..");
  let msg = null;
  const resto = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--repo") repo = path.resolve(args[++i]);
    else if (args[i] === "--msg") msg = args[++i];
    else resto.push(args[i]);
  }
  const [cmd, ...ficheiros] = resto;
  const log = (m) => console.log(m);
  try {
    if (!["preparar", "publicar"].includes(cmd) || !ficheiros.length || (cmd === "publicar" && !msg)) {
      throw new Error("uso: git-publicar.js preparar <ficheiros…> | publicar --msg <texto> <ficheiros…> [--repo <pasta>]");
    }
    const r = cmd === "preparar" ? preparar(repo, ficheiros, { log }) : publicarSoDestes(repo, ficheiros, msg, { log });
    if (r.espera) { console.log(`ESPERA: ${r.espera}`); process.exitCode = 2; }
    else if (r.sha) console.log(`SHA: ${r.sha}`);
  } catch (e) {
    console.log(`ERRO: ${e.message}`);
    process.exitCode = 1;
  }
}
