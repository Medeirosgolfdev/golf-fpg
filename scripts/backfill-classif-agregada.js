#!/usr/bin/env node
/**
 * scripts/backfill-classif-agregada.js (30/11/2026)
 * ─────────────────────────────────────────────────────────────────────────
 * Repõe o `pos` das provas FPG de VÁRIAS voltas que ficaram gravadas com o
 * lugar da 1.ª volta. Os scrapers pediam a classificação «D» da volta 1 e o
 * `pos` dela passava por final: no Castro Marim U14 2025 (000/10872) o
 * Alexander Mawene, 26.º com 227, tinha o selo de 1.º e o vencedor, Gabriel
 * Beaudet (210), o de 6.º. Diagnóstico de 30/11/2026: 219 de 266 provas de
 * várias voltas nos pull-torneios*.json, 68 de 86 nos jovens_*.json e o
 * Aquapor. Os scrapers já pedem a agregada (lib/fpg-classif.js); isto corrige
 * o que ficou.
 *
 * Pede à FPG SÓ a classificação agregada («A») de cada prova — nada de cartões
 * — e muda apenas:
 *   · o `pos` de cada jogador (casado pelo `scoreId`; sem ele, pelo nome, só
 *     quando o nome é único nos dois lados);
 *   · `age`/`sex` onde faltam — vêm na mesma resposta e são eles que separam
 *     rapazes e raparigas de uma prova mista (o Castro Marim 2025 era misto).
 * Totais, voltas e cartões ficam como estão; um total gravado que não bata com
 * o da FPG vai para o relatório (não se mexe).
 *
 * Que provas: as de várias voltas cujo `pos` gravado não é o lugar final
 * (`lugarEhFinal`, a regra da interface): entre quem acabou, ninguém com mais
 * pancadas à frente (ou no mesmo lugar) de quem fez menos; e ninguém que não
 * acabou à frente de quem acabou (no 2.º Vilamoura Series 2025 o Dinis Silva
 * Rebelo, só com a R1, tinha o lugar 1). Com `--todas`, TODAS as de várias
 * voltas: os lugares de um desempate nosso antigo passam na regra, mas não são
 * os da FPG (Aquapor de Março e Maio de 2026, com os empatados desempatados
 * pela última volta).
 *
 * Não se grava o `pos` quando a resposta da FPG não é a agregada das voltas que
 * temos (há provas em que a FPG só classificou a R1 apesar dos cartões das
 * duas — 007/11067, 183/10103) nem quando sobra um jogador por casar com
 * lugar: nesses casos só entram idade e sexo, e a prova fica no relatório como
 * «sem agregada». Provas que não têm código da FPG (fusões de dois torneios de
 * um dia, «10674+10676») não se pedem.
 *
 * Guardas: a prova não se toca se a FPG não responder, devolver menos de metade
 * dos jogadores gravados ou casar menos de 90% deles. Na hora de gravar, cada
 * ficheiro é RELIDO do disco (outra sessão ou workflow pode tê-lo mudado durante
 * os pedidos) e só se muda o que lá difere; a escrita é a `writeJsonGuarded`
 * (nunca perde jogadores).
 *
 * USO:
 *   node scripts/backfill-classif-agregada.js --dry-run --relatorio <ficheiro.json>
 *   node scripts/backfill-classif-agregada.js                      # aplica (pull + jovens + aquapor)
 *   node scripts/backfill-classif-agregada.js --todas              # pede todas as de várias voltas
 *   node scripts/backfill-classif-agregada.js --fontes aquapor     # só uma família de ficheiros
 *   node scripts/backfill-classif-agregada.js --so 000/10872       # só estas provas
 *
 * EXIT: 0 gravou (ou, no ensaio, há o que mudar) · 2 nada a mudar · 1 erro, ou
 *       pedidos falhados · 3 a FPG não respondeu a nenhum pedido
 * ─────────────────────────────────────────────────────────────────────────
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { Sessao } = require("./lib/fpg-session");
const { corpoClassif, queryClassif, posDoRegisto, idadeSexoDoRegisto, PAGE_SIZE, parsePos, lugarEhFinal } = require("./lib/fpg-classif");
const { writeJsonGuarded } = require("./lib/shrink-guard");

const REPO = path.resolve(__dirname, "..");
const DATA = path.join(REPO, "public", "data");

const args = process.argv.slice(2);
const argVal = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const DRY = args.includes("--dry-run");
const FORCE = args.includes("--force");
const TODAS = args.includes("--todas");
const RELATORIO = argVal("--relatorio", null);
const DELAY_MS = parseInt(argVal("--delay", "200"), 10);
const SO = new Set(String(argVal("--so", "")).split(",").map((s) => s.trim()).filter(Boolean));
const FONTES = String(argVal("--fontes", "pull,jovens,aquapor")).split(",").map((s) => s.trim());

const PADROES = {
  pull: /^pull-torneios\d+\.json$/,
  jovens: /^jovens_\d{4}\.json$/,
  aquapor: /^aquapor-data-\d{4}-\d{2}\.json$/,
};
for (const f of FONTES) if (!PADROES[f]) { console.error(`--fontes: «${f}» não existe (${Object.keys(PADROES).join(", ")})`); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const temCartao = (g) => typeof g === "number" && g > 0 && g < 900;
const normNome = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const chaveJogador = (p) => (p.scoreId ? `s:${p.scoreId}` : `n:${normNome(p.name)}`);
const chaveProva = (t) => `${String(t.ccode).padStart(3, "0")}/${t.tcode}`;
const nVoltas = (t) => Math.max(Number(t.rounds) || 0, ...(t.players || []).map((p) => (p.roundScores || []).length));
/** Só os códigos da FPG se pedem (as fusões de dois dias têm «10674+10676»). */
const temCodigoFpg = (t) => /^\d+$/.test(String(t.tcode));

