// Draw do GolfBox → provas `_manual` do fpg-admissions-draws.json (Morgado, 02/12/2026):
// federado só das inscrições da mesma prova, tee pelo nome do GolfBox, voltas sem hora fora,
// nada de perdas grandes sem --force e o ficheiro regravado no mesmo formato.
// 03/12/2026: antes da prova o draw só está nos Tee Times (os leaderboards vêm vazios), e as
// respostas podem vir de um ficheiro (--de) quando a Cloudflare não deixa o Node passar.
import { describe, it, expect, afterAll } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  casarInscrito, nomeDoTee, teeDaVolta, teeDosTeeTimes, escalaoDaClasse, hcpGb, montarDraws,
  montarDrawsDeTeeTimes, aplicarDraws, serializar, linhasResumo, assuntoCommit, fonteDoFicheiro,
  lerCompeticao, nomesDaFederacao, comNomeDaFederacao,
} = require('./golfbox-draw-manual.js');

const inscritos = [
  { nome: 'Xu Chen Nicolas', fed: null, clube: null, hcp: 0.4, country: 'Spain', status: 'confirmed' },
  { nome: 'Mario Moura', fed: '53939', clube: 'Quinta do Peru', hcp: 23, country: 'Portugal', status: 'confirmed' },
  { nome: 'Maximilian O’Callaghan', fed: '48623', clube: 'Vilamoura, C. G', hcp: 13.7, country: 'Ireland', status: 'confirmed' },
  { nome: 'João Alves', fed: '39701', clube: 'Vilamoura, C. G', hcp: -3, country: 'Portugal', status: 'confirmed' },
  { nome: 'João Alves', fed: '11111', clube: 'Outro', hcp: 20, country: 'Portugal', status: 'desistente' },
  { nome: 'Rodrigo Santos', fed: '37152', clube: 'Vilamoura, C. G', hcp: -1.7, status: 'confirmed' },
  { nome: 'Rodrigo Santos Silva', fed: '99999', clube: 'X', hcp: 30, status: 'confirmed' },
];

describe('casarInscrito', () => {
  it('nome igual, sem acentos nem maiúsculas', () => {
    expect(casarInscrito('Joao ALVES', inscritos).fed).toBe('39701'); // o desistente homónimo não conta
  });
  it('as mesmas palavras noutra ordem', () => {
    expect(casarInscrito('Nicolas Xu Chen', inscritos).nome).toBe('Xu Chen Nicolas');
  });
  it('um nome contido no outro, só com um candidato', () => {
    expect(casarInscrito('Mário Novaes Moura', inscritos).fed).toBe('53939');
    expect(casarInscrito("Maximilian O'Callaghan", inscritos).fed).toBe('48623');
  });
  it('ambíguo ou desconhecido → sem federado (não se adivinha)', () => {
    expect(casarInscrito('Rodrigo Santos Silva Costa', inscritos)).toBeNull(); // contém os dois Rodrigos
    expect(casarInscrito('Hector Dawson', inscritos)).toBeNull();
    expect(casarInscrito('Moura', inscritos)).toBeNull(); // uma palavra só não chega
  });
  it('igual ganha ao contido', () => {
    expect(casarInscrito('Rodrigo Santos', inscritos).fed).toBe('37152');
  });
});

