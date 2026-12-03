#!/usr/bin/env node
/**
 * golfbox-draw-manual.js — traz do GolfBox os horários de saída (o draw) das provas que estão no
 * `public/data/fpg-admissions-draws.json` com tcode PROVISÓRIO (`_manual`) por não serem da FPG:
 * as do Portugal Junior Tour, que fazem os horários e os resultados no GolfBox (cliente 2766).
 * Pedido da Mariana, 02/12/2026: «quando o draw do Morgado sair no GolfBox, traz-o».
 *
 * Que provas: `scripts/golfbox-draw-manual-scope.json` — por competição do GolfBox, as entradas do
 * ficheiro e as classes que cada uma junta (ex.: 966/96601 = «U23 Boys» + «U14 Boys»), e o último
 * dia (`ate`) em que vale a pena procurar.
 *
 * Como: a lista de saídas do GolfBox (Tee Times — TeeTimesHandler/GetTeeTimes) traz, por volta e
 * por jogador, a hora, o buraco, o tee, a classe, o HCP e o país. É a ÚNICA fonte antes de a volta
 * começar: no Morgado, a 03/12/2026, os Tee Times da R1 já estavam publicados e os quatro
 * leaderboards vazios. O leaderboard de cada classe (GetLeaderboard — o mesmo do
 * `scrape-golfbox.js`, que faz as provas da /major) só preenche as voltas que os Tee Times não
 * tenham. Os grupos são hora + buraco, no formato dos draws da FPG (`FpgDraw` em
 * `src/data/nacional2026Loader.ts`):
 *   - federado: das inscrições da MESMA prova, pelo nome (igual, mesmas palavras noutra ordem, ou
 *     um nome contido no outro — só se houver um candidato); conta também o nome completo desse
 *     federado na FPG (federados.json: «Maria Ferreira» no GolfBox = «Maria Madalena Neves
 *     Ferreira», inscrita como «Madalena Ferreira»); nunca de outras listas;
 *   - tee: o nome que o GolfBox dá ao tee («SYSTEM_WHITE» → «Brancas»; no leaderboard, casado
 *     pelos metros do GetInfo); sem nome de cor, a distância («5786 m», como as provas da NextCaddy);
 *   - handicap e país do GolfBox (o das inscrições se o GolfBox não os der); classe → escalão
 *     («U14 Boys» → «Sub 14»; quem está em duas classes conta pela principal), que o Draw só
 *     mostra a quem não tem data de nascimento.
 * Só se gravam as voltas que mudaram; uma volta que o GolfBox deixe de mostrar fica como estava e
 * uma que perca mais de metade dos jogadores não se grava sem --force (regra anti-encolhimento).
 *
 * USO
 *   node scripts/golfbox-draw-manual.js               # grava no public/data/fpg-admissions-draws.json
 *   node scripts/golfbox-draw-manual.js --dry         # só mostra o que faria
 *   node scripts/golfbox-draw-manual.js --file X.json # noutro ficheiro (repete-se para vários)
 *   node scripts/golfbox-draw-manual.js --de R.json   # lê as respostas do GolfBox gravadas em R.json
 *        em vez de as pedir — para quando a Cloudflare põe ao Node o desafio «Just a moment…»
 *        (HTTP 403, desde 03/12/2026; NUNCA se contorna): lêem-se no browser, na página do GolfBox,
 *        e gravam-se { competitionId, competition, info, teetimes, leaderboards: { [classId]: … } }.
 *        Junta-se às outras opções (--dry, --publicar…); só corre a competição do ficheiro.
 *   node scripts/golfbox-draw-manual.js --publicar    # e publica: aplica o draw ao ficheiro do
 *        origin/main e empurra um commit só com esse ficheiro (git hash-object → read-tree num
 *        índice à parte → commit-tree → push), sem tocar na pasta de trabalho nem levar as
 *        alterações por gravar de outras conversas. Com --dry diz se o origin precisa; com
 *        --ensaio (em vez de --publicar) faz o commit e não o empurra.
 *
 * Saída: 0 gravou/publicou · 2 nada de novo (sem horários no GolfBox, prova acabada ou já estava
 * tudo) · 1 erro (GolfBox em baixo, entrada que não existe, push recusado…).
 * A tarefa do Agendador que o corre: scripts/agendador/golfbox-draw-manual.ps1.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const gb = require('./scrape-golfbox');
const { writeAtomic } = require('./lib/atomic-write');
const TEES = require('../shared/tee-colors.json');

const RAIZ = path.join(__dirname, '..');
const REL = 'public/data/fpg-admissions-draws.json';
const FICHEIRO = path.join(RAIZ, REL);
const SCOPE = path.join(__dirname, 'golfbox-draw-manual-scope.json');
const FEDERADOS = path.join(RAIZ, 'public/data/federados.json');
const HOST = 'https://scores.golfbox.dk';
const LCID = 2057; // en-GB
const INT_MIN = -2147483648; // sentinela do GolfBox para «sem valor»

/* ── nomes ─────────────────────────────────────────────────────────────── */

