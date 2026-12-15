// scripts/uskids-consola-inscritos-torneio.js — os INSCRITOS de UM torneio USKids, com os nomes de
// TODOS os escalões, à mão, no browser.
// (15/12/2026, Mariana: «do european quero ter os inscritos de todos os escalões. dá-me um scrape
// para correr apenas isso».)
//
// A consola grande (uskids-consola.js) só pede os nomes dos Boys 9–13 (e de todos os escalões nos
// torneios do Manuel); nos outros escalões fica só a contagem. Este pede o torneio da página aberta
// (o `t=` do endereço) por inteiro: o GetMeta e, em cada escalão com gente, a lista de nomes
// (GetPlayerTeeTimes). Devagar (3 s entre pedidos) e pára à primeira recusa, como os outros.
// O ficheiro marca o torneio em `todos_escaloes`: o fetch-uskids-field.js guarda a marca no
// uskids-field.json e, daí em diante, a consola grande também pede os nomes de todos os escalões
// desse torneio.
//
// Vai buscar à app (golf-fpg.vercel.app, CORS aberto) o que ela já tem deste torneio, só para
// mostrar quem entrou e quem saiu.
//
// Como usar: abrir a página do torneio no signupanytime, por exemplo o European Championship 2027
//   https://www.signupanytime.com/plugins/links/front/linksviews.aspx?v=field&fmt=nohead&ax=1129&t=23949
// → F12 → Consola → colar → Enter. ~1 pedido por escalão (1–2 min).
// Descarrega `uskids-AAAA-MM-DD-HHMM.json` (o formato da consola grande, só a parte dos inscritos).
// À mão: pwsh scripts/agendador/uskids-aplicar-consola.ps1  (ou  node scripts/fetch-uskids-field.js --replay <ficheiro>).
(async () => {
  const PAUSA_MS = 3000;
  const MAX_PEDIDOS = 120;
  const t = Number(new URLSearchParams(location.search).get("t"));
  if (!t) { console.error("❌ Esta página não tem t= no endereço — abre a página do torneio no signupanytime."); return; }
  const dormir = (ms) => new Promise(r => setTimeout(r, ms));
  const norm = (s) => String(s || "").toLowerCase().trim().replace(/\s+/g, " ");
  const nomeJ = (p) => `${p.first || ""} ${p.last || ""}`.trim();

  // O que a app já tem (só para comparar; sem isto, segue sem comparação).
  let prev = null;
  try {
    const field = await fetch("https://golf-fpg.vercel.app/data/uskids-field.json", { cache: "no-store" }).then(r => r.json());
    prev = (field.torneios || []).find(x => x.t === t) || null;
  } catch (err) { console.warn(`⚠ Não consegui ler a app (${err}) — sigo sem comparar com o que lá está.`); }

  let pedidos = 0, recusa = null;
  async function pedir(op, extra) {
    if (recusa || pedidos >= MAX_PEDIDOS) return null;
    pedidos++;
    let r, txt;
    try {
      r = await fetch(`/plugins/links/admin/LinksAJAX.aspx?op=${op}&${extra}&jbgr=${Math.floor(Date.now() / 1000)}&c=1`, { method: "POST" });
      txt = (await r.text()).trim();
    } catch (err) { recusa = { op, extra, status: 0, erro: String(err) }; return null; }
    await dormir(PAUSA_MS);
    if ([403, 429, 503].includes(r.status) || /too many requests/i.test(txt)) { recusa = { op, extra, status: r.status }; return null; }
    if (!txt) return {};
    try { return JSON.parse(txt); } catch { return null; }
  }

  const meta = await pedir("GetMeta", `t=${t}`);
  if (!meta || !meta.flights) {
    console.error(recusa ? `⛔ A USKids recusou (HTTP ${recusa.status}) — nada gravado.` : "❌ O GetMeta veio vazio — nada gravado.");
    return;
  }
  const nomeT = meta.tournament?.name || `t=${t}`;
  const respostas = { [`GetMeta:${t}`]: { tournament: meta.tournament, age_groups: meta.age_groups, flights: meta.flights } };
  const porAG = {};
  for (const [fid, f] of Object.entries(meta.flights)) if (!porAG[f.age_group]) porAG[f.age_group] = { fid, f };
  console.log(`▶ ${nomeT} (t=${t}) · ${Object.keys(porAG).length} escalões`);

  const alteracoes = [], tabela = [];
  for (const [ag, { fid, f }] of Object.entries(porAG)) {
    const esc = meta.age_groups?.[ag]?.name || `age_group_${ag}`;
    const inscr = f.active ?? f.registered ?? 0; // `registered` conta os WD; `active` não
    const ePrev = (prev?.escaloes || []).find(e => e.age_group === Number(ag));
    if ((f.registered ?? inscr) <= 0) {
      tabela.push({ escalão: esc, inscritos: 0, vagas: f.max_entry || "", nomes: "" });
      if (ePrev && ePrev.inscritos) alteracoes.push({ torneio: nomeT, escalao: esc, antes: ePrev.inscritos, agora: 0, entraram: "", sairam: (ePrev.jogadores || []).map(j => j.nome).join(", ") });
      continue;
    }
    // Página a página até ter o escalão todo (um pedido costuma trazê-lo inteiro).
    const fp = {};
    for (let p = 1; p <= 10; p++) {
      const d = await pedir("GetPlayerTeeTimes", `f=${fid}&r=1&p=${p}&t=0`);
      if (!d) break;
      const antes = Object.keys(fp).length;
      for (const [pid, x] of Object.entries(d.flight_players || {})) fp[pid] = { first: x.first, last: x.last, country: x.country, place: x.place, status: x.status };
      if (Object.keys(fp).length === antes || Object.keys(fp).length >= (f.registered ?? inscr)) break;
    }
    // Sem a lista (recusa a meio), o ficheiro NÃO se grava: a app apagaria os nomes que já tem.
    if (recusa || pedidos >= MAX_PEDIDOS) {
      console.error(`⛔ ${recusa ? `A USKids recusou (HTTP ${recusa.status})` : "Chegou ao tecto de pedidos"} em ${esc} — nada gravado (tenta mais tarde).`);
      return;
    }
    respostas[`GetPlayerTeeTimes:${fid}`] = { flight_players: fp };
    const ativos = Object.values(fp).filter(x => x.status === 1).map(nomeJ);
    const wd = Object.values(fp).filter(x => x.status === 8).map(nomeJ);
    tabela.push({ escalão: esc, inscritos: inscr, vagas: f.max_entry || "", nomes: ativos.sort().join(", ") + (wd.length ? `  (WD: ${wd.join(", ")})` : "") });
    if (ePrev) {
      const antes = new Set((ePrev.jogadores || []).map(j => norm(j.nome)));
      const agora = new Set(ativos.map(norm));
      const entraram = ePrev.jogadores ? ativos.filter(n => !antes.has(norm(n))) : [];
      const sairam = (ePrev.jogadores || []).map(j => j.nome).filter(n => !agora.has(norm(n)))
        .map(n => wd.some(w => norm(w) === norm(n)) ? `${n} (WD)` : n);
      if (ePrev.inscritos !== inscr || entraram.length || sairam.length)
        alteracoes.push({ torneio: nomeT, escalao: esc, antes: ePrev.inscritos, agora: inscr, entraram: entraram.join(", "), sairam: sairam.join(", ") });
    }
    console.log(`✓ ${esc}: ${inscr}`);
  }
  if (!prev) alteracoes.unshift({ torneio: nomeT, escalao: "(torneio novo na app)", antes: "", agora: tabela.reduce((n, l) => n + (l.inscritos || 0), 0), entraram: "", sairam: "" });

  console.table(tabela);
  if (alteracoes.length) console.table(alteracoes); else if (prev) console.log("Sem alterações aos inscritos que a app já tem.");

  const agora = new Date();
  const carimbo = `${agora.toISOString().slice(0, 10)}-${String(agora.getHours()).padStart(2, "0")}${String(agora.getMinutes()).padStart(2, "0")}`;
  const ficheiro = { gerado_em: agora.toISOString(), fonte: "consola do browser (scripts/uskids-consola-inscritos-torneio.js)", parcial: false, recusa, pedidos,
    torneios: [{ t, modo: "completo" }], todos_escaloes: [t], alteracoes, respostas };
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(ficheiro)], { type: "application/json" }));
  a.download = `uskids-${carimbo}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  console.log(`💾 Gravado: ${a.download} (inscritos de ${nomeT}, todos os escalões; ${pedidos} pedidos; pasta Transferências).`);
})();
