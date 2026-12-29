/**
 * build-analise-percurso.js — regenera a linha `const D={...}` da página
 * public/analise-percurso-juniores.html. Números, datas e frases saem dos dados.
 * À mão só a LISTA: os jogadores que a Mariana escolheu, com nome curto e cor.
 * ⛔ Nas comparações com nomes entram só eles e os rivais (mesmas voltas) —
 * nunca jogadores que ela não conhece (29/12/2026).
 *
 * Fontes: output/{fed} (jogadores seguidos), data-archive/players/{fed} (os que
 * saíram na limpeza de 06/09/2026 — contam para o lugar na idade, sem nome: sem
 * quem ficou pelo caminho só se viam os casos que correram bem), players.json,
 * players-removidos e melhorias.json (voltas que a FPG não tem).
 * As contas estão em scripts/lib/percurso-juniores.js.
 *
 * Uso: node scripts/build-analise-percurso.js [--check]
 * Exit codes: 0 = actualizado, 2 = sem alterações, 1 = erro.
 */
const fs = require("fs");
const path = require("path");
const M = require("./lib/percurso-juniores.js");

const ROOT = path.join(__dirname, "..");
const HTML_PATH = path.join(ROOT, "public", "analise-percurso-juniores.html");
const POR_OMISSAO = "52884";
/** Por ordem dos cartões e das colunas. */
const LISTA = [
  { fed: "49085", curto: "Ricardo C. Ferreira", cor: "#ad1457" },
  { fed: "52884", curto: "Manuel Medeiros", cor: "#e8392f" },
  { fed: "57904", curto: "Guo Ziyang", cor: "#00897b" },
  { fed: "52393", curto: "Mateus Penucho", cor: "#3949ab" },
  { fed: "51949", curto: "David Filip", cor: "#d84315" },
  { fed: "46296", curto: "Raul Pazos", cor: "#00a0dc" },
  { fed: "46480", curto: "Afonso Sousa Pinto", cor: "#8d6e63" },
  { fed: "42908", curto: "Santiago Dias", cor: "#1f6fd6" },
  { fed: "49124", curto: "Nuno Palmares", cor: "#1f9e4a" },
  { fed: "43968", curto: "Salvador Carvalho", cor: "#16b8c4" },
  { fed: "52856", curto: "Francisco V. Carvalho", cor: "#4e342e" },
  { fed: "48297", curto: "João Rocha", cor: "#f9a825" },
  { fed: "46299", curto: "Francisco Nunes", cor: "#7cb342" },
  { fed: "43732", curto: "João Setúbal", cor: "#4063d8" },
  { fed: "51074", curto: "Gaspard Maes", cor: "#b5179e" },
  { fed: "46309", curto: "Afonso Silva Pinto", cor: "#c2185b" },
  { fed: "40115", curto: "Martim Johansen", cor: "#0a6e8c" },
  { fed: "40534", curto: "Francisco Reis", cor: "#607d8b" },
  { fed: "42205", curto: "Guilherme Moreira", cor: "#5b8c00" },
  { fed: "42845", curto: "Luís Silva", cor: "#8b3fd1" },
  { fed: "37010", curto: "Gabriel Sardo", cor: "#ef7d00" },
  { fed: "38334", curto: "J. M. Carvalho", cor: "#9a8c1b" },
  { fed: "34186", curto: "Diogo Rocha", cor: "#0c7a6e" },
  { fed: "40682", curto: "Bernardo Pinheiro", cor: "#c1440e" },
  { fed: "40112", curto: "José Sousa", cor: "#7a4a22" },
  { fed: "27849", curto: "Daniel Rodrigues", cor: "#d6249f" },
  { fed: "33956", curto: "Pedro Cruz Silva", cor: "#6b21a8" },
];
const ANO_MIN = 2002;
const DIF_IDADE_RIVAL = 2;
const MAX_RIVAIS = 12;
const MIN_VOLTAS_JUNTOS = 3;