const semAcentos = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** «Maximilian O’Callaghan (jr)» → ["maximilian", "ocallaghan"]. */
function tokensDoNome(s) {
  return semAcentos(s).toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[’'`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim().split(' ').filter(Boolean);
}

/** O inscrito da MESMA prova com este nome: igual → mesmas palavras noutra ordem («Xu Chen
 *  Nicolas» = «Nicolas Xu Chen») → um nome contido no outro, com 2+ palavras («Mario Moura» ⊂
 *  «Mário Novaes Moura»). Conta o nome da inscrição e, se o inscrito o tiver, o nome completo do
 *  federado na FPG (`nomeFederacao`: «Maria Ferreira» ⊂ «Maria Madalena Neves Ferreira», que se
 *  inscreveu como «Madalena Ferreira»). Mais de um candidato (fora os desistentes) = não se adivinha. */
function casarInscrito(nome, inscritos) {
  const tg = tokensDoNome(nome);
  if (!tg.length) return null;
  const ord = (a) => [...a].sort().join(' ');
  const contido = (a, b) => a.every((x) => b.includes(x));
  const regras = [
    (tp) => tp.join(' ') === tg.join(' '),
    (tp) => ord(tp) === ord(tg),
    (tp) => Math.min(tp.length, tg.length) >= 2 && (contido(tp, tg) || contido(tg, tp)),
  ];
  const nomesDe = (p) => [p.nome, p.nomeFederacao].filter(Boolean).map(tokensDoNome);
  for (const regra of regras) {
    let c = (inscritos || []).filter((p) => nomesDe(p).some(regra));
    if (c.length > 1) c = c.filter((p) => p.status !== 'desistente');
    if (c.length === 1) return c[0];
    if (c.length > 1) return null;
  }
  return null;
}

/** Nome completo de cada federado, do `federados.json` da FPG: Map(federado sem zeros → nome).
 *  Ilegível ou sem jogadores é erro, nunca «vazio». */
function nomesDaFederacao(f = FEDERADOS) {
  let d;
  try { d = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); }
  catch (e) { throw new Error(`federados ilegível (${f}): ${e.message}`); }
  const m = new Map();
  for (const p of (d && d.players) || []) {
    const fed = String(p.federation_code || '').replace(/^0+/, '');
    const nome = String(p.name || '').replace(/\s+/g, ' ').trim();
    if (fed && nome) m.set(fed, nome);
  }
  if (!m.size) throw new Error(`federados sem jogadores (${f})`);
  return m;
}

/** Os inscritos com o nome completo do federado (`nomeFederacao`), para o `casarInscrito`. */
function comNomeDaFederacao(inscritos, nomesFed) {
  return (inscritos || []).map((p) => {
    const n = p && p.fed && nomesFed ? nomesFed.get(String(p.fed).replace(/^0+/, '')) : null;
    return n ? { ...p, nomeFederacao: n } : p;
  });
}

/* ── tees ──────────────────────────────────────────────────────────────── */

/** «SYSTEM_WHITE» → «Brancas» (pela tabela de cores do site); sem cor conhecida → null. */
function nomeDoTee(teeName) {
  const bruto = String(teeName || '').replace(/^SYSTEM_/i, '').trim();
  if (!bruto) return null;
  const hex = TEES.exact[semAcentos(bruto).toLowerCase().replace(/[\s_-]+/g, '')];
  return (hex && TEES.canonicalLabels[hex]) || null;
}

/** Tees da competição (GetInfo): [{ courseId, teeName, par, metros, unidade }]. `metros` é o
 *  comprimento na unidade do campo (`unidade`, ex. «Meters»). */
function teesDoInfo(info) {
  const out = [];
  for (const c of Object.values((info && info.Courses) || {})) {
    const tot = c.Holes && (c.Holes['H-TOTAL'] || c.Holes.HTOTAL);
    out.push({
      courseId: String(c.CourseID),
      teeName: c.TeeName || null,
      par: tot && Number.isFinite(tot.Par) ? tot.Par : null,
      metros: tot && Number.isFinite(tot.Length) && tot.Length > 0 ? tot.Length : null,
      unidade: c.MeasureUnit || null,
    });
  }
  return out;
}

/** Tee de um jogador nos Tee Times, que dão o nome do tee («SYSTEM_BLUE» → «Azuis»); sem nome de
 *  cor, os metros desse tee nesse campo (GetInfo) — «5521 m» —, só se o campo for em metros. */
