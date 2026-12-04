// A receita da leitura do GolfBox no Chrome dela (04/12/2026, Morgado): o código que corre na
// página (só números entram nele) e o dump tirado do transcript da conversa — o ÚLTIMO, e só o que
// as ferramentas devolveram (nunca o que se escreveu na conversa).
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { codigoDaPagina, dumpDoTranscript, textosDasRespostas, resumoDoDump, INICIO, FIM } = require('./golfbox-leitura-chrome.js');

const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

const dump = (lidoEm) => ({
  formato: 'compacto-1', competitionId: '5897611', lidoEm,
  leaderboards: { 5322484: { Classes: { C5322484: { Name: 'U14 Boys', Leaderboard: { Entries: { E1: {}, E2: {} } } } } } },
});
const naPagina = (d) => `Title: GolfBox Tournament\n---\n${INICIO}${JSON.stringify(d)}${FIM}`;
/** Uma linha do transcript com a resposta de uma ferramenta (o `get_page_text`). */
const resposta = (texto) => JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: [{ type: 'text', text: texto }] }] } });
/** Uma linha do transcript com o que o modelo escreveu (ex.: um ficheiro de testes). */
const escrito = (texto) => JSON.stringify({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', name: 'Write', input: { content: texto } }] } });

describe('codigoDaPagina — o código para o javascript_tool', () => {
  it('leva a competição e as classes pedidas, e compila com o await no topo', () => {
    const c = codigoDaPagina('5897611', ['5322451', '5322484']);
    expect(c.startsWith('await (async function lerGolfboxNaPagina(')).toBe(true);
    expect(c.endsWith('("5897611", ["5322451","5322484"])')).toBe(true);
    expect(() => new AsyncFunction(c)).not.toThrow();
    // Sem classes, a página lê todas as da competição.
    expect(codigoDaPagina(5897611).endsWith('("5897611", [])')).toBe(true);
  });

  it('só números entram no código', () => {
    expect(() => codigoDaPagina('5897611"); alert(1); ("')).toThrow(/competitionId inválido/);
    expect(() => codigoDaPagina('')).toThrow(/competitionId inválido/);
    expect(() => codigoDaPagina('5897611', ['53224x'])).toThrow(/classId inválido/);
  });
});

describe('dumpDoTranscript — os bytes exactos da leitura', () => {
  it('o ÚLTIMO dump das respostas, tal como veio', () => {
    const a = dump('2026-12-04T13:11:03.860Z');
    const b = dump('2026-12-04T13:22:17.936Z');
    const r = dumpDoTranscript([resposta(naPagina(a)), resposta('outra coisa'), resposta(naPagina(b))].join('\n'));
    expect(r.dados.lidoEm).toBe('2026-12-04T13:22:17.936Z');
    expect(r.bruto).toBe(JSON.stringify(b));
  });

  it('o que se ESCREVEU na conversa não conta, só o que a página devolveu', () => {
    const a = dump('2026-12-04T13:11:03.860Z');
    const t = [resposta(naPagina(a)), escrito(naPagina(dump('2099-01-01T00:00:00.000Z')))].join('\n');
    expect(dumpDoTranscript(t).dados.lidoEm).toBe('2026-12-04T13:11:03.860Z');
  });

  it('marcadores sem JSON (o próprio código) ou de outro formato saltam-se; sem dump → null', () => {
    const codigo = `pre.textContent = '${INICIO}' + window.__gbC + '${FIM}' // compacto-1`;
    const outro = `${INICIO}${JSON.stringify({ formato: 'outro', competitionId: '1' })}${FIM} compacto-1`;
    const a = dump('2026-12-04T13:11:03.860Z');
    expect(dumpDoTranscript([resposta(naPagina(a)), resposta(codigo), resposta(outro)].join('\n')).dados.lidoEm)
      .toBe('2026-12-04T13:11:03.860Z');
    expect(dumpDoTranscript([resposta(codigo), `não é JSON compacto-1 ${INICIO}`].join('\n'))).toBeNull();
    expect(dumpDoTranscript('')).toBeNull();
  });
});

describe('textosDasRespostas e resumoDoDump', () => {
  it('o texto das respostas das ferramentas (em lista ou directo), nada do modelo', () => {
    const linha = { message: { content: [
      { type: 'tool_result', content: 'directo' },
      { type: 'tool_result', content: [{ type: 'text', text: 'em lista' }] },
      { type: 'text', text: 'do modelo' },
    ] } };
    expect(textosDasRespostas(linha)).toEqual(['directo', 'em lista']);
    expect(textosDasRespostas({})).toEqual([]);
  });

  it('uma linha por classe', () => {
    expect(resumoDoDump(dump('x'))).toEqual(['5322484 U14 Boys: 2 jogadores']);
    expect(resumoDoDump(null)).toEqual([]);
  });
});
