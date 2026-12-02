/**
 * scripts/dificuldade-campos/modelo-lib.js — o modelo da «dificuldade real» das marcas (funções
 * puras, testadas em modelo-lib.test.js). Ver LEIA-ME.md.
 *
 * Para cada volta: y = SD (o oficial, com PCC, quando se sabe) − HI do jogador nesse dia.
 *   y = jogador-ano + marca + mês + tipo de prova + erro
 * O efeito da MARCA (campo + tee + sexo) diz quanto o SD sai acima (+) ou abaixo (−) do nível do
 * próprio jogador nesse ano, já descontada a época do ano e o tipo de prova. Ajuste por mínimos
 * quadrados alternados (efeitos fixos). As marcas centram-se POR SEXO (rapazes e raparigas não
 * jogam as mesmas marcas: as duas redes não estão ligadas); o mês e o tipo centram-se no geral.
 * Incerteza: bootstrap por PROVA (as voltas do mesmo torneio não são independentes — o tempo, o
 * estado do campo e a colocação das bandeiras são os mesmos para todos).
 */
"use strict";

/** Tipo de prova de uma volta. BogeyPAR e Stableford Gross são outros formatos (não o Stableford Net). */
function tipoDeProva(v) {
  if (v.origem === "jovens") return "jovens";
  const s = String(v.scoring || "");
  if (/bogey|stableford\s*gross/i.test(s)) return "outro-formato";
  if (/stableford/i.test(s)) return "stableford";
  if (/medal/i.test(s)) return "medal";
  if (/gross/i.test(s)) return "gross";
  return v.fonte === "site" ? "clube-sem-modalidade" : "outro";
}

/**
 * Voltas que entram: HI ≤ maxHi e ≠ 0 (HI exactamente 0 = profissionais sem handicap), na janela,
 * SD finito. Por fim só jogadores-ano com ≥ minJogAno voltas.
 *
 * A marca é campo + tee + sexo + o RATING que as voltas usaram (`porRating`): uma marca re-ratada a
 * meio da janela fica em duas linhas, cada uma medida face ao seu rating.
 *
 * Com `semCasa`, tiram-se as voltas dos «da casa» (02/12/2026, verificação: contar por percurso
 * deixava passar os sócios do Santo da Serra, que repartem as voltas pelas 4 combinações):
 * - quem faz ≥ 4 voltas e ≥ 40 % das suas voltas no CLUBE (`clubeDe(key)`; os percursos do mesmo
 *   clube contam juntos);
 * - numa ilha (`regiaoDe(key)` = Madeira, Açores…), quem faz ≥ 25 % das suas voltas nessa região.
 */
function filtrar(voltas, { maxHi = 10, anos = null, minJogAno = 4, semCasa = false, porRating = false, clubeDe = (k) => k, regiaoDe = () => null } = {}) {
  let V = voltas.filter((v) => v.hi <= maxHi && v.hi !== 0 && Number.isFinite(v.sd) && (!anos || anos.includes(v.ano)));
  V = V.map((v) => {
    const sd = v.sdOficial != null && Number.isFinite(v.sdOficial) ? v.sdOficial : v.sd;
    const c = v.key + "|" + v.tee + "|" + v.sx + (porRating ? "|" + v.cr + "/" + v.slope : "");
    return { ...v, y: sd - v.hi, j: v.fed + "|" + v.ano, c, m: v.data.slice(5, 7), f: tipoDeProva(v) };
  });
  // Prova (o grupo do bootstrap, do «uma prova pesa demais» e do mínimo de provas) = o TORNEIO,
  // juntando as categorias do mesmo campo e dia (partilham o tempo). 2.ª verificação, 02/12/2026:
  // contar dias em vez de torneios fazia de um torneio de 3 dias três «provas independentes».
  {
    const pai = new Map();
    const raiz = (x) => { while (pai.get(x) !== x) { pai.set(x, pai.get(pai.get(x))); x = pai.get(x); } return x; };
    const junta = (a, b) => { for (const z of [a, b]) if (!pai.has(z)) pai.set(z, z); const ra = raiz(a), rb = raiz(b); if (ra !== rb) pai.set(ra, rb); };
    for (const v of V) junta("t:" + (v.tid || v.prova), "d:" + v.key + "|" + v.data);
    for (const v of V) v.prova = raiz("t:" + (v.tid || v.prova));
  }
  if (semCasa) {
    const porFed = {}, porFedClube = {}, porFedRegiao = {};
    for (const v of V) {
      porFed[v.fed] = (porFed[v.fed] || 0) + 1;
      const cl = v.fed + "|" + clubeDe(v.key);
      porFedClube[cl] = (porFedClube[cl] || 0) + 1;
      const rg = regiaoDe(v.key);
      if (rg) porFedRegiao[v.fed + "|" + rg] = (porFedRegiao[v.fed + "|" + rg] || 0) + 1;
    }
    V = V.filter((v) => {
      const c = porFedClube[v.fed + "|" + clubeDe(v.key)];
      if (c >= 4 && c / porFed[v.fed] >= 0.4) return false;
      const rg = regiaoDe(v.key);
      return !(rg && porFedRegiao[v.fed + "|" + rg] / porFed[v.fed] >= 0.25);
    });
  }
  const cnt = {};
  for (const v of V) cnt[v.j] = (cnt[v.j] || 0) + 1;
  return V.filter((v) => cnt[v.j] >= minJogAno);
}

