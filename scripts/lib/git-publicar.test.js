/**
 * git-publicar.js (10/12/2026): as tarefas do Agendador publicam SÓ os seus ficheiros, sem tocar
 * no trabalho das outras conversas na mesma pasta (índice preparado, ficheiros por gravar, commits
 * locais por enviar). Cada caso monta um «GitHub» (repositório bare), o PC (clone) e um segundo
 * clone que faz de quem empurra entretanto (as Actions, outra conversa).
 */
import { describe, it, expect, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { preparar, publicarSoDestes } = require("./git-publicar.js");

const DADOS = ["public/data/a.json", "public/data/b.json"];
const pastas = [];
afterEach(() => { while (pastas.length) fs.rmSync(pastas.pop(), { recursive: true, force: true }); });

const git = (dir, ...args) => execFileSync("git", ["-C", dir, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const escreve = (dir, rel, txt) => { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), txt); };
const identidade = (dir, nome) => { git(dir, "config", "user.name", nome); git(dir, "config", "user.email", `${nome}@ensaio`); };
// autocrlf fixo desde o clone: com o global do PC (true) e o do clone diferentes, o commit do
// «outro» levava também os ficheiros de dados (só os finais de linha).
const clona = (gh, dir) => execFileSync("git", ["clone", "-q", "-c", "core.autocrlf=false", gh, dir], { stdio: "ignore" });

function monta() {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "git-publicar-"));
  pastas.push(raiz);
  const gh = path.join(raiz, "gh.git"), pc = path.join(raiz, "pc"), outro = path.join(raiz, "outro");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", gh]);
  clona(gh, pc);
  identidade(pc, "pc");
  for (const f of DADOS) escreve(pc, f, '{"v":1}\n');
  escreve(pc, "src/a.txt", "a\n");
  escreve(pc, "src/b.txt", "b\n");
  git(pc, "add", "-A"); git(pc, "commit", "-qm", "base"); git(pc, "push", "-q", "origin", "main");
  clona(gh, outro);
  identidade(outro, "outro");
  const ghLog = () => git(gh, "log", "main", "--format=%s").split("\n");
  const ghFicheiros = () => git(gh, "show", "--name-only", "--format=", "main").split("\n").filter(Boolean);
  const empurraOutro = (rel, txt, msg) => { git(outro, "pull", "-q"); escreve(outro, rel, txt); git(outro, "add", "-A"); git(outro, "commit", "-qm", msg); git(outro, "push", "-q"); };
  return { gh, pc, outro, ghLog, ghFicheiros, empurraOutro };
}

const opts = { esperaMs: 0 };

