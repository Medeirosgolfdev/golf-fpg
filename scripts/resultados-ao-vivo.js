#!/usr/bin/env node
/**
 * scripts/resultados-ao-vivo.js
 * Resultados de uma prova A DECORRER (ou acabada há pouco) para as provas em destaque da /FPG
 * que não têm resultados da FPG (Mariana, 04/12/2026: «podes já fazer scrape dos resultados até
 * agora?» — o Morgado do Portugal Junior Tour, no GolfBox — e «e neste também?» — o Castro
 * Marim U14, no live scoring da FPG).
 *
 * Fontes (o que cada entrada do site recebe está em scripts/resultados-ao-vivo-scope.json):
 *   golfbox          os leaderboards de cada classe. Desde 03/12/2026 o scores.golfbox.dk põe o
 *                    desafio da Cloudflare a tudo o que não é browser (403; não se contorna): as
 *                    respostas lêem-se no Chrome dela — a receita é a do
 *                    scripts/golfbox-leitura-chrome.js — e entram por `--golfbox <ficheiro>`, no
 *                    «compacto-1» dessa receita ou no formato do `--de` do golfbox-draw-manual.js
 *                    ({ competitionId, competition, info?, leaderboards: { classId: GetLeaderboard } }).
 *   fpg-livescoring  public/data/fpg-livescoring.json (scrape-fpg-livescoring-browser.js). A FPG
 *                    joga rapazes e raparigas num só tcode (000/10946); cada entrada do site fica
 *                    com quem está na SUA lista de inscritos, e o lugar conta-se dentro dela.
 *   gjg              o live scoring da Global Junior Golf (HTML público; lido aqui mesmo, com o leitor
 *                    do scrape-gjgl.js). Só entram voltas ACABADAS: o cartão da página não diz que
 *                    buracos faltam a quem vai a meio (28/12/2026, GJG Algarve Juniors International).
 * Nome, federado, clube e país vêm das inscrições da MESMA entrada (fpg-admissions-draws.json),
 * com a regra do draw (`casarInscrito`, também pelo nome completo do federado na FPG).
 *
 * Uso:
 *   node scripts/resultados-ao-vivo.js --golfbox <ficheiro>   # GolfBox + o live da FPG que houver
 *   node scripts/resultados-ao-vivo.js                         # só o live scoring da FPG
 *   --dry   mostra o que ficava, sem gravar
 *
 * Output: public/data/resultados-ao-vivo.json — { geradoEm, provas: { "ccode-tcode": prova } },
 * lido pela /FPG (src/data/resultadosAoVivo.ts). As provas que não se lêem nesta corrida ficam.
 * Exit: 0 gravou · 2 nada de novo · 1 erro.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { writeJsonGuarded } = require('./lib/shrink-guard');
const gbd = require('./golfbox-draw-manual');
const { parseDivisionHtml } = require('./scrape-gjgl');

const RAIZ = path.join(__dirname, '..');
const OUT = path.join(RAIZ, 'public/data/resultados-ao-vivo.json');
const ADM = path.join(RAIZ, 'public/data/fpg-admissions-draws.json');
const LIVE = path.join(RAIZ, 'public/data/fpg-livescoring.json');
const SCOPE = path.join(__dirname, 'resultados-ao-vivo-scope.json');
const INT_MIN = -2147483648; // sentinela do GolfBox para «sem valor»

const soma = (xs) => xs.reduce((a, b) => a + b, 0);

function lerJson(f, oque) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${oque} ilegível (${f}): ${e.message}`); }
}

/** «+1» → 1 · «-4» → -4 · «Par»/«PAR»/«E» → 0 · vazio → null. */
function toParDoTexto(s) {
  const t = String(s == null ? '' : s).trim();
  if (!t) return null;
  if (/^(par|e)$/i.test(t)) return 0;
  const n = Number(t.replace(/^\+/, ''));
  return Number.isFinite(n) ? n : null;
}

/** Lugar de cada um pelo ±par, dentro da lista de uma entrada do site (o live da FPG mistura
 *  rapazes e raparigas; uma entrada do Morgado junta duas classes do GolfBox): empatados ficam
 *  com o mesmo número, como na FPG; quem ainda não tem resultado fica sem lugar. */
function lugaresPeloToPar(jogadores) {
  const com = jogadores.filter((j) => j.toPar != null);
  for (const j of jogadores) {
    j.pos = j.toPar == null ? null : 1 + com.filter((o) => o.toPar < j.toPar).length;
  }
}

/** Ordem da lista: com lugar primeiro (pelo lugar), depois quem ainda não saiu (pela hora). */
function ordenar(jogadores) {
  return jogadores.sort((a, b) => ((a.pos == null) - (b.pos == null))
    || ((a.pos ?? 0) - (b.pos ?? 0))
    || String(a.saida || '').localeCompare(String(b.saida || ''))
    || a.nome.localeCompare(b.nome));
}