describe('tees, escalão e handicap', () => {
  it('nome do tee do GolfBox → nome do site', () => {
    expect(nomeDoTee('SYSTEM_WHITE')).toBe('Brancas');
    expect(nomeDoTee('SYSTEM_BLUE')).toBe('Azuis');
    expect(nomeDoTee('Yellow')).toBe('Amarelas');
    expect(nomeDoTee('Tee 58')).toBeNull();
  });
  const courses = { C9: { MeasureUnit: 'Meters', Holes: { 'H-TOTAL': { Tees: {
    TA: { Par: 72, Length: 5786 }, TB: { Par: 72, Length: 4920 }, TC: { Par: 72, Length: 5300 } } } } } };
  const teesInfo = [
    { courseId: '9', teeName: 'SYSTEM_WHITE', par: 72, metros: 5786 },
    { courseId: '9', teeName: 'SYSTEM_RED', par: 72, metros: 4920 },
    { courseId: '9', teeName: 'Tee 53', par: 72, metros: 5300 },
  ];
  it('tee da volta pelos metros; sem cor → a distância', () => {
    expect(teeDaVolta({ TeeID: 'A', CourseRefID: 9 }, courses, teesInfo)).toBe('Brancas');
    expect(teeDaVolta({ TeeID: 'B', CourseRefID: 9 }, courses, teesInfo)).toBe('Vermelhas');
    expect(teeDaVolta({ TeeID: 'C', CourseRefID: 9 }, courses, teesInfo)).toBe('5300 m');
    expect(teeDaVolta({ TeeID: 'A', CourseRefID: 9 }, courses, [])).toBe('5786 m');
    expect(teeDaVolta({ CourseRefID: 9 }, courses, teesInfo)).toBeNull();
  });
  it('classe → escalão', () => {
    expect(escalaoDaClasse('U14 Boys')).toBe('Sub 14');
    expect(escalaoDaClasse('U23 Girls')).toBe('Sub 23');
    expect(escalaoDaClasse('Boys Class')).toBeNull();
  });
  it('HCP × 10000, negativo = plus, sem valor → null', () => {
    expect(hcpGb(-16000)).toBe(-1.6);
    expect(hcpGb('154000')).toBe(15.4);
    expect(hcpGb('')).toBeNull();
    expect(hcpGb(-2147483648)).toBeNull();
  });
});

const volta = (n, quando, buraco, tee, rid) => ({ Number: n, StartDateTime: quando, StartHoleNumber: buraco, TeeID: tee, CourseRefID: 9, StartListEntryRID: rid });
const courses = { C9: { MeasureUnit: 'Meters', Holes: { 'H-TOTAL': { Tees: { TA: { Par: 72, Length: 5786 }, TY: { Par: 72, Length: 5400 } } } } } };
const teesInfo = [{ courseId: '9', teeName: 'SYSTEM_WHITE', par: 72, metros: 5786 }, { courseId: '9', teeName: 'SYSTEM_YELLOW', par: 72, metros: 5400 }];
const classes = [
  { nome: 'U23 Boys', courses, entries: [
    { FirstName: 'João', LastName: 'Alves', Nationality: 'PT', HCP: -30000,
      Rounds: { R1: volta(1, '20261204T083000', 1, 'A', 2), R2: volta(2, '20261205T000000', 1, 'A', 7) } },
    { FirstName: 'Hector', LastName: 'Dawson', Nationality: 'GB', HCP: '', ClubName: 'Royal X', BirthYear: 2009,
      Rounds: { R1: volta(1, '20261204T083000', 1, 'A', 1) } },
  ] },
  { nome: 'U14 Boys', courses, entries: [
    { FirstName: 'Mário', LastName: 'Novaes Moura', Nationality: 'PT', HCP: 228000,
      Rounds: { R1: volta(1, '20261204T083000', 1, 'Y', 3) } },
    { FirstName: 'Nicolas', LastName: 'Xu Chen', Nationality: 'ES', HCP: 4000,
      Rounds: { R1: volta(1, '20261204T081000', 10, 'Y', 4) } },
  ] },
];

describe('montarDraws', () => {
  const { draws, naoCasados } = montarDraws({ nomeProva: 'Morgado - Rapazes', classes, inscritos, teesInfo });
  it('só as voltas com hora (00:00 = ainda sem hora)', () => {
    expect(Object.keys(draws)).toEqual(['1']);
  });
  it('grupos por hora e buraco, as duas classes juntas, por ordem da hora', () => {
    const d = draws['1'];
    expect(d.name).toBe('Morgado - Rapazes - R1');
    expect(d.date).toBe('2026-12-04');
    expect(d.totalJogadores).toBe(4);
    expect(d.groups.map((g) => `${g.teeTime}|${g.startHole}`)).toEqual(['08:10|10', '08:30|1']);
    expect(d.groups[1].players.map((p) => p.nome)).toEqual(['Hector Dawson', 'João Alves', 'Mario Moura']);
  });
  it('federado, clube e nome das inscrições; HCP e país do GolfBox', () => {
    const [hector, joao, mario] = draws['1'].groups[1].players;
    expect(joao).toMatchObject({ fed: '39701', clube: 'Vilamoura, C. G', hcp: -3, country: 'PT', tee: 'Brancas', escalao: 'Sub 23' });
    expect(mario).toMatchObject({ nome: 'Mario Moura', fed: '53939', hcp: 22.8, tee: 'Amarelas', escalao: 'Sub 14' });
    expect(hector).toMatchObject({ fed: null, clube: 'Royal X', hcp: null, country: 'GB', birthYear: 2009 });
    expect(joao.birthYear).toBeUndefined();
  });
  it('grupo com tees diferentes → tee do grupo vazio, cada jogador com o seu', () => {
    expect(draws['1'].groups[1].tee).toBeNull();
    expect(draws['1'].groups[0].tee).toBe('Amarelas');
  });
  it('lista quem não casou com as inscrições', () => {
    expect(naoCasados).toEqual(['Hector Dawson']);
  });
});

