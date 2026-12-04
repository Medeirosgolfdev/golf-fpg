#!/usr/bin/env node
/**
 * scripts/golfbox-leitura-chrome.js
 * Ler os resultados de uma competição do GolfBox NO CHROME DA MARIANA, para o
 * `scripts/resultados-ao-vivo.js --golfbox` (Mariana, 04/12/2026: «podes já fazer scrape dos
 * resultados até agora?» — o Morgado — e «faz scrape de novo que já há muitos mais»).
 *
 * Porquê assim: desde 03/12/2026 o scores.golfbox.dk põe o desafio da Cloudflare a tudo o que não
 * é um browser a sério (403). NÃO se contorna: nada de User-Agent falso nem de resolver o desafio.
 * A página do GolfBox aberta no Chrome dela já o passou; o código desta receita corre DENTRO dela
 * (Claude in Chrome, `javascript_tool`) e pede os dados aos Handlers por JSONP, como a própria
 * página. Se aparecer um desafio interactivo, é ela que o faz.
 *
 * O código escreve na página, entre «INICIO>>» e «<<FIM», o formato «compacto-1»: o essencial do
 * GetCompetition, do GetInfo e dos leaderboards (só os buracos jogados; os campos uma vez só, em
 * `coursesComuns`) — para caber numa leitura da página (~37 mil caracteres com 39 jogadores).
 *
 * Receita:
 *   1. No Chrome dela, abrir https://www.golfbox.dk/livescoring/tour/#/competition/<id>/leaderboard
 *   2. node scripts/golfbox-leitura-chrome.js --codigo <competitionId> [<classId>,<classId>…]
 *      → o código para o `javascript_tool` (sem classes, lê todas as da competição). Devolve a hora,
 *        o tamanho e, por classe, quantos acabaram, vão a jogar e estão por sair.
 *   3. `get_page_text` dessa página (max_chars acima do tamanho).
 *   4. node scripts/golfbox-leitura-chrome.js --do-transcript <conversa.jsonl> --saida <ficheiro.json>
 *      → os bytes exactos do ÚLTIMO dump, tirados do transcript da conversa (o texto não se copia à
 *        mão: estragava-se). O transcript é ~/.claude/projects/<pasta>/<id da sessão>.jsonl; o
 *        ficheiro de saída fica fora do repo (scratchpad) — é a leitura, não um dado do site.
 *   5. node scripts/resultados-ao-vivo.js --golfbox <ficheiro.json>
 *
 * Exit: 0 ok · 1 erro.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { writeJsonAtomic } = require('./lib/atomic-write');

const INICIO = 'INICIO>>';
const FIM = '<<FIM';

/**
 * Corre NA PÁGINA do GolfBox, no Chrome dela — nunca no Node: vai como texto (`codigoDaPagina`).
 * Pede competição, info e um leaderboard por classe; apara ao «compacto-1»; escreve-o num <pre>
 * entre INICIO>> e <<FIM; devolve o resumo (ou `{ erro }` se faltar alguma resposta).
 */