/** A entrada do site no fpg-admissions-draws.json (as inscrições e o draw de onde vêm os nomes). */
function entradaDoSite(adm, ccode, tcode) {
  const t = ((adm && adm.tournaments) || []).find((x) => String(x.ccode) === String(ccode) && String(x.tcode) === String(tcode));
  if (!t) throw new Error(`${ccode}/${tcode} não está no fpg-admissions-draws.json`);
  return t;
}

/** Escalão de cada jogador no draw da entrada (o do GolfBox, pela classe principal). */
function escaloesDoDraw(t) {
  const m = new Map();
  for (const d of Object.values(t.draws || {})) {
    for (const g of d.groups || []) for (const p of g.players || []) if (p.escalao) m.set(p.nome, p.escalao);
  }
  return m;
}

/* ── GolfBox ───────────────────────────────────────────────────────────── */

const nomeDoGb = (e) => `${(e.FirstName || '').trim()} ${(e.LastName || '').trim()}`.replace(/\s+/g, ' ').trim();

/** Pancadas por buraco (18 posições; null = por jogar). */
function cartaoGb(r) {
  const out = [];
  for (let h = 1; h <= 18; h++) {
    const c = r.HoleScores && r.HoleScores[`H${h}`];
    const v = c && c.Score ? c.Score.Value : undefined;
    out.push(Number.isFinite(v) && v > 0 && v !== INT_MIN ? v : null);
  }
  return out;
}

/** Par, SI e metros do tee da volta (Courses.C{campo}.Holes.H{n}: Index e Tees.T{tee}). Só se
 *  cobrirem os 18 buracos — nunca se inventa par. */
function campoDoTee(courses, courseRefId, teeId) {
  const c = courses && courses[`C${courseRefId}`];
  const par = [], si = [], metros = [];
  for (let h = 1; h <= 18; h++) {
    const hole = c && c.Holes && c.Holes[`H${h}`];
    const t = hole && hole.Tees && hole.Tees[`T${teeId}`];
    par.push(t && Number.isFinite(t.Par) && t.Par > 0 ? t.Par : null);
    si.push(hole && Number.isFinite(hole.Index) && hole.Index > 0 ? hole.Index : null);
    metros.push(t && Number.isFinite(t.Length) && t.Length > 0 ? t.Length : null);
  }
  const tudo = (a) => (a.every((x) => x != null) ? a : null);
  return { par: tudo(par), si: tudo(si), metros: tudo(metros) };
}

/** CR/Slope do tee da volta: o do GetInfo com os mesmos metros (e par) no mesmo campo — como o
 *  nome do tee em `teeDaVolta` —, pelo sexo do jogador (RatingMen/RatingWomen). Sem rating desse
 *  sexo, ou dois diferentes, fica sem: nunca se estima. */
function ratingDaVolta(r, courses, info, sexo) {
  if (!r || !r.TeeID || !info || (sexo !== 'M' && sexo !== 'F')) return null;
  const course = (courses || {})[`C${r.CourseRefID}`];
  const tees = course && course.Holes && course.Holes['H-TOTAL'] && course.Holes['H-TOTAL'].Tees;
  const tot = tees && tees[`T${r.TeeID}`];
  const metros = tot && Number.isFinite(tot.Length) && tot.Length > 0 ? tot.Length : null;
  if (metros == null) return null;
  const ratings = Object.values(info.Courses || {})
    .filter((c) => {
      const t = c && c.Holes && (c.Holes['H-TOTAL'] || c.Holes.HTOTAL);
      return String(c.CourseID) === String(r.CourseRefID) && t && t.Length === metros
        && (!Number.isFinite(tot.Par) || !Number.isFinite(t.Par) || t.Par === tot.Par);
    })
    .map((c) => (sexo === 'F' ? c.RatingWomen : c.RatingMen))
    .filter((x) => x && Number.isFinite(x.Rating) && x.Rating > 0 && Number.isFinite(x.Slope) && x.Slope > 0);
  const unicos = [...new Set(ratings.map((x) => `${x.Rating}/${x.Slope}`))];
  if (unicos.length !== 1) return null;
  return { cr: ratings[0].Rating, slope: ratings[0].Slope };
}