function teeDosTeeTimes(teeName, courseId, teesInfo) {
  const nome = nomeDoTee(teeName);
  if (nome) return nome;
  if (!teeName) return null;
  const metros = [...new Set((teesInfo || [])
    .filter((t) => t.teeName === teeName && (courseId == null || t.courseId === String(courseId))
      && t.metros && (!t.unidade || /met/i.test(t.unidade)))
    .map((t) => t.metros))];
  return metros.length === 1 ? `${metros[0]} m` : null;
}

/** Tee de uma volta: o TeeID do leaderboard só dá os metros (H-TOTAL); o nome vem do GetInfo
 *  com os mesmos metros (e par) no mesmo campo. Ambíguo ou sem cor → «5786 m». */
function teeDaVolta(r, courses, teesInfo) {
  if (!r || !r.TeeID) return null;
  const course = (courses || {})[`C${r.CourseRefID}`];
  const tees = course && course.Holes && course.Holes['H-TOTAL'] && course.Holes['H-TOTAL'].Tees;
  const tot = tees && tees[`T${r.TeeID}`];
  const metros = tot && Number.isFinite(tot.Length) && tot.Length > 0 ? tot.Length : null;
  if (metros == null) return null;
  const cands = (teesInfo || []).filter((t) => t.courseId === String(r.CourseRefID) && t.metros === metros
    && (t.par == null || !Number.isFinite(tot.Par) || t.par === tot.Par));
  const nomes = [...new Set(cands.map((t) => nomeDoTee(t.teeName)).filter(Boolean))];
  if (nomes.length === 1) return nomes[0];
  const emMetros = !course.MeasureUnit || /met/i.test(course.MeasureUnit);
  return emMetros ? `${metros} m` : null;
}

/* ── draw ──────────────────────────────────────────────────────────────── */

/** «U14 Boys» → «Sub 14»; classe sem idade → null. */
function escalaoDaClasse(nome) {
  const m = /\bU\s?-?\s?(\d{1,2})\b/i.exec(nome || '');
  return m ? `Sub ${Number(m[1])}` : null;
}

/** HCP do GolfBox (índice × 10000; negativo = plus) → 1 casa decimal. */
function hcpGb(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n === INT_MIN) return null;
  return Math.round(n / 1000) / 10;
}

function contarJogadores(draw) {
  let n = 0;
  for (const g of (draw && draw.groups) || []) n += ((g && g.players) || []).length;
  return n;
}

/** Nome do jogador no GolfBox: «João » + «Alves» → «João Alves» (vêm com espaços a mais). */
const nomeDoGb = (e) => `${(e.FirstName || '').trim()} ${(e.LastName || '').trim()}`.replace(/\s+/g, ' ').trim();

/** Um jogador do draw: nome, federado e clube das inscrições da MESMA prova; HCP e país do GolfBox
 *  (os das inscrições se o GolfBox não os der); ano de nascimento só a quem não tem federado. */
function jogadorDoDraw({ nomeGb, insc, e, tee, escalao }) {
  const ano = Number.isFinite(e.BirthYear) && e.BirthYear > 1900 ? e.BirthYear : null;
  const hcp = hcpGb(e.HCP);
  return {
    nome: insc ? insc.nome : nomeGb,
    fed: insc && insc.fed ? String(insc.fed) : null,
    clube: (insc && insc.clube) || String(e.ClubName || '').trim() || null,
    hcp: hcp != null ? hcp : (insc && insc.hcp != null ? insc.hcp : null),
    country: String(e.Nationality || '').trim() || (insc && insc.country) || null,
    ...(tee ? { tee } : {}),
    ...(escalao ? { escalao } : {}),
    ...(!(insc && insc.fed) && ano ? { birthYear: ano } : {}),
  };
}

/** Põe um jogador no grupo (hora + buraco) da sua volta; `porVolta`: volta → Map(hora|buraco → grupo). */
function porNoGrupo(porVolta, { volta, date, time, buraco, ordem, p }) {
  if (!porVolta.has(volta)) porVolta.set(volta, new Map());
  const grupos = porVolta.get(volta);
  const slot = `${time}|${buraco}`;
  if (!grupos.has(slot)) grupos.set(slot, { date, teeTime: time, startHole: buraco, jogadores: [] });
  grupos.get(slot).jogadores.push({ ordem, p });
}

/**
 * Draw de cada volta com horas, a partir dos leaderboards das classes do GolfBox de UMA entrada.
 * @param {{ nomeProva: string, classes: { nome: string, entries: object[], courses: object }[],
 *           inscritos: object[], teesInfo: object[] }} a
 * @returns {{ draws: Record<string, object>, naoCasados: string[] }}
 */
