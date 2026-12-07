/* ===== Separador «🇪🇺 Probabilidade de pontuar no EGR» =====
   Lê /data/pja-egr-provas.json (scripts/build-pja-egr.js) e mostra, por escalão
   (U14, U16, U18, U21), as provas do European Golf Rankings (EGR) de 2025 e 2026
   juntas por circuito: quem pode entrar, o limite de handicap, quantos pontos e
   que lugar daria um nível de jogo (pancadas por volta acima do CR), e as provas
   que mais pontos dariam a um jogador com esse nível e esse handicap.
   O aspecto é o da app (classes de /data/pja-estilo.css). Pedido da Mariana, 07/12/2026. */

export const ESCS = ["U14", "U16", "U18", "U21"];
const EST = { sim: "Aberta", condicao: "Com limite", nao: "Fechada", selecao: "Só selecção", confirmar: "Por confirmar", varia: "Várias" };
const MES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const NIVEIS = [0, 3, 6, 9, 12, 15];
const OMISSAO = { esc: "U14", niv: 12, hcp: null, acima: false, so: false, gjg: true, pt: false }; // por omissão só o escalão escolhido (ela, 07/12: «no U14 estás a mostrar provas U18»)

/* ---------- utilitários (puros, testados) ---------- */
export function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
export function fmtInt(x) { return x == null || isNaN(x) ? "—" : Math.round(x).toLocaleString("pt-PT"); }
/** «+12.5» / «−0.4» (ponto decimal, como no resto do site). */
export function fmtSobreCR(x) { return x == null || isNaN(x) ? "—" : (x < 0 ? "−" : "+") + Math.abs(x).toFixed(1); }
export function fmtHcpMax(h) { return h == null ? "" : h <= 0 && h !== 0 ? "+" + Math.abs(h).toFixed(1) : h.toFixed(1); }
export function fmtData(iso) { if (!iso) return "—"; const [a, m, d] = iso.split("-"); return +d + " " + MES_C[+m - 1] + " " + a; }

export function pontos(e, niv) { const v = e && e.est && e.est[niv]; return v ? v[1] : null; }
export function lugar(e, niv) { const v = e && e.est && e.est[niv]; return v ? v[0] : null; }

/** Pode entrar com este handicap? (sem handicap escolhido, «com limite» conta como sim). */
export function podeEntrar(c, hcp) {
  const e = c.eleg || {};
  if (e.estado === "sim") return e.hcp == null || hcp == null || hcp <= e.hcp;
  if (e.estado === "condicao") return e.hcp == null || hcp == null || hcp <= e.hcp;
  return false;
}
/** Os escalões onde um jogador do escalão `e` pode jogar (o dele e, se `acima`, os mais velhos). */
/** O handicap com que se vê quem pode entrar: o escolhido ou, sem ele, o nível (quem joga a +12 do CR
   não tem handicap 1.4 — sem isto as provas de elite apareciam como «fáceis»). */
/**
 * A data de 2027 a mostrar numa linha. Circuitos com várias datas («a · b · c»): para uma prova,
 * a data cujo texto partilha mais palavras com o nome dela; sem nenhuma (ou para o circuito
 * inteiro), «N datas» — a lista toda está no detalhe do circuito.
 */