/** Uma volta do GolfBox com pancadas (null = ainda nenhum buraco). `info` e `sexo` dão o CR/Slope. */
function voltaGb(r, courses, teesInfo, { info = null, sexo = null } = {}) {
  const scores = cartaoGb(r);
  const jogados = scores.filter((x) => x != null);
  if (!jogados.length) return null;
  const { par, si, metros } = campoDoTee(courses, r.CourseRefID, r.TeeID);
  const rating = ratingDaVolta(r, courses, info, sexo);
  return {
    volta: r.Number,
    gross: soma(jogados),
    scores,
    par, si, metros,
    tee: gbd.teeDaVolta(r, courses, teesInfo),
    ...(rating || {}),
    buracoSaida: Number.isFinite(r.StartHoleNumber) && r.StartHoleNumber > 0 ? r.StartHoleNumber : null,
    ...(jogados.length < 18 && !r.IsCompleted ? { emCurso: true } : {}),
  };
}

/** O escalão mais novo das classes em que o jogador está («U23 Girls» + «U14 Girls» → «Sub 14»).
 *  A U14 é parte do field da U23 e quem lá está é Sub 14, mesmo que a classe principal no GolfBox
 *  seja a U23 (a Elena Leblond no Morgado 2026: o draw, que segue a principal, diz Sub 23). */
function escalaoMaisNovo(nomesClasses) {
  const idade = (esc) => Number(String(esc).replace(/\D+/g, ''));
  const esc = (nomesClasses || []).map((n) => gbd.escalaoDaClasse(n)).filter(Boolean);
  return esc.length ? esc.sort((a, b) => idade(a) - idade(b))[0] : null;
}

/** Um jogador do leaderboard do GolfBox, com o nome/federado/clube das inscrições da entrada. */
function jogadorGb({ e, classeNome, classesDoJogador = [], inscritos, escDoDraw, courses, teesInfo, sexo, info = null }) {
  const nomeGb = nomeDoGb(e);
  const insc = gbd.casarInscrito(nomeGb, inscritos);
  const nome = insc ? insc.nome : nomeGb;
  const voltas = Object.values(e.Rounds || {})
    .sort((a, b) => (a.Number || 0) - (b.Number || 0))
    .map((r) => voltaGb(r, courses, teesInfo, { info, sexo })).filter(Boolean);
  const stp = e.ScoringToPar || {};
  const hole = String(stp.HoleText || '').trim();
  // O «thru» do GolfBox: buracos jogados, «F», ou a hora de saída de quem ainda não começou. Quem
  // ACABOU a volta passa a mostrar a hora da SEGUINTE (04/12/2026, 13:37: «09:40» em quem tinha
  // acabado a R1): os buracos vêm então do cartão, e essa hora não é a saída da volta que se mostra.
  const ultima = voltas[voltas.length - 1];
  const doCartao = ultima ? ultima.scores.filter((x) => x != null).length : 0;
  const ano = Number.isFinite(e.BirthYear) && e.BirthYear > 1900 ? e.BirthYear : null;
  const hcp = gbd.hcpGb(e.HCP);
  return {
    nome,
    ...(insc && insc.nome !== nomeGb ? { nomeFonte: nomeGb } : {}),
    fed: insc && insc.fed ? String(insc.fed) : null,
    clube: (insc && insc.clube) || String(e.ClubName || '').trim() || null,
    country: String(e.Nationality || '').trim() || (insc && insc.country) || null,
    hcp: hcp != null ? hcp : (insc && insc.hcp != null ? insc.hcp : null),
    escalao: escalaoMaisNovo([classeNome, ...classesDoJogador]) || escDoDraw.get(nome) || null,
    sexo,
    ...(!(insc && insc.fed) && ano ? { birthYear: ano } : {}),
    // O lugar conta-se depois, dentro da lista do site (`lugaresPeloToPar`): o do GolfBox é o da
    // classe, e uma entrada do site junta duas (U23 e U14).
    pos: null,
    toPar: voltas.length ? toParDoTexto(stp.ToParText) : null,
    buracos: /^\d+$/.test(hole) ? Number(hole) : (/^f$/i.test(hole) ? 18 : doCartao),
    ...(/:/.test(hole) && !voltas.length ? { saida: hole } : {}),
    voltas,
    _casado: !!insc,
  };
}

/** Sexo da entrada pelo padrão das classes («boys» → M, «girls» → F). */
const sexoDasClasses = (re) => (/girl/i.test(re) ? 'F' : /boy/i.test(re) ? 'M' : null);

/** O dump «compacto-1» (o que scripts/golfbox-leitura-chrome.js lê no Chrome, aparado para caber
 *  numa leitura da página: os campos vêm uma vez só, em `coursesComuns`) → o formato do `--de`. */
function normalizarGolfbox(gb) {
  if (!gb || gb.formato !== 'compacto-1') return gb;
  const leaderboards = {};
  for (const [cid, lb] of Object.entries(gb.leaderboards || {})) {
    leaderboards[cid] = { ...lb, Courses: lb.Courses || gb.coursesComuns || {} };
  }
  return { ...gb, leaderboards };
}