function factor(V, k) {
  const L = [...new Set(V.map((v) => v[k]))];
  const ix = new Map(L.map((x, i) => [x, i]));
  return { L, v: Int32Array.from(V.map((v) => ix.get(v[k]))), ix };
}

/**
 * Prepara a matriz do modelo a partir das voltas filtradas. Opcional: uma tendência linear por
 * grupo (`tendencia: { t: v => número, grupo: v => texto }`) — na USKids, o que os miúdos melhoram
 * ao longo do ano, uma taxa por escalão (02/12/2026: doze meses por escalão confundiam Dezembro com
 * o Holiday Classic, que é sempre no PGA National).
 */
function montar(V, opcoes = {}) {
  const FJ = factor(V, "j"), FC = factor(V, "c"), FM = factor(V, "m"), FF = factor(V, "f"), FP = factor(V, "prova");
  const sxC = FC.L.map((c) => c.split("|")[2]);
  const jsx = FJ.L.map(() => null);
  for (let i = 0; i < V.length; i++) {
    // Um jogador-ano tem de jogar só marcas de UM grupo — senão a centragem por grupo estragava o ajuste.
    if (jsx[FJ.v[i]] != null && jsx[FJ.v[i]] !== V[i].sx) throw new Error(`jogador-ano ${FJ.L[FJ.v[i]]} em dois grupos (${jsx[FJ.v[i]]} e ${V[i].sx})`);
    jsx[FJ.v[i]] = V[i].sx;
  }
  const grupos = [...new Set(sxC)];
  let tend = null;
  if (opcoes.tendencia) {
    const gs = V.map(opcoes.tendencia.grupo);
    const L = [...new Set(gs)];
    const ix = new Map(L.map((x, i) => [x, i]));
    tend = { L, g: Int32Array.from(gs.map((g) => ix.get(g))), t: Float64Array.from(V.map(opcoes.tendencia.t)) };
  }
  return { V, n: V.length, y: Float64Array.from(V.map((v) => v.y)), facs: [FJ, FC, FM, FF], FP, sxC, jsx, grupos, tend };
}

/**
 * Ajusta y = a[jogador-ano] + b[marca] + m[mês] + f[tipo] por mínimos quadrados, com pesos `w`
 * (bootstrap). Resolve as equações normais por gradiente conjugado com pré-condicionador diagonal
 * (02/12/2026: os mínimos quadrados alternados levavam milhares de voltas com as 100 mil voltas da
 * USKids; a solução é a mesma). Depois fixa a identificação (centragens). Devolve os quatro
 * vectores de efeitos e o nº de iterações.
 */
