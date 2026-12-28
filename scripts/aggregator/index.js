#!/usr/bin/env node
/**
 * scripts/aggregator/index.js
 *
 * Orchestrator do agregador de juniores.
 *
 * Pipeline:
 *   1. Carrega adapters de scripts/aggregator/sources/
 *   2. Cada adapter devolve RawSourceData (jogadores + torneios da sua fonte)
 *   3. identity-matcher.js funde por evidência forte (memberId, fed, lic, DOB) + nome
 *   4. Aplica overrides manuais
 *   5. Sanity checks (Manuel presente, Dmitrii 5 confrontos com Manuel, etc.)
 *   6. Escreve public/data/{juniors,juniors-tournaments,tournament-catalog}.json
 *
 * CLI:
 *   node scripts/aggregator/index.js               # tudo
 *   node scripts/aggregator/index.js --only=uskids  # só USKids (debug)
 *   node scripts/aggregator/index.js --skip=ffgolf  # excluir uma fonte
 *   node scripts/aggregator/index.js --dry-run      # corre mas não escreve
 *   node scripts/aggregator/index.js --force        # grava mesmo se encolher >10%
 *
 * Exit codes: 0 gravou (ou --dry-run) · 1 erro (input corrupto, sanity
 * falhado, encolhimento sem --force, crash).
 */

const path = require("path");
const { SCHEMA_VERSION } = require("./types");
const { DATA, DATA_DIR, writeJson, writeAtomic, readJsonSafe, CorruptInputError } = require("./util/io");
const { info, ok, warn, fail, step, sub, bold, dim } = require("./util/log");

