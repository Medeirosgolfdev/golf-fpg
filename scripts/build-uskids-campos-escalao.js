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
const familia = (n) => String(n || '').replace(/\s+\d{4}\s*$/, '').trim();

function construir(slim, field) {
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
  return { torneios, jogadores: {} };
}

module.exports = { construir };

if (require.main === module) {
  const ler = (f) => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));
  const out = construir(ler('uskids-member-history-slim.json'), ler('uskids-field.json'));
  writeJsonGuarded(path.join(DATA, 'uskids-campos-escalao.json'), out,
    { spaces: 0, count: (d) => Object.keys(d.torneios).length, failOnRefuse: true });
  const n = Object.keys(out.torneios).length;
  console.log(`[uskids-campos-escalao] ${n} torneios · ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
}
