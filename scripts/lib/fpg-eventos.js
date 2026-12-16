'use strict';

/**
 * fpg-eventos.js — ler uma página de evento de competicoes.fpg.pt (12/12/2026).
 *
 * Cada prova da FPG tem uma página no calendário (WordPress + «The Events Calendar»)
 * com os Termos da Competição e, na secção «Inscrições», um link por quadro/escalão:
 *   https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=000&tourn=10954&ack=XH256YF450
 * É daí que se tira a ligação tcode → página do evento (Mariana, 12/12/2026: o link do
 * 1.º Torneio do Circuito Portugal Golf tinha de aparecer na página do torneio).
 *
 * ⚠ Os `href` vêm com `&amp;` (HTML): descodificar antes de ler os parâmetros —
 * a expressão antiga do `fpg-calendario.js` só aceitava `&` e não apanhava nada.
 *
 * Usado por scripts/build-fpg-eventos.js (índice public/data/fpg-eventos.json),
 * scripts/fpg-calendario.js (diagnóstico na consola) e, pelo índice, pelo
 * scrape-fpg-admissions-draws-node.js (Fonte 5: torneios Drive futuros).
 */

const decodificar = (s) => String(s || '')
  .replace(/&amp;/gi, '&').replace(/&#0?38;/g, '&').replace(/&#8211;/g, '–').replace(/&#8217;/g, '’')
  .replace(/&nbsp;/gi, ' ').replace(/&quot;/gi, '"');
const texto = (s) => decodificar(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Todos os links do scoring da FPG (linkpage.aspx) de um HTML, com os parâmetros lidos.
 *  → [{ page, club, tourn, ack, round, rotulo }] (rotulo = texto do link, sem o «:» final). */
function linksDoScoring(html) {
  const out = [];
  const re = /<a\b[^>]*href=["']([^"']*linkpage\.aspx\?[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(String(html || ''))) !== null) {
    let url;
    try { url = new URL(decodificar(m[1])); } catch { continue; }
    const p = (k) => url.searchParams.get(k) || null;
    out.push({
      page: (p('page') || '').toLowerCase() || null,
      club: p('club'), tourn: p('tourn'), ack: p('ack'), round: p('round'),
      rotulo: texto(m[2]).replace(/\s*:\s*$/, '') || null,
    });
  }
  return out;
}

/** Os torneios (ccode, tcode) de uma página de evento, um por quadro, com o ack de cada página.
 *  → [{ ccode, tcode, rotulo, ackInscricoes, ackDraw, ackClassif }] pela ordem da página. */
function torneiosDoEvento(html) {
  const mapa = new Map();
  for (const l of linksDoScoring(html)) {
    if (!l.club || !/^\d+$/.test(l.tourn || '')) continue;
    const ccode = String(l.club).padStart(3, '0');
    const k = `${ccode}-${l.tourn}`;
    if (!mapa.has(k)) mapa.set(k, { ccode, tcode: l.tourn, rotulo: null, ackInscricoes: null, ackDraw: null, ackClassif: null });
    const t = mapa.get(k);
    if (l.page === 'admissions') { t.ackInscricoes = l.ack; if (l.rotulo) t.rotulo = l.rotulo; }
    else if (l.page === 'draw') t.ackDraw = l.ack;
    else if (l.page === 'classif') t.ackClassif = l.ack;
    if (!t.rotulo && l.rotulo) t.rotulo = l.rotulo;
  }
  return [...mapa.values()];
}

/** O PDF dos «Termos da Competição» (o 1.º link a seguir ao título dessa secção), ou null. */
function termosDoEvento(html) {
  const h = String(html || '');
  const i = h.search(/>\s*Termos da Competi[çc][ãa]o\s*</i);
  if (i < 0) return null;
  const resto = h.slice(i, i + 3000);
  const fim = resto.search(/<h[1-3]\b/i);
  const bloco = fim > 0 ? resto.slice(0, fim) : resto;
  const m = bloco.match(/href=["']([^"']+)["']/i);
  return m ? decodificar(m[1]) : null;
}

/** Torneios FUTUROS de uma série a partir do índice `fpg-eventos.json` (16/12/2026).
 *  O calendário da FPG tem as provas meses antes de a TournamentsLST as devolver, com a
 *  data certa e um link de inscrições por quadro (Mariana: «não tem ainda os torneios
 *  drive de 2027 porquê?» — a sonda de tcodes só apanhou 3 quadros, sem data, e a
 *  /FPG/drive não os punha em ano nenhum). Daqui sai, por quadro, uma entrada de scope
 *  com a data do evento, o nome «título – quadro» (é ele que diz a série e a região na
 *  página) e o ack do link.
 *  - Só eventos cujo título bate uma das `expressoes` e que acabam em `desde` ou depois.
 *  - A FPG às vezes repete um tcode noutro evento (988/10326: «Sub 10» sem ack no 2.º Sul
 *    e Sub 18 do 3.º): fica o link COM ack; se os dois tiverem, nenhum (não se adivinha).
 *  → [{ ccode, tcode, date, name, ack, expectedYear, _src: "fpg-eventos" }] */
function torneiosFuturosDoIndice(indice, expressoes, desde) {
  const porChave = new Map();   // ccode/tcode → [candidatos]
  for (const ev of (indice && indice.eventos) || []) {
    const titulo = String(ev.titulo || '').trim();
    if (!titulo || !expressoes.some(rx => rx.test(titulo))) continue;
    const ini = ev.inicio || null;
    const fim = ev.fim || ini;
    if (!ini || (desde && fim < desde)) continue;
    for (const t of ev.torneios || []) {
      const ccode = String(t.ccode || '').padStart(3, '0');
      const tcode = String(t.tcode || '');
      if (!/^\d{3}$/.test(ccode) || !/^\d+$/.test(tcode)) continue;
      const k = `${ccode}/${tcode}`;
      if (!porChave.has(k)) porChave.set(k, []);
      porChave.get(k).push({
        ccode, tcode, date: ini,
        name: t.rotulo ? `${titulo} - ${String(t.rotulo).replace(/^Inscri[çc][õo]es\s*/i, '')}` : titulo,
        ack: t.ackInscricoes || null,
        expectedYear: Number(ini.slice(0, 4)),
        _src: 'fpg-eventos',
      });
    }
  }
  const out = [];
  for (const cands of porChave.values()) {
    const distintos = new Set(cands.map(c => `${c.date}|${c.name}`));
    if (distintos.size === 1) { out.push(cands[0]); continue; }
    const comAck = cands.filter(c => c.ack);
    if (comAck.length === 1) out.push(comAck[0]);
  }
  for (const t of out) if (!t.ack) delete t.ack;
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.ccode.localeCompare(b.ccode) || a.tcode.localeCompare(b.tcode));
}

module.exports = { linksDoScoring, torneiosDoEvento, termosDoEvento, torneiosFuturosDoIndice };
