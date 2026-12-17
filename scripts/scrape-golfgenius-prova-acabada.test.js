// Provas acabadas não se voltam a descarregar no cron (17/12/2026: o re-scrape do Evian JC 2026
// trouxe os HCP a null — depois da prova o GolfGenius só tira informação).
import { describe, it, expect, afterAll } from 'vitest';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
const require = createRequire(import.meta.url);
const { provaJaAcabada } = require('./scrape-golfgenius-node.js');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gg-acabada-'));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
function ficheiro(nome, dados) {
  const f = path.join(dir, nome);
  fs.writeFileSync(f, JSON.stringify(dados));
  return f;
}
const comVoltas = { divisions: [{ players: [{ name: 'A', rounds: [{ date: 'x', scores: [4] }] }] }] };

describe('provaJaAcabada', () => {
  it('acabou há mais de 7 dias e tem classificação → não se descarrega', () => {
    const f = ficheiro('a.json', { ...comVoltas, startDate: '2026-09-22', endDate: '2026-09-24' });
    expect(provaJaAcabada(f, '2026-12-17')).toBe(true);
  });
  it('acabou há 7 dias ou menos → ainda se descarrega (correcções, cartões atrasados)', () => {
    const f = ficheiro('b.json', { ...comVoltas, endDate: '2026-12-10' });
    expect(provaJaAcabada(f, '2026-12-17')).toBe(false);
    expect(provaJaAcabada(f, '2026-12-18')).toBe(true);
  });
  it('sem classificação (só inscritos/draw), sem data, ilegível ou em falta → descarrega-se', () => {
    expect(provaJaAcabada(ficheiro('c.json', { endDate: '2026-01-01', divisions: [{ players: [{ name: 'A', rounds: [] }] }] }), '2026-12-17')).toBe(false);
    expect(provaJaAcabada(ficheiro('d.json', { ...comVoltas }), '2026-12-17')).toBe(false);
    const ilegivel = path.join(dir, 'e.json');
    fs.writeFileSync(ilegivel, '{');
    expect(provaJaAcabada(ilegivel, '2026-12-17')).toBe(false);
    expect(provaJaAcabada(path.join(dir, 'nao-existe.json'), '2026-12-17')).toBe(false);
    expect(provaJaAcabada(null, '2026-12-17')).toBe(false);
  });
});
