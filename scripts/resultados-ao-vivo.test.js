// Resultados ao vivo das provas em destaque (Mariana, 04/12/2026: o Morgado no GolfBox e o Castro
// Marim no live da FPG) → public/data/resultados-ao-vivo.json. O lugar conta-se dentro da lista de
// cada entrada do site, pelo ±par; nome e federado vêm das inscrições da MESMA entrada; par, SI e
// metros só com os 18 buracos (nunca se inventa); CR/Slope só do tee e do sexo certos.
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const {
  toParDoTexto, lugaresPeloToPar, cartaoGb, campoDoTee, ratingDaVolta, voltaGb, escalaoMaisNovo,
  normalizarGolfbox, provasDoGolfbox, voltaFpg, provasDoLiveFpg, semHoras, crSlopePorMetros,
  provasDoGjg, teeDoCampo,
} = require('./resultados-ao-vivo.js');

const INT_MIN = -2147483648;
const PAR = [4, 4, 5, 4, 3, 4, 5, 3, 4, 5, 3, 4, 5, 4, 4, 5, 3, 4]; // 73
const BRANCAS = 'WHITE-ID';
const AZUIS = 'BLUE-ID';

// O campo como o GolfBox o dá: cada buraco com o par e os metros de cada tee.
const holes = {};
PAR.forEach((p, i) => {
  holes[`H${i + 1}`] = { Index: i + 1, Tees: { [`T${BRANCAS}`]: { Par: p, Length: 350 }, [`T${AZUIS}`]: { Par: p, Length: 300 } } };
});
holes['H-TOTAL'] = { Tees: { [`T${BRANCAS}`]: { Par: 73, Length: 6300 }, [`T${AZUIS}`]: { Par: 73, Length: 5400 } } };
const COURSES = { C99: { Name: 'Campo', MeasureUnit: 'Meters', Holes: holes } };
const INFO = { Courses: {
  C99TSYSTEM_WHITE: { CourseID: 99, TeeName: 'SYSTEM_WHITE', MeasureUnit: 'Meters', RatingMen: { Rating: 72.8, Slope: 134 }, RatingWomen: null, Holes: { 'H-TOTAL': { Par: 73, Length: 6300 } } },
  C99TSYSTEM_BLUE: { CourseID: 99, TeeName: 'SYSTEM_BLUE', MeasureUnit: 'Meters', RatingMen: { Rating: 68.4, Slope: 125 }, RatingWomen: { Rating: 74.2, Slope: 134 }, Holes: { 'H-TOTAL': { Par: 73, Length: 5400 } } },
} };
const TEES_INFO = [
  { courseId: '99', teeName: 'SYSTEM_WHITE', par: 73, metros: 6300, unidade: 'Meters' },
  { courseId: '99', teeName: 'SYSTEM_BLUE', par: 73, metros: 5400, unidade: 'Meters' },
];

const ronda = (pancadas, extra = {}) => ({
  Number: 1, StartHoleNumber: 1, CourseRefID: 99, TeeID: BRANCAS, IsCompleted: false,
  HoleScores: Object.fromEntries(pancadas.map((v, i) => [`H${i + 1}`, { Score: { Value: v } }])),
  ...extra,
});