async function lerGolfboxNaPagina(id, classesPedidas) {
  const H = 'https://scores.golfbox.dk/Handlers/';
  const jsonp = (url) => new Promise((res) => {
    const cb = '__gb' + Math.random().toString(36).slice(2);
    window[cb] = (d) => res(d);
    const s = document.createElement('script');
    s.src = url.replace('callback=x', 'callback=' + cb) + '&_=' + Date.now();
    s.onerror = () => res(null);
    document.head.appendChild(s);
    setTimeout(() => res(null), 20000);
  });
  const [competition, info] = await Promise.all([
    jsonp(H + 'CompetitionHandler/GetCompetition/CompetitionId/' + id + '/?callback=x'),
    jsonp(H + 'InfoHandler/GetInfo/CompetitionId/' + id + '/language/2057/?callback=x'),
  ]);
  const cds = competition && competition.CompetitionData;
  const cls = (classesPedidas && classesPedidas.length ? classesPedidas
    : ((cds && cds.Classes) || []).filter((c) => (c.ClassType || 'PlayerClass') === 'PlayerClass').map((c) => c.Id)).map(String);
  const lbs = await Promise.all(cls.map((c) => jsonp(H + 'LeaderboardHandler/GetLeaderboard/CompetitionId/' + id + '/ClassId/' + c + '/RoundNumber/0/language/2057/?callback=x')));
  const lidoEm = new Date().toISOString();
  if (!cds || !info || !cls.length || lbs.some((x) => !x)) {
    return JSON.stringify({ erro: true, comp: !!cds, info: !!info, classes: cls, lbs: lbs.map(Boolean) });
  }
  const pick = (o, ks) => (o ? Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) : o);
  const celulas = (r) => Object.entries((r && r.HoleScores) || {})
    .filter(([k, c]) => /^H\d+$/.test(k) && Number.isFinite(c?.Score?.Value) && c.Score.Value > 0);
  const podaRonda = (r) => ({
    ...pick(r, ['Number', 'StartHoleNumber', 'CourseRefID', 'TeeID', 'IsCompleted']),
    HoleScores: Object.fromEntries(celulas(r).map(([k, c]) => [k, { Score: { Value: c.Score.Value } }])),
  });
  const podaEntrada = (e) => ({
    ...pick(e, ['RefID', 'Nationality', 'BirthYear', 'FirstName', 'LastName', 'ClubName', 'HCP']),
    ScoringToPar: pick(e.ScoringToPar, ['ToParText', 'HoleText']),
    Rounds: Object.fromEntries(Object.entries(e.Rounds || {}).filter(([, r]) => celulas(r).length).map(([k, r]) => [k, podaRonda(r)])),
  });
  const podaCampo = (c) => ({
    ...pick(c, ['RefID', 'Name', 'MeasureUnit']),
    Holes: Object.fromEntries(Object.entries(c.Holes || {}).map(([k, h]) => [k, {
      Index: h.Index,
      Tees: Object.fromEntries(Object.entries(h.Tees || {}).map(([t, v]) => [t, pick(v, ['Par', 'Length'])])),
    }])),
  });
  const podaLb = (d) => ({
    ScoringMethod: d.ScoringMethod,
    Courses: Object.fromEntries(Object.entries(d.Courses || {}).map(([k, c]) => [k, podaCampo(c)])),
    Classes: Object.fromEntries(Object.entries(d.Classes || {}).map(([k, c]) => [k, {
      ...pick(c, ['RefId', 'Name']),
      Leaderboard: {
        ...pick(c.Leaderboard, ['IsScoringOpen', 'ActiveRoundNumber']),
        Entries: Object.fromEntries(Object.entries(c.Leaderboard?.Entries || {}).map(([ek, e]) => [ek, podaEntrada(e)])),
      },
    }])),
  });
  const comp = { CompetitionData: { Id: cds.Id, Name: cds.Name, StartDate: cds.StartDate, EndDate: cds.EndDate, Classes: cds.Classes, RoundSetup: cds.RoundSetup } };
  const infoC = {
    Courses: Object.fromEntries(Object.entries(info.Courses || {}).map(([k, c]) => [k, {
      ...pick(c, ['CourseID', 'CourseName', 'TeeName', 'MeasureUnit', 'RatingWomen', 'RatingMen']),
      Holes: pick(c.Holes || {}, ['H-TOTAL', 'HTOTAL']),
    }])),
    Classes: Object.fromEntries(Object.entries(info.Classes || {}).map(([k, c]) => [k, { Id: c.Id, Name: c.Name, Gender: c.Gender, AgeCriteria: c.AgeCriteria, Rounds: c.Rounds }])),
  };
  const lbsP = Object.fromEntries(cls.map((c, i) => [c, podaLb(lbs[i])]));
  const c0 = JSON.stringify(lbsP[cls[0]].Courses);
  const iguais = cls.every((k) => JSON.stringify(lbsP[k].Courses) === c0);
  const lbsC = Object.fromEntries(cls.map((k) => [k, iguais ? { ScoringMethod: lbsP[k].ScoringMethod, Classes: lbsP[k].Classes } : lbsP[k]]));
  const compacto = { formato: 'compacto-1', competitionId: String(id), lidoEm, competition: comp, info: infoC, ...(iguais ? { coursesComuns: JSON.parse(c0) } : {}), leaderboards: lbsC };
  window.__gbC = JSON.stringify(compacto);
  document.body.innerHTML = '';
  const pre = document.createElement('pre');
  pre.textContent = 'INICIO>>' + window.__gbC + '<<FIM';
  document.body.appendChild(pre);
  const porClasse = Object.fromEntries(cls.map((c, i) => {
    const cl = Object.values(lbs[i].Classes || {})[0] || {};
    const h = Object.values((cl.Leaderboard && cl.Leaderboard.Entries) || {}).map((e) => String(e.ScoringToPar?.HoleText || ''));
    return [cl.Name || c, {
      n: h.length,
      acabaram: h.filter((x) => /^f$|^18$/i.test(x)).length,
      aJogar: h.filter((x) => /^\d+$/.test(x) && x !== '18').length,
      porSair: h.filter((x) => /:/.test(x)).length,
    }];
  }));
  return JSON.stringify({ iguais, tamanho: window.__gbC.length, lidoEm, porClasse });
}

