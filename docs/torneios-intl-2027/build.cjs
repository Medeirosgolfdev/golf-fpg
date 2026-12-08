// Junta fichas.json (pesquisa de 19/10/2026) numa página HTML (dados embebidos + renderização no browser).
const fs = require("fs"), path = require("path");
const DIR = __dirname;
const { fichasComMeta } = require("../../scripts/lib/intl-2027.cjs");

const out = fichasComMeta();
const tpl = fs.readFileSync(path.join(DIR, "page.tpl.html"), "utf8");
const json = JSON.stringify(out).replace(/</g, "\\u003c");
fs.writeFileSync(path.join(DIR, "torneios-2027.html"), tpl.replace("/*__DATA__*/[]", json));
console.log(out.length, "torneios");
if (process.env.LISTAR_WAGR) out.filter((t) => t.wagr).sort((a, b) => (a.ref?.metros ?? 9e9) - (b.ref?.metros ?? 9e9))
  .forEach((t) => console.log((t.ref ? `${t.ref.metros} ${t.ref.ano} ${t.ref.escalao.slice(0, 32)}${t.ref.doEscalao ? "" : " [geral]"}` : "—").padEnd(52), "|", t.curto.slice(0, 38).padEnd(38), t.wagr.power.toFixed(1)));