describe('peças pequenas', () => {
  it('toParDoTexto: «+1», «-4», «Par»/«E» = 0, vazio = null', () => {
    expect(toParDoTexto('+1')).toBe(1);
    expect(toParDoTexto('-4')).toBe(-4);
    expect(toParDoTexto('Par')).toBe(0);
    expect(toParDoTexto('PAR')).toBe(0);
    expect(toParDoTexto('E')).toBe(0);
    expect(toParDoTexto('')).toBeNull();
    expect(toParDoTexto(null)).toBeNull();
    expect(toParDoTexto('WD')).toBeNull();
  });

  it('lugaresPeloToPar: empatados com o mesmo número, sem resultado sem lugar', () => {
    const js = [{ toPar: -2 }, { toPar: 1 }, { toPar: -2 }, { toPar: null }, { toPar: 3 }];
    lugaresPeloToPar(js);
    expect(js.map((j) => j.pos)).toEqual([1, 3, 1, null, 4]);
  });

  it('cartaoGb: 18 posições; por jogar, zero e a sentinela do GolfBox = null', () => {
    const c = cartaoGb({ HoleScores: { H1: { Score: { Value: 4 } }, H2: { Score: { Value: INT_MIN } }, H3: { Score: { Value: 0 } } } });
    expect(c).toHaveLength(18);
    expect(c.slice(0, 4)).toEqual([4, null, null, null]);
    expect(cartaoGb({})).toEqual(Array(18).fill(null));
  });

  it('campoDoTee: par/SI/metros do tee, só com os 18 buracos', () => {
    const c = campoDoTee(COURSES, 99, AZUIS);
    expect(c.par).toEqual(PAR);
    expect(c.si).toEqual(PAR.map((_, i) => i + 1));
    expect(c.metros).toEqual(Array(18).fill(300));
    const semUm = { C99: { Holes: { ...holes, H18: { Index: 18, Tees: {} } } } };
    expect(campoDoTee(semUm, 99, AZUIS)).toEqual({ par: null, si: expect.any(Array), metros: null });
    expect(campoDoTee(COURSES, 12345, AZUIS)).toEqual({ par: null, si: null, metros: null });
  });

  it('ratingDaVolta: o CR/Slope do tee (pelos metros) e do sexo; sem esse sexo ou ambíguo → null', () => {
    const brancas = ronda([4]);
    const azuis = ronda([4], { TeeID: AZUIS });
    expect(ratingDaVolta(brancas, COURSES, INFO, 'M')).toEqual({ cr: 72.8, slope: 134 });
    expect(ratingDaVolta(brancas, COURSES, INFO, 'F')).toBeNull(); // as brancas não têm rating de senhoras
    expect(ratingDaVolta(azuis, COURSES, INFO, 'F')).toEqual({ cr: 74.2, slope: 134 });
    expect(ratingDaVolta(azuis, COURSES, INFO, 'M')).toEqual({ cr: 68.4, slope: 125 });
    expect(ratingDaVolta(azuis, COURSES, INFO, null)).toBeNull();
    const dois = { Courses: { ...INFO.Courses, OUTRO: { CourseID: 99, RatingMen: { Rating: 71, Slope: 130 }, Holes: { 'H-TOTAL': { Par: 73, Length: 6300 } } } } };
    expect(ratingDaVolta(brancas, COURSES, dois, 'M')).toBeNull();
  });

  it('voltaGb: sem buracos não há volta; a meio fica marcada; tee pelo nome do GetInfo', () => {
    expect(voltaGb(ronda([]), COURSES, TEES_INFO)).toBeNull();
    const v = voltaGb(ronda([4, 4, 6, 4]), COURSES, TEES_INFO, { info: INFO, sexo: 'M' });
    expect(v).toMatchObject({ volta: 1, gross: 18, tee: 'Brancas', cr: 72.8, slope: 134, buracoSaida: 1, emCurso: true });
    expect(v.scores.slice(0, 5)).toEqual([4, 4, 6, 4, null]);
    expect(v.par).toEqual(PAR);
    const acabada = voltaGb(ronda(PAR, { IsCompleted: true }), COURSES, TEES_INFO);
    expect(acabada.gross).toBe(73);
    expect(acabada).not.toHaveProperty('emCurso');
  });

  it('escalaoMaisNovo: «U23 Girls» + «U14 Girls» → Sub 14', () => {
    expect(escalaoMaisNovo(['U23 Girls', 'U14 Girls'])).toBe('Sub 14');
    expect(escalaoMaisNovo(['U23 Boys'])).toBe('Sub 23');
    expect(escalaoMaisNovo(['Open'])).toBeNull();
    expect(escalaoMaisNovo([])).toBeNull();
  });

  it('normalizarGolfbox: o «compacto-1» dá a cada leaderboard os campos comuns; o resto fica igual', () => {
    const n = normalizarGolfbox({ formato: 'compacto-1', coursesComuns: COURSES, leaderboards: { 1: { Classes: {} } } });
    expect(n.leaderboards[1].Courses).toBe(COURSES);
    const velho = { competitionId: '1', leaderboards: {} };
    expect(normalizarGolfbox(velho)).toBe(velho);
  });

  it('semHoras: a hora de leitura não conta para «mudou?»', () => {
    const p = (lidoEm, jogadores) => ({ b: { lidoEm, jogadores }, a: { lidoEm, jogadores: [] } });
    expect(semHoras(p('13:11', [1]))).toBe(semHoras(p('13:22', [1])));
    expect(semHoras(p('13:11', [1]))).not.toBe(semHoras(p('13:11', [2])));
  });
});