describe('nome completo do federado na FPG', () => {
  const comFed = [
    { nome: 'Madalena Ferreira', fed: '57587', nomeFederacao: 'Maria Madalena Neves Ferreira', status: 'confirmed' },
    { nome: 'Miguel Ferreira', fed: null, status: 'confirmed' },
  ];
  it('o nome curto do GolfBox casa com o nome completo do federado', () => {
    expect(casarInscrito('Maria Ferreira', comFed).fed).toBe('57587');
    expect(casarInscrito('Miguel Ferreira', comFed).nome).toBe('Miguel Ferreira');
  });
  it('sem o nome da federação não casa (não se adivinha)', () => {
    expect(casarInscrito('Maria Ferreira', comFed.map(({ nomeFederacao, ...p }) => p))).toBeNull();
  });
  it('comNomeDaFederacao junta o nome pelo federado (sem zeros à esquerda)', () => {
    const m = new Map([['57587', 'Maria Madalena Neves Ferreira']]);
    const r = comNomeDaFederacao([{ nome: 'Madalena Ferreira', fed: '057587' }, { nome: 'X', fed: null }], m);
    expect(r[0].nomeFederacao).toBe('Maria Madalena Neves Ferreira');
    expect(r[1].nomeFederacao).toBeUndefined();
  });
});