function montarDraws({ nomeProva, classes, inscritos, teesInfo }) {
  const porVolta = new Map(); // volta → Map(hora|buraco → grupo)
  const naoCasados = new Set();
  for (const cls of classes) {
    const escalao = escalaoDaClasse(cls.nome);
    for (const e of cls.entries || []) {
      const nomeGb = nomeDoGb(e);
      if (!nomeGb) continue;
      const insc = casarInscrito(nomeGb, inscritos);
      let temHora = false;
      for (const r of Object.values(e.Rounds || {})) {
        const { date, time } = gb.parseGbDate(r.StartDateTime);
        if (!time || time === '00:00') continue; // volta ainda sem hora de saída
        temHora = true;
        porNoGrupo(porVolta, {
          volta: String(r.Number), date, time,
          buraco: Number.isFinite(r.StartHoleNumber) && r.StartHoleNumber > 0 ? r.StartHoleNumber : null,
          ordem: Number(r.StartListEntryRID) || 0,
          p: jogadorDoDraw({ nomeGb, insc, e, tee: teeDaVolta(r, cls.courses, teesInfo), escalao }),
        });
      }
      if (temHora && !insc) naoCasados.add(nomeGb);
    }
  }
  return { draws: drawsDasVoltas(porVolta, nomeProva), naoCasados: [...naoCasados] };
}

/** A classe de um jogador dos Tee Times que conta para a entrada (regex `re` do scope): a principal
 *  (IsMain) se bater; senão a primeira que bata. Nenhuma → o jogador não é desta entrada. */
function classeDaEntrada(classes, re) {
  const lista = (classes || []).filter((c) => re.test(String((c && c.Name) || '')));
  return lista.find((c) => c.IsMain) || lista[0] || null;
}

/**
 * Draw de cada volta com horas, pela lista de saídas do GolfBox (GetTeeTimes), para UMA entrada:
 * os jogadores com uma classe que bata com a regex `classesRe`. Mesmo formato do `montarDraws`.
 * @param {{ nomeProva: string, teeTimes: object, classesRe: RegExp, inscritos: object[], teesInfo: object[] }} a
 * @returns {{ draws: Record<string, object>, naoCasados: string[] }}
 */
function montarDrawsDeTeeTimes({ nomeProva, teeTimes, classesRe, inscritos, teesInfo }) {
  const porVolta = new Map();
  const naoCasados = new Set();
  for (const [chave, r] of Object.entries((teeTimes && teeTimes.Rounds) || {})) {
    const volta = String(r && Number.isFinite(r.Number) ? r.Number : chave.replace(/^R/i, ''));
    for (const sl of Object.values((r && r.StartLists) || {})) {
      for (const e of Object.values((sl && sl.Entries) || {})) {
        const cls = classeDaEntrada(e.Classes, classesRe);
        const nomeGb = nomeDoGb(e);
        if (!cls || !nomeGb) continue;
        const { date, time } = gb.parseGbDate(e.StartTime);
        if (!time || time === '00:00') continue; // ainda sem hora de saída
        const insc = casarInscrito(nomeGb, inscritos);
        if (!insc) naoCasados.add(nomeGb);
        porNoGrupo(porVolta, {
          volta, date, time,
          buraco: Number.isFinite(e.Hole) && e.Hole > 0 ? e.Hole : null,
          ordem: Number(e.OrderNo) || 0,
          p: jogadorDoDraw({ nomeGb, insc, e, tee: teeDosTeeTimes(e.Tee, sl.CourseID, teesInfo), escalao: escalaoDaClasse(cls.Name) }),
        });
      }
    }
  }
  return { draws: drawsDasVoltas(porVolta, nomeProva), naoCasados: [...naoCasados] };
}

/** Os grupos de cada volta → { [volta]: FpgDraw }: por hora e buraco, os jogadores pela ordem do
 *  GolfBox, o tee do grupo só quando é um só. */
function drawsDasVoltas(porVolta, nomeProva) {
  const draws = {};
  for (const [volta, grupos] of [...porVolta.entries()].sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const lista = [...grupos.values()].sort((a, b) =>
      a.teeTime.localeCompare(b.teeTime) || (a.startHole ?? 99) - (b.startHole ?? 99));
    const groups = lista.map((g) => {
      g.jogadores.sort((a, b) => a.ordem - b.ordem);
      const tees = [...new Set(g.jogadores.map((j) => j.p.tee || null))];
      return {
        teeTime: g.teeTime,
        startHole: g.startHole,
        tee: tees.length === 1 ? tees[0] : null,
        players: g.jogadores.map((j) => j.p),
      };
    });
    const datas = lista.map((g) => g.date).filter(Boolean).sort();
    const draw = { name: `${nomeProva} - R${volta}`, date: datas[0] || undefined, totalJogadores: 0, groups };
    draw.totalJogadores = contarJogadores(draw);
    draws[volta] = draw;
  }
  return draws;
}