/* ── GolfBox → as entradas do site ───────────────────────────────────── */

const entrada = (RefID, FirstName, LastName, Rounds, ScoringToPar, extra = {}) => ({
  RefID, Nationality: 'PT', BirthYear: 0, FirstName: `${FirstName} `, LastName, ClubName: '', HCP: '-18000',
  ScoringToPar, Rounds, ...extra,
});
const leaderboard = (Name, id, entries) => ({
  ScoringMethod: 0,
  Classes: { [`C${id}`]: { RefId: id, Name, Leaderboard: { IsScoringOpen: true, ActiveRoundNumber: 1, Entries: Object.fromEntries(entries.map((e) => [`E${e.RefID}`, e])) } } },
});
const JOSE = entrada(1, 'José Miguel', 'de Sousa', { R1: ronda([3, 4, 4, 3]) }, { ToParText: '-3', HoleText: '4' });
const RUI = entrada(2, 'Rui', 'Costa', { R1: ronda([5, 4, 5]) }, { ToParText: '+1', HoleText: '3' });
const VIDAR = entrada(3, 'Vidar', 'Markunsson', { R1: ronda([5, 5]) }, { ToParText: '+2', HoleText: '' }, { Nationality: 'SE', BirthYear: 2008, HCP: '98000' });
const TOMAS = entrada(4, 'Tomás Lima', 'Pinto', { R1: ronda([4, 4, 5, 4, 3, 4, 6, 2, 3], { TeeID: AZUIS }) }, { ToParText: '-1', HoleText: '9' }, { HCP: '85000' });
const MARIO = entrada(5, 'Mario', 'Moura', {}, { ToParText: '', HoleText: '11:00' }, { HCP: '230000' });
const ELENA = entrada(6, 'Elena', 'Leblond', { R1: ronda([3, 3], { TeeID: AZUIS }) }, { ToParText: '-2', HoleText: '2' });

const GB = {
  formato: 'compacto-1', competitionId: '777', lidoEm: '2026-12-04T13:22:17.936Z',
  competition: { CompetitionData: { Id: 777, Classes: [
    { Id: 1, Name: 'U23 Boys', ClassType: 'PlayerClass' },
    { Id: 2, Name: 'U14 Boys', ClassType: 'PlayerClass' },
    { Id: 3, Name: 'U23 Girls', ClassType: 'PlayerClass' },
  ] } },
  info: INFO,
  coursesComuns: COURSES,
  leaderboards: {
    // O Tomás está nas duas classes dos rapazes (a U14 é parte do field da U23): uma linha só.
    1: leaderboard('U23 Boys', 1, [JOSE, RUI, VIDAR, TOMAS]),
    2: leaderboard('U14 Boys', 2, [TOMAS, MARIO]),
    3: leaderboard('U23 Girls', 3, [ELENA]),
  },
};
const ADM = { tournaments: [{
  ccode: '966', tcode: '96601',
  admissions: { players: [
    { nome: 'José Miguel Franco de Sousa', fed: '40112', clube: 'Estoril', hcp: -1.8, status: 'confirmed' },
    { nome: 'Tomás Lima Pinto', fed: '46037', clube: 'Vilamoura', hcp: 8.5, status: 'confirmed' },
    { nome: 'Rui Costa', fed: '41111', clube: 'Oporto', hcp: 3, status: 'confirmed' },
    { nome: 'Mario Moura', fed: '53939', clube: 'Quinta do Peru', hcp: 23, status: 'confirmed' },
  ] },
  draws: {},
}] };
const COMP_GB = { fonte: 'golfbox', competitionId: '777', entradas: [{ ccode: '966', tcode: '96601', classes: 'boys' }] };