describe('Tee Times (GetTeeTimes) — o draw antes de a volta começar', () => {
  const saida = (ordem, quando, buraco, nome, apelido, cls, extra = {}) => ({
    Hole: buraco, StartTime: quando, OrderNo: ordem, FirstName: `${nome} `, LastName: apelido, ClubName: '',
    Nationality: 'PT', HCP: '-30000', Tee: 'SYSTEM_WHITE', BirthYear: null, Classes: cls, ...extra,
  });
  const boys = [{ Name: 'U23 Boys', IsMain: true }];
  const teeTimes = { Rounds: {
    R1: { Number: 1, StartLists: { S1: { CourseID: 9, Entries: {
      0: saida(2, '20261204T090000', 1, 'Rodrigo', 'Santos', boys, { HCP: '-17000' }),
      1: saida(1, '20261204T090000', 1, 'João', 'Alves', boys),
      2: saida(3, '20261204T091000', 10, 'Nicolas', 'Xu Chen', [{ Name: 'U14 Boys', IsMain: true }], { Nationality: 'ES', HCP: '4000', Tee: 'Tee 53' }),
      3: saida(4, '20261204T091000', 10, 'Elena', 'Leblond', [{ Name: 'U14 Girls', IsMain: false }, { Name: 'U23 Girls', IsMain: true }], { Nationality: 'FR', HCP: '0', Tee: 'SYSTEM_BLUE' }),
      4: saida(5, '20261204T092000', 1, 'Hector', 'Dawson ', [{ Name: 'U14 Boys', IsMain: true }], { Nationality: 'GB', HCP: '21000', BirthYear: 2012 }),
    } } } },
    R2: { Number: 2, StartLists: { S2: { CourseID: 9, Entries: { 0: saida(1, '20261205T000000', 1, 'João', 'Alves', boys) } } } },
  } };
  const teesInfo = [{ courseId: '9', teeName: 'Tee 53', par: 72, metros: 5300, unidade: 'Meters' }];
  const { draws, naoCasados } = montarDrawsDeTeeTimes({ nomeProva: 'Morgado - Rapazes', teeTimes, classesRe: /boys/i, inscritos, teesInfo });

  it('só as voltas com hora e só as classes da entrada', () => {
    expect(Object.keys(draws)).toEqual(['1']);
    expect(draws['1'].totalJogadores).toBe(4); // a Elena é das raparigas
  });
  it('grupos por hora e buraco, jogadores pela ordem do GolfBox', () => {
    const d = draws['1'];
    expect(d.name).toBe('Morgado - Rapazes - R1');
    expect(d.date).toBe('2026-12-04');
    expect(d.groups.map((g) => `${g.teeTime}|${g.startHole}`)).toEqual(['09:00|1', '09:10|10', '09:20|1']);
    expect(d.groups[0].players.map((p) => p.nome)).toEqual(['João Alves', 'Rodrigo Santos']);
    expect(d.groups[0].tee).toBe('Brancas');
  });
  it('federado das inscrições; HCP (texto × 10000, negativo = plus), país e tee do GolfBox', () => {
    const [joao, rodrigo] = draws['1'].groups[0].players;
    expect(joao).toMatchObject({ fed: '39701', clube: 'Vilamoura, C. G', hcp: -3, country: 'PT', tee: 'Brancas', escalao: 'Sub 23' });
    expect(rodrigo).toMatchObject({ fed: '37152', hcp: -1.7 });
    expect(draws['1'].groups[1].players[0]).toMatchObject({ nome: 'Xu Chen Nicolas', hcp: 0.4, country: 'ES', tee: '5300 m', escalao: 'Sub 14' });
  });
  it('nomes com espaços a mais; sem par → sem federado, com o ano do GolfBox', () => {
    expect(draws['1'].groups[2].players[0]).toMatchObject({ nome: 'Hector Dawson', fed: null, hcp: 2.1, country: 'GB', birthYear: 2012 });
    expect(naoCasados).toEqual(['Hector Dawson']);
  });
  it('quem está em duas classes conta pela principal; senão pela que bate com a entrada', () => {
    const r = montarDrawsDeTeeTimes({ nomeProva: 'R', teeTimes, classesRe: /girls/i, inscritos: [], teesInfo });
    expect(r.draws['1'].groups[0].players[0]).toMatchObject({ nome: 'Elena Leblond', hcp: 0, escalao: 'Sub 23', tee: 'Azuis' });
    const so14 = montarDrawsDeTeeTimes({ nomeProva: 'R', teeTimes, classesRe: /U14 Girls/i, inscritos: [], teesInfo });
    expect(so14.draws['1'].groups[0].players[0].escalao).toBe('Sub 14');
  });
  it('tee: cor → nome; sem cor → os metros do GetInfo, só se o campo for em metros', () => {
    const ti = [{ courseId: '9', teeName: 'Tee 53', metros: 5300, unidade: 'Meters' }, { courseId: '9', teeName: 'Tee 60', metros: 6000, unidade: 'Yards' }];
    expect(teeDosTeeTimes('SYSTEM_BLUE', 9, ti)).toBe('Azuis');
    expect(teeDosTeeTimes('Tee 53', 9, ti)).toBe('5300 m');
    expect(teeDosTeeTimes('Tee 60', 9, ti)).toBeNull();
    expect(teeDosTeeTimes('Tee 53', 8, ti)).toBeNull();
    expect(teeDosTeeTimes('', 9, ti)).toBeNull();
  });
});