function ajustar(M, w, ini) {
  const { n, y, facs, sxC, jsx } = M;
  if (!M.grupos) M.grupos = [...new Set(sxC)];
  const Q = facs.length;
  const off = [0];
  for (const F of facs) off.push(off[off.length - 1] + F.L.length);
  const T = M.tend;   // tendência linear por grupo (opcional): coeficientes no fim do vector
  const oT = off[Q];
  const P = oT + (T ? T.L.length : 0);
  const ix = facs.map((F) => F.v);
  const d = new Float64Array(P), rhs = new Float64Array(P);
  for (let i = 0; i < n; i++) {
    if (!w[i]) continue;
    for (let q = 0; q < Q; q++) { const k = off[q] + ix[q][i]; d[k] += w[i]; rhs[k] += w[i] * y[i]; }
    if (T) { const k = oT + T.g[i]; d[k] += w[i] * T.t[i] * T.t[i]; rhs[k] += w[i] * T.t[i] * y[i]; }
  }
  /** out = X'WX·b */
  const aplicar = (b, out) => {
    out.fill(0);
    for (let i = 0; i < n; i++) {
      if (!w[i]) continue;
      let s = 0;
      for (let q = 0; q < Q; q++) s += b[off[q] + ix[q][i]];
      if (T) s += b[oT + T.g[i]] * T.t[i];
      s *= w[i];
      for (let q = 0; q < Q; q++) out[off[q] + ix[q][i]] += s;
      if (T) out[oT + T.g[i]] += s * T.t[i];
    }
  };
  const x = new Float64Array(P);
  if (ini) { for (let q = 0; q < Q; q++) x.set(ini[q], off[q]); if (T && ini[Q]) x.set(ini[Q], oT); }
  const r = new Float64Array(P), z = new Float64Array(P), p = new Float64Array(P), Ap = new Float64Array(P);
  aplicar(x, Ap);
  let rz = 0, nb = 0;
  for (let k = 0; k < P; k++) { r[k] = rhs[k] - Ap[k]; z[k] = d[k] > 0 ? r[k] / d[k] : 0; p[k] = z[k]; rz += r[k] * z[k]; nb += rhs[k] * rhs[k]; }
  const tol = 1e-22 * Math.max(nb, 1e-300);
  let it = 0;
  for (; it < 5000 && rz > 0; it++) {
    aplicar(p, Ap);
    let pAp = 0;
    for (let k = 0; k < P; k++) pAp += p[k] * Ap[k];
    if (!(pAp > 0)) break;
    const alfa = rz / pAp;
    let rr = 0;
    for (let k = 0; k < P; k++) { x[k] += alfa * p[k]; r[k] -= alfa * Ap[k]; rr += r[k] * r[k]; }
    if (rr <= tol) { it++; break; }
    let rzN = 0;
    for (let k = 0; k < P; k++) { z[k] = d[k] > 0 ? r[k] / d[k] : 0; rzN += r[k] * z[k]; }
    const beta = rzN / rz;
    rz = rzN;
    for (let k = 0; k < P; k++) p[k] = z[k] + beta * p[k];
  }
  const ef = facs.map((F, q) => x.slice(off[q], off[q + 1]));
  if (T) ef.push(x.slice(oT, P));
  {
    // Marcas centradas por GRUPO — o sexo em Portugal, o escalão na USKids — (o nível passa para os
    // jogadores desse grupo; os grupos não partilham jogadores, por isso cada um tem a sua escala);
    // mês e tipo no geral.
    for (const sx of M.grupos) {
      let s = 0, W = 0;
      for (let i = 0; i < n; i++) if (w[i] && sxC[facs[1].v[i]] === sx) { s += w[i] * ef[1][facs[1].v[i]]; W += w[i]; }
      const m = W ? s / W : 0;
      for (let k = 0; k < facs[1].L.length; k++) if (sxC[k] === sx) ef[1][k] -= m;
      for (let k = 0; k < facs[0].L.length; k++) if (jsx[k] === sx) ef[0][k] += m;
    }
    for (const q of [2, 3]) {
      let s = 0, W = 0;
      for (let i = 0; i < n; i++) if (w[i]) { s += w[i] * ef[q][facs[q].v[i]]; W += w[i]; }
      const m = W ? s / W : 0;
      for (let k = 0; k < facs[q].L.length; k++) ef[q][k] -= m;
      for (let k = 0; k < facs[0].L.length; k++) ef[0][k] += m;
    }
  }
  return { ef, it };
}

/** Gerador determinista (as mesmas contas dão sempre o mesmo resultado). */
function gerador(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
}

/**
 * Marcas ligadas à componente principal do seu grupo, com os pesos `w` (union-find jogador-ano ↔
 * marca). Uma marca desligada não tem efeito identificado — numa reamostragem do bootstrap pode
 * ficar assim e o valor dela é arbitrário.
 */
