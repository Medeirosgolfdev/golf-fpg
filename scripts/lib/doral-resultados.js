/**
 * scripts/lib/doral-resultados.js — leitura e conversão dos resultados do Doral
 * (usado por `scripts/scrape-doral-resultados.js`; formato lido por
 * `src/data/major/doral.ts`).
 */
"use strict";
const { paisIso, chaveEsc } = require("./doral-aceites");

const M_POR_JARDA = 0.9144;
const soma = (xs) => xs.reduce((a, b) => a + b, 0);
const texto = (h) => h
  .replace(/<(script|style)[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&ndash;/g, "-").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const escalaoDe = (s) => chaveEsc(s).replace(/^(boys|girls) /, "$1-");

/** Página de distâncias → { "red tiger|boys-14-15": { par, metres } }. Os totais
 *  da própria página (OUT/IN/TOTAL) têm de bater certo com a soma dos buracos. */
function lerDistancias(html) {
  const out = {};
  for (const parte of texto(html).split(/COURSE:\s*/).slice(1)) {
    const campo = parte.match(/^(.*?)\s+(?:Boys|Girls)\b/)[1].toLowerCase();
    const re = /((?:Boys|Girls) [\d& -]+(?:Under)?)\s*HOLE [\dA-Z ]+? YARDAGE ([\d ]+?) PAR ([\d ]+)/g;
    for (const m of parte.matchAll(re)) {
      const [jardas, par] = [m[2], m[3]].map((s) => {
        const n = s.trim().split(" ").map(Number);
        const buracos = n.length === 21 ? [...n.slice(0, 9), ...n.slice(10, 19)] : n.slice(0, 9);
        if (![10, 21].includes(n.length) || soma(buracos) !== n[n.length - 1]) {
          throw new Error(`distâncias: totais que não batem em ${campo} ${m[1]}: ${s}`);
        }
        return buracos;
      });
      out[`${campo}|${escalaoDe(m[1])}`] = { par, metres: jardas.map((j) => Math.round(j * M_POR_JARDA)) };
    }
  }
  return out;
}

/** Widget de resultados → [{ tid, division, name }] («Boys 8-9 - Boys 8 & 9 Division»). */
function lerDivisoes(html) {
  const vistos = new Map();
  for (const m of html.matchAll(/<a[^>]*href=["'][^"']*\/v2tournaments\/(\d+)[^"']*["'][^>]*>([\s\S]*?)<\/a>/g)) {
    const [division, name] = texto(m[2]).split(" - ");
    if (/^(Boys|Girls) \d/.test(division) && !vistos.has(m[1])) {
      vistos.set(m[1], { tid: m[1], division, name: name || `${division} Division` });
    }
  }
  return [...vistos.values()];
}

/** «Mexico, 2036» → { country: "MX", gradYear: 2036 }; país desconhecido fica como vem. */
function paisEAno(local) {
  const m = String(local || "").trim().match(/^(.*?)(?:,\s*(\d{4}))?$/);
  const country = paisIso(m[1]) || m[1].trim();
  return { country, ...(m[2] ? { gradYear: Number(m[2]) } : {}) };
}

const iguais = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Escalão lido pelo `scrape-fsga.js` → escalão do ficheiro do Doral. */
function converterDivisao({ division, name }, lida, distancias) {
  const esc = escalaoDe(division);
  const campos = Object.keys(distancias).filter((k) => k.endsWith(`|${esc}`));
  const base = distancias[`red tiger|${esc}`];
  if (!base) throw new Error(`${division}: sem distâncias do Red Tiger`);
  const players = lida.players.map((p) => ({
    id: String(p.detailId),
    name: p.name.replace(/\s+/g, " ").trim(),
    ...paisEAno(p.location),
    pos: /^T?\d+$/.test(p.pos || "") ? Number(p.pos.replace("T", "")) : null,
    toPar: p.toPar,
    total: p.total,
    rounds: p.rounds.map((r) => {
      const completa = r.scores.length === base.par.length;
      // Volta por acabar (desistência): o par que se lê dela não é de fiar — fica o do escalão.
      const chave = completa ? campos.find((k) => iguais(distancias[k].par, r.pars || [])) : `red tiger|${esc}`;
      if (!chave) throw new Error(`${division}, ${p.name}, volta ${r.day}: par do cartão diferente do oficial`);
      const campo = chave.split("|")[0].replace(/\b[a-z]/g, (c) => c.toUpperCase());
      const c = distancias[chave];
      if (soma(r.scores) !== r.gross) throw new Error(`${division}, ${p.name}, volta ${r.day}: soma ≠ gross`);
      return {
        day: r.day, date: r.date, course: campo,
        ...(r.startingHole ? { startingHole: r.startingHole } : {}),
        scores: r.scores, gross: r.gross,
        ...(c === base ? {} : { card: { par: c.par, si: c.metres, meters: c.metres, course: campo } }),
      };
    }),
  }));
  for (const p of players) {
    if (p.total != null && soma(p.rounds.map((r) => r.gross)) !== p.total) throw new Error(`${division}, ${p.name}: voltas ≠ total`);
  }
  const f = soma(base.par.slice(0, 9));
  const dezoito = base.par.length === 18;
  return {
    division, name, course: "Red Tiger", par: base.par,
    ...(dezoito ? { parF9: f, parB9: soma(base.par) - f } : {}),
    parTotal: soma(base.par), metres: base.metres,
    ...(!dezoito ? { startingHole: esc.startsWith("boys") ? 10 : 1 } : {}),
    players,
  };
}

module.exports = { lerDistancias, lerDivisoes, paisEAno, converterDivisao };