const SOURCES = [
  { id: "uskids", label: "USKids Golf", load: () => require("./sources/uskids") },
  { id: "fpg", label: "Federação Portuguesa de Golfe", load: () => require("./sources/fpg") },
  { id: "rfeg", label: "Real Federación Española de Golf", load: () => require("./sources/rfeg") },
  { id: "ffgolf", label: "Fédération française de golf", load: () => require("./sources/ffgolf") },
  { id: "fig", label: "Federazione Italiana Golf", load: () => require("./sources/fig") },
  { id: "eowagr", label: "European Open WAGR", load: () => require("./sources/eowagr") },
  { id: "wjgc", label: "WJGC / BJGT", load: () => require("./sources/wjgc") },
  { id: "doral", label: "First Tee Miami Doral", load: () => require("./sources/doral") },
  { id: "fm", label: "Future Masters Golf (Dothan)", load: () => require("./sources/futuremasters") },
  { id: "fcg", label: "Federació Catalana de Golf", load: () => require("./sources/fcg") },
  { id: "england", label: "England Golf", load: () => require("./sources/england") },
  { id: "gjgl", label: "Global Junior Golf Live", load: () => require("./sources/gjgl") },
  { id: "fsga", label: "Florida State Golf Association", load: () => require("./sources/fsga") },
  { id: "uajt", label: "The Junior Tour (Under Armour)", load: () => require("./sources/uajt") },
  { id: "uaworlds", label: "The Junior Tour (Under Armour) — World Championship", load: () => require("./sources/uaworlds") },
  { id: "mexnacional", label: "Nacional Infantil Juvenil (México)", load: () => require("./sources/mexnacional") },
  { id: "coc", label: "Champion of Champions World Championship", load: () => require("./sources/coc") },
  { id: "reidtrophy", label: "Reid Trophy (English Boys' U14)", load: () => require("./sources/reidtrophy") },
  { id: "evianjc", label: "The Amundi Evian Juniors Cup (Sub-14)", load: () => require("./sources/evianjc") },
  { id: "faldomadeira", label: "Faldo Junior Tour Madeira", load: () => require("./sources/faldomadeira") },
  { id: "faldo", label: "Faldo Junior Tour Europa", load: () => require("./sources/faldo") },
  { id: "hjgt", label: "Hurricane Junior Golf Tour", load: () => require("./sources/hjgt") },
  { id: "rockleague", label: "Rock Golf League (Robert Rock)", load: () => require("./sources/rockleague") },
  { id: "icopa", label: "Copa Bobby Díaz (México)", load: () => require("./sources/icopa") },
  { id: "interzonas", label: "Nacional Interzonas (México)", load: () => require("./sources/interzonas") },
  { id: "avtrophy", label: "Belgian Intl U14 (Albert Vermeiren)", load: () => require("./sources/avtrophy") },
  { id: "job", label: "Junior Orange Bowl International", load: () => require("./sources/job") },
  { id: "ebtc2", label: "European Boys' Team Champ Div. 2", load: () => require("./sources/ebtc2") },
  { id: "egtc", label: "European Girls' Team Championship", load: () => require("./sources/egtc") },
  { id: "elg", label: "European Ladies' Team Championship", load: () => require("./sources/elg") },
  { id: "eatc", label: "European Amateur Team Championship", load: () => require("./sources/eatc") },
  { id: "eatc2", label: "European Amateur Team Champ Div. 2", load: () => require("./sources/eatc2") },
  { id: "eym", label: "European Young Masters (EGA)", load: () => require("./sources/eym") },
  { id: "ejo", label: "Estonian Junior Open", load: () => require("./sources/ejo") },
  { id: "ejt", label: "Estonian Junior Tour", load: () => require("./sources/ejt") },
  { id: "egr", label: "European Golf Rankings", load: () => require("./sources/egr") },
  { id: "optimist", label: "Optimist Intl Junior Championships", load: () => require("./sources/optimist") },
  { id: "dgv", label: "Deutscher Golf Verband (DM/DMM juvenis)", load: () => require("./sources/dgv") },
  { id: "swissgolf", label: "Swiss Golf (provas juvenis)", load: () => require("./sources/swissgolf") },
  { id: "rbgf", label: "RBGF Bélgica (provas juvenis)", load: () => require("./sources/rbgf") },
  { id: "baltico", label: "Bálticos — Letónia e Lituânia (provas juvenis)", load: () => require("./sources/baltico") },
  { id: "sgf", label: "SGF Suécia (provas juvenis)", load: () => require("./sources/sgf") },
  { id: "dgu", label: "DGU Dinamarca (provas juvenis)", load: () => require("./sources/dgu") },
  { id: "ngf", label: "NGF Noruega (provas juvenis)", load: () => require("./sources/ngf") },
  { id: "sgl", label: "Golfliitto Finlândia (provas juvenis)", load: () => require("./sources/sgl") },
  { id: "stars5", label: "5 Stars Junior Cup (Polónia)", load: () => require("./sources/stars5") },
  { id: "oegv", label: "ÖGV Áustria (provas juvenis)", load: () => require("./sources/oegv") },
  { id: "scottishgolf", label: "Scottish Golf (campeonatos juvenis)", load: () => require("./sources/scottishgolf") },
  { id: "irlanda", label: "Golf Ireland (campeonatos juvenis)", load: () => require("./sources/irlanda") },
  { id: "ggcondados", label: "Condados ingleses (GolfGenius + intelligentgolf)", load: () => require("./sources/ggcondados") },
];

function parseArgs(argv) {
  const args = { only: null, skip: [], dryRun: false, force: false };
  for (const a of argv.slice(2)) {
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--force") args.force = true;
    else if (a.startsWith("--only=")) args.only = a.slice(7).split(",").map((s) => s.trim());
    else if (a.startsWith("--skip=")) args.skip = a.slice(7).split(",").map((s) => s.trim());
  }
  return args;
}

async function runAdapter(src, opts) {
  step(`Adapter: ${bold(src.id)} ${dim("(" + src.label + ")")}`);
  let adapter;
  try {
    adapter = src.load();
  } catch (err) {
    if (err.code === "MODULE_NOT_FOUND") {
      warn(`Adapter ${src.id} ainda não existe — saltado.`);
      return null;
    }
    throw err;
  }
  if (typeof adapter.load !== "function") {
    warn(`Adapter ${src.id} não exporta load() — saltado.`);
    return null;
  }
  const start = Date.now();
  try {
    const data = await adapter.load(opts);
    const ms = Date.now() - start;
    sub(`${data.players.length} jogadores · ${data.tournaments.length} torneios · ${ms}ms`);
    return data;
  } catch (err) {
    // Input corrupto/truncado é fatal: um adapter a cair em silêncio dava um
    // canónico sem essa fonte inteira.
    if (err instanceof CorruptInputError) throw err;
    fail(`Adapter ${src.id} falhou: ${err.message}`);
    if (process.env.DEBUG) console.error(err.stack);
    return null;
  }
}