function marcasLigadas(M, w) {
  const [FJ, FC] = M.facs;
  const nJ = FJ.L.length, pai = Int32Array.from({ length: nJ + FC.L.length }, (_, i) => i);
  const raiz = (x) => { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; };
  for (let i = 0; i < M.n; i++) if (w[i]) { const a = raiz(FJ.v[i]), b = raiz(nJ + FC.v[i]); if (a !== b) pai[a] = b; }
  const tam = new Map(), melhor = new Map();
  for (let k = 0; k < FC.L.length; k++) { const r = raiz(nJ + k); tam.set(r, (tam.get(r) || 0) + 1); }
  for (let k = 0; k < FC.L.length; k++) {
    const r = raiz(nJ + k), g = M.sxC[k];
    if (!melhor.has(g) || tam.get(r) > tam.get(melhor.get(g))) melhor.set(g, r);
  }
  return FC.L.map((_, k) => raiz(nJ + k) === melhor.get(M.sxC[k]));
}

/**
 * Bootstrap por grupos: B reamostragens (com reposição) das PROVAS (`porQue: "prova"`) ou dos
 * JOGADORES (`porQue: "jogador"`); devolve os efeitos das marcas em cada uma. As voltas do mesmo
 * dia de prova partilham o tempo e o campo; as do mesmo jogador partilham um handicap que pode não
 * acompanhar a forma — por isso a incerteza publicada é a MAIOR das duas.
 */
function bootstrap(M, base, B, seed = 424242, porQue = "prova") {
  const rnd = gerador(seed);
  const { n, facs, FP } = M;
  const G = porQue === "jogador" ? (() => { const L = [...new Set(M.V.map((v) => v.fed))]; const ix = new Map(L.map((x, i) => [x, i])); return { L, v: Int32Array.from(M.V.map((v) => ix.get(v.fed))) }; })() : FP;
  const porGrupo = G.L.map(() => []);
  for (let i = 0; i < n; i++) porGrupo[G.v[i]].push(i);
  const amostras = facs[1].L.map(() => []);
  for (let r = 0; r < B; r++) {
    const w = new Float64Array(n);
    for (let d = 0; d < G.L.length; d++) { const dd = Math.floor(rnd() * G.L.length); for (const i of porGrupo[dd]) w[i]++; }
    const A = ajustar(M, w, base.ef);
    const lig = marcasLigadas(M, w);
    for (let k = 0; k < facs[1].L.length; k++) if (lig[k]) amostras[k].push(A.ef[1][k]);
  }
  return amostras;
}

/** Benjamini-Hochberg: quais dos p-valores passam com uma taxa de falsas descobertas `q`. */
function benjaminiHochberg(ps, q) {
  const ord = ps.map((p, i) => [p, i]).filter(([p]) => Number.isFinite(p)).sort((a, b) => a[0] - b[0]);
  const m = ord.length;
  let corte = -1;
  ord.forEach(([p], r) => { if (p <= ((r + 1) / m) * q) corte = r; });
  const ok = ps.map(() => false);
  for (let r = 0; r <= corte; r++) ok[ord[r][1]] = true;
  return ok;
}
/** p-valor bilateral de um z (normal). */
function pNormal(z) {
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 1 - erf;
}

const media = (a) => a.reduce((s, x) => s + x, 0) / a.length;
function desvio(a) { const m = media(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); }
function quantil(a, p) { const s = a.slice().sort((x, z) => x - z); const h = (s.length - 1) * p, lo = Math.floor(h); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (h - lo); }

/** Critérios do «estado» de uma marca (o que a tabela mostra como fidedigno ou não). */
const CRITERIOS = { minVoltas: 20, minProvas: 5, minJogadores: 8, fdr: 0.1, maxPesoProva: 0.6, maxPesoJogador: 0.4, minVoltasSemCasa: 20, minFracaoSemCasa: 0.5, minAmostras: 50 };

/** Valor crítico t de Student a 95 % (bilateral) com `gl` graus de liberdade. Com poucos torneios a
 *  incerteza por grupos é ela própria incerta: o limiar sobe (2.ª verificação, 02/12/2026). */
const T975 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045, 2.042];
function tCrit(gl) {
  if (!(gl >= 1)) return Infinity;
  return gl <= 30 ? T975[Math.floor(gl) - 1] : 1.96 + 2.4 / gl;
}
/** O limiar da marca: t com (torneios − 1) graus de liberdade. */
const limiar = (r) => tCrit(r.provas - 1);

/** A marca é elegível para o teste (tem dados para se tirar conclusão)? */
const elegivel = (r, C = CRITERIOS) => !r.desligada && r.n >= C.minVoltas && r.provas >= C.minProvas && (r.jogadores == null || r.jogadores >= C.minJogadores) && r.se != null;