/** Classificação agregada de uma prova (todas as páginas). */
async function pedirAgregada(ccode, tcode) {
  const s = new Sessao();
  const a = await s.abrir("classif", ccode, tcode).catch((e) => ({ ok: false, erro: e.message }));
  if (!a.ok) return { erro: `a página da prova não abriu (${a.erro || `HTTP ${a.status}`})` };
  const registos = [];
  for (let inicio = 0; ; inicio += PAGE_SIZE) {
    const r = await s.postPageMethod("classif.aspx/ClassifLST",
      corpoClassif(ccode, tcode, { tipo: "A", inicio, tamanho: PAGE_SIZE }),
      { queryString: queryClassif({ inicio, tamanho: PAGE_SIZE }) }).catch((e) => ({ ok: false, texto: e.message }));
    if (!r.ok) return { erro: `ClassifLST: ${r.result || r.status || ""} ${r.texto || ""}`.trim() };
    registos.push(...r.records);
    if (r.records.length < PAGE_SIZE) break;
    await sleep(DELAY_MS);
  }
  return { registos };
}

/** Insere age/sex a seguir ao hcpPlay (a ordem do `mapPlayer` dos scrapers), só os que faltam. */
function comIdadeSexo(p, extra) {
  const falta = Object.fromEntries(Object.entries(extra).filter(([k, v]) => v != null && p[k] == null));
  if (!Object.keys(falta).length) return p;
  const out = {};
  let pos = false;
  for (const [k, v] of Object.entries(p)) {
    out[k] = v;
    if (k === "hcpPlay") { Object.assign(out, falta); pos = true; }
  }
  if (!pos) Object.assign(out, falta);
  return out;
}

const podio = (players) => players
  .map((p) => ({ p, l: parsePos(p.pos) }))
  .filter((x) => x.l != null && x.l <= 3)
  .sort((a, b) => a.l - b.l)
  .map((x) => `${x.l}.º ${x.p.name} (${temCartao(x.p.grossTotal) ? x.p.grossTotal : "—"})`);

