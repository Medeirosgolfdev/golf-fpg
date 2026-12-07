/* ===== Separador «⛳ Provas Federação» =====
   Lê /data/pja-provas-2027.json e mostra, para cada prova do ano, a análise:
   datas, formato, preço, quem pode jogar, a marca e a distância de cada
   escalão, e o campo (buraco a buraco, resultados de referência, jogadores do
   PJA e o que falta ao green com o drive de cada um). O aspecto é o da app
   (classes e cores de /data/pja-estilo.css). Só os escalões masculinos. */

export const ESC = ["sub12", "sub14", "sub16", "sub18"];
export const ESC_NOME = { sub12: "Sub-12", sub14: "Sub-14", sub16: "Sub-16", sub18: "Sub-18" };
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIA_C = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/* Cores reais das marcas (as de shared/tee-colors.json da app). */
const COR_MARCA = { BRANCAS: "#ffffff", AMARELAS: "#ffff00", AZUIS: "#0000ff", VERMELHAS: "#ff0000", VERDES: "#008000", ROXAS: "#a000a0", PRETAS: "#000000", DOURADAS: "#daa520", LARANJAS: "#ff8000" };
const CIRC_COR = { dt: "#16a34a", dc: "#9333ea", cpg: "#7c3aed", rn: "#2563eb", nac: "#b45309", pja: "#0f766e", gjg: "#0891b2", pjt: "#db2777", intl: "#dc2626" };
const GUARDA = "pja_provas_v2";
const MIN_VOLTAS = 5;