describe('provasDoGolfbox — as classes de uma entrada juntas, o lugar pelo ±par', () => {
  const logs = [];
  const out = provasDoGolfbox(COMP_GB, GB, ADM, new Map(), (m) => logs.push(m));
  const prova = out['966-96601'];
  const porNome = (n) => prova.jogadores.find((j) => j.nome === n);

  it('uma prova por entrada, com as classes que junta e a volta aberta', () => {
    expect(Object.keys(out)).toEqual(['966-96601']);
    expect(prova.classes).toEqual(['U23 Boys', 'U14 Boys']);
    expect(prova.url).toBe('https://www.golfbox.dk/livescoring/tour/#/competition/777/leaderboard/1');
    expect(prova.lidoEm).toBe(GB.lidoEm);
    expect(prova).toMatchObject({ voltas: 1, voltaAberta: 1 });
  });

  it('o lugar dentro da lista (U23 e U14 juntas); quem não saiu fica no fim, com a hora', () => {
    expect(prova.jogadores.map((j) => [j.nome, j.pos, j.toPar])).toEqual([
      ['José Miguel Franco de Sousa', 1, -3],
      ['Tomás Lima Pinto', 2, -1],
      ['Rui Costa', 3, 1],
      ['Vidar Markunsson', 4, 2],
      ['Mario Moura', null, null],
    ]);
    expect(porNome('Mario Moura')).toMatchObject({ saida: '11:00', buracos: 0, voltas: [] });
  });

  it('nome e federado das inscrições da entrada; quem não casa fica sem federado (e diz-se)', () => {
    expect(porNome('José Miguel Franco de Sousa')).toMatchObject({ fed: '40112', nomeFonte: 'José Miguel de Sousa', clube: 'Estoril', hcp: -1.8, country: 'PT', sexo: 'M' });
    expect(porNome('Vidar Markunsson')).toMatchObject({ fed: null, country: 'SE', hcp: 9.8, birthYear: 2008 });
    expect(porNome('Vidar Markunsson')).not.toHaveProperty('nomeFonte');
    expect(logs.join('\n')).toMatch(/sem par nas inscrições.*Vidar Markunsson/);
  });

  it('um jogador em duas classes é UMA linha, com o escalão da mais nova e o tee dele', () => {
    expect(prova.jogadores.filter((j) => j.nome === 'Tomás Lima Pinto')).toHaveLength(1);
    const t = porNome('Tomás Lima Pinto');
    expect(t.escalao).toBe('Sub 14');
    expect(t.voltas[0]).toMatchObject({ tee: 'Azuis', cr: 68.4, slope: 125, emCurso: true, gross: 35 });
    expect(porNome('Rui Costa').escalao).toBe('Sub 23');
  });

  it('quem acabou a volta: o GolfBox dá a hora da seguinte — buracos do cartão, sem «saída»; «Par» sem cartão fica sem lugar', () => {
    // 13:37 de 04/12/2026: os que tinham acabado a R1 passaram a «09:40»/«09:50» (a hora da R2) e
    // dois sem cartão nenhum vinham com «Par».
    const ACABOU = entrada(7, 'Guilherme', 'Grabner', { R1: ronda(PAR.map((p, i) => (i === 10 ? p - 1 : p)), { IsCompleted: true }) }, { ToParText: '-1', HoleText: '09:40' });
    const SEM_CARTAO = entrada(8, 'Benton', 'Schroeder', {}, { ToParText: 'Par', HoleText: '' });
    const gb = { ...GB, leaderboards: { ...GB.leaderboards, 1: leaderboard('U23 Boys', 1, [ACABOU, SEM_CARTAO]), 2: leaderboard('U14 Boys', 2, []) } };
    const p = provasDoGolfbox(COMP_GB, gb, ADM, new Map(), () => {})['966-96601'];
    expect(p.jogadores.map((j) => [j.nome, j.pos, j.toPar, j.buracos, j.saida])).toEqual([
      ['Guilherme Grabner', 1, -1, 18, undefined],
      ['Benton Schroeder', null, null, 0, undefined],
    ]);
    expect(p.jogadores[0].voltas[0]).not.toHaveProperty('emCurso');
    expect(p.voltaAberta).toBeNull();
  });

  it('a competição errada ou um leaderboard em falta é erro, nunca «vazio»', () => {
    expect(() => provasDoGolfbox({ ...COMP_GB, competitionId: '888' }, GB, ADM, new Map(), () => {})).toThrow(/competição 777/);
    const semLb = { ...GB, leaderboards: { 1: GB.leaderboards[1], 3: GB.leaderboards[3] } };
    expect(() => provasDoGolfbox(COMP_GB, semLb, ADM, new Map(), () => {})).toThrow(/leaderboard de «U14 Boys»/);
  });
});

