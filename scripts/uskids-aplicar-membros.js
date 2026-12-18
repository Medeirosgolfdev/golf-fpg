'use strict';

/**
 * uskids-aplicar-membros.js — aplica um ficheiro `membros-uskids-*.json` da consola
 * (scripts/uskids-consola-membros-manuel.js) ao histórico USKids:
 * data-archive/uskids-member-history-NNN.json (número de membro → nome, país, carreira oficial).
 * Depois: node scripts/build-member-history-slim.js && node scripts/aggregator/index.js
 *
 * O nome vem da ligação pela ordem feita na consola; um nome que o histórico já tinha não se troca.
 * A carreira junta-se com mergeTournamentMaps (vence a entrada mais rica, nada se apaga).
 *
 * Uso: node scripts/uskids-aplicar-membros.js <ficheiro> [--simular]
 */
const fs = require('fs');
const { loadCache, writeSharded } = require('./fetch-uskids-member-history');
const { mergeTournamentMaps } = require('./lib/uskids-merge-guard');
const { torneiosDoHistorico } = require('./lib/uskids-membro');

const dataUs = (s) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s || '');
  return m ? `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}` : String(s || '');
};

function aplicar(cache, ficheiro) {
  const res = { novos: [], actualizados: [], semHistorico: [] };
  for (const [mid, m] of Object.entries(ficheiro.membros || {})) {
    const novos = torneiosDoHistorico(m.historico);
    if (!Object.keys(novos).length) { res.semHistorico.push(m.name); continue; }
    const antes = cache.jogadores[mid] || null;
    const torneios = mergeTournamentMaps(antes?.torneios || {}, novos);
    const ultimo = Object.values(torneios).sort((a, b) => dataUs(b.startDate).localeCompare(dataUs(a.startDate)))[0];
    cache.jogadores[mid] = {
      memberId: mid,
      name: antes?.name && antes.name !== '?' ? antes.name : m.name,
      country: antes?.country || m.country || '',
      place: antes?.place || m.place || '',
      ageGroup: ultimo?.ageGroup || antes?.ageGroup || '',
      totalTorneios: Object.keys(torneios).length,
      torneios,
    };
    for (const [tid, t] of Object.entries(novos)) {
      if (!cache.torneios[tid]?.name) cache.torneios[tid] = { ...(cache.torneios[tid] || {}), name: t.name };
    }
    (antes ? res.actualizados : res.novos).push(`${cache.jogadores[mid].name} (${Object.keys(torneios).length})`);
  }
  return res;
}

module.exports = { aplicar };

if (require.main === module) {
  const arq = process.argv[2];
  const simular = process.argv.includes('--simular');
  if (!arq) { console.error('Uso: node scripts/uskids-aplicar-membros.js <ficheiro> [--simular]'); process.exit(1); }
  const ficheiro = JSON.parse(fs.readFileSync(arq, 'utf8'));
  if (ficheiro.tipo !== 'uskids-membros') { console.error(`❌ ${arq} não é um ficheiro de membros da consola`); process.exit(1); }
  for (const t of ficheiro.torneios || []) console.log(`${t.motivo ? '⚠️' : '✅'} ${t.nome} ${t.escalao}: ${t.motivo || `${t.ligados}/${t.numeros} ligados`}`);
  const cache = loadCache();
  const n0 = Object.keys(cache.jogadores).length;
  const res = aplicar(cache, ficheiro);
  console.log(`🆕 ${res.novos.length} novos: ${res.novos.join(', ')}`);
  console.log(`🔄 ${res.actualizados.length} actualizados`);
  if (res.semHistorico.length) console.log(`∅ sem histórico: ${res.semHistorico.join(', ')}`);
  if (Object.keys(cache.jogadores).length < n0) { console.error('❌ o histórico encolheu — não gravo'); process.exit(1); }
  if (simular) { console.log('(simulação — nada gravado)'); process.exit(0); }
  if (!res.novos.length && !res.actualizados.length) process.exit(2);
  cache.gerado_em = new Date().toISOString();
  const w = writeSharded(cache);
  console.log(`💾 ${w.length} chunks gravados (${Object.keys(cache.jogadores).length} jogadores)`);
}