/**
 * O estado de uma marca, por esta ordem:
 * - «insuficiente»   — menos de 20 voltas, de 5 torneios ou de 8 jogadores (ou desligada da rede);
 * - «sem-diferenca»  — não se distingue do zero: |efeito| < t(torneios − 1) erros-padrão, ou não passa a
 *                      correcção para comparações múltiplas (Benjamini-Hochberg, `r.significativo === false`);
 * - «concentrado»    — um torneio tem ≥ 60 % das voltas, um jogador ≥ 40 %, ou o efeito não se aguenta sem
 *                      o torneio com mais voltas (`r.lopoOk === false`);
 * - «sem-visitantes» — sem os «da casa» há menos de 20 voltas: não dá para separar o campo de quem o conhece;
 * - «casa»           — sem os «da casa» o efeito some, troca de sinal ou fica em menos de metade;
 * - «modalidade»     — o sinal troca entre provas Stableford e as outras (`r.modalidadeOk === false`);
 * - «modelo»         — muda com outra maneira razoável de fazer as contas (`r.especOk === false`);
 * - «confirmado»     — passa tudo.
 */
function estadoDaMarca(r, C = CRITERIOS) {
  if (!elegivel(r, C)) return "insuficiente";
  if (Math.abs(r.ef / r.se) < limiar(r) || r.significativo === false) return "sem-diferenca";
  if (r.maxProva / r.n >= C.maxPesoProva || (r.maxJogador != null && r.maxJogador / r.n >= C.maxPesoJogador) || r.lopoOk === false) return "concentrado";
  if (r.nSemCasa != null && r.nSemCasa < C.minVoltasSemCasa) return "sem-visitantes";
  if (r.efSemCasa == null || Math.sign(r.efSemCasa) !== Math.sign(r.ef) || Math.abs(r.efSemCasa) < C.minFracaoSemCasa * Math.abs(r.ef)) return "casa";
  if (r.modalidadeOk === false) return "modalidade";
  if (r.especOk === false) return "modelo";
  return "confirmado";
}

/** Resíduo de uma volta depois de tirar tudo menos a marca (jogador-ano, mês, tipo, tendência). */
function residuoSemMarca(M, A, i) {
  const [FJ, , FM, FF] = M.facs;
  let r = M.y[i] - A.ef[0][FJ.v[i]] - A.ef[2][FM.v[i]] - A.ef[3][FF.v[i]];
  if (M.tend && A.ef[4]) r -= A.ef[4][M.tend.g[i]] * M.tend.t[i];
  return r;
}

/**
 * Tudo o que a tabela publica de cada marca, igual para Portugal e para a USKids:
 * efeito, erro-padrão = o MAIOR do bootstrap por prova e do bootstrap por jogador, intervalo 95 %
 * (efeito ± 1,96 erros-padrão: o mesmo critério do teste), o efeito sem os da casa, a correcção de
 * Benjamini-Hochberg (taxa de falsas descobertas 10 %), o efeito sem a prova com mais voltas
 * (re-ajustado) e, se `eStableford` for dado, o sinal nas provas Stableford e nas outras.
 *
 * P = { M, A } (todas as voltas) · S = { M, A } (sem os da casa). Devolve um objecto por marca de
 * P.M (índice k), com `estado`.
 */