/* ── live scoring da FPG → as entradas do site ───────────────────────── */

const SI = PAR.map((_, i) => i + 1);
const METROS = Array(18).fill(300);
const nulos = (n) => Array(n).fill(null);
const LIVE_JOG = [
  { nome: 'Louisa Fournier', clube: 'FRA', buracos: 9, teeTime: null, resultado: '-3', par: PAR, si: SI, metros: METROS, gross: [3, 4, 4, 4, 3, 4, 4, 3, 4, ...nulos(9)] },
  { nome: 'Morgane da Eira', clube: 'FRA', buracos: 9, teeTime: null, resultado: '+1', par: PAR, si: SI, metros: METROS, gross: [...nulos(9), 6, 3, 4, 5, 4, 4, 5, 3, 4] },
  { nome: 'Nolan Yu Chip Lin', clube: 'FRA', buracos: 0, teeTime: '10:05', resultado: null },
  { nome: 'Ana Duas Listas', clube: 'POR', buracos: 0, teeTime: '11:00', resultado: null },
  { nome: 'Fulano Sem Lista', clube: 'POR', buracos: 0, teeTime: '11:15', resultado: null },
];
const LIVE = { tournaments: { '000-10946-0': { nome: 'Castro Marim', volta: null, capturedAt: '2026-12-04T13:11:57.978Z', jogadores: LIVE_JOG } } };
const ADM_FPG = { tournaments: [
  { ccode: '000', tcode: '90872', admissions: { players: [{ nome: 'Nolan Yu Chip Lin', fed: null, country: 'France' }, { nome: 'Ana Duas Listas', fed: null }] }, draws: {} },
  { ccode: '000', tcode: '90873', admissions: { players: [{ nome: 'Louisa Fournier', fed: null }, { nome: 'Morgane da Eira', fed: null, country: 'France' }, { nome: 'Ana Duas Listas', fed: null }] }, draws: {} },
] };
const COMP_FPG = { fonte: 'fpg-livescoring', ccode: '000', tcode: '10946', entradas: [{ ccode: '000', tcode: '90872', sexo: 'M' }, { ccode: '000', tcode: '90873', sexo: 'F' }] };

describe('voltaFpg', () => {
  it('a volta de uma captura: a meio marcada; tee pelos metros; par só com os 18', () => {
    const v = voltaFpg(1, LIVE_JOG[1]);
    expect(v).toMatchObject({ volta: 1, gross: 38, tee: '5400 m', emCurso: true, par: PAR, si: SI });
    expect(v.scores.slice(8, 11)).toEqual([null, 6, 3]); // começou no 10: os buracos ficam no sítio
    expect(voltaFpg(1, { ...LIVE_JOG[0], par: PAR.slice(0, 9) }).par).toBeNull();
    expect(voltaFpg(1, LIVE_JOG[2])).toBeNull();
  });

  it('CR/Slope do tee pelos metros dos 18 e pelo sexo, do master-courses (sem eles não há SD)', () => {
    // Quinta do Vale, amarelas (5487 m): 70.6/127 os rapazes, 76.6/137 as raparigas.
    const METROS = [439, 142, 350, 411, 117, 366, 457, 312, 138, 514, 340, 157, 450, 142, 355, 97, 427, 273];
    const j = { ...LIVE_JOG[0], gross: METROS.map(() => 4), metros: METROS };
    expect(crSlopePorMetros(METROS, 'M')).toEqual({ cr: 70.6, slope: 127 });
    expect(crSlopePorMetros(METROS, 'F')).toEqual({ cr: 76.6, slope: 137 });
    expect(voltaFpg(1, j, 'M')).toMatchObject({ cr: 70.6, slope: 127 });
    expect(voltaFpg(1, j)).not.toHaveProperty('cr'); // sem sexo não se escolhe tee
    expect(crSlopePorMetros(METROS.map((m) => m + 1), 'M')).toBeNull(); // nenhum tee casa
  });
});