/** Põe os draws de UMA entrada no objecto do ficheiro; devolve as voltas que mudaram.
 *  Nada de horas no que se grava: a cópia da pasta de trabalho e a do origin/main têm de ficar
 *  IGUAIS byte a byte — o `git pull --autostash` de 10 em 10 minutos junta as duas sem conflito
 *  só quando as duas mudanças são a mesma. */
function aplicarDraws(dados, { ccode, tcode, draws, fonte }, { force = false, log = console.log } = {}) {
  const t = ((dados && dados.tournaments) || []).find((x) => String(x.ccode) === String(ccode) && String(x.tcode) === String(tcode));
  if (!t) throw new Error(`${ccode}/${tcode} não está no ficheiro`);
  if (!t._manual) throw new Error(`${ccode}/${tcode} não é uma entrada _manual — este script só escreve nessas`);
  const antes = t.draws || {};
  const depois = { ...antes };
  const mudou = [];
  for (const [volta, d] of Object.entries(draws || {})) {
    const velho = antes[volta];
    if (velho && JSON.stringify(velho) === JSON.stringify(d)) continue;
    const nVelho = contarJogadores(velho);
    const nNovo = contarJogadores(d);
    if (!force && nVelho > 0 && nNovo < nVelho * 0.5) {
      log(`   ⚠ ${ccode}/${tcode} R${volta}: o GolfBox tem ${nNovo} jogadores e o ficheiro ${nVelho} — não gravo (perda > 50%; --force se for de propósito)`);
      continue;
    }
    depois[volta] = d;
    mudou.push({ ccode, tcode, nome: t.name || `${ccode}/${tcode}`, volta, data: d.date || null,
      jogadores: nNovo, grupos: (d.groups || []).length, novo: !velho });
  }
  if (mudou.length) {
    t.draws = Object.fromEntries(Object.entries(depois).sort((a, b) => Number(a[0]) - Number(b[0])));
    t._drawsFonte = `${fonte}, por scripts/golfbox-draw-manual.js`;
  }
  return mudou;
}

/* ── datas ─────────────────────────────────────────────────────────────── */

/** Dia de hoje em Lisboa, «AAAA-MM-DD». */
function hojeLisboa(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

/* ── ficheiros ─────────────────────────────────────────────────────────── */

/** Lê o ficheiro guardando o formato (BOM, CRLF, linha final) para o regravar igual. */
function lerFicheiro(f) {
  const raw = fs.readFileSync(f, 'utf8');
  const semBom = raw.replace(/^\uFEFF/, '');
  const st = fs.statSync(f);
  return {
    dados: JSON.parse(semBom.replace(/\r\n/g, '\n')),
    formato: { bom: raw !== semBom, crlf: semBom.includes('\r\n'), fim: /\n$/.test(semBom) },
    assinatura: `${st.size}|${st.mtimeMs}`,
  };
}

/** O ficheiro é JSON.stringify(…, null, 2): regrava-se igual, só com as entradas mudadas. */
function serializar(dados, formato) {
  let s = JSON.stringify(dados, null, 2) + (formato.fim ? '\n' : '');
  if (formato.crlf) s = s.replace(/\n/g, '\r\n');
  return (formato.bom ? '\uFEFF' : '') + s;
}

/** «Morgado … - Rapazes, R1 de 04/12: 27 jogadores em 9 grupos» por volta mudada. */
function linhasResumo(mudou) {
  return mudou.map((m) => {
    const dia = m.data ? ` de ${m.data.slice(8, 10)}/${m.data.slice(5, 7)}` : '';
    return `${m.nome}, R${m.volta}${dia}: ${m.jogadores} jogadores em ${m.grupos} grupos${m.novo ? '' : ' (mudou)'}`;
  });
}

/** Assunto do commit: as provas (sem o sexo) e as voltas. */
function assuntoCommit(mudou) {
  const provas = [...new Set(mudou.map((m) => m.nome.replace(/\s+-\s+(Rapazes|Raparigas)$/i, '')))];
  const voltas = [...new Set(mudou.map((m) => `R${m.volta}`))].sort();
  return `data: draw do GolfBox — ${provas.join(' + ')} (${voltas.join(', ')})`;
}

/** Aplica a um ficheiro do disco. Se outra conversa o gravar entretanto, volta a ler e a aplicar. */
function aplicarAoFicheiro(f, porEntrada, { dry, force, log }) {
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    const { dados, formato, assinatura } = lerFicheiro(f);
    const mudou = [];
    for (const pe of porEntrada) mudou.push(...aplicarDraws(dados, pe, { force, log }));
    if (!mudou.length || dry) return mudou;
    const st = fs.statSync(f);
    if (`${st.size}|${st.mtimeMs}` !== assinatura) { log(`   ↻ ${path.basename(f)} mudou enquanto lia — leio outra vez`); continue; }
    writeAtomic(f, serializar(dados, formato), 'utf8');
    return mudou;
  }
  throw new Error(`${f} não parou de mudar (3 tentativas)`);
}