export function data2027(datas, nome) {
  if (!datas) return "";
  const seg = datas.split(" · ");
  if (seg.length === 1) return datas;
  if (nome) {
    const pal = String(nome).toLowerCase().split(/[^a-zà-ÿ0-9]+/).filter((w) => w.length >= 4 && !["junior", "tour", "boys", "golf"].includes(w));
    let melhor = null, pts = 0;
    // uma palavra genérica sozinha («Park», «Open») não chega: Hilton Park ≠ Forrester Park
    const GEN = ["park", "open", "royal", "club", "international", "european", "masters", "trophy", "series", "championship", "cup"];
    for (const s of seg) {
      const ws = pal.filter((w) => s.toLowerCase().includes(w));
      const n = ws.length >= 2 || ws.some((w) => !GEN.includes(w)) ? ws.length : 0;
      if (n > pts) { pts = n; melhor = s; }
    }
    if (melhor) return melhor;
  }
  return seg.length + " datas (ver o circuito)";
}
/** O handicap escrito («6.4», «6,4», «+2» = −2); vazio ou inválido → null. */
export function lerHcp(v) { const s = String(v == null ? "" : v).trim().replace(",", "."); if (s === "" || isNaN(+s)) return null; return s.startsWith("+") ? -Math.abs(+s) : +s; }
export function hcpUsado(st) { return st.hcp != null ? st.hcp : st.niv; }
export function escaloesDoJogador(e, acima) { const i = ESCS.indexOf(e); return acima ? ESCS.slice(i) : [e]; }
/** «U23» do EGR = provas abertas a todas as idades até aos 23 (quase todas da Global Junior Golf). */
export const TODAS = "U23";
/** Os escalões cujas provas se vêem: os do jogador e, com `gjg`, as abertas a todas as idades. */
export function escaloesVistos(st) { return escaloesDoJogador(st.esc, st.acima).concat(st.gjg ? [TODAS] : []); }
/** A edição passa o filtro «Só provas em Portugal»? */
export function passaPT(e, st) { return !st.pt || e.pais === "PRT"; }
const PAISES = { PRT: "Portugal", ESP: "Espanha", DEU: "Alemanha", FRA: "França", ITA: "Itália", ENG: "Inglaterra", SCO: "Escócia", WAL: "País de Gales", IRL: "Irlanda", NIR: "Irlanda do Norte", NLD: "Países Baixos", BEL: "Bélgica", DNK: "Dinamarca", SWE: "Suécia", NOR: "Noruega", FIN: "Finlândia", ISL: "Islândia", POL: "Polónia", CZE: "Chéquia", SVK: "Eslováquia", AUT: "Áustria", CHE: "Suíça", HUN: "Hungria", EST: "Estónia", LVA: "Letónia", LTU: "Lituânia", MLT: "Malta", GRC: "Grécia", TUR: "Turquia", CYP: "Chipre", ZAF: "África do Sul", MUS: "Maurícia", ARE: "Emirados Árabes Unidos", CAN: "Canadá", USA: "Estados Unidos", SVN: "Eslovénia", HRV: "Croácia", BGR: "Bulgária", ROU: "Roménia", LUX: "Luxemburgo", MAR: "Marrocos" };
export function nomePais(cod) { return cod ? PAISES[cod] || cod : ""; }
/** O ano mais recente com resultados de um circuito e as suas edições. */
export function recentes(c, st = {}) {
  const com = c.eds.filter((e) => e.N && passaPT(e, st));
  if (!com.length) return { ano: null, eds: [] };
  const ano = Math.max(...com.map((e) => e.ano));
  return { ano, eds: com.filter((e) => e.ano === ano) };
}
/** Lugar no ranking de hoje de quem somasse `t` pontos (ranking = pontos por ordem). */
export function lugarPorTotal(ranking, t) { let i = 0; while (i < ranking.length && ranking[i] > t) i++; return i + 1; }

/**
 * As provas que mais pontos dariam: edições do último ano, nos escalões em que o jogador pode
 * jogar, onde pode entrar. A mesma prova noutro quadro nos mesmos dias (`mesma`) e as provas que
 * em 2027 calham nos mesmos dias (`choca`) contam uma vez só — fica a que dá mais.
 */