/** As provas do site com os resultados de uma competição do GolfBox. */
function provasDoGolfbox(comp, gbBruto, adm, nomesFed, log) {
  const gb = normalizarGolfbox(gbBruto);
  const id = String(comp.competitionId);
  if (String(gb.competitionId) !== id) throw new Error(`o --golfbox é da competição ${gb.competitionId}, não da ${id}`);
  const classes = ((gb.competition && gb.competition.CompetitionData && gb.competition.CompetitionData.Classes) || [])
    .filter((x) => (x.ClassType || 'PlayerClass') === 'PlayerClass');
  if (!classes.length) throw new Error('o --golfbox não tem as classes da competição');
  const teesInfo = gb.info ? gbd.teesDoInfo(gb.info) : [];
  const lbs = [];
  for (const cl of classes) {
    const lb = (gb.leaderboards || {})[cl.Id];
    if (!lb) throw new Error(`o --golfbox não tem o leaderboard de «${cl.Name}» (${cl.Id})`);
    const obj = Object.values(lb.Classes || {})[0];
    lbs.push({
      id: cl.Id, nome: cl.Name, courses: lb.Courses || {},
      aberta: !!(obj && obj.Leaderboard && obj.Leaderboard.IsScoringOpen),
      entries: Object.values((obj && obj.Leaderboard && obj.Leaderboard.Entries) || {}),
    });
  }
  const out = {};
  for (const en of comp.entradas || []) {
    const re = new RegExp(en.classes, 'i');
    const doGb = lbs.filter((c) => re.test(c.nome));
    if (!doGb.length) { log(`   ⚠ ${en.ccode}/${en.tcode}: nenhuma classe do GolfBox bate com «${en.classes}»`); continue; }
    const t = entradaDoSite(adm, en.ccode, en.tcode);
    const inscritos = gbd.comNomeDaFederacao((t.admissions && t.admissions.players) || [], nomesFed);
    const escDoDraw = escaloesDoDraw(t);
    // Um jogador pode estar em mais de uma classe (as Sub 14 estão também na U23 Girls): uma linha
    // só, com o lugar da classe MAIOR (o field todo), que se lê primeiro.
    const chave = (e) => (e.RefID != null ? `r${e.RefID}` : `n${nomeDoGb(e)}`);
    const classesDe = new Map(); // jogador → nomes das classes em que está
    for (const c of doGb) for (const e of c.entries) classesDe.set(chave(e), [...(classesDe.get(chave(e)) || []), c.nome]);
    const vistos = new Set();
    const jogadores = [];
    for (const c of [...doGb].sort((a, b) => b.entries.length - a.entries.length)) {
      for (const e of c.entries) {
        const k = chave(e);
        if (vistos.has(k) || !nomeDoGb(e)) continue;
        vistos.add(k);
        jogadores.push(jogadorGb({ e, classeNome: c.nome, classesDoJogador: classesDe.get(k), inscritos, escDoDraw, courses: c.courses, teesInfo, sexo: sexoDasClasses(en.classes), info: gb.info || null }));
      }
    }
    // O lugar dentro da lista do site, pelo ±par — o mesmo que o site mostra (as classes juntas).
    lugaresPeloToPar(jogadores);
    ordenar(jogadores);
    const naoCasados = jogadores.filter((j) => !j._casado).map((j) => j.nome);
    for (const j of jogadores) delete j._casado;
    const emCurso = jogadores.flatMap((j) => j.voltas.filter((v) => v.emCurso).map((v) => v.volta));
    const voltasJogadas = jogadores.flatMap((j) => j.voltas.map((v) => v.volta));
    const nomesCls = doGb.map((c) => c.nome).join(' + ');
    out[`${en.ccode}-${en.tcode}`] = {
      fonte: `GolfBox, competição ${id} (${nomesCls})`,
      classes: doGb.map((c) => c.nome),
      url: `https://www.golfbox.dk/livescoring/tour/#/competition/${id}/leaderboard/${doGb[0].id}`,
      lidoEm: gb.lidoEm || new Date().toISOString(),
      voltas: Math.max(0, ...voltasJogadas),
      voltaAberta: emCurso.length ? Math.max(...emCurso) : null,
      jogadores,
    };
    const comCartao = jogadores.filter((j) => j.voltas.length).length;
    log(`   ${en.ccode}/${en.tcode} (${nomesCls}): ${jogadores.length} jogadores, ${comCartao} com cartão${emCurso.length ? ` · R${Math.max(...emCurso)} a decorrer` : ''}`);
    if (naoCasados.length) log(`   ℹ sem par nas inscrições (ficam sem federado): ${naoCasados.join(', ')}`);
  }
  return out;
}

/* ── live scoring da FPG ───────────────────────────────────────────────── */