/* ── publicar ──────────────────────────────────────────────────────────── */

function git(args, env) {
  return execFileSync('git', ['-C', RAIZ, ...args], {
    encoding: 'utf8', maxBuffer: 1024 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'],
    env: env ? { ...process.env, ...env } : process.env,
  });
}

/** Aplica o draw ao ficheiro do origin/main e empurra um commit só com ele.
 *  `ensaio`: faz o commit mas não o empurra (diz qual é, para se ver com `git show --stat`). */
function publicarNoOrigin(porEntrada, { dry, force, log, ensaio = false }) {
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    git(['fetch', '-q', 'origin', 'main']);
    const base = git(['rev-parse', 'origin/main']).trim();
    const txt = git(['show', `${base}:${REL}`]);
    const semBom = txt.replace(/^\uFEFF/, '');
    const formato = { bom: txt !== semBom, crlf: semBom.includes('\r\n'), fim: /\n$/.test(semBom) };
    const dados = JSON.parse(semBom.replace(/\r\n/g, '\n'));
    const mudou = [];
    for (const pe of porEntrada) mudou.push(...aplicarDraws(dados, pe, { force, log }));
    if (!mudou.length) { log('   origin/main já tem este draw — nada a publicar.'); return []; }
    const linhas = () => { for (const l of linhasResumo(mudou)) log(`      ${l}`); };
    if (dry) { log('   (--dry) publicaria no origin/main:'); linhas(); return mudou; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'golfbox-draw-'));
    try {
      const f = path.join(tmp, 'fpg-admissions-draws.json');
      fs.writeFileSync(f, serializar(dados, formato), 'utf8');
      const blob = git(['hash-object', '-w', '--no-filters', f]).trim();
      const env = { GIT_INDEX_FILE: path.join(tmp, 'index') };
      git(['read-tree', base], env);
      git(['update-index', '--cacheinfo', `100644,${blob},${REL}`], env);
      const tree = git(['write-tree'], env).trim();
      const msg = path.join(tmp, 'msg.txt');
      fs.writeFileSync(msg, `${assuntoCommit(mudou)}\n\n${linhasResumo(mudou).map((l) => `- ${l}`).join('\n')}\n\n`
        + 'Horários de saída lidos do GolfBox por scripts/golfbox-draw-manual.js (tarefa do Agendador\n'
        + '«Golf FPG - draw do GolfBox»). Só muda public/data/fpg-admissions-draws.json.\n', 'utf8');
      const commit = git(['commit-tree', tree, '-p', base, '-F', msg]).trim();
      if (ensaio) { log(`   (--ensaio) commit ${commit} feito sobre ${base.slice(0, 10)} e NÃO empurrado:`); linhas(); return mudou; }
      try {
        git(['push', '-q', 'origin', `${commit}:refs/heads/main`]);
      } catch (e) {
        log(`   push recusado (${tentativa}/3): ${String(e.stderr || e.message).trim().split('\n').pop()} — tento outra vez`);
        continue;
      }
      log(`   ✅ publicado no origin/main: ${commit.slice(0, 10)}`);
      linhas();
      return mudou;
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  throw new Error('git push recusado 3 vezes');
}

/* ── GolfBox ───────────────────────────────────────────────────────────── */

/** As respostas do GolfBox pedidas à rede (JSONP do scores.golfbox.dk). */
const fonteDaRede = {
  competition: (id) => gb.getCompetition(id),
  info: (id) => gb.fetchJsonp(`${HOST}/Handlers/InfoHandler/GetInfo/CompetitionId/${id}/language/${LCID}/?callback=x`),
  teeTimes: (id) => gb.fetchJsonp(`${HOST}/Handlers/TeeTimesHandler/GetTeeTimes/CompetitionId/${id}/language/${LCID}/?callback=x`),
  leaderboard: (id, classId) => gb.getLeaderboard(id, classId),
};

/** As respostas do GolfBox gravadas num ficheiro (`--de`): { competitionId, competition, info,
 *  teetimes, leaderboards: { [classId]: … } }. O que lá não estiver falha como falharia o pedido;
 *  um ficheiro ilegível ou de outra competição é erro, nunca «vazio». */