describe('lerCompeticao — Tee Times primeiro, o leaderboard só nas voltas que faltem', () => {
  const comp = { competitionId: '77', entradas: [{ ccode: '966', tcode: '96601', classes: 'boys' }] };
  const dados = { tournaments: [{ ccode: '966', tcode: '96601', name: 'Morgado - Rapazes', _manual: true, admissions: { players: inscritos } }] };
  const competition = { CompetitionData: { Classes: [
    { Id: 1, Name: 'U23 Boys', ClassType: 'PlayerClass' }, { Id: 2, Name: 'U23 Girls', ClassType: 'PlayerClass' }] } };
  const tt = { Rounds: { R1: { Number: 1, StartLists: { S: { CourseID: 9, Entries: {
    0: { Hole: 1, StartTime: '20261204T090000', OrderNo: 1, FirstName: 'João ', LastName: 'Alves', Nationality: 'PT', HCP: '-30000', Tee: 'SYSTEM_WHITE', Classes: [{ Name: 'U23 Boys', IsMain: true }] },
  } } } } } };
  const lbBoys = { Classes: { C1: { Leaderboard: { Entries: { E1: { FirstName: 'João', LastName: 'Alves', Nationality: 'PT', HCP: -30000,
    Rounds: { R1: volta(1, '20261204T083000', 10, 'A', 1), R2: volta(2, '20261205T091000', 1, 'A', 1) } } } } } }, Courses: courses };
  const fonte = (outra = {}) => ({
    competition: async () => competition,
    info: async () => ({}),
    teeTimes: async () => tt,
    leaderboard: async (id, cid) => { if (cid === 2) throw new Error('HTTP 403'); return lbBoys; },
    ...outra,
  });
  it('a R1 dos Tee Times ganha à do leaderboard; a R2 só o leaderboard a tem', async () => {
    const logs = [];
    const [r] = await lerCompeticao(comp, dados, (m) => logs.push(m), { fonte: fonte() });
    expect(Object.keys(r.draws)).toEqual(['1', '2']);
    expect(r.draws['1'].groups[0]).toMatchObject({ teeTime: '09:00', startHole: 1 });
    expect(r.draws['2'].groups[0]).toMatchObject({ teeTime: '09:10', startHole: 1 });
    expect(r.draws['1'].groups[0].players[0].fed).toBe('39701');
    expect(logs.some((l) => /leaderboard de «U23 Girls» falhou/.test(l))).toBe(true);
  });
  it('leaderboards vazios (antes da prova) → o draw vem dos Tee Times', async () => {
    const [r] = await lerCompeticao(comp, dados, () => {}, { fonte: fonte({ leaderboard: async () => ({ Classes: {}, Courses: {} }) }) });
    expect(Object.keys(r.draws)).toEqual(['1']);
  });
  it('sem Tee Times, um leaderboard que falha é erro', async () => {
    const semTt = fonte({ teeTimes: async () => { throw new Error('HTTP 403'); } });
    await expect(lerCompeticao(comp, dados, () => {}, { fonte: semTt })).rejects.toThrow(/leaderboard de «U23 Girls»/);
  });
  it('casa o nome curto do GolfBox pelo nome completo do federado', async () => {
    const d = { tournaments: [{ ...dados.tournaments[0], admissions: { players: [{ nome: 'Joãozinho Alves', fed: '39701', status: 'confirmed' }] } }] };
    const semNome = await lerCompeticao(comp, d, () => {}, { fonte: fonte() });
    expect(semNome[0].draws['1'].groups[0].players[0].fed).toBeNull();
    const comNome = await lerCompeticao(comp, d, () => {}, { fonte: fonte(), nomesFed: new Map([['39701', 'João Pedro Alves']]) });
    expect(comNome[0].draws['1'].groups[0].players[0]).toMatchObject({ nome: 'Joãozinho Alves', fed: '39701' });
  });
});

describe('respostas gravadas (--de) e federados', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'golfbox-de-'));
  afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const f = path.join(tmp, 'r.json');
  fs.writeFileSync(f, JSON.stringify({ competitionId: '77', competition: { CompetitionData: { Id: 77 } }, info: {},
    teetimes: { Rounds: {} }, leaderboards: { 1: { Classes: {} } } }));
  it('devolve as respostas da competição do ficheiro', async () => {
    const fonte = fonteDoFicheiro(f);
    expect(fonte.competitionId).toBe('77');
    expect(await fonte.teeTimes('77')).toEqual({ Rounds: {} });
    expect(await fonte.leaderboard('77', 1)).toEqual({ Classes: {} });
  });
  it('outra competição, ou o que lá não está, falha como falharia o pedido', async () => {
    const fonte = fonteDoFicheiro(f);
    await expect(fonte.teeTimes('78')).rejects.toThrow(/competição 77/);
    await expect(fonte.leaderboard('77', 2)).rejects.toThrow(/não tem o leaderboard da classe 2/);
  });
  it('ficheiro ilegível é erro, nunca «vazio»', () => {
    const mau = path.join(tmp, 'mau.json');
    fs.writeFileSync(mau, '{');
    expect(() => fonteDoFicheiro(mau)).toThrow(/ilegível/);
    expect(() => nomesDaFederacao(mau)).toThrow(/ilegível/);
  });
  it('nomesDaFederacao: federado sem zeros → nome completo; sem jogadores é erro', () => {
    const fed = path.join(tmp, 'fed.json');
    fs.writeFileSync(fed, JSON.stringify({ players: [{ federation_code: '0057587', name: 'Maria Madalena  Neves Ferreira' }] }));
    expect(nomesDaFederacao(fed).get('57587')).toBe('Maria Madalena Neves Ferreira');
    fs.writeFileSync(fed, JSON.stringify({ players: [] }));
    expect(() => nomesDaFederacao(fed)).toThrow(/sem jogadores/);
  });
});

