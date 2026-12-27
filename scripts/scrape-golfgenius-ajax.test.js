// 24/12/2026: o GolfGenius passou a dar 204 vazio aos pedidos de cartão sem o cabeçalho
// AJAX. As rotinas liam isso como «sem cartões» e quatro provas de Verão, sem `year` no
// scope, escapavam à regra das provas acabadas e perderam o par e o cartão do campo.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { ggGet } = require('./scrape-fsga.js');

describe('golfgenius-scope.json', () => {
  it('todas as provas activas têm slug e ano (sem eles nunca se dão por acabadas)', () => {
    const { events } = require('./golfgenius-scope.json');
    expect(events.filter((e) => !e.disabled && !(e.slug && e.year)).map((e) => e.url)).toEqual([]);
  });
});

describe('ggGet — cartões do GolfGenius', () => {
  const comFetch = async (status, fn) => {
    const antes = globalThis.fetch;
    const pedidos = [];
    globalThis.fetch = async (url, o) => {
      pedidos.push({ url, headers: o.headers });
      return { ok: true, status, headers: { get: () => '' }, text: async () => 'ok' };
    };
    try { return await fn(pedidos); } finally { globalThis.fetch = antes; }
  };
  it('as rotas /tournaments2/ vão como pedido AJAX; as páginas não', () => comFetch(200, async (pedidos) => {
    await ggGet('https://www.golfgenius.com/tournaments2/details/1');
    await ggGet('https://www.golfgenius.com/pages/1');
    const h = (t) => pedidos.find((p) => p.url.includes(t)).headers['X-Requested-With'];
    expect(h('/tournaments2/')).toBe('XMLHttpRequest');
    expect(h('/pages/')).toBeUndefined();
  }));
  it('204 vazio é erro, nunca «sem cartões»', () => comFetch(204, async () => {
    await expect(ggGet('https://www.golfgenius.com/tournaments2/details/1')).rejects.toThrow('204');
  }));
});