export function melhores(D, st) {
  const escs = escaloesVistos(st);
  // A época mais recente que tenha provas que dêem pontos (com o filtro Portugal, 2026 pode não ter nenhuma).
  let t = [], ano = Math.max(...D.anos);
  for (const a of D.anos.slice().sort((x, y) => y - x)) {
    t = [];
    for (const c of D.circuitos) {
      if (!escs.includes(c.esc) || !podeEntrar(c, hcpUsado(st))) continue;
      for (const e of c.eds) if (e.ano === a && e.N && passaPT(e, st) && pontos(e, st.niv) > 0) t.push({ c, e });
    }
    ano = a;
    if (t.length) break;
  }
  t.sort((a, b) => pontos(b.e, st.niv) - pontos(a.e, st.niv));
  const vistos = new Set(), out = [];
  const contam = (D.escaloes[st.esc] || {}).contam || 8;
  for (const x of t) {
    const k = (x.c.mesma || x.c.chave) + "|" + x.e.ini;
    if (vistos.has(k)) continue;
    vistos.add(k);
    const kx = x.c.mesma || x.c.chave;
    const choca = out.some((y) => { const ky = y.c.mesma || y.c.chave; return (x.c.eleg.choca || []).includes(ky) || (y.c.eleg.choca || []).includes(kx); });
    if (choca) continue;
    out.push(x);
    if (out.length >= contam) break;
  }
  out.ano = ano;
  return out;
}

/** «#egr?esc=U16&niv=9&hcp=6.4&acima=1&so=1» → estado. */
export function lerEndereco(h) {
  const st = { ...OMISSAO };
  const m = /^#egr\??(.*)$/.exec(h || "");
  if (!m) return st;
  for (const par of m[1].split("&")) {
    const [k, v] = par.split("=").map(decodeURIComponent);
    if (k === "esc" && ESCS.includes(v)) st.esc = v;
    if (k === "niv" && v !== "" && NIVEIS.includes(+v)) st.niv = +v;
    if (k === "hcp" && v !== "" && !isNaN(+v)) st.hcp = +v;
    if (k === "acima") st.acima = v === "1";
    if (k === "so") st.so = v === "1";
    if (k === "gjg") st.gjg = v !== "0";
    if (k === "pt") st.pt = v === "1";
  }
  return st;
}
export function escreverEndereco(st) {
  const q = [];
  if (st.esc !== OMISSAO.esc) q.push("esc=" + st.esc);
  if (st.niv !== OMISSAO.niv) q.push("niv=" + st.niv);
  if (st.hcp != null) q.push("hcp=" + st.hcp);
  if (st.acima) q.push("acima=1");
  if (st.so) q.push("so=1");
  if (!st.gjg) q.push("gjg=0");
  if (st.pt) q.push("pt=1");
  return "#egr" + (q.length ? "?" + q.join("&") : "");
}

/* ---------- desenho ---------- */
function link(id, txt) { return '<a href="https://www.europeangolfrankings.com/events/' + esc(id) + '" target="_blank" rel="noopener">' + esc(txt) + " ↗</a>"; }
/** A entrada (pílula) e, por baixo, o preço de inscrição quando se sabe. */
function entrada(c, hcp) { return pill(c, hcp) + (c.eleg.preco ? '<div class="eg-preco muted">' + esc(c.eleg.preco) + "</div>" : ""); }
function pill(c, hcp) {
  const e = c.eleg || {};
  if ((e.estado === "sim" || e.estado === "condicao") && e.hcp != null && hcp != null && hcp > e.hcp) return '<span class="eg-tag eg-nao">Pede HCP ≤ ' + fmtHcpMax(e.hcp) + "</span>";
  return '<span class="eg-tag eg-' + esc(e.estado) + '">' + EST[e.estado] + (e.hcp != null && e.estado === "condicao" ? " · HCP ≤ " + fmtHcpMax(e.hcp) : "") + "</span>";
}
function botoes(rotulo, attr, itens, ativo) {
  return '<div class="filter-pill-row"><span class="muted eg-rot">' + rotulo + "</span>" +
    itens.map(([k, txt]) => '<button type="button" class="tourn-tab tourn-tab-sm' + (String(k) === String(ativo) ? " active" : "") + '" ' + attr + '="' + k + '">' + txt + "</button>").join("") + "</div>";
}