// Cada caso faz ~15 comandos git (≈3 s no Windows); com o PC ocupado passava dos 5 s do vitest.
describe("git-publicar — publicar só uns ficheiros", { timeout: 60_000 }, () => {
  it("não leva o índice nem os ficheiros por gravar de outra conversa (o caso de 10/12/2026)", () => {
    const { pc, ghLog, ghFicheiros } = monta();
    git(pc, "mv", "src/a.txt", "src/a2.txt");          // renomeação preparada por outra conversa
    escreve(pc, "src/b.txt", "b editado\n");            // edição por gravar
    escreve(pc, "src/novo.txt", "n\n");                 // ficheiro novo
    expect(preparar(pc, DADOS, opts)).toEqual({ ok: true });
    escreve(pc, "public/data/a.json", '{"v":2}\n');     // os dados aplicados
    const r = publicarSoDestes(pc, DADOS, "dados", opts);
    expect(r.ok).toBe(true);
    expect(ghLog()).toEqual(["dados", "base"]);
    expect(ghFicheiros()).toEqual(["public/data/a.json"]);
    // No PC: o trabalho da outra conversa está como estava; o main avançou e os dados estão limpos.
    expect(git(pc, "diff", "--cached", "--name-status")).toMatch(/^R\d*\s+src\/a\.txt\s+src\/a2\.txt$/);
    expect(git(pc, "status", "--porcelain").split("\n")).toEqual(expect.arrayContaining([" M src/b.txt", "?? src/novo.txt"]));
    expect(git(pc, "log", "-1", "--format=%s")).toBe("dados");
    expect(git(pc, "status", "--porcelain", "--", ...DADOS)).toBe("");
  });

  it("não envia commits locais por enviar de outra conversa", () => {
    const { pc, gh, ghLog } = monta();
    escreve(pc, "src/c.txt", "c\n"); git(pc, "add", "src/c.txt"); git(pc, "commit", "-qm", "X local");
    expect(preparar(pc, DADOS, opts)).toEqual({ ok: true });
    escreve(pc, "public/data/b.json", '{"v":2}\n');
    expect(publicarSoDestes(pc, DADOS, "dados", opts).ok).toBe(true);
    expect(ghLog()).toEqual(["dados", "base"]);
    expect(git(gh, "log", "main", "--format=%s", "--", "src/c.txt")).toBe("");
    expect(git(pc, "log", "-1", "--format=%s")).toBe("X local");   // o main do PC não se mexe
    expect(git(pc, "status", "--porcelain", "--", ...DADOS)).toBe("");
  });

  it("o GitHub avançou antes: o main do PC avança por fast-forward e os dados vão por cima", () => {
    const { pc, ghLog, empurraOutro } = monta();
    empurraOutro("src/z.txt", "z\n", "outro: código");
    escreve(pc, "src/b.txt", "b editado\n");
    expect(preparar(pc, DADOS, opts)).toEqual({ ok: true });
    expect(git(pc, "log", "-1", "--format=%s")).toBe("outro: código");
    escreve(pc, "public/data/a.json", '{"v":2}\n');
    expect(publicarSoDestes(pc, DADOS, "dados", opts).ok).toBe(true);
    expect(ghLog()).toEqual(["dados", "outro: código", "base"]);
    expect(git(pc, "log", "-1", "--format=%s")).toBe("dados");
  });

  it("o GitHub avança a meio (push recusado): traz outra vez e refaz por cima", () => {
    const { pc, ghLog, empurraOutro } = monta();
    expect(preparar(pc, DADOS, opts)).toEqual({ ok: true });
    escreve(pc, "public/data/a.json", '{"v":2}\n');
    empurraOutro("src/z.txt", "z\n", "outro: a meio");
    const linhas = [];
    expect(publicarSoDestes(pc, DADOS, "dados", { ...opts, log: (m) => linhas.push(m) }).ok).toBe(true);
    expect(linhas.some((l) => l.startsWith("push recusado (1/3)"))).toBe(true);
    expect(ghLog()).toEqual(["dados", "outro: a meio", "base"]);
    expect(git(pc, "log", "-1", "--format=%s")).toBe("dados");
  });

  it("os dados mudaram no GitHub a meio: não envia nada e pede para esperar", () => {
    const { pc, ghLog, empurraOutro } = monta();
    expect(preparar(pc, DADOS, opts)).toEqual({ ok: true });
    escreve(pc, "public/data/a.json", '{"v":2}\n');
    empurraOutro("public/data/b.json", '{"outro":1}\n', "outro: dados");
    expect(publicarSoDestes(pc, DADOS, "dados", opts).espera).toMatch(/mudaram no GitHub/);
    expect(ghLog()).toEqual(["outro: dados", "base"]);
  });

  it("recusa ficheiros que o repositório ainda não tem", () => {
    const { pc, ghLog } = monta();
    escreve(pc, "public/data/novo.json", "{}\n");
    expect(() => publicarSoDestes(pc, ["public/data/novo.json"], "novo", opts)).toThrow(/não estão no repositório/);
    expect(ghLog()).toEqual(["base"]);
  });

  it("preparar pede para esperar com dados por gravar, ou com o PC atrás nos dados sem poder avançar", () => {
    const { pc, empurraOutro } = monta();
    escreve(pc, "public/data/a.json", '{"v":9}\n');
    expect(preparar(pc, DADOS, opts).espera).toMatch(/alterações por gravar/);
    git(pc, "checkout", "--", "public/data/a.json");
    empurraOutro("public/data/a.json", '{"outro":1}\n', "outro: dados");
    escreve(pc, "src/c.txt", "c\n"); git(pc, "add", "src/c.txt"); git(pc, "commit", "-qm", "X local");
    expect(preparar(pc, DADOS, opts).espera).toMatch(/não são os do GitHub/);
  });
});