function avaliarMarcas(P, S, { B = 300, seed = 424242, eStableford = null, minVoltasLinha = 1, alternativa = null, C = CRITERIOS } = {}) {
  const { M, A } = P;
  const FC = M.facs[1];
  const ligada = marcasLigadas(M, new Float64Array(M.n).fill(1));
  const porMarca = FC.L.map(() => []);
  for (let i = 0; i < M.n; i++) porMarca[FC.v[i]].push(i);
  const bp = bootstrap(M, A, B, seed, "prova");
  const bj = bootstrap(M, A, B, seed + 1, "jogador");
  const kS = new Map(S.M.facs[1].L.map((c, k) => [c, k]));
  const nS = {};
  for (const v of S.M.V) nS[v.c] = (nS[v.c] || 0) + 1;

  const out = FC.L.map((c, k) => {
    const idx = porMarca[k];
    if (idx.length < minVoltasLinha) return null;
    const porProva = {}, porJog = {};
    for (const i of idx) {
      const r = residuoSemMarca(M, A, i);
      (porProva[M.V[i].prova] ||= []).push(r);
      porJog[M.V[i].fed] = (porJog[M.V[i].fed] || 0) + 1;
    }
    const provas = Object.entries(porProva);
    const seP = bp[k].length >= C.minAmostras ? desvio(bp[k]) : null;
    const seJ = bj[k].length >= C.minAmostras ? desvio(bj[k]) : null;
    const se = seP != null && seJ != null ? Math.max(seP, seJ) : null;
    const ef = A.ef[1][k];
    const ks = kS.get(c);
    const maiorProva = provas.reduce((m, p) => (p[1].length > m[1].length ? p : m), provas[0]);
    return {
      k, c, n: idx.length, jogadores: Object.keys(porJog).length, provas: provas.length, desligada: !ligada[k],
      maxProva: maiorProva[1].length, maiorProva: maiorProva[0], maxJogador: Math.max(...Object.values(porJog)),
      provasAbaixo: provas.filter(([, x]) => media(x) < 0).length, provasAcima: provas.filter(([, x]) => media(x) > 0).length,
      ef, se, seProva: seP, seJogador: seJ,
      icLo: se != null ? ef - tCrit(provas.length - 1) * se : null, icHi: se != null ? ef + tCrit(provas.length - 1) * se : null,
      efSemCasa: ks != null ? S.A.ef[1][ks] : null, nSemCasa: nS[c] || 0,
    };
  });

  // Comparações múltiplas: Benjamini-Hochberg sobre as marcas elegíveis.
  const eleg = out.filter((r) => r && elegivel(r, C));
  const ok = benjaminiHochberg(eleg.map((r) => pNormal(r.ef / r.se)), C.fdr);
  eleg.forEach((r, i) => { r.p = pNormal(r.ef / r.se); r.significativo = ok[i] && Math.abs(r.ef / r.se) >= limiar(r); });
  // Outra especificação razoável (ex.: USKids com a época de Setembro a Agosto): tem de dar o mesmo.
  const kAlt = alternativa ? new Map(alternativa.M.facs[1].L.map((c, k) => [c, k])) : null;

  for (const r of eleg) {
    if (!r.significativo) continue;
    // Sem a prova com mais voltas (re-ajuste): tem de manter o sinal e |efeito| ≥ z × erro-padrão.
    const w = new Float64Array(M.n).fill(1);
    for (let i = 0; i < M.n; i++) if (M.V[i].prova === r.maiorProva) w[i] = 0;
    const L = ajustar(M, w, A.ef);
    r.efSemMaiorProva = L.ef[1][r.k];
    r.lopoOk = marcasLigadas(M, w)[r.k] && Math.sign(r.efSemMaiorProva) === Math.sign(r.ef) && Math.abs(r.efSemMaiorProva) >= limiar(r) * r.se;
    if (kAlt) {
      const ka = kAlt.get(r.c);
      r.efAlternativo = ka != null ? alternativa.A.ef[1][ka] : null;
      r.especOk = r.efAlternativo != null && Math.sign(r.efAlternativo) === Math.sign(r.ef) && Math.abs(r.efAlternativo) >= limiar(r) * r.se;
    }
    // Modalidade: o sinal nas provas Stableford e nas outras (quando as duas têm dados).
    if (eStableford) {
      const st = [], ou = [], pst = new Set(), pou = new Set();
      for (const i of porMarca[r.k]) {
        const x = residuoSemMarca(M, A, i);
        if (eStableford(M.V[i])) { st.push(x); pst.add(M.V[i].prova); } else { ou.push(x); pou.add(M.V[i].prova); }
      }
      if (st.length >= C.minVoltas && ou.length >= C.minVoltas && pst.size >= C.minProvas && pou.size >= C.minProvas) {
        r.efStableford = media(st); r.efOutras = media(ou);
        r.modalidadeOk = Math.sign(r.efStableford) === Math.sign(r.ef) && Math.sign(r.efOutras) === Math.sign(r.ef);
      }
    }
  }
  for (const r of out) if (r) { r.estado = estadoDaMarca(r, C); if (r.desligada) r.ef = null; }
  return out;
}

module.exports = { tipoDeProva, filtrar, montar, ajustar, bootstrap, marcasLigadas, benjaminiHochberg, pNormal, tCrit, residuoSemMarca, avaliarMarcas, gerador, media, desvio, quantil, CRITERIOS, elegivel, estadoDaMarca };