describe('aplicarDraws', () => {
  const ficheiro = () => ({ tournaments: [
    { ccode: '966', tcode: '96601', name: 'Morgado - Rapazes', _manual: true, admissions: { players: [] },
      draws: { 2: { groups: [{ players: [{}, {}, {}, {}] }] } } },
    { ccode: '966', tcode: '10052', name: 'Millennium Open', draws: {} },
  ] });
  const novo = (n) => ({ ccode: '966', tcode: '96601', fonte: 'GolfBox 1', draws: { 2: { groups: [{ players: Array.from({ length: n }, () => ({})) }] }, 1: { groups: [{ players: [{}] }] } } });
  const calado = () => {};
  it('grava as voltas novas e mantém as que o GolfBox deixou de mostrar', () => {
    const d = ficheiro();
    const m = aplicarDraws(d, { ccode: '966', tcode: '96601', fonte: 'GolfBox 1', draws: { 1: { groups: [{ players: [{}] }] } } }, { log: calado });
    expect(m.map((x) => x.volta)).toEqual(['1']);
    expect(Object.keys(d.tournaments[0].draws)).toEqual(['1', '2']);
    expect(d.tournaments[0]._drawsFonte).toBe('GolfBox 1, por scripts/golfbox-draw-manual.js');
  });
  it('perda de mais de metade dos jogadores numa volta só com force', () => {
    const d = ficheiro();
    expect(aplicarDraws(d, novo(1), { log: calado }).map((x) => x.volta)).toEqual(['1']);
    expect(d.tournaments[0].draws[2].groups[0].players).toHaveLength(4);
    expect(aplicarDraws(ficheiro(), novo(1), { log: calado, force: true }).map((x) => x.volta)).toEqual(['1', '2']);
  });
  it('igual ao que lá está → nada muda', () => {
    const d = ficheiro();
    aplicarDraws(d, novo(4), { log: calado });
    expect(aplicarDraws(d, novo(4), { log: calado })).toEqual([]);
  });
  it('só escreve em entradas _manual que existam', () => {
    expect(() => aplicarDraws(ficheiro(), { ccode: '966', tcode: '10052', draws: {} })).toThrow(/_manual/);
    expect(() => aplicarDraws(ficheiro(), { ccode: '966', tcode: '1', draws: {} })).toThrow(/não está/);
  });
});

describe('resumo e commit', () => {
  const mudou = [
    { nome: 'Morgado International Junior Classic 2026 - Rapazes', volta: '1', data: '2026-12-04', jogadores: 27, grupos: 9, novo: true },
    { nome: 'Morgado International Junior Classic 2026 - Raparigas', volta: '1', data: '2026-12-04', jogadores: 9, grupos: 3, novo: false },
  ];
  it('diz a prova, a volta e o dia', () => {
    expect(linhasResumo(mudou)).toEqual([
      'Morgado International Junior Classic 2026 - Rapazes, R1 de 04/12: 27 jogadores em 9 grupos',
      'Morgado International Junior Classic 2026 - Raparigas, R1 de 04/12: 9 jogadores em 3 grupos (mudou)',
    ]);
    expect(assuntoCommit(mudou)).toBe('data: draw do GolfBox — Morgado International Junior Classic 2026 (R1)');
  });
});

describe('serializar', () => {
  it('mantém CRLF, BOM e a linha final como estavam', () => {
    const d = { a: [1, { b: 'x\ny' }] };
    expect(serializar(d, { crlf: false, bom: false, fim: false })).toBe(JSON.stringify(d, null, 2));
    const crlf = serializar(d, { crlf: true, bom: false, fim: true });
    expect(crlf).toBe(JSON.stringify(d, null, 2).replace(/\n/g, '\r\n') + '\r\n');
    expect(JSON.parse(crlf).a[1].b).toBe('x\ny');
    expect(serializar(d, { crlf: false, bom: true, fim: false }).charCodeAt(0)).toBe(0xfeff);
  });
});