describe('provasDoLiveFpg — rapazes e raparigas num tcode, cada entrada com a sua lista', () => {
  const logs = [];
  const out = provasDoLiveFpg(COMP_FPG, LIVE, ADM_FPG, new Map(), (m) => logs.push(m));

  it('cada jogador na entrada em cuja lista está; nas duas ou em nenhuma, não entra (e diz-se)', () => {
    expect(out['000-90873'].jogadores.map((j) => [j.nome, j.pos, j.toPar, j.sexo])).toEqual([
      ['Louisa Fournier', 1, -3, 'F'],
      ['Morgane da Eira', 2, 1, 'F'],
    ]);
    expect(out['000-90872'].jogadores.map((j) => [j.nome, j.pos, j.saida])).toEqual([['Nolan Yu Chip Lin', null, '10:05']]);
    expect(logs.join('\n')).toMatch(/fora das listas.*Ana Duas Listas, Fulano Sem Lista/);
  });

  it('a volta aberta só onde alguém vai a meio; o país da inscrição, senão o código da FPG', () => {
    expect(out['000-90873']).toMatchObject({ voltaAberta: 1, voltas: 1, lidoEm: '2026-12-04T13:11:57.978Z' });
    expect(out['000-90873'].url).toBe('https://scoring.fpg.pt/live-scoring/1.aspx?pa=classif&c=000&t=10946&r=0');
    expect(out['000-90872']).toMatchObject({ voltaAberta: null, voltas: 0 });
    const [louisa, morgane] = out['000-90873'].jogadores;
    expect(louisa.country).toBe('FR'); // da coluna «FRA» do live
    expect(morgane.country).toBe('France'); // a inscrição ganha
  });

  it('as voltas anteriores (a última captura de cada uma) entram fechadas', () => {
    const r1 = { nome: 'Louisa Fournier', gross: PAR, par: PAR, si: SI, metros: METROS };
    const live2 = { tournaments: { '000-10946-0': { ...LIVE.tournaments['000-10946-0'], volta: 2, voltasAnteriores: { 1: { jogadores: [r1] } } } } };
    const o = provasDoLiveFpg(COMP_FPG, live2, ADM_FPG, new Map(), () => {});
    const louisa = o['000-90873'].jogadores.find((j) => j.nome === 'Louisa Fournier');
    expect(louisa.voltas.map((v) => [v.volta, v.gross, !!v.emCurso])).toEqual([[1, 73, false], [2, 33, true]]);
    expect(o['000-90873'].voltaAberta).toBe(2);
  });

  it('cartão à frente da classificação (a FPG só a actualiza de 9 em 9): contam os buracos e o ±par do cartão', () => {
    // 04/12/2026, 13:42: Aylin Baudy com os 18 buracos no cartão (+4) e ainda «+2» aos 9 na classificação.
    const AFRENTE = { ...LIVE_JOG[0], resultado: '+2', gross: PAR.map((p, i) => ([0, 1, 9, 10].includes(i) ? p + 1 : p)) };
    const comAFrente = (jog, volta = null) => ({ tournaments: { '000-10946-0': { ...LIVE.tournaments['000-10946-0'], volta, jogadores: jog } } });
    const l = [];
    const o = provasDoLiveFpg(COMP_FPG, comAFrente([AFRENTE, LIVE_JOG[1]]), ADM_FPG, new Map(), (m) => l.push(m));
    expect(o['000-90873'].jogadores.map((j) => [j.nome, j.pos, j.toPar, j.buracos, j.voltas[0].gross, !!j.voltas[0].emCurso])).toEqual([
      ['Morgane da Eira', 1, 1, 9, 38, true],
      ['Louisa Fournier', 2, 4, 18, 77, false],
    ]);
    expect(l.join('\n')).toMatch(/cartão à frente da classificação.*Louisa Fournier \(18 no cartão, 9 na classificação\)/);
    // Da 2.ª volta em diante: o ±par das anteriores é o total da classificação menos o «Hoje».
    const r2 = provasDoLiveFpg(COMP_FPG, comAFrente([{ ...AFRENTE, resultado: '+5', hoje: '+2' }], 2), ADM_FPG, new Map(), () => {});
    expect(r2['000-90873'].jogadores[0]).toMatchObject({ toPar: 7, buracos: 18 });
    // Sem o par dos 18 não há conta: ficam os números da classificação (e diz-se).
    const l2 = [];
    const semPar = provasDoLiveFpg(COMP_FPG, comAFrente([{ ...AFRENTE, par: PAR.slice(0, 9) }]), ADM_FPG, new Map(), (m) => l2.push(m));
    expect(semPar['000-90873'].jogadores[0]).toMatchObject({ toPar: 2, buracos: 9 });
    expect(l2.join('\n')).toMatch(/sem par para o contar.*Louisa Fournier/);
  });

  it('sem a prova no live: nada (e diz-se)', () => {
    const l = [];
    expect(provasDoLiveFpg(COMP_FPG, { tournaments: {} }, ADM_FPG, new Map(), (m) => l.push(m))).toEqual({});
    expect(l.join('\n')).toMatch(/nada no fpg-livescoring/);
  });
});