const lerJson = (...p) => JSON.parse(fs.readFileSync(path.join(ROOT, ...p), "utf8"));
const lista = (raw) => (Array.isArray(raw) ? raw : raw.records || raw.Records || []);

function lerJogador(base, fed, ficha, melhorias) {
  const pasta = path.join(ROOT, base, fed);
  const fWhs = path.join(pasta, "whs.json");
  if (!fs.existsSync(fWhs)) return null;
  const by = +ficha.dob.slice(0, 4);
  const rows = lista(JSON.parse(fs.readFileSync(fWhs, "utf8"))).filter((r) => r.hcp_dateStr);
  const extra = M.voltasForaDaFpg(melhorias[fed]?.extra_rounds, rows);
  rows.push(...extra);
  rows.sort((a, b) => a.hcp_dateStr.localeCompare(b.hcp_dateStr) || (a.id || 0) - (b.id || 0));

  const fSc = path.join(pasta, "scorecards.json");
  // Antes das voltas: marca nas rows as que a FPG lançou duas vezes.
  const cartoes = M.cartoesDoJogador(fs.existsSync(fSc) ? JSON.parse(fs.readFileSync(fSc, "utf8")) : {}, rows, fed);
  const voltas = M.voltasDeNivel(rows);
  return {
    fed, by, sex: ficha.sex, nome: ficha.name, rows, voltas, extra,
    idades: M.porIdade(rows, cartoes, by),
    porVolta: M.porChave(cartoes.filter((c) => c.competicao)),
  };
}