(async () => {
  const ficheiros = fs.readdirSync(DATA)
    .filter((f) => FONTES.some((k) => PADROES[k].test(f)))
    .sort();

  // 1. Que provas pedir
  const alvos = [];
  const semCodigo = [];
  let multi = 0;
  const ilegiveis = [];
  for (const f of ficheiros) {
    let j;
    try { j = JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8").replace(/^\uFEFF/, "")); }
    catch (e) { ilegiveis.push(`${f}: ${e.message}`); continue; }
    const ts = Array.isArray(j) ? j : (j.tournaments || []);
    for (const t of ts) {
      if (nVoltas(t) < 2 || !(t.players || []).length) continue;
      multi++;
      const k = chaveProva(t);
      if (SO.size && !SO.has(k)) continue;
      if (!TODAS && lugarEhFinal(t.players)) continue;
      if (!temCodigoFpg(t)) { semCodigo.push({ ficheiro: f, prova: k, nome: t.name, data: t.date }); continue; }
      alvos.push({ f, t, k });
    }
  }
  if (ilegiveis.length) {
    console.error(`Ficheiros ilegíveis — nada se grava:\n  ${ilegiveis.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`${ficheiros.length} ficheiros (${FONTES.join(", ")}) · ${multi} provas de várias voltas · ${alvos.length} a pedir à FPG${TODAS ? " (todas)" : " (lugar que não é o final)"}${DRY ? " · ENSAIO (não grava)" : ""}`);
  for (const x of semCodigo) console.log(`  · ${x.prova} ${x.data} ${String(x.nome).slice(0, 50)} — sem código da FPG (fusão de provas): não se pede; a interface conta-a pelo total`);

  // 2. Pedir a agregada de cada uma (uma vez por prova)
  const cache = new Map();
  const mudancas = new Map(); // ficheiro → prova → jogador → { pos?, age?, sex? }
  const rel = [];
  let falhas = 0, falhasSeguidas = 0, pedidasOk = 0, comLugares = 0, jogadoresMudados = 0, semAgregada = 0, recusadas = 0;
  const escreverRelatorio = (extra = {}) => {
    if (!RELATORIO) return;
    fs.writeFileSync(RELATORIO, JSON.stringify({
      resumo: {
        geradoEm: new Date().toISOString(), ensaio: DRY, todas: TODAS, fontes: FONTES,
        provasVariasVoltas: multi, pedidas: alvos.length, respondidas: pedidasOk, falhas, recusadas, semAgregada,
        comLugaresMudados: comLugares, jogadoresMudados, semCodigoFpg: semCodigo.length, ...extra,
      },
      provas: rel, semCodigoFpg: semCodigo,
    }, null, 2));
  };
  for (let i = 0; i < alvos.length; i++) {
    const { f, t, k } = alvos[i];
    const [cc, tc] = k.split("/");
    let r = cache.get(k);
    if (!r) {
      r = await pedirAgregada(cc, tc);
      cache.set(k, r);
      await sleep(DELAY_MS);
    }
    const linha = { ficheiro: f, prova: k, nome: t.name, data: t.date, jogadores: t.players.length };
    if (r.erro || !r.registos.length) {
      falhas++; falhasSeguidas++;
      linha.estado = "falhou";
      linha.motivo = r.erro || "a FPG não devolveu registos";
      rel.push(linha);
      console.log(`  ✗ ${k} ${t.date} ${t.name.slice(0, 50)} — ${linha.motivo}`);
      if (falhasSeguidas >= 8 && pedidasOk === 0) {
        console.error("A FPG não responde (8 provas seguidas) — parar.");
        escreverRelatorio({ parado: "a FPG não responde" });
        process.exit(3);
      }
      continue;
    }
    falhasSeguidas = 0; pedidasOk++;
    const regs = r.registos;
    // Casar: scoreId; sem ele, nome único nos dois lados.
    const porScore = new Map(regs.map((x) => [String(x.score_id), x]));
    const nomesReg = new Map();
    for (const x of regs) { const n = normNome(x.player_name); nomesReg.set(n, nomesReg.has(n) ? null : x); }
    const nomesGrav = new Map();
    for (const p of t.players) { const n = normNome(p.name); nomesGrav.set(n, (nomesGrav.get(n) || 0) + 1); }
    const casado = new Map();
    for (const p of t.players) {
      const x = (p.scoreId && porScore.get(String(p.scoreId)))
        || (nomesGrav.get(normNome(p.name)) === 1 ? nomesReg.get(normNome(p.name)) : null);
      if (x) casado.set(p, x);
    }
    linha.casados = casado.size;
    linha.registosFpg = regs.length;
    if (!FORCE && (regs.length < t.players.length * 0.5 || casado.size < t.players.length * 0.9)) {
      recusadas++;
      linha.estado = "recusada";
      linha.motivo = `casou ${casado.size} de ${t.players.length} (a FPG tem ${regs.length}) — não se toca`;
      rel.push(linha);
      console.log(`  ✗ ${k} ${t.date} ${t.name.slice(0, 50)} — ${linha.motivo}`);
      continue;
    }
    const totaisDiferentes = [...casado]
      .filter(([p, x]) => temCartao(p.grossTotal) && Number.isFinite(parseInt(x.gross_total, 10)) && parseInt(x.gross_total, 10) !== p.grossTotal)
      .map(([p, x]) => `${p.name}: ${p.grossTotal} gravado, ${x.gross_total} FPG`);
    // Os jogadores com o lugar da FPG (e idade/sexo onde faltam).
    const comFpg = t.players.map((p) => {
      const x = casado.get(p);
      return x ? { ...comIdadeSexo(p, idadeSexoDoRegisto(x)), pos: posDoRegisto(x) } : p;
    });
    const porCasarComLugar = t.players.filter((p) => !casado.has(p) && parsePos(p.pos) != null).map((p) => p.name);
    // A resposta só serve de lugar final se for a agregada das voltas que temos.
    const agregada = lugarEhFinal(comFpg) && !porCasarComLugar.length;
    const porJogador = new Map();
    let mudados = 0, ganhouSexo = 0;
    t.players.forEach((p, n) => {
      const x = casado.get(p);
      if (!x) return;
      const m = {};
      const novo = comFpg[n];
      if (agregada && novo.pos !== p.pos) { m.pos = novo.pos; mudados++; }
      if (novo.age != null && p.age == null) m.age = novo.age;
      if (novo.sex && !p.sex) { m.sex = novo.sex; ganhouSexo++; }
      if (Object.keys(m).length) porJogador.set(chaveJogador(p), m);
    });
    const depois = agregada ? comFpg : t.players;
    Object.assign(linha, {
      estado: !agregada ? "sem agregada" : mudados ? "corrigida" : "já certa",
      ...(agregada ? {} : { motivo: porCasarComLugar.length ? `${porCasarComLugar.length} jogador(es) por casar com lugar` : "a resposta da FPG não é a agregada das voltas gravadas (só a R1?)" }),
      mudados,
      podioAntes: podio(t.players),
      podioDepois: podio(depois),
      vencedorAntes: t.players.filter((p) => parsePos(p.pos) === 1).map((p) => p.name),
      vencedorDepois: depois.filter((p) => parsePos(p.pos) === 1).map((p) => p.name),
      porCasarComLugar,
      totaisDiferentes,
      ganhouSexo,
    });
    rel.push(linha);
    if (!agregada) semAgregada++;
    if (mudados) { comLugares++; jogadoresMudados += mudados; }
    if (porJogador.size) {
      if (!mudancas.has(f)) mudancas.set(f, new Map());
      mudancas.get(f).set(k, porJogador);
    }
    const marca = linha.podioAntes.join(" · ") === linha.podioDepois.join(" · ") ? "=" : "≠";
    console.log(`  ${agregada ? "✓" : "∼"} ${k} ${t.date} ${t.name.slice(0, 50)} — ${agregada ? `${mudados} lugares` : `SEM AGREGADA (${linha.motivo})`}${ganhouSexo ? `, +sexo ${ganhouSexo}` : ""} · pódio ${marca}${totaisDiferentes.length ? ` · ${totaisDiferentes.length} totais ≠ FPG` : ""}`);
    if ((i + 1) % 25 === 0) console.log(`  … ${i + 1}/${alvos.length}`);
  }

  console.log(`\n${DRY ? "[ensaio] " : ""}${alvos.length} provas pedidas · ${pedidasOk} responderam · ${falhas} falharam · ${recusadas} recusadas · ${semAgregada} sem agregada · ${comLugares} com lugares a corrigir (${jogadoresMudados} jogadores) · ${mudancas.size} ficheiros com mudanças`);
  const codigoFinal = (gravou) => {
    if (alvos.length && pedidasOk === 0) return 3;    // a FPG não respondeu a nada
    if (falhas || recusadas) return 1;                  // o que correu bem fica; a falha fica à vista
    return gravou ? 0 : 2;
  };
  if (DRY) {
    escreverRelatorio();
    if (RELATORIO) console.log(`Relatório: ${RELATORIO}`);
    const c = codigoFinal(mudancas.size > 0);
    process.exit(c === 0 || c === 2 ? (mudancas.size ? 0 : 2) : c);
  }

  // 3. Gravar: reler cada ficheiro do disco e mudar só o que lá difere (nunca perde jogadores).
  const nJog = (d) => (Array.isArray(d) ? d : (d.tournaments || [])).reduce((s, t) => s + (t.players || []).length, 0);
  let erro = false, provasGravadas = 0, jaCertas = 0;
  const gravados = [];
  for (const [f, porProva] of mudancas) {
    const fp = path.join(DATA, f);
    let j;
    try { j = JSON.parse(fs.readFileSync(fp, "utf8").replace(/^\uFEFF/, "")); }
    catch (e) { console.error(`  ${f} ilegível na hora de gravar — não gravado: ${e.message}`); erro = true; continue; }
    const ts = Array.isArray(j) ? j : (j.tournaments || []);
    let mexeu = false;
    for (const t of ts) {
      const porJogador = porProva.get(chaveProva(t));
      if (!porJogador) continue;
      let mexeuProva = false;
      t.players = t.players.map((p) => {
        const m = porJogador.get(chaveJogador(p));
        if (!m) return p;
        let q = comIdadeSexo(p, { age: m.age, sex: m.sex });
        if ("pos" in m && m.pos !== p.pos) q = { ...q, pos: m.pos };
        if (q !== p) mexeuProva = true;
        return q;
      });
      if (mexeuProva) { provasGravadas++; mexeu = true; } else jaCertas++;
    }
    if (!mexeu) continue;
    const w = writeJsonGuarded(fp, j, { count: nJog, maxDrop: 0, label: f });
    if (!w.written) erro = true;
    else { gravados.push(f); console.log(`  gravado ${f}`); }
  }
  console.log(`${provasGravadas} provas gravadas${jaCertas ? ` · ${jaCertas} já certas em disco` : ""}`);
  escreverRelatorio({ provasGravadas, jaCertasEmDisco: jaCertas, ficheirosGravados: gravados });
  if (RELATORIO) console.log(`Relatório: ${RELATORIO}`);
  process.exit(erro ? 1 : codigoFinal(gravados.length > 0));
})().catch((e) => {
  console.error("ERRO:", e.stack || e.message);
  process.exit(1);
});