function fonteDoFicheiro(f) {
  let d;
  try { d = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); }
  catch (e) { throw new Error(`--de ilegível (${f}): ${e.message}`); }
  const cd = d && d.competition && d.competition.CompetitionData;
  const id = String((d && d.competitionId) || (cd && cd.Id) || '');
  if (!id) throw new Error(`--de sem competitionId (${f})`);
  const nome = path.basename(f);
  const daProva = (x) => { if (String(x) !== id) throw new Error(`${nome} é da competição ${id}, não da ${x}`); };
  const tem = (o, v) => { if (v == null) throw new Error(`${nome} não tem ${o}`); return v; };
  return {
    competitionId: id,
    competition: async (x) => { daProva(x); return tem('competition', d.competition); },
    info: async (x) => { daProva(x); return tem('info', d.info); },
    teeTimes: async (x) => { daProva(x); return tem('teetimes', d.teetimes); },
    leaderboard: async (x, classId) => { daProva(x); return tem(`o leaderboard da classe ${classId}`, (d.leaderboards || {})[classId]); },
  };
}

/** Resposta que veio com erro (ou sem nada) → Error com a mensagem do GolfBox. */
function respostaOk(r) {
  if (!r || r.IsError) throw new Error(String((r && r.ErrorMessage) || 'sem resposta').trim());
  return r;
}

/** Uma competição do scope → [{ ccode, tcode, draws, fonte }] (só as entradas com classes).
 *  Por volta, os Tee Times ganham ao leaderboard; sem Tee Times, o leaderboard é obrigatório.
 *  `nomesFed`: Map(federado → nome completo na FPG), para casar nomes curtos do GolfBox. */
async function lerCompeticao(comp, dados, log, { fonte = fonteDaRede, nomesFed = null } = {}) {
  const id = String(comp.competitionId);
  const c = await fonte.competition(id);
  if (!c || c.IsError) throw new Error(`o GolfBox respondeu com erro (${String((c && c.ErrorMessage) || 'sem resposta').trim()})`);
  const classes = ((c.CompetitionData && c.CompetitionData.Classes) || [])
    .filter((x) => (x.ClassType || 'PlayerClass') === 'PlayerClass');
  if (!classes.length) throw new Error('o GolfBox não deu classes de jogadores');
  let teesInfo = [];
  try {
    teesInfo = teesDoInfo(await fonte.info(id));
  } catch (e) {
    log(`   ⚠ GetInfo falhou (${e.message}) — tees só pelos metros`);
  }
  let teeTimes = null;
  try {
    teeTimes = respostaOk(await fonte.teeTimes(id));
  } catch (e) {
    log(`   ⚠ GetTeeTimes falhou (${e.message}) — horários só pelo leaderboard`);
  }
  const lbs = new Map();
  for (const cl of classes) {
    let lb;
    try {
      lb = respostaOk(await fonte.leaderboard(id, cl.Id));
    } catch (e) {
      if (!teeTimes) throw new Error(`leaderboard de «${cl.Name}»: ${e.message}`);
      log(`   ⚠ leaderboard de «${cl.Name}» falhou (${e.message}) — fico com os Tee Times`);
      continue;
    }
    const obj = Object.values(lb.Classes || {})[0];
    const entries = Object.values((obj && obj.Leaderboard && obj.Leaderboard.Entries) || {});
    lbs.set(cl.Id, { nome: cl.Name, entries, courses: lb.Courses || {} });
  }
  const out = [];
  for (const en of comp.entradas || []) {
    const re = new RegExp(en.classes, 'i');
    const doGb = classes.filter((cl) => re.test(cl.Name || ''));
    if (!doGb.length) { log(`   ⚠ ${en.ccode}/${en.tcode}: nenhuma classe do GolfBox bate com «${en.classes}»`); continue; }
    const t = ((dados && dados.tournaments) || []).find((x) => String(x.ccode) === String(en.ccode) && String(x.tcode) === String(en.tcode));
    if (!t) throw new Error(`${en.ccode}/${en.tcode} não está no ficheiro`);
    if (!t._manual) throw new Error(`${en.ccode}/${en.tcode} não é uma entrada _manual — este script só escreve nessas`);
    const nomeProva = t.name || `${en.ccode}/${en.tcode}`;
    const inscritos = comNomeDaFederacao((t.admissions && t.admissions.players) || [], nomesFed);
    const cls = doGb.map((cl) => lbs.get(cl.Id)).filter(Boolean);
    const doLb = montarDraws({ nomeProva, classes: cls, inscritos, teesInfo });
    const doTt = teeTimes
      ? montarDrawsDeTeeTimes({ nomeProva, teeTimes, classesRe: re, inscritos, teesInfo })
      : { draws: {}, naoCasados: [] };
    const draws = { ...doLb.draws, ...doTt.draws }; // por volta, os Tee Times ganham
    const naoCasados = [...new Set([...doTt.naoCasados, ...doLb.naoCasados])];
    const nomesCls = doGb.map((x) => x.Name).join(' + ');
    const voltas = Object.entries(draws);
    if (!voltas.length) {
      const n = cls.reduce((a, x) => a + x.entries.length, 0);
      log(`   ${en.ccode}/${en.tcode} (${nomesCls}): ainda sem horários (${n} jogadores no leaderboard${teeTimes ? ', nenhum nos Tee Times' : ''})`);
    } else {
      for (const [v, d] of voltas) {
        log(`   ${en.ccode}/${en.tcode} (${nomesCls}) R${v} ${d.date || ''}: ${d.totalJogadores} jogadores em ${d.groups.length} grupos (${doTt.draws[v] ? 'Tee Times' : 'leaderboard'})`);
      }
      if (naoCasados.length) log(`   ℹ sem par nas inscrições (ficam sem federado): ${naoCasados.join(', ')}`);
    }
    out.push({ ccode: String(en.ccode), tcode: String(en.tcode), draws, fonte: `GolfBox, competição ${id} (${nomesCls})` });
  }
  return out;
}