/** Códigos de país da coluna «Equipa/Clube» do live da FPG → ISO (só quando a inscrição não o dá). */
const PAIS_FPG = { POR: 'PT', ESP: 'ES', FRA: 'FR', ITA: 'IT', ENG: 'GB-ENG', SCO: 'GB-SCT', WAL: 'GB-WLS', GBR: 'GB', IRL: 'IE', NED: 'NL', GER: 'DE', BEL: 'BE', SUI: 'CH', AUT: 'AT', SWE: 'SE', NOR: 'NO', DEN: 'DK', FIN: 'FI', USA: 'US', CHN: 'CN', MAR: 'MA', BRA: 'BR', RSA: 'ZA' };

const comPancadas = (a) => Array.isArray(a) && a.some((x) => Number.isFinite(x) && x > 0);

/** CR/Slope de um tee pelos metros dos 18 buracos e pelo sexo, no master-courses.json (o live da
 *  FPG não os traz e sem eles não há SD — 04/12/2026, ela: «porque nao aparece o SD ?»). Só quando
 *  um único CR/Slope casa; senão fica sem, nunca se adivinha. */
let _master = null;
function crSlopePorMetros(metros, sexo) {
  if (!metros || !sexo) return null;
  if (_master == null) {
    try { _master = lerJson(path.join(RAIZ, 'public/data/master-courses.json'), 'master-courses').courses || []; }
    catch { _master = []; }
  }
  const achados = new Map();
  for (const c of _master) {
    for (const t of (c.master && c.master.tees) || []) {
      if (t.sex !== sexo || !Array.isArray(t.holes) || t.holes.length !== 18) continue;
      if (!t.holes.every((h, i) => h && h.distance === metros[i])) continue;
      const r = t.ratings && t.ratings.holes18;
      if (r && Number.isFinite(r.courseRating) && Number.isFinite(r.slopeRating)) achados.set(`${r.courseRating}/${r.slopeRating}`, { cr: r.courseRating, slope: r.slopeRating });
    }
  }
  return achados.size === 1 ? [...achados.values()][0] : null;
}

/** Uma volta do live da FPG (o cartão de um jogador numa captura). */
function voltaFpg(volta, j, sexo) {
  if (!comPancadas(j.gross)) return null;
  const scores = j.gross.slice(0, 18).map((x) => (Number.isFinite(x) && x > 0 ? x : null));
  const jogados = scores.filter((x) => x != null);
  const tudo = (a) => (Array.isArray(a) && a.length >= 18 && a.slice(0, 18).every((x) => Number.isFinite(x) && x > 0) ? a.slice(0, 18) : null);
  const metros = tudo(j.metros);
  const rating = crSlopePorMetros(metros, sexo);
  return {
    volta,
    gross: soma(jogados),
    scores,
    par: tudo(j.par), si: tudo(j.si), metros,
    tee: metros ? `${soma(metros)} m` : null,
    ...(rating || {}),
    ...(jogados.length < 18 ? { emCurso: true } : {}),
  };
}

/** ±par dos buracos com pancadas de uma volta do live (null sem o par dos 18). */
const toParDoCartao = (v) => (v && v.par ? soma(v.scores.map((x, i) => (x != null ? x - v.par[i] : 0))) : null);