function linhaCirculo(c, st) {
  const r = recentes(c, st);
  const ult = r.eds[r.eds.length - 1] || null;
  const melhor = r.eds.reduce((a, e) => Math.max(a, pontos(e, st.niv) || 0), 0);
  const somaAno = r.eds.reduce((a, e) => a + (pontos(e, st.niv) || 0), 0);
  return { c, nome: c.nome, pais: c.pais, entra: podeEntrar(c, hcpUsado(st)) ? 1 : 0, hcp: c.eleg.hcp == null ? null : c.eleg.hcp,
    datas: data2027(c.eleg.datas2027), provas: r.eds.length, ano: r.ano, N: ult && ult.N, pool: ult && ult.pool,
    corte: ult && ult.corte, lugar: ult && lugar(ult, st.niv), pts: melhor, soma: somaAno };
}

const COLS = [
  ["nome", "Circuito"], ["pais", "País"], ["entra", "Entrada e preço"], ["datas", "2027"], ["provas", "Provas", "r"], ["N", "Jogadores", "r"],
  ["pool", "Pontos em jogo", "r"], ["corte", "Pontua até", "r"], ["lugar", "Lugar", "r"], ["pts", "Pontos", "r"], ["soma", "Por ano", "r"],
];

function edicoes(c, st) {
  let h = '<div class="eg-tabw"><table class="dtable dt-compact eg-tab-e"><thead><tr><th>Prova (EGR)</th><th>Data</th><th class="r">Jogadores</th><th class="r">Pontuaram</th><th class="r">Voltas</th><th class="r">CR</th><th>Vencedor</th><th class="r">Pontos em jogo</th><th class="r">Pontua até</th><th class="r">Lugar</th><th class="r">Pontos</th></tr></thead><tbody>';
  for (const e of c.eds.slice().reverse().filter((e) => passaPT(e, st))) {
    h += "<tr><td>" + link(e.id, e.nome) + "</td><td>" + fmtData(e.ini) + '</td><td class="r">' + (e.N || "sem resultados") + '</td><td class="r">' + (e.N ? e.pontuaram : "") +
      '</td><td class="r">' + (e.voltas || "") + '</td><td class="r">' + (e.cr == null ? "—" : e.cr.toFixed(1)) + "</td><td>" + esc(e.vencedor || "") +
      '</td><td class="r">' + fmtInt(e.pool) + '</td><td class="r">' + fmtSobreCR(e.corte) + '</td><td class="r">' + (lugar(e, st.niv) ? lugar(e, st.niv) + ".º" : "—") +
      '</td><td class="r' + (pontos(e, st.niv) ? "" : " muted") + '"><b>' + fmtInt(pontos(e, st.niv)) + "</b></td></tr>";
  }
  return h + "</tbody></table></div>";
}