async function main() {
  const args = parseArgs(process.argv);
  console.log("");
  step(bold(`Aggregator · schema v${SCHEMA_VERSION}`));
  if (args.dryRun) info("modo --dry-run (não escreve outputs)");
  if (args.only) info(`--only: ${args.only.join(", ")}`);
  if (args.skip.length) info(`--skip: ${args.skip.join(", ")}`);
  console.log("");

  // 1. Carregar overrides
  step("Overrides");
  const overrides = readJsonSafe(DATA.overrides, { schemaVersion: SCHEMA_VERSION, forceMerge: [], forceSplit: [], manualPlayers: [] });
  sub(`forceMerge: ${(overrides.forceMerge || []).length} · forceSplit: ${(overrides.forceSplit || []).length} · manualPlayers: ${(overrides.manualPlayers || []).length}`);
  console.log("");

  // 2. Correr todos os adapters
  const rawSources = [];
  for (const src of SOURCES) {
    if (args.only && !args.only.includes(src.id)) continue;
    if (args.skip.includes(src.id)) continue;
    const data = await runAdapter(src, { args });
    if (data) rawSources.push(data);
  }
  console.log("");

  if (rawSources.length === 0) {
    fail("Nenhum adapter produziu dados. Abort.");
    process.exit(1);
  }

  // 2b. Dedup genérico EGR: eventos que já vêm de uma fonte dedicada (roster
  //     overlap + janela de datas) saem ANTES do matcher — a fonte rica ganha.
  //     Complementa a whitelist regex do próprio adapter egr.js.
  let egrCobertos = [];
  {
    const { dedupeEgrTournaments } = require("./util/egr-dedup");
    const { dropped } = dedupeEgrTournaments(rawSources);
    egrCobertos = dropped;
    if (dropped.length) {
      step("Dedup EGR vs fontes dedicadas");
      const bySrc = {};
      for (const d of dropped) bySrc[d.coveredBy] = (bySrc[d.coveredBy] || 0) + 1;
      sub(`${dropped.length} evento(s) EGR removido(s): ${Object.entries(bySrc).map(([k, v]) => `${k}×${v}`).join(" · ")}`);
      if (process.env.DEBUG) for (const d of dropped) sub(`  · ${d.egrName} → ${d.coveredBy}: ${d.coveredByName} (sh=${d.shared}, egr%=${d.ovEgr})`);
      console.log("");
    }
  }

  // 2c. Datas de nascimento do roster GolfBox (EGA + federações do norte da
  //     Europa). ANTES do matcher de propósito: a DOB é a evidência que junta o
  //     mesmo miúdo visto em fontes diferentes — nos torneios internacionais os
  //     estrangeiros chegam só com o nome e ficavam como entidades soltas.
  {
    const { enrichWithGolfbox } = require("./util/golfbox-dob");
    const r = enrichWithGolfbox(rawSources);
    if (!r.disponivel) {
      info("golfbox-players.json ausente — sem enriquecimento de DOB (correr scripts/build-golfbox-players.js)");
    } else if (r.total) {
      step("DOB via roster GolfBox");
      sub(`${r.total} jogador(es): ${Object.entries(r.porFonte).map(([k, v]) => `${k}×${v}`).join(" · ")}`);
      console.log("");
    }
  }

  // 3. Identity matcher
  step("Identity matcher");
  let matchResult;
  try {
    const matcher = require("./resolution/identity-matcher");
    matchResult = matcher.resolve(rawSources, overrides);
    sub(`${matchResult.juniors.length} juniores resolvidos · ${matchResult.tournaments.length} torneios`);
    sub(`evidência: ${matchResult.stats.strong} fortes · ${matchResult.stats.probable} prováveis · ${matchResult.stats.manual} manuais`);
    if (matchResult.stats.vetosEgr) sub(`${matchResult.stats.vetosEgr} pares de homónimos do EGR mantidos à parte (marca entre parênteses diferente)`);
  } catch (err) {
    if (err.code === "MODULE_NOT_FOUND") {
      warn("identity-matcher ainda não existe — saltado. Output será cru (1 entrada por sourceKey).");
      matchResult = stubResolve(rawSources);
    } else {
      throw err;
    }
  }
  console.log("");

  // 3b. Enrichment — calcula campos derivados a partir do estado pós-matcher.
  //     Hoje: `extra.nationsCount` por torneio (precisa de junior.country/nationality).
  //     Mantém-se separado do matcher porque depende de cruzar juniors↔tournaments.
  // WAGR: só ACRESCENTA participações a juniores que já existem (nunca cria
  // fichas) — confirmação por torneio comum com as mesmas pancadas. Ver
  // util/wagr-enrich.js e docs/claude/wagr.md.
  {
    const { enrichWithWagr } = require("./util/wagr-enrich");
    const r = enrichWithWagr(matchResult);
    if (r.disponivel) {
      step("WAGR (só enriquecer)");
      sub(`${r.ligadas} participações em ${r.torneios} torneios para ${r.juniores} juniores · ${r.confirmados} confirmados por torneio comum · ${r.porRegras} por regras · ${r.vetados} vetados · ${r.homonimos} homónimos`);
      console.log("");
    }
  }

  // RFEG: hándicap oficial actual + ranking juvenil dos espanhóis (só
  // enriquecer — junior.rfegOficial). Ver util/rfeg-oficial.js.
  {
    const { enrichWithRfegOficial } = require("./util/rfeg-oficial");
    const r = enrichWithRfegOficial(matchResult);
    if (r.disponivel) {
      step("RFEG oficial — hándicap e rankings (só enriquecer)");
      sub(`${r.espanhois} juniores com licença RFEG · ${r.comHcp} com hándicap oficial · ${r.comRanking} num ranking juvenil (${r.porNome} por nome + ano) · ${r.semNada} com licença sem nada · ${r.recusadas} linhas recusadas pela idade`);
      console.log("");
    }
  }

  // Suécia: data de nascimento e clube pelo golfdata.se (ranking da federação;
  // só enriquecer fichas suecas sem data). Ver util/golfdata-se.js.
  {
    const { enrichWithGolfdataSe } = require("./util/golfdata-se");
    const r = enrichWithGolfdataSe(matchResult);
    if (r.disponivel) {
      step("Suécia — golfdata.se (só enriquecer)");
      sub(`${r.datas} datas de nascimento · ${r.clubes} clubes · ${r.homonimos} nomes com várias fichas · ${r.recusados} recusados (idade/ano)`);
      console.log("");
    }
  }

  // Alemanha: ano de nascimento e clube pela DGV-Jugendrangliste (só enriquecer
  // fichas alemãs sem data nem ano). Ver util/dgv-rangliste.js.
  {
    const { enrichWithDgvRangliste } = require("./util/dgv-rangliste");
    const r = enrichWithDgvRangliste(matchResult);
    if (r.disponivel) {
      step("Alemanha — DGV-Jugendrangliste (só enriquecer)");
      sub(`${r.anos} anos de nascimento · ${r.clubes} clubes · ${r.homonimos} homónimos sem clube que desempate`);
      console.log("");
    }
  }

  // Listas de inscritos com handicap (Entry Lists): só acrescentam um ponto ao
  // hcpHistory de quem já tem ficha. Ver util/hcp-listas.js. As ligações
  // (inscrito → ficha) gravam-se em hcp-listas-ligacoes.json para a página
  // /kids2/listas.
  let hcpListas = null;
  {
    const { enrichWithHcpListas } = require("./util/hcp-listas");
    const r = enrichWithHcpListas(matchResult);
    hcpListas = r.disponivel ? r : null;
    if (r.disponivel) {
      step("Listas de inscritos com handicap (só enriquecer)");
      sub(`${r.ligados}/${r.total} jogadores ligados a uma ficha em ${r.listas} lista(s) · ${r.porConfirmar} só pelo nome, por confirmar (não escrevem na ficha)`);
      const fora = r.relatorio.filter((l) => !l.junior);
      if (fora.length) sub(`sem ficha ou ambíguos: ${fora.map((l) => l.name + (l.ambiguo ? " (ambíguo)" : "")).join(" · ")}`);
      console.log("");
    }
  }

  // A mesma prova publicada 2× (EGR com dois ids, Evian no evianjc e na FFG,
  // WJGC «Boys WAGR» por cima dos escalões…) passa a ser uma só, com toda a
  // informação das cópias. Ver util/fundir-torneios.js.
  {
    const { fundirTorneiosRepetidos } = require("./util/fundir-torneios");
    const r = fundirTorneiosRepetidos(matchResult);
    if (r.inteiras || r.transversais) {
      step("Provas repetidas fundidas");
      sub(`${r.inteiras} cópia(s) fundida(s) na principal · ${r.transversais} classificação(ões) transversal(is) · ${r.removidas} torneio(s) a menos · ${r.linhasFundidas} linhas fundidas · ${r.linhasMovidas} jogadores passados para a principal · ${r.homonimos} por nome`);
      if (process.env.DEBUG) for (const a of r.amostra) sub(`  · ${a}`);
      console.log("");
    }
    // A mesma pessoa com duas fichas, provado pela prova repetida (acima) ou
    // por uma licença «E…» da FFG com o mesmo nome e nascimento. Ver util/juntar-fichas.js.
    const { juntarFichas, paresLicencaE } = require("./util/juntar-fichas");
    const e = juntarFichas(matchResult, paresLicencaE(matchResult.juniors));
    const juntas = (r.fichas?.juntas || 0) + e.juntas;
    if (juntas) {
      step("Fichas duplas juntas");
      sub(`${r.fichas?.juntas || 0} pelas mesmas pancadas na mesma prova · ${e.juntas} licença(s) «E…» da FFG com o mesmo nome e nascimento`);
      for (const a of [...(r.fichas?.amostra || []), ...e.amostra].slice(0, process.env.DEBUG ? 200 : 12)) sub(`  · ${a}`);
      console.log("");
    }
  }

  step("Enrichment");
  try {
    const beforeNations = matchResult.tournaments.filter((t) => t.extra && typeof t.extra.nationsCount === "number").length;
    enrichTournaments(matchResult);
    const afterNations = matchResult.tournaments.filter((t) => t.extra && typeof t.extra.nationsCount === "number").length;
    sub(`extra.nationsCount: ${beforeNations} → ${afterNations} torneios`);
  } catch (err) {
    warn(`Enrichment falhou: ${err.message}`);
  }
  console.log("");

  // 4. Sanity checks
  step("Sanity checks");
  try {
    const sc = require("./validate/sanity-check");
    const result = sc.run(matchResult, { previous: sc.readPrevious(DATA), force: args.force });
    if (result.passed) {
      ok(`${result.passedCount}/${result.totalCount} checks ok`);
    } else {
      fail(`${result.failedCount} checks falharam:`);
      for (const f of result.failures) fail(`  · ${f}`);
      if (!args.dryRun) {
        fail("Build abortado por sanity checks (nada foi gravado). Use --dry-run para inspecionar ou --force se a queda for intencional.");
        process.exit(1);
      }
    }
  } catch (err) {
    if (err.code === "MODULE_NOT_FOUND") {
      warn("sanity-check ainda não existe — saltado.");
    } else {
      throw err;
    }
  }
  console.log("");

  // 5. Escrever outputs
  step("Outputs");
  const generatedAt = new Date().toISOString();
  const juniorsOut = { schemaVersion: SCHEMA_VERSION, generatedAt, juniors: matchResult.juniors, stats: matchResult.stats };
  const tournamentsOut = { schemaVersion: SCHEMA_VERSION, generatedAt, tournaments: matchResult.tournaments };
  const catalog = buildCatalog(matchResult.tournaments);

  if (args.dryRun) {
    sub("--dry-run · não escreve");
  } else {
    writeJson(DATA.outJuniors, juniorsOut);
    sub(`${path.relative(process.cwd(), DATA.outJuniors)}: ${juniorsOut.juniors.length} juniores`);
    // Evento EGR → prova da fonte que o cobre (fonte + chave = nome do ficheiro):
    // a /egr mostra essas provas completas (scripts/build-egr-fontes-ricas.js).
    {
      const cobertos = egrCobertos
        .map((d) => ({ egr: String(d.egrKey || "").replace(/^egr/, ""), fonte: d.coveredBy, chave: d.coveredKey }))
        .filter((d) => /^\d+$/.test(d.egr) && d.chave);
      writeJson(path.join(DATA_DIR, "egr", "egr-cobertos.json"), { generatedAt, total: cobertos.length, cobertos });
      sub(`egr/egr-cobertos.json: ${cobertos.length} evento(s) EGR cobertos por outra fonte`);
    }
    if (hcpListas) {
      const { ligacoesParaPagina } = require("./util/hcp-listas");
      const out = ligacoesParaPagina(hcpListas, matchResult);
      writeJson(path.join(DATA_DIR, "hcp-listas-ligacoes.json"), { generatedAt, ...out });
      sub(`hcp-listas-ligacoes.json: ${out.listas.length} lista(s)`);
    }

    // Índice das setas ↗ dos circuitos (useKidsLinkMap): só id, nome, aliases,
    // memberId e fed — ~1,4 MB em vez do juniors.json inteiro.
    {
      const { buildLinks } = require("./util/links");
      const links = buildLinks(matchResult.juniors, generatedAt);
      require("fs").writeFileSync(path.join(DATA_DIR, "juniors-links.json"), JSON.stringify(links));
      sub(`juniors-links.json: ${links.j.length} juniores`);
    }

    // Provas de fora de cada federado (util/provas-fora.js): a ficha do jogador
    // liga as voltas «999999» da FPG ao evento verdadeiro (23/11/2026).
    {
      const { buildProvasFora } = require("./util/provas-fora");
      const pf = buildProvasFora(matchResult.juniors, matchResult.tournaments, generatedAt);
      writeAtomic(path.join(DATA_DIR, "provas-fora-federados.json"), JSON.stringify(pf), "utf-8");
      sub(`provas-fora-federados.json: ${Object.keys(pf.v).length} federados, ${Object.keys(pf.t).length} provas`);
    }

    // Resumo do Scout (aba «Scout» dos circuitos e da /uskids, Ranking e ficha do
    // kids2, Próximos torneios): nível, vitórias, HCP, clube, provas em comum com
    // o Manuel — mesmas contas do kids2 —, os últimos torneios (util/ultimos.js:
    // Kids 2 + cartões FPG) e os resultados WJGC/Doral/EOWAGR. Um ficheiro só.
    {
      const { buildScout } = require("./util/scout");
      const scout = buildScout(matchResult.juniors, matchResult.tournaments, generatedAt);
      writeAtomic(path.join(DATA_DIR, "juniors-scout.json"), JSON.stringify(scout), "utf-8");
      sub(`juniors-scout.json: ${Object.keys(scout.players).length} juniores`);
    }

    // Split juniors-tournaments em N partes para não bater no limite de 100MB
    // do GitHub. Shards escrevem-se compactos (sem indent) — são lidos só por
    // máquinas. Target conservador 75MB para deixar margem.
    const TARGET_SHARD_BYTES = 75 * 1024 * 1024;
    const sortedTourns = [...tournamentsOut.tournaments].sort((a, b) =>
      String(a.id).localeCompare(String(b.id)),
    );
    // Tamanho REAL em bytes de cada torneio quando serializado compacto
    const tournBytes = sortedTourns.map((t) =>
      Buffer.byteLength(JSON.stringify(t), "utf8") + 1, // +1 para vírgula
    );
    const totalBytes = tournBytes.reduce((a, b) => a + b, 0);
    const numShards = Math.max(2, Math.ceil(totalBytes / TARGET_SHARD_BYTES));
    const targetPerShard = Math.ceil(totalBytes / numShards);

    const parts = [];
    let cur = [];
    let curBytes = 0;
    for (let i = 0; i < sortedTourns.length; i++) {
      cur.push(sortedTourns[i]);
      curBytes += tournBytes[i];
      if (curBytes >= targetPerShard && parts.length < numShards - 1) {
        parts.push(cur);
        cur = [];
        curBytes = 0;
      }
    }
    if (cur.length > 0) parts.push(cur);

    // Manifest no juniors-tournaments.json (raiz)
    const shardFilenames = parts.map((_, i) =>
      `juniors-tournaments-${String(i).padStart(2, "0")}.json`,
    );
    const manifest = {
      schemaVersion: SCHEMA_VERSION,
      generatedAt,
      sharded: true,
      shardCount: parts.length,
      shards: shardFilenames,
      totalTournaments: tournamentsOut.tournaments.length,
    };
    writeJson(DATA.outTournaments, manifest);
    sub(`${path.relative(process.cwd(), DATA.outTournaments)}: manifest com ${parts.length} shards`);

    // Shards compactos (sem indent), escrita atómica com fsync.
    for (let i = 0; i < parts.length; i++) {
      const shardPath = path.join(path.dirname(DATA.outTournaments), shardFilenames[i]);
      const payload = {
        schemaVersion: SCHEMA_VERSION,
        generatedAt,
        shardIndex: i,
        shardCount: parts.length,
        tournaments: parts[i],
      };
      const compact = JSON.stringify(payload); // sem indent — mínimo de bytes
      writeAtomic(shardPath, compact + "\n", "utf-8");
      const sizeMB = (Buffer.byteLength(compact, "utf8") / 1024 / 1024).toFixed(1);
      sub(`  ${shardFilenames[i]}: ${parts[i].length} torneios · ${sizeMB} MB`);
    }

    writeJson(DATA.outCatalog, catalog);
    sub(`${path.relative(process.cwd(), DATA.outCatalog)}: ${catalog.series.length} séries`);
  }
  console.log("");

  ok(bold("Done."));
}

