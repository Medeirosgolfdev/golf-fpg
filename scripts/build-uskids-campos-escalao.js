'use strict';

/**
 * build-uskids-campos-escalao.js — o CAMPO de cada escalão nos torneios da /uskids
 * (18/12/2026, ela: «dentro de cada idade há um campo, e todas as abas dessa idade
 * devem se referir ao mesmo campo»). A /uskids escolhia o campo pelo nome da prova
 * (o European 2027 traz cinco campos → o 1.º conhecido, Craigielaw), enquanto os
 * Scorecards anteriores do Boys 13 eram do Royal Musselburgh. O Kids 2 já o tirava
 * do histórico (resolveCourseTee: byEscalao → sede → edição anterior), mas o
 * histórico tem 18 MB só de torneios. Isto guarda o bocado que a /uskids precisa:
 * os torneios do uskids-field.json e as edições anteriores de cada um (mesma
 * família), com nome, data, buracos e { campo, par, jardas } por escalão.
 *
 * Saída: public/data/uskids-campos-escalao.json (gerado no prebuild, gitignored).
 */
const fs = require('fs');
const path = require('path');
const { writeJsonGuarded } = require('./lib/shrink-guard');

const DATA = path.join(__dirname, '..', 'public', 'data');
/** O mesmo `normNome` da consola dos membros (e de lib/uskids-geracao.js). */
const normNome = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const familia = (n) => String(n || '').replace(/\s+\d{4}\s*$/, '').trim();

const arr = (a) => (Array.isArray(a) && a.length && a.every((v) => Number(v) > 0) ? a.map(Number) : null);

/**
 * @param slim    uskids-member-history-slim.json (só rapazes das gerações seguidas)
 * @param field   uskids-field.json (a lista da /uskids)
 * @param results uskids-results.json (opcional) — campo, par e jardas da 1.ª volta de
 *                CADA escalão, raparigas incluídas: é a fonte dos Scorecards anteriores.
 *                Preenche os escalões que o histórico não tem; o histórico não é substituído.
 */
function construir(slim, field, results = null) {
  const familias = new Set((field.torneios || []).map((t) => familia(t.name)).filter(Boolean));
  const torneios = {};
  for (const [tc, m] of Object.entries(slim.torneios || {})) {
    if (!familias.has(familia(m?.name))) continue;
    const byEscalao = {};
    for (const [esc, e] of Object.entries(m.byEscalao || {})) {
      if (e?.course || (e?.par && e?.yards)) byEscalao[esc] = { course: e.course, par: e.par, yards: e.yards };
    }
    torneios[tc] = { name: m.name, startDate: m.startDate, holesPerRound: m.holesPerRound, par: null, byEscalao };
  }
  for (const t of results?.resultados || []) {
    if (!familias.has(familia(t.name))) continue;
    for (const e of t.escaloes || []) {
      const r = (e.rondas || [])[0];
      const course = String(r?.campo || '').trim();
      const par = arr(r?.par), yards = arr(r?.yards);
      if (!e.nome || !course || !par || !yards || par.length !== yards.length) continue;
      const tm = (torneios[t.t] ??= {
        name: t.name, startDate: t.date_inicio, holesPerRound: par.length <= 9 ? 9 : 18, par: null, byEscalao: {},
      });
      const antes = tm.byEscalao[e.nome];
      if (antes?.course) continue;
      tm.byEscalao[e.nome] = antes?.par && antes?.yards ? { ...antes, course } : { course, par, yards };
    }
  }
  return { torneios, jogadores: {} };
}

module.exports = { construir };

if (require.main === module) {
  const ler = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
  const out = construir(ler('uskids-member-history-slim.json'), ler('uskids-field.json'), ler('uskids-results.json'));
  writeJsonGuarded(path.join(DATA, 'uskids-campos-escalao.json'), out,
    { spaces: 0, count: (d) => Object.keys(d.torneios).length, failOnRefuse: true });

  // Os números de membro de quem já tem a carreira guardada (19/12/2026): a consola dos
  // membros (uskids-consola-membros-manuel.js) salta-os e só pede as fichas dos novos —
  // ela: repetir os 71 do dia anterior não serve para nada.
  const { loadCache } = require('./fetch-uskids-member-history');
  const jogs = loadCache().jogadores || {};
  const ids = Object.keys(jogs).sort();
  // Os nomes também: um escalão em que já temos toda a gente nem se liga (poupa pedidos).
  const nomes = [...new Set(Object.values(jogs).map((j) => normNome(j?.name)).filter(Boolean))].sort();
  writeJsonGuarded(path.join(DATA, 'uskids-membros-conhecidos.json'), { gerado_em: new Date().toISOString(), ids, nomes },
    { spaces: 0, count: (d) => d.ids.length, failOnRefuse: true });
  console.log(`[uskids-membros-conhecidos] ${ids.length} números de membro`);
  const n = Object.keys(out.torneios).length;
  console.log(`[uskids-campos-escalao] ${n} torneios · ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
}