/** O código para o `javascript_tool` (avaliado com `await` no topo, devolve o resumo). */
function codigoDaPagina(competitionId, classIds = []) {
  const id = String(competitionId == null ? '' : competitionId).trim();
  if (!/^\d+$/.test(id)) throw new Error(`competitionId inválido: «${competitionId}»`);
  const cls = (classIds || []).map((c) => String(c).trim()).filter(Boolean);
  const mau = cls.find((c) => !/^\d+$/.test(c));
  if (mau) throw new Error(`classId inválido: «${mau}»`);
  return `await (${lerGolfboxNaPagina.toString()})(${JSON.stringify(id)}, ${JSON.stringify(cls)})`;
}

/** Os textos das respostas das ferramentas (tool_result) de uma linha do transcript. */
function textosDasRespostas(linha) {
  const out = [];
  const conteudo = linha && linha.message && Array.isArray(linha.message.content) ? linha.message.content : [];
  const juntar = (x) => {
    if (typeof x === 'string') out.push(x);
    else if (Array.isArray(x)) x.forEach(juntar);
    else if (x && typeof x === 'object') { if (typeof x.text === 'string') out.push(x.text); else if (x.content) juntar(x.content); }
  };
  for (const b of conteudo) if (b && b.type === 'tool_result') juntar(b.content);
  return out;
}

/** O ÚLTIMO dump «compacto-1» que uma leitura da página devolveu, no transcript da conversa
 *  (JSONL): `{ bruto, dados }` ou null. Só conta o que veio nas respostas das ferramentas —
 *  nunca o código escrito na conversa. */
function dumpDoTranscript(texto) {
  const linhas = String(texto || '').split('\n');
  for (let i = linhas.length - 1; i >= 0; i--) {
    const l = linhas[i];
    if (!l.includes(INICIO) || !l.includes('compacto-1')) continue;
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    for (const s of textosDasRespostas(o).reverse()) {
      for (let k = s.lastIndexOf(INICIO); k >= 0; k = k > 0 ? s.lastIndexOf(INICIO, k - 1) : -1) {
        const fim = s.indexOf(FIM, k);
        if (fim < 0) continue;
        const bruto = s.slice(k + INICIO.length, fim);
        let dados;
        try { dados = JSON.parse(bruto); } catch { continue; }
        if (dados && dados.formato === 'compacto-1') return { bruto, dados };
      }
    }
  }
  return null;
}

/** «U14 Boys: 10 jogadores» de cada classe do dump. */
function resumoDoDump(d) {
  const out = [];
  for (const [cid, lb] of Object.entries((d && d.leaderboards) || {})) {
    for (const c of Object.values(lb.Classes || {})) {
      out.push(`${cid} ${c.Name}: ${Object.keys((c.Leaderboard && c.Leaderboard.Entries) || {}).length} jogadores`);
    }
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const valor = (n) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : null; };
  if (args.includes('--codigo')) {
    const id = valor('--codigo');
    const resto = args[args.indexOf('--codigo') + 2];
    const cls = resto && !resto.startsWith('--') ? resto.split(',') : [];
    process.stdout.write(codigoDaPagina(id, cls) + '\n');
    return;
  }
  const tr = valor('--do-transcript');
  const saida = valor('--saida');
  if (!tr || !saida) {
    throw new Error('uso: --codigo <competitionId> [classIds] · --do-transcript <conversa.jsonl> --saida <ficheiro.json>');
  }
  let texto;
  try { texto = fs.readFileSync(tr, 'utf8'); } catch (e) { throw new Error(`transcript ilegível (${tr}): ${e.message}`); }
  const r = dumpDoTranscript(texto);
  if (!r) throw new Error(`nenhum dump «compacto-1» nas respostas do transcript (${tr})`);
  writeJsonAtomic(path.resolve(saida), r.dados, { spaces: 0 });
  console.log(`✅ ${r.dados.competitionId} lido a ${r.dados.lidoEm} (${r.bruto.length} caracteres) → ${saida}`);
  for (const l of resumoDoDump(r.dados)) console.log(`   ${l}`);
}

if (require.main === module) {
  try { main(); } catch (e) { console.error('FATAL:', e.message); process.exit(1); }
}
module.exports = { lerGolfboxNaPagina, codigoDaPagina, textosDasRespostas, dumpDoTranscript, resumoDoDump, INICIO, FIM };