function construir() {
  const seguidos = lerJson("public", "data", "players.json");
  // Todas as limpezas (prune-player-scope.js grava um ficheiro por passagem).
  const removidos = fs.readdirSync(path.join(ROOT, "data-archive"))
    .filter((f) => /^players-removidos-.*\.json$/.test(f)).sort()
    .map((f) => lerJson("data-archive", f).players)
    .map((l) => (Array.isArray(l) ? Object.fromEntries(l.map((p) => [p.nfed || p.fed, p])) : l));
  const melhorias = lerJson("melhorias.json");
  const fichas = Object.assign({}, ...removidos, seguidos);

  const todos = [];
  for (const [fed, f] of Object.entries(fichas)) {
    if (!f?.dob || !/^\d{4}/.test(f.dob) || +f.dob.slice(0, 4) < ANO_MIN || !["M", "F"].includes(f.sex)) continue;
    const j = lerJogador("output", fed, f, melhorias) || lerJogador("data-archive/players", fed, f, melhorias);
    if (j) todos.push(j);
  }
  const ate = todos.filter((j) => seguidos[j.fed]).flatMap((j) => j.voltas.slice(-1).map((v) => v.d)).sort().pop();
  const ano = +ate.slice(0, 4);
  const haUmAno = `${ano - 1}${ate.slice(4)}`;

  const gente = {};
  const guardar = (j) => {
    gente[j.fed] ||= {
      nome: j.nome, by: j.by, sex: j.sex, seguido: !!seguidos[j.fed], idades: j.idades, ...M.volume(j.rows, j.by),
      ultima: j.rows.filter((r) => !r.extra).at(-1).hcp_dateStr.slice(0, 10),
      nivel: M.nivelMovel(j.rows, j.by), indice: M.indiceMensal(j.rows, j.by),
    };
    return j.fed;
  };

  const daLista = LISTA.map((l) => {
    const j = todos.find((p) => p.fed === l.fed);
    if (!j) throw new Error(`${l.curto} (${l.fed}) está na LISTA mas não tem dados`);
    guardar(j);
    return j;
  });

  const focos = {};
  for (const j of todos) {
    if (!seguidos[j.fed] || ano - j.by > 18 || j.voltas.filter((v) => v.d > haUmAno).length < M.MIN_VOLTAS_IDADE) continue;
    const idade = M.idadeDeReferencia(j.idades);
    if (idade == null) continue;
    // O ano que se compara é o último com voltas que cheguem: em Janeiro o ano
    // novo está vazio e a página continua a mostrar o anterior.
    const doAno = j.by + idade;
    const iguais = M.mesmoPontoDePartida(j, daLista, idade);
    const lugares = {};
    for (const a of Object.keys(j.idades)) {
      const l = M.lugarNaIdade(j, todos, +a);
      if (l && l.n >= 15) lugares[a] = l;
    }
    // Para quem é da LISTA, os rivais também são só da LISTA.
    const rivais = (daLista.includes(j) ? daLista : todos)
      .filter((p) => p.fed !== j.fed && p.sex === j.sex && Math.abs(p.by - j.by) <= DIF_IDADE_RIVAL)
      .map((p) => ({ p, anos: M.frenteAFrente(j, p) }))
      .map((r) => ({ ...r, n: (r.anos[doAno]?.voltas || 0) + (r.anos[doAno - 1]?.voltas || 0) }))
      .filter((r) => r.n >= MIN_VOLTAS_JUNTOS)
      .sort((a, b) => b.n - a.n || a.p.nome.localeCompare(b.p.nome, "pt"))
      .slice(0, MAX_RIVAIS);
    const mesmoSexo = daLista.filter((p) => p.fed !== j.fed && p.sex === j.sex);
    const degraus = mesmoSexo.map((p) => M.degrauAmarelas(p)).filter((x) => x != null);
    guardar(j);
    focos[j.fed] = {
      idade, ano: doAno, lugares,
      iguais: iguais.map((p) => p.fed),
      ritmo: M.ritmoDoGrupo(mesmoSexo, Math.max(idade - 1, 9)),
      contra: Object.fromEntries(daLista.filter((p) => p.fed !== j.fed).map((p) => [p.fed, M.frenteAFrente(j, p)[doAno]]).filter(([, x]) => x)),
      amarelas: j.sex === "M"
        ? { meu: M.degrauAmarelas(j), n: degraus.length, med: degraus.length ? M.round1(M.mediana(degraus)) : null }
        : null,
      rivais: rivais.map((r) => ({ fed: guardar(r.p), anos: { [doAno - 1]: r.anos[doAno - 1], [doAno]: r.anos[doAno] } })),
      extra: [...new Set(j.extra.map((r) => `${r.tourn_name}|${r.hcp_dateStr.slice(0, 4)}`))].map((x) => x.split("|")[0]),
    };
  }
  if (!focos[POR_OMISSAO]) throw new Error(`o jogador por omissão (${POR_OMISSAO}) ficou sem dados`);
  return { ate, ano, omissao: POR_OMISSAO, folga: M.FOLGA, lista: LISTA, total: todos.length, focos, gente };
}

function main() {
  const html = fs.readFileSync(HTML_PATH, "utf8");
  if (!/^const D=\{.*\};\r?$/m.test(html)) {
    console.error("✖ Não encontrei a linha `const D={...}` no HTML — abortar.");
    process.exitCode = 1;
    return;
  }
  const D = construir();
  // `<` escapado: um nome nunca pode fechar a tag <script>.
  const linha = `const D=${JSON.stringify(D).replace(/</g, "\\u003c")};`;
  const out = html.replace(/^const D=\{.*\};/m, () => linha);
  if (out === html) {
    console.log("Sem alterações.");
    process.exitCode = 2;
    return;
  }
  if (process.argv.includes("--check")) {
    console.log("Há alterações (check-only, não escrevi).");
    return;
  }
  fs.writeFileSync(HTML_PATH + ".tmp", out, "utf8");
  fs.renameSync(HTML_PATH + ".tmp", HTML_PATH);
  console.log(`✓ analise-percurso-juniores.html: ${Object.keys(D.focos).length} jogadores à escolha, ${D.total} na comparação, dados até ${D.ate} (${Math.round(linha.length / 1024)} KB).`);
}

if (require.main === module) main();
module.exports = { construir };