/* ---------- utilitários (puros, testados) ---------- */
export function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
export function norm(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toUpperCase(); }
export function soma(xs) { let s = 0; for (const x of xs) s += x; return s; }
export function fmtNum(n, casas = 1) { return n == null || isNaN(n) ? "" : Number(n).toFixed(casas).replace(/\.0+$/, ""); }
/** SD a uma casa, sempre com a casa («2.0», «−0.4»). */
export function fmtSD(x) { return x == null || isNaN(x) ? "" : (x < 0 ? "−" : "") + Math.abs(x).toFixed(1); }
export function fmtTP(x, casas = 1, fixo = false) {
  if (x == null || isNaN(x)) return "";
  const v = Math.round(x * 10 ** casas) / 10 ** casas;
  if (v === 0) return "E";
  return (v > 0 ? "+" : "−") + (fixo ? Math.abs(v).toFixed(casas) : fmtNum(Math.abs(v), casas));
}
export function dataISO(d) { const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
function dia(iso) { return new Date(iso + "T12:00:00"); }
export function fmtDatas(ini, fim) {
  const a = dia(ini), b = dia(fim || ini);
  if (ini === (fim || ini)) return a.getDate() + " " + MES_C[a.getMonth()] + " " + a.getFullYear();
  if (a.getMonth() === b.getMonth()) return a.getDate() + "–" + b.getDate() + " " + MES_C[a.getMonth()] + " " + a.getFullYear();
  return a.getDate() + " " + MES_C[a.getMonth()] + " – " + b.getDate() + " " + MES_C[b.getMonth()] + " " + b.getFullYear();
}
/** Dias da semana de uma prova: «dom», «sáb–dom», «sex–dom». */
export function diasDaSemana(ini, fim) {
  const a = dia(ini), b = dia(fim || ini);
  return ini === (fim || ini) ? DIA_C[a.getDay()] : DIA_C[a.getDay()] + "–" + DIA_C[b.getDay()];
}
/** Prova de uma só volta jogada a um domingo. */
export function umaVoltaAoDomingo(p) { return p.dias === 1 && dia(p.ini).getDay() === 0; }
/** O primeiro valor em euros de um texto («Taxa 375 € …» → «375 €»), ou «Gratuito». */
export function precoCurto(txt) {
  if (!txt) return null;
  if (/^\s*gratuit/i.test(txt)) return "Gratuito"; // «Gratuito …; quem cancela paga 10 €» não é 10 €
  const m = String(txt).match(/(\d+(?:[.,]\d+)?)\s?€/);
  if (m) return m[1] + " €";
  return /gratuit/i.test(txt) ? "Gratuito" : null;
}
/** O preço da linha e do cartão: o curto da prova, senão o tirado do texto. */
function precoDe(p) { return p.precoCurto || precoCurto(p.preco); }
/** Pílula WAGR (a «p-rank» da app): «WAGR», «WAGR Sub 18», «WAGR 15–23» quando o regulamento
 *  de 2027 o diz; «WAGR 2026» quando só a lista do WAGR mostra que contou em 2026. */
export function pillWAGR(p) {
  const pill = (txt, dica) => '<span class="p p-sm p-tourn pv-wagr" title="' + esc(dica) + '">🌍 ' + esc(txt) + "</span>";
  if (p.wagr) return pill("WAGR" + (typeof p.wagr === "string" ? " " + p.wagr : ""), p.wagrFonte || "Conta para o WAGR");
  if (p.wagr2026) return pill("WAGR 2026", "Contou para o WAGR em 2026 (" + p.wagr2026 + ", na lista de torneios do WAGR); o regulamento de 2027 ainda não o diz");
  return "";
}
/** Conta para o WAGR: o regulamento de 2027 diz que sim, ou contou em 2026 (lista do WAGR). */
/** A prova já acabou (o último dia é antes de hoje). Sem datas, não. */
export function jaDecorreu(p, hoje) { return !p.semDatas && (p.fim || p.ini) < hoje; }
export function contaWAGR(p) { return Boolean(p.wagr || p.wagr2026); }
/** A frase da análise: de onde vem o WAGR. */
function notaWAGR(p) {
  if (p.wagr) return (p.wagrFonte || "Conta para o WAGR") + ".";
  if (p.wagr2026) return "Contou para o WAGR em 2026 (" + p.wagr2026 + ", na lista de torneios do WAGR); o regulamento de 2027 ainda não o diz.";
  return "";
}

/** O que falta ao green em cada pancada, com a distância do drive e da 2.ª pancada. */
export function faltaAoGreen(metros, par, drive, segunda) {
  if (!(metros > 0) || !(par > 0)) return null;
  if (par === 3) return { saida: metros, longo: drive > 0 ? metros > drive : false };
  if (!(drive > 0)) return null;
  const aposDrive = Math.max(0, metros - drive);
  if (par === 4) return { aposDrive, longo: segunda > 0 ? aposDrive > segunda : false };
  if (!(segunda > 0)) return { aposDrive };
  const aposSegunda = Math.max(0, metros - drive - segunda);
  return { aposDrive, aposSegunda, longo: aposSegunda > segunda };
}

/** Buracos para atacar (mais fáceis) e defender (mais difíceis), pela média real. */
export function atacarDefender(media, n = 3) {
  const hs = media.map((v, i) => ({ h: i + 1, v })).filter((x) => x.v != null && !isNaN(x.v));
  const ord = hs.slice().sort((a, b) => a.v - b.v || a.h - b.h);
  return { atacar: ord.slice(0, n).map((x) => x.h), defender: ord.slice(-n).reverse().map((x) => x.h) };
}

/** Médias dos comprimentos por tipo de buraco e o buraco mais comprido. */
export function resumoDistancias(m, par) {
  const out = { par3: null, par4: null, par5: null, maisComprido: null };
  for (const p of [3, 4, 5]) {
    const xs = m.filter((x, i) => par[i] === p && x > 0);
    out["par" + p] = xs.length ? Math.round(soma(xs) / xs.length) : null;
  }
  let mx = -1;
  m.forEach((x, i) => { if (x > mx) { mx = x; out.maisComprido = { buraco: i + 1, metros: x, par: par[i] }; } });
  return out;
}

/** As marcas prováveis para jovens num campo, da mais curta para a mais comprida:
 *  Vermelhas, Amarelas e Brancas (as outras ficam de fora — pedido dela). */
const PROVAVEIS = ["VERMELHAS", "AMARELAS", "BRANCAS"];
export function marcasProvaveis(tees) {
  return PROVAVEIS.map((n) => (tees || []).find((t) => norm(t.nome) === n)).filter(Boolean);
}

/** Ordenar linhas: vazios sempre no fim, nas duas direcções. */
export function ordenar(rows, key, dir) {
  return rows.slice().sort((a, b) => {
    const va = a[key], vb = b[key];
    const na = va == null || va === "" || (typeof va === "number" && isNaN(va));
    const nb = vb == null || vb === "" || (typeof vb === "number" && isNaN(vb));
    if (na && nb) return 0;
    if (na) return 1;
    if (nb) return -1;
    const c = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt");
    return dir === "asc" ? c : -c;
  });
}

/** Cor do texto sobre a cor da marca (a regra do textOnColor da app). */
export function textoSobre(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return "#fff";
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? "#111827" : "#fff";
}
function claro(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return false;
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.82;
}

/* ---------- o endereço (para partilhar) ---------- */
/** «#provas?vista=frequencia&circ=dt,cpg&prova=…» → { vista, circ, prova, … }; «#provas=<id>» também abre a prova. */
export function lerEndereco(hash) {
  const h = String(hash || "");
  const antigo = /^#provas=([\w-]+)/.exec(h);
  if (antigo) return { prova: antigo[1] };
  const m = /^#provas\?(.*)$/.exec(h);
  const out = {};
  if (m) for (const [k, v] of new URLSearchParams(m[1])) out[k] = v;
  return out;
}
/** O estado da vista → «#provas?…» (só o que não é o de omissão). */
export function escreverEndereco(e) {
  const q = [];
  if (e.vista && e.vista !== "lista") q.push("vista=" + e.vista);
  if (e.esc && e.esc.length) q.push("esc=" + e.esc.join(","));
  if (e.circ && e.circ.length) q.push("circ=" + e.circ.join(","));
  if (e.wagr) q.push("wagr=1");
  if (e.passadas) q.push("passadas=1");
  if (e.prova) {
    q.push("prova=" + encodeURIComponent(e.prova));
    if (e.aba && e.aba !== "buracos") q.push("aba=" + e.aba);
    if (e.marca) q.push("marca=" + encodeURIComponent(e.marca));
  }
  return "#provas" + (q.length ? "?" + q.join("&") : "");
}

/* ---------- peças (as da app) ---------- */
function pillEsc(e) { return '<span class="p p-' + e + '">' + ESC_NOME[e] + "</span>"; }
function pillMarca(nome, cor) {
  const hx = cor || COR_MARCA[norm(nome)] || "#9CA3AF";
  return '<span class="p p-tee' + (claro(hx) ? " tee-bd-claro" : "") + '" style="background:' + esc(hx) + ";color:" + textoSobre(hx) + '"><span class="p-tee-txt">' + esc(nome) + "</span></span>";
}
/** Pílula com a cor da marca e os metros (o nome da marca no rollover). */
function pillMetros(nome, cor, metros) {
  const hx = cor || COR_MARCA[norm(nome)] || "#9CA3AF";
  return '<span class="p p-tee' + (claro(hx) ? " tee-bd-claro" : "") + '" style="background:' + esc(hx) + ";color:" + textoSobre(hx) + '" title="' + esc(nome) + '">' + metros + " m</span>";
}
/** Pílula «9» dos buracos (a `HoleBadge` da app) numa marca de 9 buracos (Drive Challenge). */
function pillBuracos(mk) {
  if (!mk || mk.buracos !== 9) return "";
  return ' <span class="hb hb9" title="' + esc(mk.noves ? "9 buracos: do " + mk.noves.replace("-", " ao ") : "9 buracos (quais, por anunciar)") + '">9</span>';
}
/** «1–9» / «10–18» ao lado dos metros de uma marca de 9 buracos. */
export function textoNoves(mk) {
  if (!mk || mk.buracos !== 9) return "";
  if (mk.noves) return "buracos " + mk.noves.replace("-", "–");
  return mk.cartao ? "metros do cartão da prova" : "buracos por anunciar";
}
/** Os metros de uma marca; sem saber que 9 buracos se jogam, as duas metades («1877 / 1944»). */
export function metrosDaMarca(mk) {
  if (!mk) return "—";
  if (mk.metros) return String(mk.metros);
  if (Array.isArray(mk.metros9)) return mk.metros9.join(" / ");
  return "—";
}
function pillVoltas(n) { return n >= 2 && n <= 4 ? '<span class="p p-sm p-tourn p-round p-round-' + n + '">' + n + "R</span>" : ""; }
function pillCirc(p, nome) { const c = CIRC_COR[p.circ] || "#64748b"; return '<span class="pv-circ" style="color:' + c + '">' + esc(nome) + "</span>"; }
/** Nível no Ranking Nacional BPI (A, B ou C), quando a prova conta para ele. */
function etiquetaNivel(p) {
  return p.nivel ? '<span class="pv-nivel" title="' + esc("Nível " + p.nivel + " do Ranking Nacional BPI 2027" + (p.nivelNota ? ". " + p.nivelNota : "")) + '">' + (p.circ === "rn" ? "" : "Ranking Nacional · ") + "Nível " + esc(p.nivel) + "</span>" : "";
}
/** Quadro com todas as provas do Ranking Nacional, por nível, como no regulamento. */
export function quadroRN(rn) {
  if (!rn || !rn.niveis) return "";
  let h = '<div class="pv-rn"><div class="pv-rn-tit"><b>' + esc(rn.titulo) + "</b> — todas as provas que contam, por nível " +
    (rn.regulamento ? "(" + link(rn.regulamento.url, "regulamento publicado a " + rn.publicado) + ")" : "") + "</div>";
  h += '<table><thead><tr><th>Nível</th><th>Pontos (1.º · 2.º · 3.º)</th><th>Provas</th></tr></thead><tbody>';
  for (const n of rn.niveis) h += "<tr><td>" + esc(n.nivel) + "</td><td>" + esc(n.pontos) + "</td><td>" + n.provas.map(esc).join(" · ") + "</td></tr>";
  h += "</tbody></table>";
  if (rn.internacionais) h += "<p>" + esc(rn.internacionais) + "</p>";
  if (rn.mudancas) h += "<p>" + esc(rn.mudancas) + "</p>";
  return h + "</div>";
}
function link(url, txt) { return url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(txt) + " ↗</a>" : ""; }
function th(id, k, txt, st, cls) {
  const s = st.sort[id] || {};
  const ar = s.k === k ? (s.dir === "asc" ? " ▲" : " ▼") : "";
  return '<th class="pv-ord ' + (cls || "") + '" data-sort="' + id + "|" + k + '">' + txt + ar + "</th>";
}
function filtro(rotulo, grupo, itens, sel, todos) {
  return '<div class="filter-pill-row"><span class="muted pv-rot">' + rotulo + "</span>" +
    '<button type="button" class="tourn-tab tourn-tab-sm' + (sel.size === 0 ? " active" : " tourn-tab-muted") + '" data-limpar="' + grupo + '">' + todos + "</button>" +
    itens.map(([k, txt]) => '<button type="button" class="tourn-tab tourn-tab-sm' + (sel.has(k) ? " active" : "") + '" data-tog="' + grupo + "|" + k + '">' + txt + "</button>").join("") + "</div>";
}
function separadores(itens, ativo, attr, sm) {
  return '<div class="segmented-toggle' + (sm ? " seg-sm" : "") + '">' + itens.map(([k, txt]) =>
    '<button type="button" class="seg-btn' + (k === ativo ? " active" : "") + '" ' + attr + '="' + k + '"><span class="seg-label">' + txt + "</span></button>").join("") + "</div>";
}

/* ---------- resultados (os mesmos que a app publica ao vivo) ---------- */
const PT = new Set(["PT", "PRT", "POR", "PORTUGAL"]);
export function ehPortugues(pais) { return PT.has(norm(pais)); }
function numEsc(e) { const m = String(e || "").match(/\d+/); return m ? Number(m[0]) : 0; }

/** As classificações de uma prova a partir do ficheiro de resultados ao vivo da app:
 *  um grupo por lista e escalão (Rapazes Sub 23, Raparigas Sub 14…), o lugar contado
 *  dentro do grupo (empates «T»), as pancadas de cada volta e o total. */
export function resultadosDaProva(av, chaves) {
  const provas = (av && av.provas) || {};
  const ps = (chaves || []).map((k) => [k, provas[k]]).filter(([, p]) => p && Array.isArray(p.jogadores) && p.jogadores.length);
  if (!ps.length) return null;
  const grupos = [];
  let voltas = 0, aberta = null, lidoEm = null;
  for (const [k, p] of ps) {
    voltas = Math.max(voltas, p.voltas || 0);
    // Volta «aberta» atrás da última jogada (marca que ficou da leitura anterior) não conta.
    const jogadas = Math.max(0, ...p.jogadores.map((j) => (j.voltas || []).length));
    if (p.voltaAberta && p.voltaAberta >= jogadas) aberta = Math.max(aberta || 0, p.voltaAberta);
    if (p.lidoEm && (!lidoEm || p.lidoEm > lidoEm)) lidoEm = p.lidoEm;
    const porEsc = new Map();
    for (const j of p.jogadores) { const e = j.escalao || ""; if (!porEsc.has(e)) porEsc.set(e, []); porEsc.get(e).push(j); }
    const escs = [...porEsc.keys()].sort((a, b) => numEsc(b) - numEsc(a));
    for (const e of escs) {
      const js = porEsc.get(e);
      const sexo = js.some((j) => j.sexo === "F") && !js.some((j) => j.sexo === "M") ? "F" : "M";
      const linhas = js.map((j) => {
        const vs = {};
        for (const v of j.voltas || []) if (v && v.gross) vs[v.volta] = v.gross;
        const ultima = Math.max(0, ...(j.voltas || []).map((v) => v.volta || 0));
        const emJogo = aberta && ultima === aberta && j.buracos != null && j.buracos < 18;
        const total = Object.values(vs).length ? soma(Object.values(vs)) : null;
        return { nome: j.nome, clube: j.clube || "", pais: j.country || "", pt: ehPortugues(j.country), manuel: String(j.fed || "") === "52884",
          posFonte: typeof j.pos === "number" ? j.pos : null, toPar: typeof j.toPar === "number" ? j.toPar : null,
          buracos: emJogo ? j.buracos : null, nVoltas: Object.keys(vs).length, vs, total };
      });
      // Lugar dentro do grupo: 1 + quantos têm lugar melhor na lista da fonte. Quem tem
      // menos voltas do que os outros (desistiu, ficou de fora) fica sem lugar, no fim.
      const maxV = Math.max(0, ...linhas.map((l) => l.nVoltas));
      for (const l of linhas) if (l.nVoltas < maxV - (aberta ? 1 : 0)) l.posFonte = null;
      for (const l of linhas) {
        if (l.posFonte == null) { l.lugar = null; continue; }
        l.lugar = 1 + linhas.filter((o) => o.posFonte != null && o.posFonte < l.posFonte).length;
        l.empate = linhas.some((o) => o !== l && o.posFonte === l.posFonte);
      }
      for (let n = 1; n <= voltas; n++) for (const l of linhas) l["v" + n] = l.vs[n] != null ? l.vs[n] : null;
      grupos.push({ chave: k, titulo: (sexo === "F" ? "Raparigas" : "Rapazes") + (e ? " " + e.replace(/^Sub\s*/i, "Sub-") : ""), url: p.url || null, linhas });
    }
  }
  return { grupos, voltas, aberta, lidoEm };
}

/* ---------- o separador ---------- */
export function iniciarProvas(raiz, { ano = 2027 } = {}) {
  const st = { escs: new Set(), circs: new Set(), wagr: false, passadas: false, vista: "lista", aberta: null, aba: {}, marca: {}, drive: "", segunda: "", sort: {} };
  try {
    const g = JSON.parse(localStorage.getItem(GUARDA) || "{}");
    if (Array.isArray(g.escs)) st.escs = new Set(g.escs.filter((e) => ESC.includes(e)));
    st.drive = g.drive || ""; st.segunda = g.segunda || "";
  } catch (e) { /* sem armazenamento: valores por omissão */ }
  const guardar = () => { try { localStorage.setItem(GUARDA, JSON.stringify({ escs: [...st.escs], drive: st.drive, segunda: st.segunda })); } catch (e) { /* ignora */ } };
  function aplicarEndereco(e) {
    st.vista = ["lista", "comparar", "frequencia"].includes(e.vista) ? e.vista : "lista";
    st.aberta = e.prova || null;
    if (e.esc !== undefined) st.escs = new Set(String(e.esc).split(",").filter((x) => ESC.includes(x)));
    st.circs = new Set(e.circ ? String(e.circ).split(",").filter(Boolean) : []);
    st.wagr = e.wagr === "1";
    // Por omissão escondem-se as provas que já acabaram (pedido dela, 07/12/2026).
    st.passadas = e.passadas === "1";
    if (st.aberta && e.aba) st.aba[st.aberta] = e.aba;
    if (st.aberta && e.marca) st.marca[st.aberta] = e.marca;
  }
  aplicarEndereco(lerEndereco(location.hash));
  function guardarEndereco() {
    const novo = escreverEndereco({ vista: st.vista, esc: ESC.filter((e) => st.escs.has(e)), circ: [...st.circs], wagr: st.wagr, passadas: st.passadas, prova: st.vista === "lista" ? st.aberta : null,
      aba: st.aberta ? st.aba[st.aberta] : null, marca: st.aberta ? st.marca[st.aberta] : null });
    if (location.hash !== novo) { try { history.replaceState(null, "", location.pathname + location.search + novo); } catch (e) { /* ignora */ } }
  }
  // Um link colado ou o «voltar» do browser: a vista segue o endereço.
  window.addEventListener("hashchange", () => { if (D && /^#provas/.test(location.hash)) { aplicarEndereco(lerEndereco(location.hash)); desenhar(); } });

  let D = null, AV = null;
  // Os resultados das provas a decorrer ou acabadas: o mesmo ficheiro que a app publica.
  fetch("/data/resultados-ao-vivo.json?v=" + Date.now())
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((d) => { if (d && d.provas) { AV = d; if (D) desenhar(); } });
  raiz.innerHTML = '<div class="pv-estado">A carregar as provas…</div>';
  fetch("/data/pja-provas-" + ano + ".json?v=" + Date.now())
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((d) => {
      if (!d || !Array.isArray(d.provas)) { raiz.innerHTML = '<div class="pv-estado">Não foi possível carregar as provas. Verifica a ligação e recarrega.</div>'; return; }
      D = d; desenhar();
      if (st.aberta) { const el = raiz.querySelector('[data-prova="' + st.aberta + '"]'); if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }
    });

  const escolhidos = () => (st.escs.size ? ESC.filter((e) => st.escs.has(e)) : ESC);
  const marcaDe = (p, e) => (p.marcas || {})[e + "m"] || null;
  const hojeISO = () => dataISO(new Date());
  // A prova aberta por um link fica sempre à vista, mesmo já decorrida.
  const filtradas = () => D.provas.filter((p) => (!st.circs.size || st.circs.has(p.circ)) && (!st.wagr || contaWAGR(p)) && (st.passadas || !jaDecorreu(p, hojeISO()) || p.id === st.aberta)).slice().sort((a, b) => (a.ini || "9999-" + (a.data2026 || "")).localeCompare(b.ini || "9999-" + (b.data2026 || "")) || a.nome.localeCompare(b.nome, "pt"));
  const teeDoCampo = (campo, nome) => campo.tees.find((t) => norm(t.nome) === norm(nome)) || null;

  function desenhar() {
    // O PJA primeiro (pedido dela), depois os outros circuitos pela ordem de sempre.
    const cs = Object.entries(D.circuitos).filter(([k]) => D.provas.some((p) => p.circ === k)).sort((a, b) => (b[0] === "pja") - (a[0] === "pja"));
    let h = '<p class="pv-intro">Provas de ' + ano + " em Portugal para jovens: Drive Tour, Drive Challenge, circuitos e campeonatos da Federação, os torneios do PJA, Global Junior Golf e Portugal Junior Tour. " +
      "Em cada prova: datas, formato, preço, quem pode jogar, a marca e a distância de cada escalão e a análise do campo. Onde o regulamento de " + ano + " ainda não saiu, indica-se de que ano é a informação.</p>";
    h += filtro("Escalão:", "escs", ESC.map((e) => [e, ESC_NOME[e]]), st.escs, "Todos");
    h += filtro("Provas:", "circs", cs.map(([k, c]) => [k, esc(c.nome)]), st.circs, "Todas");
    h += '<div class="filter-pill-row"><span class="muted pv-rot">Mostrar:</span><button type="button" class="tourn-tab tourn-tab-sm' + (st.wagr ? " active" : "") + '" data-wagr>🌍 Só as que contam para o WAGR (' + D.provas.filter(contaWAGR).length + ")</button>" +
      '<button type="button" class="tourn-tab tourn-tab-sm' + (st.passadas ? "" : " active") + '" data-passadas>🗓️ Ocultar as já decorridas (' + D.provas.filter((p) => jaDecorreu(p, hojeISO())).length + ")</button></div>";
    h += '<div class="pv-barra-vista">' + separadores([["lista", "📅 Calendário e análise"], ["comparar", "📏 Comparar campos"], ["frequencia", "📊 Frequência do campo"]], st.vista, "data-vista-pv") + '<button type="button" class="tourn-tab tourn-tab-sm pv-copiar" data-copiar>🔗 Copiar link</button></div>';
    raiz.innerHTML = h + '<div id="pv-corpo">' + (st.vista === "comparar" ? comparar() : st.vista === "frequencia" ? frequencia() : lista()) + "</div>";
    guardarEndereco();
  }

  /* ----- calendário em lista: um cartão por prova, os escalões em linhas ----- */
  function lista() {
    const ps = filtradas();
    if (!ps.length) return '<div class="pv-estado">Sem provas neste filtro.</div>';
    const hoje = dataISO(new Date());
    // Filtro no Ranking Nacional: primeiro o quadro com todas as provas do ranking e o nível de cada uma.
    let h = st.circs.has("rn") ? quadroRN(D.rankingNacional) : "", mesAtual = "";
    for (const p of ps) {
      const d = p.semDatas ? null : dia(p.ini), f = p.semDatas ? null : dia(p.fim || p.ini);
      const mes = p.semDatas ? "Datas de 2027 por anunciar" : MES[d.getMonth()] + " " + d.getFullYear();
      if (mes !== mesAtual) { h += '<h3 class="h-xs pv-mes">' + mes + "</h3>"; mesAtual = mes; }
      const aberta = st.aberta === p.id, passada = !p.semDatas && (p.fim || p.ini) < hoje, domingo = !p.semDatas && umaVoltaAoDomingo(p);
      const circ = D.circuitos[p.circ] ? D.circuitos[p.circ].nome : p.circ;
      h += '<div class="pv-prova' + (aberta ? " aberta" : "") + (passada ? " passada" : "") + '" data-prova="' + esc(p.id) + '">';
      h += '<button type="button" class="pv-linha" data-abrir="' + esc(p.id) + '">';
      h += p.semDatas ? '<span class="pv-data"><b>2027</b><span>por anunciar</span></span>' :
        '<span class="pv-data"><b>' + d.getDate() + (p.fim !== p.ini ? "–" + f.getDate() : "") + "</b><span>" + MES_C[d.getMonth()] + (f.getMonth() !== d.getMonth() ? "–" + MES_C[f.getMonth()] : "") + "</span>" +
        '<span class="pv-dia' + (domingo ? " pv-dom" : "") + '"' + (domingo ? ' title="Prova de uma volta ao domingo"' : "") + ">" + diasDaSemana(p.ini, p.fim) + "</span></span>";
      h += '<span class="pv-meio"><span class="pv-nome">' + esc(p.nome) + "</span>" +
        '<span class="pv-tags">' + pillCirc(p, circ) + etiquetaNivel(p) + pillWAGR(p) + pillVoltas(p.semDatas ? p.voltas2026 : p.voltas) +
        ' <span class="pv-local">' + esc(p.local) + (p.regiao ? " · " + esc(p.regiao) : "") + "</span></span>" +
        (precoDe(p) ? '<span class="pv-resumo">' + esc(precoDe(p)) + "</span>" : "") + resumoResultados(p) + "</span>";
      h += '<span class="pv-escs">' + escalaoMarcas(p) + "</span>";
      h += '<span class="pv-seta">' + (aberta ? "▾" : "▸") + "</span></button>";
      if (aberta) h += analise(p);
      h += "</div>";
    }
    return h;
  }

  /* ----- resultados (ao vivo e finais) ----- */
  const resDe = (p) => (AV && p.aoVivo ? resultadosDaProva(AV, p.aoVivo) : null);
  function estadoRes(p, r) {
    const hoje = dataISO(new Date());
    const acabou = hoje > (p.fim || p.ini) || (!r.aberta && r.grupos.every((g) => g.linhas.every((l) => l.nVoltas >= r.voltas || l.lugar == null)));
    const maxV = Math.max(0, ...r.grupos.flatMap((g) => g.linhas.map((l) => l.nVoltas)));
    return acabou ? { final: true, txt: "Resultados finais" } : r.aberta ? { final: false, txt: "Ao vivo · " + r.aberta + ".ª volta" } : { final: false, txt: "Depois da " + maxV + ".ª volta" };
  }
  function nomeCurto(l) { return esc(l.nome); }
  /** No cartão fechado: o estado e quem vai à frente (ou ganhou) em cada classificação. */
  function resumoResultados(p) {
    const r = resDe(p);
    if (!r) return "";
    const e = estadoRes(p, r);
    const frente = r.grupos.map((g) => {
      const lideres = g.linhas.filter((l) => l.lugar === 1);
      if (!lideres.length) return "";
      return '<span class="pv-res-l"><span class="muted">' + esc(g.titulo) + ":</span> " + lideres.map(nomeCurto).join(", ") + " " + fmtTP(lideres[0].toPar, 0) + "</span>";
    }).filter(Boolean);
    return '<span class="pv-res"><span class="pv-res-estado' + (e.final ? "" : " pv-res-vivo") + '">' + (e.final ? "🏆 " : "🔴 ") + e.txt + "</span>" + frente.join("") + "</span>";
  }
  function secaoResultados(p) {
    const r = resDe(p);
    if (!r) return "";
    const e = estadoRes(p, r);
    const lido = r.lidoEm ? new Date(r.lidoEm) : null;
    const quando = lido ? "lido a " + lido.toLocaleDateString("pt-PT", { day: "numeric", month: "long" }) + " às " + lido.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" }) : "";
    let h = '<h4 class="h-sm section-title"><span class="section-title-icon">' + (e.final ? "🏆" : "🔴") + "</span>" + e.txt + '<span class="section-title-sub">' + quando + "</span></h4>";
    for (const g of r.grupos) {
      const id = "res-" + p.id + "-" + g.titulo, s = st.sort[id] || { k: "lugar", dir: "asc" };
      const rows = ordenar(g.linhas, s.k, s.dir);
      const links = [link(g.url, "Classificação na fonte"), link("https://golf-fpg.vercel.app/FPG/torneio/" + g.chave, "Cartões buraco a buraco")].filter(Boolean).join('<span class="pv-sep">·</span>');
      h += '<div class="pv-res-grupo"><span class="pv-res-tit">' + esc(g.titulo) + '</span><span class="pv-links">' + links + "</span></div>";
      h += '<div class="u-ox-auto"><table class="dtable dt-compact"><thead><tr>' + th(id, "lugar", "Lugar", st, "r") + th(id, "nome", "Jogador", st) + th(id, "clube", "Clube / país", st);
      for (let n = 1; n <= r.voltas; n++) h += th(id, "v" + n, "V" + n, st, "r");
      h += th(id, "total", "Total", st, "r") + th(id, "toPar", "±Par", st, "r") + "</tr></thead><tbody>";
      for (const l of rows) {
        h += "<tr" + (l.manuel ? ' class="row-manuel"' : l.pt ? ' class="row-portuguese"' : "") + '><td class="r">' + (l.lugar == null ? "—" : (l.empate ? "T" : "") + l.lugar) + "</td><td>" + nomeCurto(l) + "</td>" +
          '<td class="muted">' + esc(l.clube || l.pais) + "</td>";
        for (let n = 1; n <= r.voltas; n++) h += '<td class="r">' + (l["v" + n] != null ? l["v" + n] : "") + (l.buracos != null && n === r.aberta ? ' <span class="muted">(' + l.buracos + ")</span>" : "") + "</td>";
        h += '<td class="r"><b>' + (l.total != null ? l.total : "") + '</b></td><td class="r">' + fmtTP(l.toPar, 0) + "</td></tr>";
      }
      h += "</tbody></table></div>";
    }
    if (!e.final && r.aberta) h += '<p class="pv-nota">Na volta a decorrer, entre parênteses, os buracos já jogados.</p>';
    return h;
  }

  /** «SD do par 2.3» ao lado dos metros de uma marca (rating de homens). */
  function sdCurto(x, nove) {
    if (x == null) return '<span class="pv-sd"></span>';
    return nove ? '<span class="pv-sd" title="SD de 9 buracos de quem faz o par desta marca (rating de homens dessa metade do campo)">SD do par (9b) ' + fmtSD(x) + "</span>"
      : '<span class="pv-sd" title="SD de quem faz o par desta marca (rating de homens)">SD do par ' + fmtSD(x) + "</span>";
  }

  /** Uma linha por escalão escolhido: pílula do escalão, pílula da marca e os metros.
   *  Sem nenhuma marca conhecida, uma só linha. */
  function escalaoMarcas(p) {
    const escs = escolhidos();
    const fonte = p.marcasFonteCurta ? '<span class="pv-fonte">' + esc(p.marcasFonteCurta) + "</span>" : "";
    if (escs.every((e) => !marcaDe(p, e))) {
      // Sem marcas por escalão: as marcas prováveis do campo, uma por linha.
      const campo = p.campo ? D.campos[p.campo] : null;
      const tees = campo ? marcasProvaveis(campo.tees) : [];
      if (!tees.length) return '<span class="muted pv-todas">Campo por confirmar</span>' + fonte;
      return tees.map((t, i) => '<span class="pv-esc"><span class="pv-rotulo">' + (i === 0 ? "Marcas do campo" : "") + "</span>" +
        pillMarca(t.nome, t.cor) + "<b>" + t.metros + " m</b>" + sdCurto(t.sexos.M && t.sexos.M.sdPar) + "</span>").join("") + fonte;
    }
    return escs.map((e) => {
      const mk = marcaDe(p, e);
      let dir;
      if (!mk) dir = '<span class="muted pv-span3">a confirmar</span>';
      else if (mk.falta) dir = pillMarca(mk.nome) + '<span class="pv-aviso pv-span2">o campo não tem</span>';
      // Sem campo (ex.: Final Nacional do Drive Challenge, local por anunciar): só a marca, sem metros.
      else if (mk.semCampo) dir = pillMarca(mk.nome) + '<span class="muted pv-span2">campo por anunciar</span>';
      else dir = pillMarca(mk.nome, mk.cor) + "<b>" + metrosDaMarca(mk) + " m" + pillBuracos(mk) + "</b>" + sdCurto(mk.sdPar, mk.buracos === 9);
      return '<span class="pv-esc">' + pillEsc(e) + dir + "</span>";
    }).join("") + fonte;
  }

  /* ----- análise de uma prova ----- */
  function analise(p) {
    const campo = p.campo ? D.campos[p.campo] : null;
    let h = '<div class="pv-analise">';
    const links = [link(p.link, p.linkRotulo || "Página da prova")];
    if (p.regulamento) links.push(link(p.regulamento.url, p.regulamento.rotulo || "Regulamento"));
    else if (p.refRegulamento) links.push('<span class="muted">Regulamento de ' + ano + " por publicar</span> " + link(p.refRegulamento.url, p.refRegulamento.rotulo));
    else links.push('<span class="muted">Regulamento de ' + ano + " por publicar</span>");
    for (const l of p.links || []) links.push(link(l.url, l.rotulo));
    links.push('<button type="button" class="pv-copiar-prova" data-copiar>🔗 Copiar o link desta prova</button>');
    h += '<div class="pv-links">' + links.filter(Boolean).join('<span class="pv-sep">·</span>') + "</div>";
    if (p.aviso) h += '<div class="notice notice-warn">⚠️ ' + esc(p.aviso) + "</div>";
    h += secaoResultados(p);
    if (notaWAGR(p)) h += '<p class="pv-nota">' + pillWAGR(p) + " " + esc(notaWAGR(p)) + "</p>";
    if ((p.regulamento && p.regulamento.ano && p.regulamento.ano < 2027) || p.refRegulamento) h += '<p class="pv-nota">Os textos abaixo vêm dos Termos de Competição de 2026; os de 2027 ainda não foram publicados.</p>';

    const kpi = (lbl, val, sub) => '<div class="kpi"><div class="kpi-lbl">' + lbl + '</div><div class="kpi-val pv-kpi-val">' + val + "</div>" + (sub ? '<div class="kpi-sub">' + sub + "</div>" : "") + "</div>";
    const nv = p.semDatas ? p.voltas2026 : p.voltas;
    const voltas = nv === 1 ? "1 volta" : nv + " voltas";
    const fonteV = p.semDatas ? "como em 2026" : p.voltasFonte;
    h += '<div class="kpi-row">' +
      (p.semDatas ? kpi("Datas", "Por anunciar", "em 2026: " + fmtDatas(p.data2026, p.data2026))
        : kpi("Datas", fmtDatas(p.ini, p.fim), diasDaSemana(p.ini, p.fim) + (umaVoltaAoDomingo(p) ? ' · <span class="pv-dom">uma volta ao domingo</span>' : ""))) +
      (nv ? kpi("Formato", (pillVoltas(nv) || "") + " " + voltas, (fonteV ? fonteV + " · " : "") + "18 buracos por volta")
        : p.circ === "dc" && p.buracos === 9 ? kpi("Formato", '<span class="hb hb9">9</span> 9 buracos', "como no torneio anterior neste campo · ver abaixo")
        : p.circ === "dc" && p.buracos === 18 ? kpi("Formato", '<span class="hb hb18">18</span> 18 buracos', "Termos 2027 (Sub 10: 9)")
        : p.circ === "dc" ? kpi("Formato", "9 ou 18 buracos", "Termos 2027 · ver abaixo")
        : kpi("Formato", p.dias + (p.dias === 1 ? " dia" : " dias"), "calendário geral da FPG · formato por publicar")) +
      kpi("Preço", esc(precoDe(p) || "Por publicar"), p.preco && precoDe(p) !== p.preco ? "ver abaixo" : "") +
      kpi("Campo", esc(campo ? campo.nome : p.local), campo && campo.par ? "par " + campo.par : "") + "</div>";

    const linhas = [["Formato", p.formato], ["Preço", p.preco], ["Quem pode jogar", p.quem], ["Classificações", p.classificacoes], ["Inscrição", p.inscricao]].filter(([, v]) => v);
    h += '<dl class="pv-info">' + linhas.map(([k, v]) => "<dt>" + k + "</dt><dd>" + esc(v) + "</dd>").join("") + "</dl>";
    if (p.regras && p.regras.length) h += '<ul class="pv-regras">' + p.regras.map((r) => "<li>" + esc(r) + "</li>").join("") + "</ul>";
    if (p.condicoesFicha) h += '<details class="pv-det"><summary>Condições da ficha da prova</summary><p>' + esc(p.condicoesFicha) + "</p></details>";

    h += distanciasPorEscalao(p);
    if (campo) h += secaoCampo(p, campo);
    else h += '<p class="muted pv-pad">Campo por confirmar — sem análise buraco a buraco.</p>';
    return h + "</div>";
  }

  function distanciasPorEscalao(p) {
    const campo = p.campo ? D.campos[p.campo] : null;
    if (ESC.every((e) => !marcaDe(p, e))) {
      // Marcas por escalão ainda por conhecer: as marcas do campo, todas.
      let h = '<h4 class="h-sm section-title"><span class="section-title-icon">📏</span>Distâncias<span class="section-title-sub">marcas por escalão a confirmar</span></h4>';
      if (p.marcasFonte) h += '<p class="pv-nota">' + esc(p.marcasFonte) + ".</p>";
      if (p.anterior && p.anterior.M) h += '<p class="pv-nota">Na edição de ' + p.anterior.ano + " os homens jogaram das " + esc(p.anterior.M.tee) + " (" + p.anterior.M.n + " voltas)" + (p.anterior.F ? " e as senhoras das " + esc(p.anterior.F.tee) + " (" + p.anterior.F.n + ")" : "") + ".</p>";
      if (!campo) return h;
      h += '<div class="u-ox-auto"><table class="dtable"><thead><tr><th>Marca do campo</th><th class="r">Metros</th><th class="r">Par</th><th class="r">CR</th><th class="r">Slope</th><th class="r" title="SD de quem faz o par (rating de homens)">SD do par</th></tr></thead><tbody>';
      const prov = marcasProvaveis(campo.tees);
      for (const t of prov.length ? prov : campo.tees) {
        const s = t.sexos.M || t.sexos.F;
        h += "<tr><td>" + pillMarca(t.nome, t.cor) + '</td><td class="r">' + t.metros + ' m</td><td class="r">' + (s && s.par ? soma(s.par.filter(Boolean)) : "") +
          '</td><td class="r">' + (s && s.cr != null ? fmtNum(s.cr) : "") + '</td><td class="r">' + (s && s.slope ? s.slope : "") + '</td><td class="r">' + fmtSD(t.sexos.M && t.sexos.M.sdPar) + "</td></tr>";
      }
      return h + "</tbody></table></div>";
    }
    let h = '<h4 class="h-sm section-title"><span class="section-title-icon">📏</span>Distância por escalão</h4>';
    h += '<div class="u-ox-auto"><table class="dtable"><thead><tr><th>Escalão</th><th>Marca</th><th class="r">Metros</th><th class="r">Par</th><th class="r">CR</th><th class="r">Slope</th><th class="r" title="SD de quem faz o par (rating de homens)">SD do par</th></tr></thead><tbody>';
    for (const e of ESC) {
      const mk = marcaDe(p, e);
      const on = st.escs.size && st.escs.has(e) ? ' class="pv-on"' : "";
      if (!mk) { h += "<tr" + on + "><td>" + pillEsc(e) + '</td><td colspan="6" class="muted">a confirmar</td></tr>'; continue; }
      if (mk.falta) { h += "<tr" + on + "><td>" + pillEsc(e) + "</td><td>" + pillMarca(mk.nome) + '</td><td colspan="5" class="pv-aviso">o campo não tem esta marca</td></tr>'; continue; }
      if (mk.semCampo) { h += "<tr" + on + "><td>" + pillEsc(e) + "</td><td>" + pillMarca(mk.nome) + '</td><td colspan="5" class="muted">sem metros: campo por anunciar</td></tr>'; continue; }
      const extra = mk.metrosCampo ? ' <span class="muted" title="O cartão do campo dá ' + mk.metrosCampo + ' m">*</span>' : "";
      const nove = textoNoves(mk) ? pillBuracos(mk) + ' <span class="muted">' + textoNoves(mk) + "</span>" : "";
      h += "<tr" + on + "><td>" + pillEsc(e) + "</td><td>" + pillMarca(mk.nome, mk.cor) + '</td><td class="r">' + metrosDaMarca(mk) + " m" + extra + nove + '</td><td class="r">' + (mk.par || "") +
        '</td><td class="r">' + (mk.cr != null ? fmtNum(mk.cr) : "") + '</td><td class="r">' + (mk.slope || "") + '</td><td class="r">' + fmtSD(mk.sdPar) + (mk.buracos === 9 && mk.sdPar != null ? ' <span class="muted">(9b)</span>' : "") + "</td></tr>";
    }
    h += "</tbody></table></div>";
    const notas = [];
    if (p.marcasFonte) notas.push("Marcas: " + esc(p.marcasFonte) + ".");
    if (p.anterior && p.anterior.M) notas.push("Na edição de " + p.anterior.ano + " os homens jogaram das " + esc(p.anterior.M.tee) + " (" + p.anterior.M.n + " voltas).");
    if (ESC.some((e) => { const mk = marcaDe(p, e); return mk && mk.metrosCampo; })) notas.push("* A ficha da prova dá outros metros do que o cartão do campo; os buracos abaixo são os do cartão do campo.");
    return h + (notas.length ? '<p class="pv-nota">' + notas.join(" ") + "</p>" : "");
  }

  function secaoCampo(p, campo) {
    const prim = escolhidos().map((e) => marcaDe(p, e)).find((mk) => mk && !mk.falta && teeDoCampo(campo, mk.nome));
    const nomeMarca = st.marca[p.id] || (prim ? teeDoCampo(campo, prim.nome).nome : campo.tees[0] && campo.tees[0].nome);
    const tee = teeDoCampo(campo, nomeMarca);
    const aba = st.aba[p.id] || "buracos";
    let h = '<h4 class="h-sm section-title"><span class="section-title-icon">⛳</span>O campo<span class="section-title-sub">' + esc(campo.nome) + (campo.par ? " · par " + campo.par : "") + "</span></h4>";
    h += '<div class="filter-pill-row"><span class="muted pv-rot">Marca:</span>' + campo.tees.map((t) =>
      '<button type="button" class="tourn-tab tourn-tab-sm' + (tee && t.nome === tee.nome ? " active" : "") + '" data-marca="' + esc(p.id) + "|" + esc(t.nome) + '">' +
      '<span class="pv-dot" style="background:' + esc(t.cor || COR_MARCA[norm(t.nome)] || "#9CA3AF") + '"></span>' + esc(t.nome) + " · " + t.metros + " m</button>").join("") + "</div>";
    // Drive Challenge: diz-se que metade do campo se joga (o quadro mostra os 18 buracos).
    const noves = [...new Set(ESC.map((e) => marcaDe(p, e)).filter((mk) => mk && mk.buracos === 9).map((mk) => mk.noves || "?"))];
    if (noves.length) h += '<p class="pv-nota"><span class="hb hb9">9</span> Este torneio joga 9 buracos — ' +
      noves.map((n) => (n === "?" ? "quais, por anunciar" : "do " + n.replace("-", " ao "))).join(" ou ") +
      (noves.length > 1 ? " (consoante o escalão: ver «Distância por escalão»)" : "") + ". O quadro abaixo mostra o campo inteiro.</p>";
    h += separadores([["buracos", "⛳ Buraco a buraco"], ["refs", "📋 Resultados de referência"], ["pja", "👥 Jogadores do PJA (" + (campo.pja || []).length + ")"]], aba, 'data-aba="' + esc(p.id) + '" data-aba-k', true);
    if (!tee) return h + '<p class="muted">Sem cartão do campo.</p>';
    if (aba === "buracos") h += buracos(campo, tee);
    else if (aba === "refs") h += referencias(p, campo, tee);
    else h += jogadoresPJA(p, campo);
    return h;
  }

  function buracos(campo, tee) {
    const s = tee.sexos.M || tee.sexos.F;
    const par = s.par, si = s.si, m = tee.m;
    const dif = (campo.dificuldade || {})[tee.nome];
    const temDif = dif && dif.voltas >= MIN_VOLTAS;
    const drive = parseFloat(st.drive) || 0, segunda = parseFloat(st.segunda) || 0;
    const res = resumoDistancias(m, par);
    let h = '<p class="pv-nota">' + [
      res.par3 ? "Par 3: média de " + res.par3 + " m" : "", res.par4 ? "par 4: " + res.par4 + " m" : "", res.par5 ? "par 5: " + res.par5 + " m" : "",
      res.maisComprido ? "mais comprido: buraco " + res.maisComprido.buraco + " (par " + res.maisComprido.par + ", " + res.maisComprido.metros + " m)" : "",
      s.cr != null ? "CR/Slope " + fmtNum(s.cr) + " / " + s.slope : "",
      tee.sexos.M && tee.sexos.M.sdPar != null ? "SD do par (homens) " + fmtSD(tee.sexos.M.sdPar) : "",
    ].filter(Boolean).join(" · ") + "</p>";
    if (temDif) {
      const ad = atacarDefender(dif.media);
      h += '<div class="notice notice-info">Média real nesta marca: <b>' + fmtTP(soma(dif.media)) + "</b> por volta (" + dif.voltas + " voltas de " + dif.jogadores + " jogadores em provas oficiais). " +
        '<b class="pv-bom">Onde atacar: ' + ad.atacar.join(", ") + '</b> · <b class="pv-mau">onde defender: ' + ad.defender.join(", ") + "</b> — os buracos com a média mais baixa e mais alta.</div>";
    } else h += '<p class="pv-nota">Ainda não há voltas suficientes de provas oficiais nesta marca para medir a dificuldade.</p>';
    h += '<div class="pv-calc"><label>O meu drive <input type="number" inputmode="numeric" min="0" max="350" step="5" data-calc="drive" value="' + esc(st.drive) + '"> m</label>' +
      '<label>2.ª pancada <input type="number" inputmode="numeric" min="0" max="300" step="5" data-calc="segunda" value="' + esc(st.segunda) + '"> m</label>' +
      '<span class="muted">O que falta ao green depois de cada pancada; a laranja, mais do que a tua 2.ª pancada.</span></div>';

    // Cartão como o da app: buracos em colunas, Ida / Volta / Total.
    const n = m.length, ida = n === 18 ? [0, 9] : [0, n], volta = n === 18 ? [9, 18] : null;
    const colunas = (fn, tot) => {
      let c = "";
      for (let i = ida[0]; i < ida[1]; i++) c += fn(i);
      if (volta) { c += '<td class="col-out">' + (tot ? tot(ida) : "") + "</td>"; for (let i = volta[0]; i < volta[1]; i++) c += fn(i); c += '<td class="col-in">' + (tot ? tot(volta) : "") + "</td>"; }
      return c + '<td class="col-total">' + (tot ? tot([0, n]) : "") + "</td>";
    };
    const somaEm = (xs) => ([a, b]) => soma(xs.slice(a, b).map((x) => x || 0));
    const media = temDif ? soma(dif.media) / dif.media.length : 0;
    let t = '<div class="u-ox-auto"><table class="sc-table-modern sc-grid pv-cartao"><thead><tr><th class="hole-header ta-left row-label">Buraco</th>';
    for (let i = ida[0]; i < ida[1]; i++) t += '<th class="hole-header">' + (i + 1) + "</th>";
    if (volta) { t += '<th class="hole-header col-out">Ida</th>'; for (let i = volta[0]; i < volta[1]; i++) t += '<th class="hole-header">' + (i + 1) + "</th>"; t += '<th class="hole-header col-in">Volta</th>'; }
    t += '<th class="hole-header col-total">Total</th></tr></thead><tbody>';
    t += '<tr><td class="row-label">Metros</td>' + colunas((i) => "<td>" + (m[i] || "") + "</td>", somaEm(m)) + "</tr>";
    t += '<tr><td class="row-label par-label">Par</td>' + colunas((i) => '<td class="par-label">' + (par[i] || "") + "</td>", somaEm(par)) + "</tr>";
    t += '<tr class="meta-row sep-row"><td class="row-label">SI</td>' + colunas((i) => "<td>" + (si[i] || "") + "</td>") + "</tr>";
    if (temDif) {
      t += '<tr><td class="row-label">Média</td>' + colunas((i) => {
        const v = dif.media[i], rel = v - media;
        return '<td class="' + (rel < -0.15 ? "pv-bom" : rel > 0.15 ? "pv-mau" : "") + '">' + fmtTP(v, 1, true) + "</td>";
      }, (r) => fmtTP(soma(dif.media.slice(r[0], r[1])))) + "</tr>";
    }
    if (drive) {
      t += '<tr><td class="row-label">Depois do drive</td>' + colunas((i) => {
        const f = faltaAoGreen(m[i], par[i], drive, segunda);
        if (!f) return "<td></td>";
        if (par[i] === 3) return '<td class="muted' + (f.longo ? " pv-longo" : "") + '" title="Buraco de par 3: pancada de saída">' + f.saida + "</td>";
        return '<td class="' + (par[i] === 4 && f.longo ? "pv-longo" : "") + '">' + f.aposDrive + "</td>";
      }) + "</tr>";
      if (segunda) t += '<tr><td class="row-label">Depois da 2.ª</td>' + colunas((i) => {
        const f = faltaAoGreen(m[i], par[i], drive, segunda);
        return '<td class="' + (f && par[i] >= 5 && f.longo ? "pv-longo" : "") + '">' + (f && f.aposSegunda != null ? f.aposSegunda : "") + "</td>";
      }) + "</tr>";
    }
    return h + t + "</tbody></table></div>";
  }

  function referencias(p, campo, tee) {
    const rs = ((campo.referencias || {})[tee.nome] || []).map((r) => ({ ...r, tpMelhor: r.melhor - r.par, tpMedia: r.media - r.par }));
    if (!rs.length) return '<p class="muted pv-pad">Sem provas oficiais com cartão nesta marca.</p>';
    const id = "refs-" + p.id, s = st.sort[id] || { k: "data", dir: "desc" };
    const rows = ordenar(rs, s.k, s.dir);
    let h = '<p class="pv-nota">Provas oficiais jogadas neste campo e nesta marca (cartões completos).</p><div class="u-ox-auto"><table class="dtable"><thead><tr>' +
      th(id, "prova", "Prova", st) + th(id, "data", "Data", st) + th(id, "jogadores", "Jogadores", st, "r") + th(id, "melhor", "Melhor volta", st, "r") + th(id, "media", "Média", st, "r") + "</tr></thead><tbody>";
    for (const r of rows) {
      h += "<tr><td>" + esc(r.prova) + "</td><td>" + fmtDatas(r.data, r.data) + '</td><td class="r">' + r.jogadores + (r.voltas !== r.jogadores ? ' <span class="muted">(' + r.voltas + " voltas)</span>" : "") + "</td>" +
        '<td class="r"><b>' + r.melhor + '</b> <span class="muted">' + fmtTP(r.tpMelhor, 0) + "</span></td>" +
        '<td class="r">' + fmtNum(r.media) + ' <span class="muted">' + fmtTP(r.tpMedia) + "</span></td></tr>";
    }
    return h + "</tbody></table></div>";
  }

  function jogadoresPJA(p, campo) {
    const rs = campo.pja || [];
    if (!rs.length) return '<p class="muted pv-pad">Nenhum jogador do PJA tem voltas registadas neste campo.</p>';
    const id = "pja-" + p.campo, s = st.sort[id] || { k: "melhor", dir: "asc" };
    const rows = ordenar(rs, s.k, s.dir);
    let h = '<p class="pv-nota">Voltas de 18 buracos de cada jogador do PJA neste campo (todas as marcas, em provas e fora delas).</p><div class="u-ox-auto"><table class="dtable"><thead><tr>' +
      th(id, "nome", "Jogador", st) + th(id, "voltas", "Voltas", st, "r") + th(id, "melhor", "Melhor", st, "r") + th(id, "media", "Média", st, "r") + th(id, "tee", "Marca mais jogada", st) + th(id, "ultima", "Última", st) + "</tr></thead><tbody>";
    for (const r of rows) {
      h += "<tr><td>" + esc(r.nome) + '</td><td class="r">' + r.voltas + '</td><td class="r"><b>' + r.melhor + '</b> <span class="muted">' + esc(r.melhorTee) + (r.melhorData ? ", " + fmtDatas(r.melhorData, r.melhorData) : "") + "</span></td>" +
        '<td class="r">' + fmtNum(r.media) + "</td><td>" + pillMarca(r.tee) + "</td><td>" + (r.ultima ? fmtDatas(r.ultima, r.ultima) : "") + "</td></tr>";
    }
    return h + "</tbody></table></div>";
  }

  /* ----- frequência do campo: quantas provas da lista em cada campo ----- */
  function frequencia() {
    const ps = filtradas();
    if (!ps.length) return '<div class="pv-estado">Sem provas neste filtro.</div>';
    const circs = Object.keys(D.circuitos).filter((k) => ps.some((p) => p.circ === k));
    const hoje = dataISO(new Date());
    const porCampo = new Map();
    for (const p of ps) {
      const key = p.campo || "local:" + norm(p.local);
      let r = porCampo.get(key);
      if (!r) { r = { campo: p.campo && D.campos[p.campo] ? D.campos[p.campo].nome : p.local + (p.campo ? "" : " (campo por confirmar)"), total: 0, provas: [] }; porCampo.set(key, r); }
      r.total++; r["c_" + p.circ] = (r["c_" + p.circ] || 0) + 1; r.provas.push(p);
    }
    const linhas = [...porCampo.values()].map((r) => {
      const prox = r.provas.filter((p) => p.ini && (p.fim || p.ini) >= hoje).map((p) => p.ini).sort()[0] || null;
      return { ...r, proxima: prox };
    });
    const id = "frequencia", s = st.sort[id] || { k: "total", dir: "desc" };
    const rows = ordenar(linhas, s.k, s.dir);
    let h = '<p class="pv-nota">Em quantas das provas da lista (com o filtro de provas escolhido) se joga cada campo. As provas sem data de 2027 contam também. Toca numa prova para a abrir.</p>';
    h += '<div class="u-ox-auto"><table class="dtable pv-freq"><thead><tr>' + th(id, "campo", "Campo", st) + th(id, "total", "Provas", st, "r") +
      "<th>Circuitos</th>" + th(id, "proxima", "Próxima", st) + "<th>As provas</th></tr></thead><tbody>";
    for (const r of rows) {
      const lista = r.provas.slice().sort((a, b) => (a.ini || "9999").localeCompare(b.ini || "9999")).map((p) =>
        '<button type="button" class="pv-ir" data-ir="' + esc(p.id) + '"><span class="muted">' + (p.ini ? fmtDatas(p.ini, p.ini).replace(/ \d{4}$/, "") : "s/ data") + "</span> " + esc(p.nome) + "</button>").join("");
      h += "<tr><td><b>" + esc(r.campo) + '</b></td><td class="r"><b>' + r.total + "</b></td>" +
        "<td>" + circs.filter((k) => r["c_" + k]).map((k) => '<span class="pv-chip" style="color:' + (CIRC_COR[k] || "inherit") + ';border-color:' + (CIRC_COR[k] || "inherit") + '">' + esc(D.circuitos[k].nome) + " · " + r["c_" + k] + "</span>").join("") + "</td>" +
        "<td>" + (r.proxima ? fmtDatas(r.proxima, r.proxima) : '<span class="muted">—</span>') + '</td><td class="pv-c-provas">' + lista + "</td></tr>";
    }
    return h + "</tbody></table></div>";
  }

  /* ----- comparar campos ----- */
  function comparar() {
    const porLinha = new Map();
    for (const p of filtradas()) {
      const campo = p.campo ? D.campos[p.campo] : null;
      for (const e of escolhidos()) {
        const mk = marcaDe(p, e);
        // As marcas de 9 buracos (Drive Challenge) ficam numa linha à parte: os metros são de meio campo.
        const k = (p.campo || p.local) + "|" + (mk ? norm(mk.nome) : "?") + (mk && mk.buracos === 9 ? "|9|" + (mk.noves || "") : "");
        let r = porLinha.get(k);
        if (!r) {
          r = { campo: campo ? campo.nome : p.local, provas: new Set(), escs: new Set(), marca: mk ? mk.nome : null, cor: mk && mk.cor, falta: !!(mk && mk.falta), metros: mk && !mk.falta ? mk.metros : null, par: mk ? mk.par : null, cr: mk ? mk.cr : null, slope: mk ? mk.slope : null, sdPar: mk && !mk.falta ? (mk.sdPar != null ? mk.sdPar : null) : null, mk };
          // O resumo dos buracos (par 3/4/5, mais comprido, média real) é do campo inteiro: não nas linhas de 9.
          const tee = campo && mk && !mk.falta && mk.buracos !== 9 ? teeDoCampo(campo, mk.nome) : null;
          if (tee) {
            const s = tee.sexos.M || tee.sexos.F;
            const res = resumoDistancias(tee.m, s.par);
            Object.assign(r, { par3: res.par3, par4: res.par4, par5: res.par5, longo: res.maisComprido ? res.maisComprido.metros : null, longoTxt: res.maisComprido ? "buraco " + res.maisComprido.buraco + " (par " + res.maisComprido.par + ")" : "" });
            const dif = (campo.dificuldade || {})[tee.nome];
            if (dif && dif.voltas >= MIN_VOLTAS) { r.media = Math.round(soma(dif.media) * 10) / 10; r.voltas = dif.voltas; }
          }
          porLinha.set(k, r);
        }
        r.provas.add(p.nome); r.escs.add(e);
      }
    }
    const id = "comparar", s = st.sort[id] || { k: "metros", dir: "desc" };
    const rows = ordenar([...porLinha.values()].map((r) => ({ ...r, nProvas: r.provas.size, escTxt: ESC.filter((e) => r.escs.has(e)).join(" ") })), s.k, s.dir);
    let h = '<p class="pv-nota">Os campos das provas escolhidas, na marca de cada escalão. «Média real» = quanto acima do par se jogou em média nessa marca, nas provas oficiais (mínimo ' + MIN_VOLTAS + " voltas).</p>";
    h += '<div class="u-ox-auto"><table class="dtable"><thead><tr>' + th(id, "campo", "Campo", st) + th(id, "escTxt", "Escalões", st) + th(id, "marca", "Marca", st) + th(id, "metros", "Metros", st, "r") + th(id, "par", "Par", st, "r") +
      th(id, "cr", "CR", st, "r") + th(id, "slope", "Slope", st, "r") + th(id, "sdPar", "SD do par", st, "r") + th(id, "par3", "Par 3 (média)", st, "r") + th(id, "par4", "Par 4", st, "r") + th(id, "par5", "Par 5", st, "r") + th(id, "longo", "Mais comprido", st, "r") + th(id, "media", "Média real", st, "r") + th(id, "nProvas", "Provas", st, "r") + "</tr></thead><tbody>";
    for (const r of rows) {
      h += "<tr><td><b>" + esc(r.campo) + "</b></td><td>" + ESC.filter((e) => r.escs.has(e)).map(pillEsc).join(" ") + "</td><td>" + (r.marca ? pillMarca(r.marca, r.cor) + (r.falta ? ' <span class="pv-aviso">o campo não tem</span>' : "") : '<span class="muted">a confirmar</span>') + "</td>" +
        '<td class="r"><b>' + (r.mk && !r.falta ? metrosDaMarca(r.mk).replace("—", "") : "") + pillBuracos(r.mk) + '</b></td><td class="r">' + (r.par || "") + '</td><td class="r">' + (r.cr != null ? fmtNum(r.cr) : "") + '</td><td class="r">' + (r.slope || "") + '</td><td class="r">' + fmtSD(r.sdPar) + "</td>" +
        '<td class="r">' + (r.par3 || "") + '</td><td class="r">' + (r.par4 || "") + '</td><td class="r">' + (r.par5 || "") + "</td>" +
        '<td class="r" title="' + esc(r.longoTxt || "") + '">' + (r.longo || "") + '</td><td class="r">' + (r.media != null ? fmtTP(r.media) + ' <span class="muted">(' + r.voltas + ")</span>" : "") + "</td>" +
        '<td class="r" title="' + esc([...r.provas].join(" · ")) + '">' + r.nProvas + "</td></tr>";
    }
    return h + "</tbody></table></div>";
  }

  /* ----- interacção ----- */
  raiz.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-tog],[data-limpar],[data-vista-pv],[data-abrir],[data-aba-k],[data-marca],[data-sort],[data-ir],[data-copiar],[data-wagr],[data-passadas]");
    if (!b || !D) return;
    if (b.hasAttribute("data-wagr")) { st.wagr = !st.wagr; desenhar(); return; }
    if (b.hasAttribute("data-passadas")) { st.passadas = !st.passadas; desenhar(); return; }
    if (b.hasAttribute("data-copiar")) {
      guardarEndereco();
      const url = location.href, txt = b.textContent;
      const feito = () => { b.textContent = "✓ Link copiado"; setTimeout(() => { b.textContent = txt; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(feito, () => window.prompt("Copia o link:", url));
      else window.prompt("Copia o link:", url);
      return;
    }
    if (b.dataset.tog) {
      const [g, k] = b.dataset.tog.split("|");
      const s = st[g]; if (s.has(k)) s.delete(k); else s.add(k);
      if (g === "escs") { st.marca = {}; guardar(); }
      desenhar(); return;
    }
    if (b.dataset.limpar) { st[b.dataset.limpar] = new Set(); if (b.dataset.limpar === "escs") { st.marca = {}; guardar(); } desenhar(); return; }
    if (b.dataset.vistaPv) { st.vista = b.dataset.vistaPv; desenhar(); return; }
    if (b.dataset.ir) {
      st.vista = "lista"; st.aberta = b.dataset.ir;
      desenhar();
      const el = raiz.querySelector('[data-prova="' + st.aberta + '"]'); if (el) el.scrollIntoView({ block: "start" });
      return;
    }
    if (b.dataset.abrir) {
      st.aberta = st.aberta === b.dataset.abrir ? null : b.dataset.abrir;
      desenhar();
      if (st.aberta) { const el = raiz.querySelector('[data-prova="' + st.aberta + '"]'); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" }); }
      return;
    }
    if (b.dataset.abaK) { st.aba[b.dataset.aba] = b.dataset.abaK; desenhar(); return; }
    if (b.dataset.marca) { const i = b.dataset.marca.indexOf("|"); st.marca[b.dataset.marca.slice(0, i)] = b.dataset.marca.slice(i + 1); desenhar(); return; }
    if (b.dataset.sort) {
      const [id, k] = b.dataset.sort.split("|");
      const s = st.sort[id];
      st.sort[id] = s && s.k === k ? { k, dir: s.dir === "asc" ? "desc" : "asc" } : { k, dir: (["nome", "prova", "campo", "marca", "tee", "escTxt", "proxima", "clube", "lugar", "total", "toPar"].includes(k) || /^v\d$/.test(k)) ? "asc" : "desc" };
      desenhar();
    }
  });
  raiz.addEventListener("change", (ev) => {
    const i = ev.target.closest("[data-calc]");
    if (!i) return;
    st[i.dataset.calc] = i.value; guardar(); desenhar();
  });
}