export function iniciarEgr(raiz) {
  let D = null;
  let st = lerEndereco(location.hash);
  const abertos = new Set();
  let ord = { k: "pts", dir: "desc" };
  raiz.innerHTML = '<div class="pv-estado">A carregar as provas do European Golf Rankings…</div>';

  const gravar = () => { const novo = escreverEndereco(st); if (location.hash !== novo) { try { history.replaceState(null, "", location.pathname + location.search + novo); } catch { /* ignora */ } } };

  function desenhar() {
    const E = D.escaloes[st.esc];
    const rk = D.ranking[st.esc] || [];
    const ultimo = Math.max(...D.anos);
    let h = '<p class="pv-intro">Provas de rapazes do <b>European Golf Rankings</b> (EGR) de ' + D.anos.join(" e ") + ", juntas por circuito, com quem pode entrar e quantos pontos daria um nível de jogo. " +
      "O <b>nível</b> é a média por volta acima do <b>CR</b> do campo (ex.: quem faz 84 num campo de CR 72 joga a +12). Escolha o escalão, o nível e o handicap: é uma simulação para qualquer jogador. Carregue num circuito para ver as edições e as condições de entrada.</p>";
    h += botoes("Escalão:", "data-esc", ESCS.map((e) => [e, e + ' <span class="muted">' + D.escaloes[e].idades + "</span>"]), st.esc);
    h += botoes("Nível:", "data-niv", D.niveis.map((n) => [n, "+" + n]), st.niv);
    h += '<div class="filter-pill-row"><span class="muted eg-rot">Handicap:</span><input type="text" inputmode="decimal" class="eg-hcp" id="eg-hcp" placeholder="= nível" value="' + (st.hcp == null ? "" : st.hcp) + '">' +
      '<button type="button" class="tourn-tab tourn-tab-sm' + (st.acima ? " active" : "") + '" data-acima="1">Incluir provas dos escalões acima</button>' +
      '<button type="button" class="tourn-tab tourn-tab-sm' + (st.so ? " active" : "") + '" data-so="1">Só onde pode entrar</button>' +
      '<button type="button" class="tourn-tab tourn-tab-sm' + (st.gjg ? " active" : "") + '" data-gjg="1">Incluir Global Junior Golf (todas as idades)</button>' +
      '<button type="button" class="tourn-tab tourn-tab-sm' + (st.pt ? " active" : "") + '" data-pt="1">🇵🇹 Só provas em Portugal</button></div>';

    h += '<ul class="eg-regras muted">' +
      "<li>No ranking contam as <b>" + E.contam + " melhores provas</b> (" + st.esc + "). Os pontos de cada prova dependem da força do campo (handicaps dos jogadores).</li>" +
      "<li><b>Desde 2026, os Majors e os campeonatos nacionais dão pontos a todo o campo</b>, também a quem falha o corte. Aí o difícil é o limite de handicap para entrar.</li>" +
      "<li><b>Jogar num escalão acima conta</b>: os pontos entram no ranking do escalão do jogador. As provas da <b>Global Junior Golf</b> são abertas a todas as idades até aos 23 anos e também contam.</li>" +
      "<li>«Pontua até» = a média sobre o CR do último jogador que levou pontos. «Lugar» e «Pontos» = os dos jogadores que fizeram essa média na edição de " + ultimo + " (estimativa: depende do campo de cada ano).</li></ul>";

    // As melhores provas
    const m = melhores(D, st);
    const tot = m.reduce((a, x) => a + pontos(x.e, st.niv), 0);
    h += '<div class="kpi-row">' +
      kpi("Provas " + st.esc + " no EGR" + (st.pt ? " em Portugal" : ""), D.circuitos.filter((c) => c.esc === st.esc).reduce((a, c) => a + c.eds.filter((e) => passaPT(e, st)).length, 0), D.anos.join("–")) +
      kpi("Circuitos onde pode entrar", D.circuitos.filter((c) => c.esc === st.esc && podeEntrar(c, hcpUsado(st))).length + " de " + D.circuitos.filter((c) => c.esc === st.esc).length, st.hcp == null ? "handicap = nível (" + st.niv + ")" : "com handicap " + fmtHcpMax(st.hcp)) +
      kpi("Pontos nessas " + m.length + " provas", fmtInt(tot) + " pts", "a jogar a +" + st.niv) +
      kpi("Com esses pontos ficava em", (m.length ? lugarPorTotal(rk, tot) + ".º" : "—"), "no ranking " + st.esc + " do EGR de hoje, entre " + fmtInt(rk.length) + " rapazes") + "</div>";
    h += '<h3 class="h-sm section-title">' + (m.length === 1 ? "A prova que mais pontos daria" : "As " + m.length + " provas que mais pontos dariam") + " a quem jogue a +" + st.niv +
      "</h3>" + (m.length && m.length < E.contam ? '<p class="pv-nota">No ranking ' + st.esc + " contam as " + E.contam + " melhores provas, mas com este nível e este handicap só há " + m.length + " em que se pode entrar e que dão pontos. «Incluir provas dos escalões acima» junta as dos mais velhos, que também contam.</p>" : "");
    if (m.length && m.ano < ultimo) h += '<p class="pv-nota">Em ' + ultimo + " não há nenhuma prova" + (st.pt ? " em Portugal" : "") + " que dê pontos com este nível e este handicap; mostram-se as de " + m.ano + ".</p>";
    if (!m.length) {
      const doEsc = D.circuitos.filter((c) => escaloesVistos(st).includes(c.esc) && c.eds.some((e) => passaPT(e, st)));
      const porConfirmar = doEsc.filter((c) => c.eleg.estado === "confirmar").length;
      h += '<div class="pv-estado">' + (st.pt && !doEsc.length ? "Não há provas " + st.esc + " do EGR em Portugal" + (st.gjg ? "." : "; com «Incluir Global Junior Golf» aparecem as da GJG jogadas em Portugal.")
        : "Nenhuma prova" + (st.pt ? " em Portugal" : "") + " com entrada confirmada dá pontos com este nível e este handicap.") + (porConfirmar
        ? " Em " + porConfirmar + " circuito" + (porConfirmar > 1 ? "s" : "") + " quem pode entrar ainda está por confirmar nos regulamentos: veja os pontos de cada um na tabela abaixo."
        : "") + "</div>";
    }
    else {
      h += '<div class="eg-tabw"><table class="dtable eg-tab-m"><thead><tr><th>#</th><th>Prova (edição de ' + m.ano + ')</th><th>Escalão</th><th>País</th><th>Data</th><th>2027</th><th>Entrada e preço</th><th class="r">Lugar</th><th class="r">Pontos</th></tr></thead><tbody>';
      m.forEach((x, i) => { h += "<tr><td>" + (i + 1) + "</td><td>" + link(x.e.id, x.e.nome) + "</td><td>" + (x.c.esc === TODAS ? "Todas" : x.c.esc) + "</td><td>" + esc(nomePais(x.e.pais) || x.c.pais) + "</td><td>" + fmtData(x.e.ini) + "</td><td>" + esc(data2027(x.c.eleg.datas2027, x.e.nome)) + "</td><td>" + entrada(x.c, hcpUsado(st)) + '</td><td class="r">' + lugar(x.e, st.niv) + '.º</td><td class="r"><b>' + fmtInt(pontos(x.e, st.niv)) + "</b></td></tr>"; });
      // o total fica por baixo da tabela: uma célula a ocupar várias colunas empurrava os pontos para fora do ecrã no telemóvel
      h += "</tbody></table></div>";
      h += '<p class="eg-total"><b>Quem jogasse estas ' + m.length + " provas a +" + st.niv + " somava " + fmtInt(tot) + " pontos e ficava hoje em " + lugarPorTotal(rk, tot) + ".º no ranking " + st.esc + " do EGR.</b></p>";
      h += '<p class="pv-nota">Quando a mesma prova tem dois quadros nos mesmos dias, ou duas provas calham nos mesmos dias em 2027, conta só a que dá mais.' + (st.acima ? " Inclui as provas dos escalões acima." : "") + "</p>";
    }

    // Circuitos do escalão
    let L = D.circuitos.filter((c) => (c.esc === st.esc || (st.gjg && c.esc === TODAS)) && c.eds.some((e) => passaPT(e, st))).map((c) => linhaCirculo(c, st)).filter((r) => !st.so || r.entra);
    L.sort((a, b) => {
      const x = a[ord.k], y = b[ord.k], d = ord.dir === "asc" ? 1 : -1;
      if (x == null || x === "") return y == null || y === "" ? 0 : 1; // vazios sempre no fim
      if (y == null || y === "") return -1;
      return typeof x === "string" ? d * x.localeCompare(y, "pt") : d * (x - y);
    });
    h += '<h3 class="h-sm section-title">Circuitos ' + st.esc + ' <span class="section-title-sub">' + L.length + "</span></h3>";
    h += '<div class="eg-tabw"><table class="dtable eg-tab-c"><thead><tr>' + COLS.map(([k, t, cl]) => '<th class="eg-ord ' + (cl || "") + '" data-ord="' + k + '">' + t + (ord.k === k ? (ord.dir === "asc" ? " ▲" : " ▼") : "") + "</th>").join("") + "</tr></thead><tbody>";
    for (const r of L) {
      const ab = abertos.has(r.c.chave);
      h += '<tr class="eg-circ' + (ab ? " eg-on" : "") + '" data-c="' + r.c.chave + '"><td><b>' + (ab ? "▾ " : "▸ ") + esc(r.nome) + "</b></td><td>" + esc(r.pais) + "</td><td>" + entrada(r.c, hcpUsado(st)) + "</td><td>" + esc(r.datas) +
        '</td><td class="r">' + r.provas + (r.ano ? ' <span class="muted">(' + r.ano + ")</span>" : "") + '</td><td class="r">' + fmtInt(r.N) + '</td><td class="r">' + fmtInt(r.pool) +
        '</td><td class="r">' + fmtSobreCR(r.corte) + '</td><td class="r">' + (r.lugar ? r.lugar + ".º" : "—") + '</td><td class="r' + (r.pts ? "" : " muted") + '"><b>' + fmtInt(r.pts) + '</b></td><td class="r' + (r.soma ? "" : " muted") + '">' + fmtInt(r.soma) + "</td></tr>";
      if (ab) h += '<tr class="eg-det"><td colspan="' + COLS.length + '"><p><b>Quem pode entrar:</b> ' + esc(r.c.eleg.texto) + (r.c.eleg.datas2027 ? " <b>2027:</b> " + esc(r.c.eleg.datas2027) + "." : "") + (r.c.eleg.preco ? " <b>Preço:</b> " + esc(r.c.eleg.preco) + "." : "") + "</p>" + edicoes(r.c, st) + "</td></tr>";
    }
    h += "</tbody></table></div>";
    h += '<p class="pv-nota">Ranking do EGR lido a ' + fmtData((D.rankingEm || "").slice(0, 10)) + " · provas e resultados de europeangolfrankings.com · quem pode entrar: regulamentos 2026, calendário EGA 2027 e páginas das provas. Os pontos são estimativas e não dispensam a consulta do regulamento de cada prova.</p>";
    raiz.innerHTML = h;
  }
  function kpi(lbl, val, sub) { return '<div class="kpi"><div class="kpi-lbl">' + lbl + '</div><div class="kpi-val">' + val + "</div>" + (sub ? '<div class="kpi-sub">' + sub + "</div>" : "") + "</div>"; }

  raiz.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-esc],[data-niv],[data-acima],[data-so],[data-gjg],[data-pt],[data-ord],tr.eg-circ");
    if (!b || !D) return;
    if (b.dataset.esc) st.esc = b.dataset.esc;
    else if (b.dataset.niv) st.niv = +b.dataset.niv;
    else if (b.dataset.acima) st.acima = !st.acima;
    else if (b.dataset.so) st.so = !st.so;
    else if (b.dataset.gjg) st.gjg = !st.gjg;
    else if (b.dataset.pt) st.pt = !st.pt;
    else if (b.dataset.ord) { const k = b.dataset.ord; ord = ord.k === k ? { k, dir: ord.dir === "asc" ? "desc" : "asc" } : { k, dir: ["nome", "pais", "datas"].includes(k) ? "asc" : "desc" }; }
    else if (b.dataset.c) { const k = b.dataset.c; if (abertos.has(k)) abertos.delete(k); else abertos.add(k); }
    gravar(); desenhar();
  });
  raiz.addEventListener("change", (ev) => {
    if (ev.target.id !== "eg-hcp" || !D) return;
    const v = ev.target.value.trim().replace(",", ".");
    st.hcp = lerHcp(v);
    gravar(); desenhar();
  });
  window.addEventListener("hashchange", () => { if (D && /^#egr/.test(location.hash)) { st = lerEndereco(location.hash); desenhar(); } });

  fetch("/data/pja-egr-provas.json?v=" + Date.now())
    .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
    .then((d) => { D = d; desenhar(); })
    .catch((e) => { raiz.innerHTML = '<div class="pv-estado">Não foi possível carregar as provas do EGR (' + esc(e.message) + ").</div>"; });
}