/**
 * Stub usado quando identity-matcher ainda não existe.
 * Cria 1 junior por (sourceId, sourceKey) — sem cross-source merging.
 */
function stubResolve(rawSources) {
  const juniors = [];
  const tournaments = [];
  for (const src of rawSources) {
    for (const p of src.players) {
      juniors.push({
        id: `${src.sourceId}-${p.sourceKey}`,
        canonicalName: p.name,
        aliases: p.aliases || [],
        dob: p.dob,
        sex: p.sex,
        country: p.country,
        club: p.club,
        sources: { [src.sourceId]: { ...p } },
        tournamentIds: [],
        _match: { confidence: "strong", evidence: [`${src.sourceId}:${p.sourceKey}`], mergedFromSources: [src.sourceId] },
      });
    }
    for (const t of src.tournaments) {
      tournaments.push({
        id: `${src.sourceId}-${t.sourceKey}`,
        sourceId: src.sourceId,
        sourceKey: t.sourceKey,
        ...t,
      });
    }
  }
  return { juniors, tournaments, stats: { strong: juniors.length, probable: 0, manual: 0 } };
}

/**
 * Pós-processa matchResult para preencher campos derivados que requerem
 * cruzar juniors com tournaments. Modifica `matchResult.tournaments` in-place.
 *
 * Campos calculados:
 *   • tournament.extra.nationsCount — contagem de nacionalidades distintas entre
 *     os juniors que participaram. Útil para o peso de prestígio (USKids European
 *     Championship com ~17 nações vs. um torneio FPG local com 1).
 */