/** As provas do site com o live scoring da FPG de um tcode (cada entrada com a sua lista). */
function provasDoLiveFpg(comp, live, adm, nomesFed, log) {
  const chave = `${comp.ccode}-${comp.tcode}-0`;
  const t = live && live.tournaments && live.tournaments[chave];
  if (!t) { log(`   ${comp.ccode}/${comp.tcode}: nada no fpg-livescoring.json (a prova não esteve live?)`); return {}; }
  const voltaAgora = Number(t.volta) || 1;
  // Capturas das voltas anteriores (o scraper guarda a última de cada uma em `voltasAnteriores`).
  const anteriores = Object.entries(t.voltasAnteriores || {})
    .map(([n, s]) => [Number(n), new Map(((s && s.jogadores) || []).map((j) => [j.nome, j]))])
    .filter(([n]) => Number.isFinite(n) && n < voltaAgora)
    .sort((a, b) => a[0] - b[0]);
  const entradas = (comp.entradas || []).map((en) => {
    const e = entradaDoSite(adm, en.ccode, en.tcode);
    return { en, inscritos: gbd.comNomeDaFederacao((e.admissions && e.admissions.players) || [], nomesFed), escDoDraw: escaloesDoDraw(e), jogadores: [] };
  });
  const semLista = [];
  const aFrente = [];
  const semConta = [];
  for (const j of t.jogadores || []) {
    // Cada jogador vai para a entrada em cuja lista está (rapazes/raparigas); nas duas ou em
    // nenhuma, não se adivinha.
    const cands = entradas.map((x) => ({ x, insc: gbd.casarInscrito(j.nome, x.inscritos) })).filter((c) => c.insc);
    if (cands.length !== 1) { semLista.push(j.nome); continue; }
    const { x, insc } = cands[0];
    const voltas = [];
    for (const [n, porNome] of anteriores) {
      const v = porNome.has(j.nome) ? voltaFpg(n, porNome.get(j.nome), x.en.sexo) : null;
      if (v) { delete v.emCurso; voltas.push(v); } // volta anterior = fechada (cartão como ficou na última captura)
    }
    const agora = voltaFpg(voltaAgora, j, x.en.sexo);
    if (agora) voltas.push(agora);
    // A classificação da FPG só se actualiza de nove em nove buracos e o cartão pode já ir à frente
    // (04/12/2026, 13:42: Aylin Baudy com os 18 buracos no cartão — 76, +4 — e ainda «+2» aos 9 na
    // classificação). O cartão é o mais recente (o `_cartaoDiverge` do scraper: o jogador avançou
    // entretanto), por isso os buracos e o ±par passam a ser os dele — senão o lugar e o ±par não
    // batiam com o cartão e o total que o site mostra. Da 2.ª volta em diante, o ±par das anteriores
    // é o da classificação: o total menos o «Hoje».
    const naClassif = Number(j.buracos) || 0;
    const noCartao = agora ? agora.scores.filter((x) => x != null).length : 0;
    let toPar = voltas.length ? toParDoTexto(j.resultado) : null;
    let buracos = naClassif;
    if (noCartao > naClassif) {
      const hoje = toParDoCartao(agora);
      const total = toParDoTexto(j.resultado);
      const hojeNaClassif = naClassif === 0 ? 0 : toParDoTexto(j.hoje);
      const dasAnteriores = voltaAgora === 1 ? 0 : (total != null && hojeNaClassif != null ? total - hojeNaClassif : null);
      if (hoje != null && dasAnteriores != null) {
        toPar = dasAnteriores + hoje;
        buracos = noCartao;
        aFrente.push(`${j.nome} (${noCartao} no cartão, ${naClassif} na classificação)`);
      } else semConta.push(j.nome);
    }
    const cod = String(j.clube || '').trim().toUpperCase();
    x.jogadores.push({
      nome: insc.nome,
      ...(insc.nome !== j.nome ? { nomeFonte: j.nome } : {}),
      fed: insc.fed ? String(insc.fed) : null,
      clube: insc.clube || null,
      country: insc.country || PAIS_FPG[cod] || null,
      hcp: insc.hcp != null ? insc.hcp : null,
      escalao: x.escDoDraw.get(insc.nome) || null,
      sexo: x.en.sexo || null,
      pos: null,
      toPar,
      buracos,
      ...(j.teeTime ? { saida: j.teeTime } : {}),
      voltas,
    });
  }
  const out = {};
  for (const x of entradas) {
    lugaresPeloToPar(x.jogadores);
    ordenar(x.jogadores);
    const emCurso = x.jogadores.some((j) => j.voltas.some((v) => v.emCurso));
    out[`${x.en.ccode}-${x.en.tcode}`] = {
      fonte: `Live scoring da FPG, ${comp.ccode}/${comp.tcode}${t.nome ? ` (${t.nome})` : ''} — só a lista desta entrada; lugar contado dentro dela`,
      url: `https://scoring.fpg.pt/live-scoring/1.aspx?pa=classif&c=${comp.ccode}&t=${comp.tcode}&r=0`,
      lidoEm: t.capturedAt || new Date().toISOString(),
      voltas: Math.max(0, ...x.jogadores.flatMap((j) => j.voltas.map((v) => v.volta))),
      voltaAberta: emCurso ? voltaAgora : null,
      jogadores: x.jogadores,
    };
    const comCartao = x.jogadores.filter((j) => j.voltas.length).length;
    log(`   ${x.en.ccode}/${x.en.tcode}: ${x.jogadores.length} jogadores, ${comCartao} com cartão${emCurso ? ` · R${voltaAgora} a decorrer` : ''}`);
  }
  if (semLista.length) log(`   ⚠ fora das listas (ou nas duas) — não entram: ${semLista.join(', ')}`);
  if (aFrente.length) log(`   ℹ cartão à frente da classificação (a FPG só a actualiza de 9 em 9 buracos) — contam os buracos e o ±par do cartão: ${aFrente.join(', ')}`);
  if (semConta.length) log(`   ⚠ cartão à frente da classificação, sem par para o contar — ficam os números da classificação: ${semConta.join(', ')}`);
  return out;
}

/* ── live scoring da Global Junior Golf ─────────────────────────────────── */

const urlGjg = (tid, sexo) => `https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=${tid}&gender=${sexo === 'F' ? 2 : 1}&ak=0&`;