describe('provasDoGjg — live scoring da Global Junior Golf (28/12/2026)', () => {
  const linha = (r) => r.map((x) => `<td><p>${x}</p></td>`).join('');
  const P72 = [5, 4, 4, 3, 4, 4, 4, 3, 5, 5, 4, 4, 4, 3, 5, 3, 4, 4];
  const jog = (key, nome, sc, total) => ({
    row: `<tr><td>1</td><td><img src="x/nationen/247.gif"></td><td>/* Wales */</td><td><a href="javascript:displayPlayer('player_${key}');">${nome}</a></td><td>${total}</td><td>-</td><td>-</td><td>18</td><td>0</td><td>${total}</td><td>18</td><td>18</td></tr>`,
    painel: `<div id="player_${key}"><table><tr><th>Round 1</th></tr><tr>${linha(['Score', ...sc, total])}</tr><tr>${linha(['PAR', ...P72, 72])}</tr></table></div>`,
  });
  const A = jog('Ana_B', 'Bê, Ana', P72.map((p, i) => (i === 0 ? p - 1 : p)), 71);
  const C = jog('Rui_C', 'Cê, Rui', P72.slice(0, 9), 36); // a meio: só 9 buracos
  const html = `<table class="rankingTable">${A.row}${C.row}</table>${A.painel}${C.painel}`;
  const adm = { tournaments: [{ ccode: '190', tcode: '1', draws: {}, admissions: { players: [{ nome: 'Ana Bê', fed: '123', clube: 'X', hcp: 1, country: 'Portugal', escalao: 'Sub 14' }, { nome: 'Rui Cê', fed: null, hcp: 2 }] } }] };
  const COMP = { tournamentId: 1, entradas: [{ ccode: '190', tcode: '1', sexo: 'M' }] };
  it('volta acabada com lugar e ±par; a meio não entra (e diz-se)', () => {
    const l = [];
    const j = provasDoGjg(COMP, { M: html }, adm, new Map(), (m) => l.push(m))['190-1'].jogadores;
    expect(j[0]).toMatchObject({ nome: 'Ana Bê', fed: '123', pos: 1, toPar: -1, buracos: 18 });
    expect(j[1]).toMatchObject({ nome: 'Rui Cê', pos: null, toPar: null, voltas: [] });
    expect(l.join(' · ')).toMatch(/não entram.*Rui Cê R1/);
  });
  it('página sem jogadores é erro, nunca «vazio»', () => {
    expect(() => provasDoGjg(COMP, { M: '<html></html>' }, adm, new Map(), () => {})).toThrow(/não trouxe jogadores/);
  });
  it('tee do campo só com o par dos 18 igual ao do cartão', () => {
    expect(teeDoCampo('quinta-do-vale', 'Brancas', 'M', Array(18).fill(4))).toBeNull();
  });
});