function enrichTournaments(matchResult) {
  const juniorById = new Map();
  for (const j of matchResult.juniors) juniorById.set(j.id, j);
  for (const t of matchResult.tournaments) {
    const nations = new Set();
    for (const f of t.flights || []) {
      for (const r of f.results || []) {
        const j = juniorById.get(r.juniorId);
        if (!j) continue;
        // Preferir `nationality` (passport) sobre `country` (residência)
        // porque para o peso de prestígio queremos diversidade de origem.
        const nat = j.nationality || j.country;
        if (nat) nations.add(String(nat).toUpperCase());
      }
    }
    if (nations.size > 0) {
      if (!t.extra) t.extra = {};
      t.extra.nationsCount = nations.size;
    }
  }
}

function buildCatalog(tournaments) {
  const bySeries = new Map();
  for (const t of tournaments) {
    if (!t.seriesId) continue;
    const cur = bySeries.get(t.seriesId) || {
      id: t.seriesId,
      label: t.seriesLabel || t.seriesId,
      sourceId: t.sourceId,
      tournamentIds: [],
      firstDate: null,
      lastDate: null,
    };
    cur.tournamentIds.push(t.id);
    const d = t.startDate || t.date;
    if (d) {
      if (!cur.firstDate || d < cur.firstDate) cur.firstDate = d;
      if (!cur.lastDate || d > cur.lastDate) cur.lastDate = d;
    }
    bySeries.set(t.seriesId, cur);
  }
  const series = Array.from(bySeries.values()).map((s) => ({ ...s, editionsCount: s.tournamentIds.length }));
  series.sort((a, b) => b.editionsCount - a.editionsCount);
  return { schemaVersion: SCHEMA_VERSION, generatedAt: new Date().toISOString(), series };
}

if (require.main === module) {
  main().catch((err) => {
    if (err instanceof CorruptInputError) {
      fail(err.message);
      fail("Nada foi gravado. Repor o ficheiro (git checkout / voltar a correr o scraper) e repetir.");
      process.exit(1);
    }
    fail("Crash:", err.message);
    console.error(err.stack);
    process.exit(1);
  });
}

module.exports = { main };