/** SI, metros e CR/Slope do tee (pelo nome e sexo) no master-courses — só se o par dos 18 for o do
 *  cartão da prova; senão fica sem, nunca se adivinha. */
function teeDoCampo(campoKey, tee, sexo, par) {
  if (!campoKey || !tee) return null;
  const c = lerJson(path.join(RAIZ, 'public/data/master-courses.json'), 'master-courses').courses.find((x) => x.courseKey === campoKey);
  const t = ((c && c.master && c.master.tees) || []).find((x) => x.sex === sexo && String(x.teeName).toLowerCase() === String(tee).toLowerCase());
  if (!t || !Array.isArray(t.holes) || t.holes.length !== 18 || !t.holes.every((h, i) => h.par === par[i])) return null;
  const r = t.ratings && t.ratings.holes18;
  return {
    si: t.holes.every((h) => h.si > 0) ? t.holes.map((h) => h.si) : null,
    metros: t.holes.every((h) => h.distance > 0) ? t.holes.map((h) => h.distance) : null,
    ...(r && r.courseRating && r.slopeRating ? { cr: r.courseRating, slope: r.slopeRating } : {}),
  };
}

/** As entradas do site com os resultados da GJG. `paginas`: { M: html, F: html }. */
function provasDoGjg(comp, paginas, adm, nomesFed, log, lidoEm = new Date().toISOString()) {
  const out = {};
  for (const en of comp.entradas || []) {
    const html = paginas[en.sexo];
    const lidos = html ? parseDivisionHtml(html, 0).players : [];
    if (!lidos.length) throw new Error(`GJG ${comp.tournamentId} (${en.sexo}): a página não trouxe jogadores`);
    const t = entradaDoSite(adm, en.ccode, en.tcode);
    const inscritos = gbd.comNomeDaFederacao((t.admissions && t.admissions.players) || [], nomesFed);
    const doDraw = new Map();
    for (const d of Object.values(t.draws || {})) for (const g of d.groups || []) for (const p of g.players || []) doDraw.set(p.nome, p.tee || g.tee || null);
    const porAcabar = [], semPar = [];
    const jogadores = lidos.map((p) => {
      // «Apelido, Nome» → «Nome Apelido»
      const [ap, no] = String(p.name).split(',').map((x) => x.trim());
      const nomeGjg = no ? `${no} ${ap}` : ap;
      const insc = gbd.casarInscrito(nomeGjg, inscritos);
      const nome = insc ? insc.nome : nomeGjg;
      if (!insc) semPar.push(nome);
      const tee = doDraw.get(nome) || null;
      const voltas = [];
      for (const r of p.rounds || []) {
        const sc = r.scores || [], par = r.par || [];
        if (!sc.some((x) => x > 0)) continue;
        if (sc.length !== 18 || par.length !== 18 || !sc.every((x) => x > 0) || !par.every((x) => x > 0) || soma(sc) !== r.gross) { porAcabar.push(`${nome} R${r.day}`); continue; }
        voltas.push({ volta: r.day, gross: r.gross, scores: sc, par, si: null, metros: null, tee, ...(teeDoCampo(comp.campo, tee, en.sexo, par) || {}) });
      }
      return {
        nome,
        ...(insc && insc.nome !== nomeGjg ? { nomeFonte: nomeGjg } : {}),
        fed: insc && insc.fed ? String(insc.fed) : null,
        clube: (insc && insc.clube) || (p.club && p.club !== '-' ? p.club : null),
        country: (insc && insc.country) || p.country || null,
        hcp: insc && insc.hcp != null ? insc.hcp : (p.hcp ?? null),
        escalao: (insc && insc.escalao) || null,
        sexo: en.sexo,
        pos: null,
        toPar: voltas.length ? soma(voltas.map((v) => v.gross - soma(v.par))) : null,
        buracos: voltas.length ? 18 : 0,
        voltas,
      };
    });
    lugaresPeloToPar(jogadores);
    ordenar(jogadores);
    out[`${en.ccode}-${en.tcode}`] = {
      fonte: `Live scoring da Global Junior Golf, torneio ${comp.tournamentId}`,
      url: urlGjg(comp.tournamentId, en.sexo),
      lidoEm,
      voltas: Math.max(0, ...jogadores.flatMap((j) => j.voltas.map((v) => v.volta))),
      voltaAberta: null,
      jogadores,
    };
    log(`   ${en.ccode}/${en.tcode}: ${jogadores.length} jogadores, ${jogadores.filter((j) => j.voltas.length).length} com cartão`);
    if (porAcabar.length) log(`   ℹ voltas por acabar ou sem os 18 buracos (não entram): ${porAcabar.join(', ')}`);
    if (semPar.length) log(`   ⚠ sem par nas inscrições: ${semPar.join(', ')}`);
  }
  return out;
}