/* ── main ──────────────────────────────────────────────────────────────── */

async function main() {
  const args = process.argv.slice(2);
  const valores = (n) => args.flatMap((a, i) => (a === n && args[i + 1] ? [args[i + 1]] : []));
  const dry = args.includes('--dry');
  const force = args.includes('--force');
  const ensaio = args.includes('--ensaio');
  const publicar = args.includes('--publicar') || ensaio;
  const files = valores('--file').map((f) => path.resolve(f));
  if (!files.length) files.push(FICHEIRO);
  const scopeFile = valores('--scope')[0] || SCOPE;
  const de = valores('--de')[0];
  const fonte = de ? fonteDoFicheiro(path.resolve(de)) : fonteDaRede;
  const log = (m) => console.log(m);

  let scope;
  try { scope = JSON.parse(fs.readFileSync(scopeFile, 'utf8')); } catch (e) { throw new Error(`scope ilegível (${scopeFile}): ${e.message}`); }
  if (!Array.isArray(scope)) throw new Error(`scope sem lista de competições: ${scopeFile}`);
  if (de) {
    scope = scope.filter((c) => String(c.competitionId) === fonte.competitionId);
    if (!scope.length) throw new Error(`a competição ${fonte.competitionId} do --de não está no scope (${scopeFile})`);
    log(`📄 respostas do GolfBox gravadas em ${path.basename(de)} (sem pedidos à rede)`);
  }

  const hoje = hojeLisboa();
  const { dados } = lerFicheiro(files[0]); // as inscrições de onde saem os federados
  const nomesFed = nomesDaFederacao(); // o nome completo de cada federado, para casar os nomes curtos
  const porEntrada = [];
  let erros = 0;
  for (const comp of scope) {
    console.log(`🏌️  GolfBox ${comp.competitionId} — ${comp.prova || ''}`);
    if (comp.ate && hoje > comp.ate) { log(`   a prova acabou a ${comp.ate} — nada a procurar`); continue; }
    try {
      porEntrada.push(...await lerCompeticao(comp, dados, log, { fonte, nomesFed }));
    } catch (e) {
      erros++;
      console.error(`   ❌ ${e.message}`);
    }
  }

  const comDraw = porEntrada.filter((pe) => Object.keys(pe.draws).length);
  let mudou = 0;
  if (comDraw.length) {
    for (const f of files) {
      const m = aplicarAoFicheiro(f, comDraw, { dry, force, log });
      if (m.length) {
        mudou += m.length;
        log(`   ${dry ? '(--dry) gravaria' : '✅ gravado'} em ${path.relative(RAIZ, f) || f}:`);
        for (const l of linhasResumo(m)) log(`      ${l}`);
      }
      else log(`   ${path.relative(RAIZ, f) || f}: já tinha este draw`);
    }
    if (publicar) mudou += publicarNoOrigin(comDraw, { dry, force, log, ensaio }).length;
  }

  console.log(`🏁 ${mudou ? `${mudou} volta(s) ${dry ? 'por gravar' : 'gravada(s)'}` : 'nada de novo'}${erros ? ` · ${erros} erro(s)` : ''}`);
  if (erros && !mudou) process.exit(1);
  process.exit(mudou ? 0 : 2);
}

if (require.main === module) main().catch((e) => { console.error('FATAL:', e.message); process.exit(1); });
module.exports = {
  tokensDoNome, casarInscrito, nomeDoTee, teesDoInfo, teeDaVolta, teeDosTeeTimes, escalaoDaClasse, hcpGb,
  montarDraws, classeDaEntrada, montarDrawsDeTeeTimes, aplicarDraws, serializar, hojeLisboa, linhasResumo,
  assuntoCommit, fonteDoFicheiro, lerCompeticao, nomesDaFederacao, comNomeDaFederacao,
};
