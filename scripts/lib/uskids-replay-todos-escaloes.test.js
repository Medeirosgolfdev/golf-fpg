/**
 * `todos_escaloes` (15/12/2026, Mariana, sobre o European Championship 2027: «quero ter os inscritos
 * de todos os escalões»): um ficheiro da consola com `todos_escaloes: [t]`
 * (scripts/uskids-consola-inscritos-torneio.js) faz o `fetch-uskids-field.js --replay` guardar os
 * nomes de TODOS os escalões desse torneio — não só os Boys 9–13 — e marca o torneio no
 * uskids-field.json (`todos_escaloes: true`). Num ficheiro seguinte sem a marca, a marca fica.
 * Corre numa pasta temporária (USKIDS_DATA_DIR), nunca em public/data.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = path.join(__dirname, '..', 'fetch-uskids-field.js');
let dir;

const T = 999002;
const futuro = (() => { const d = new Date(Date.now() + 40 * 86400000); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`; })();
const tn = { name: 'Teste Championship', start_date: futuro, end_date: futuro, rounds: 3, courses: 'Campo', fee_18: '1', tour: 'International Championships Tour', type: 8 };
const p = (first, last) => ({ first, last, country: 'gb', place: 'Edimburgo', status: 1 });
const meta = {
  tournament: tn,
  age_groups: { 1: { name: 'Boys 12', gender: 'Boys', holes_per_round: 18 }, 2: { name: 'Girls 9', gender: 'Girls', holes_per_round: 9 }, 3: { name: 'Boys 15-18', gender: 'Boys', holes_per_round: 18 } },
  flights: { 11: { age_group: 1, registered: 1, active: 1, max_entry: 60 }, 22: { age_group: 2, registered: 2, active: 2, max_entry: 33 }, 33: { age_group: 3, registered: 1, active: 1, max_entry: 36 } },
};
const correr = (ficheiro) => spawnSync(process.execPath, [SCRIPT, '--replay', path.join(dir, ficheiro)], {
  env: { ...process.env, USKIDS_DATA_DIR: dir, USKIDS_DELAY_FETCH_MS: '0', USKIDS_DELAY_MS: '0', USKIDS_API_BASE: 'http://127.0.0.1:9/nunca' },
  encoding: 'utf8', timeout: 60000,
});
const lerTorneio = () => JSON.parse(fs.readFileSync(path.join(dir, 'uskids-field.json'), 'utf8')).torneios.find(x => x.t === T);

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uskids-todos-esc-'));
  const torneio = { t: T, name: tn.name, date_inicio: futuro, date_fim: futuro, rondas: 3, campo: 'Campo', fee_18: '1', tour: tn.tour, type: 8 };
  fs.writeFileSync(path.join(dir, 'uskids-discovery-cache.json'), JSON.stringify({ torneios: [torneio] }));
  // Antes: só contagens fora dos Boys 9–13 (o que a consola grande traz).
  fs.writeFileSync(path.join(dir, 'uskids-field.json'), JSON.stringify({
    gerado_em: '2026-12-15T03:00:00.000Z', rate_limit_hits: 0,
    torneios: [{ ...torneio, total_inscritos: 3, total_maximo: 129, ultima_atualizacao: '2026-12-15T03:00:00.000Z', escaloes: [
      { age_group: 1, nome: 'Boys 12', genero: 'Boys', holes: 18, flight_id: 11, inscritos: 1, maximo: 60, vagas: 59, pct_cheio: 2,
        jogadores: [{ nome: 'Rapaz Doze', pais: 'GB', cidade: 'Edimburgo', pid: 501, firstSeen: '2026-12-15T03:00:00.000Z' }], paises: [{ pais: 'GB', n: 1 }] },
      { age_group: 2, nome: 'Girls 9', genero: 'Girls', holes: 9, flight_id: 22, inscritos: 2, maximo: 33, vagas: 31, pct_cheio: 6, jogadores: null, paises: null },
      { age_group: 3, nome: 'Boys 15-18', genero: 'Boys', holes: 18, flight_id: 33, inscritos: 1, maximo: 36, vagas: 35, pct_cheio: 3, jogadores: null, paises: null },
    ] }],
  }));
  fs.writeFileSync(path.join(dir, 'todos.json'), JSON.stringify({
    gerado_em: '2026-12-15T12:00:00.000Z', pedidos: 4, recusa: null,
    torneios: [{ t: T, modo: 'completo' }], todos_escaloes: [T],
    respostas: {
      [`GetMeta:${T}`]: meta,
      'GetPlayerTeeTimes:11': { flight_players: { 501: p('Rapaz', 'Doze') } },
      'GetPlayerTeeTimes:22': { flight_players: { 601: p('Menina', 'Um'), 602: p('Menina', 'Dois') } },
      'GetPlayerTeeTimes:33': { flight_players: { 701: p('Rapaz', 'Velho') } },
    },
  }));
  // A consola grande, mais tarde, sem a marca e só com o GetMeta (nada mudou): os nomes e a marca ficam.
  fs.writeFileSync(path.join(dir, 'grande.json'), JSON.stringify({
    gerado_em: '2026-12-16T03:00:00.000Z', pedidos: 1, recusa: null,
    torneios: [{ t: T, modo: 'contagens' }], respostas: { [`GetMeta:${T}`]: meta },
  }));
});

afterAll(() => { fs.rmSync(dir, { recursive: true, force: true }); });

describe('fetch-uskids-field --replay com todos_escaloes', { timeout: 30000 }, () => {
  it('guarda os nomes de todos os escalões e marca o torneio', () => {
    const r = correr('todos.json');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const t = lerTorneio();
    expect(t.todos_escaloes).toBe(true);
    expect(t.escaloes.find(e => e.nome === 'Girls 9').jogadores.map(j => j.nome)).toEqual(['Menina Dois', 'Menina Um']);
    expect(t.escaloes.find(e => e.nome === 'Boys 15-18').jogadores.map(j => j.nome)).toEqual(['Rapaz Velho']);
    expect(t.escaloes.find(e => e.nome === 'Boys 12').jogadores.map(j => j.nome)).toEqual(['Rapaz Doze']);
  }, 60000);

  it('um ficheiro seguinte sem a marca mantém a marca e os nomes', () => {
    const r = correr('grande.json');
    expect(r.status, r.stdout + r.stderr).toBe(0);
    const t = lerTorneio();
    expect(t.todos_escaloes).toBe(true);
    expect(t.escaloes.find(e => e.nome === 'Girls 9').jogadores.map(j => j.nome)).toEqual(['Menina Dois', 'Menina Um']);
    expect(t.escaloes.find(e => e.nome === 'Boys 15-18').jogadores.map(j => j.nome)).toEqual(['Rapaz Velho']);
  }, 60000);
});