async function lerPaginasGjg(comp) {
  const out = {};
  for (const sexo of new Set(comp.entradas.map((e) => e.sexo))) {
    const r = await fetch(urlGjg(comp.tournamentId, sexo), { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; golf-fpg-scraper/1.0)' } });
    if (!r.ok) throw new Error(`GJG ${comp.tournamentId}: HTTP ${r.status}`);
    out[sexo] = await r.text();
  }
  return out;
}

/* ── main ──────────────────────────────────────────────────────────────── */

/** O conteúdo que conta para «mudou?» (sem as horas de leitura). */
const semHoras = (provas) => JSON.stringify(Object.fromEntries(Object.entries(provas)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([k, p]) => { const { lidoEm: _l, ...resto } = p; return [k, resto]; })));

async function main() {
  const args = process.argv.slice(2);
  const valor = (n) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : null; };
  const dry = args.includes('--dry');
  const gbFile = valor('--golfbox');
  const log = (m) => console.log(m);

  const scope = lerJson(valor('--scope') || SCOPE, 'scope');
  if (!Array.isArray(scope)) throw new Error('scope sem lista de provas');
  const adm = lerJson(ADM, 'fpg-admissions-draws.json');
  const nomesFed = gbd.nomesDaFederacao();
  const gb = gbFile ? lerJson(path.resolve(gbFile), '--golfbox') : null;
  const live = fs.existsSync(LIVE) ? lerJson(LIVE, 'fpg-livescoring.json') : null;

  const novas = {};
  let erros = 0;
  for (const comp of scope) {
    try {
      if (comp.fonte === 'golfbox') {
        console.log(`🏌️  GolfBox ${comp.competitionId} — ${comp.prova || ''}`);
        if (!gb || String(gb.competitionId) !== String(comp.competitionId)) { log('   (sem --golfbox desta competição — fica o que estava)'); continue; }
        Object.assign(novas, provasDoGolfbox(comp, gb, adm, nomesFed, log));
      } else if (comp.fonte === 'fpg-livescoring') {
        console.log(`🏌️  Live scoring da FPG ${comp.ccode}/${comp.tcode} — ${comp.prova || ''}`);
        Object.assign(novas, provasDoLiveFpg(comp, live, adm, nomesFed, log));
      } else if (comp.fonte === 'gjg') {
        console.log(`🏌️  Global Junior Golf ${comp.tournamentId} — ${comp.prova || ''}`);
        Object.assign(novas, provasDoGjg(comp, await lerPaginasGjg(comp), adm, nomesFed, log));
      } else {
        throw new Error(`fonte desconhecida no scope: ${comp.fonte}`);
      }
    } catch (e) {
      erros++;
      console.error(`   ❌ ${e.message}`);
    }
  }

  const antes = fs.existsSync(OUT) ? lerJson(OUT, path.basename(OUT)) : { provas: {} };
  const provas = { ...(antes.provas || {}), ...novas };
  const mudou = semHoras(provas) !== semHoras(antes.provas || {});
  if (!Object.keys(novas).length || !mudou) {
    console.log(`🏁 nada de novo${erros ? ` · ${erros} erro(s)` : ''}`);
    process.exitCode = erros ? 1 : 2; // nunca process.exit() depois de um fetch
    return;
  }
  const dados = {
    geradoEm: new Date().toISOString(),
    _nota: 'Resultados ao vivo das provas em destaque sem resultados da FPG (scripts/resultados-ao-vivo.js). Os resultados oficiais, quando existem, ganham sempre.',
    provas,
  };
  if (dry) console.log(`(--dry) gravaria ${Object.keys(novas).join(', ')} em ${path.relative(RAIZ, OUT)}`);
  else {
    const r = writeJsonGuarded(OUT, dados, {
      count: (d) => Object.values(d.provas || {}).reduce((a, p) => a + (p.jogadores || []).length, 0),
      spaces: 0, trailingNewline: true,
    });
    if (!r.written) { process.exitCode = 1; return; }
    console.log(`✅ gravado ${Object.keys(novas).join(', ')} em ${path.relative(RAIZ, OUT)}`);
  }
  console.log(`🏁 ${Object.keys(novas).length} prova(s)${erros ? ` · ${erros} erro(s)` : ''}`);
}

if (require.main === module) {
  main().catch((e) => { console.error('FATAL:', e.message); process.exitCode = 1; });
}
module.exports = { toParDoTexto, lugaresPeloToPar, cartaoGb, campoDoTee, ratingDaVolta, voltaGb, escalaoMaisNovo, jogadorGb, normalizarGolfbox, provasDoGolfbox, voltaFpg, crSlopePorMetros, provasDoLiveFpg, teeDoCampo, provasDoGjg, semHoras };
