// scripts/uskids-consola-membros-manuel.js — NÚMEROS DE MEMBRO e fichas USKids de todos os miúdos do
// escalão do Manuel nos torneios dele, pela consola do browser.
// (18/12/2026, ela: «quero fazer o script para todos os miudos dos torneios do manuel do escalao dele
// já» — o Silas Kirkbride (European 2027 Boys 13) aparecia no Kids 2 sem torneios nem ficha USKids:
// os 6 torneios dele eram provas locais fora da lista do histórico, parado desde 07/11.)
//
// Desde 19/12/2026 vai buscar só quem ainda NÃO temos (uskids-membros-conhecidos.json, gerado no
// build) e, depois dos torneios do Manuel, os outros torneios da lista no escalão da idade dele (os que
// trazem mais miúdos novos primeiro), até MAX_FICHAS fichas por volta — aos poucos.
// Para cada torneio (uskids-field.json da app):
//   1. GetMeta (inscritos por escalão, pela ordem) + GetTournamentPlayers (os números de membro do
//      torneio inteiro, escalão a escalão nessa ordem) → o bloco de números do escalão dele.
//   2. As listas do escalão (GetPlayerTeeTimes) → nomes; liga-se número ↔ nome pela ordem da USKids
//      (apelido, depois nome) — a regra do associarPorOrdem (scripts/lib/uskids-geracao.js), validada
//      no Venice e no Holiday Classic 2026. Contagens diferentes, ou o Manuel não cair no número dele
//      (630106), → esse escalão não se liga (nada se adivinha).
//   3. GetMemberTournamentResults de cada número → a carreira oficial completa.
// Descarrega `membros-uskids-AAAA-MM-DD-HHMM.json` (Transferências). Aplicar:
//   node scripts/uskids-aplicar-membros.js <ficheiro>
//
// Como usar: a mesma página do uskids-consola.js (signupanytime aberta por ela) → F12 → Consola →
// colar → Enter. 3 s entre pedidos, pára à primeira recusa e grava o que já veio. Para gravar a meio:
// uskidsGravarMembros().
(async () => {
  const APP = "https://golf-fpg.vercel.app/data";
  const PAUSA_MS = 3000;
  // Fichas novas por volta (~3 s cada → ~6 min). Corre-se outra vez e continua de onde ficou.
  const MAX_FICHAS = 120;
  const MANUEL_MIDS = ["630106", "605933"];
  const dormir = (ms) => new Promise(r => setTimeout(r, ms));
  const eManuel = (nome) => /manuel.*medeiros/i.test(String(nome || ""));

  // ── Ligar números a nomes pela ordem (cópia fiel de scripts/lib/uskids-geracao.js) ──
  const normNome = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  function mesmoNome(a, b) {
    const A = normNome(a).split(" ").filter(Boolean), B = normNome(b).split(" ").filter(Boolean);
    if (!A.length || !B.length) return false;
    if (A.join(" ") === B.join(" ")) return true;
    const [curto, longo] = A.length <= B.length ? [A, B] : [B, A];
    if (curto.every(t => longo.includes(t))) return true;
    if (A[A.length - 1] !== B[B.length - 1]) return false;
    if (A[0] === B[0]) return true;
    const [c, l] = A[0].length <= B[0].length ? [A[0], B[0]] : [B[0], A[0]];
    if (c.length >= 3 && l.startsWith(c)) return true;
    return Math.min(A[0].length, B[0].length) >= 5 && distancia(A[0], B[0]) <= 2;
  }
  const compararPorApelido = (a, b) => (a.last || "").localeCompare(b.last || "") || (a.first || "").localeCompare(b.first || "");
  const nomeDe = (pl) => `${(pl.first || "").trim()} ${(pl.last || "").trim()}`.trim();
  function associarPorOrdem(memberIds, blocos, conhecido) {
    const ordenados = blocos.flatMap((b, bi) => [...b].sort(compararPorApelido).map(pl => ({ ...pl, bi })));
    if (!memberIds.length) return { mapa: {}, motivo: "sem números" };
    if (ordenados.length !== memberIds.length) return { mapa: {}, motivo: `contagens diferentes (${memberIds.length} números vs ${ordenados.length} jogadores)` };
    const infoDe = (pl) => ({ name: nomeDe(pl), country: (pl.country || "").toUpperCase(), place: pl.place || "" });
    const mapa = {};
    for (let a = 0; a < ordenados.length; ) {
      let b = a + 1;
      const ap = normNome(ordenados[a].last);
      while (b < ordenados.length && ordenados[b].bi === ordenados[a].bi && normNome(ordenados[b].last) === ap) b++;
      const livres = ordenados.slice(a, b), semNome = [];
      for (let k = a; k < b; k++) {
        const mid = String(memberIds[k]), antes = conhecido(mid);
        if (!antes) { semNome.push(mid); continue; }
        const idx = livres.findIndex(pl => mesmoNome(antes, nomeDe(pl)));
        if (idx < 0) return { mapa: {}, motivo: `discordância em m=${mid}: "${antes}" vs "${livres.map(nomeDe).join('" / "')}"` };
        mapa[mid] = infoDe(livres[idx]); livres.splice(idx, 1);
      }
      if (semNome.length === livres.length && (semNome.length === 1 || b - a === 1)) semNome.forEach((mid, k) => { mapa[mid] = infoDe(livres[k]); });
      a = b;
    }
    return { mapa, motivo: null };
  }

  // ── Quem já temos guardado (números e nomes) ──
  let conhecidos = null, nomesConhecidos = new Set();
  try {
    const c = await fetch(`${APP}/uskids-membros-conhecidos.json`, { cache: "no-store" }).then(r => (r.ok ? r.json() : null));
    if (c?.ids?.length) { conhecidos = new Set(c.ids.map(String)); nomesConhecidos = new Set(c.nomes || []); }
  } catch { /* sem a lista: pedem-se todos */ }

  // ── Torneios: os do Manuel primeiro, depois os outros da lista, no escalão da IDADE dele ──
  // (19/12/2026, ela: «quero aos poucos ir buscar mais miúdos relevantes para nós… da mesma idade».)
  // Idade USKids = a idade na data da prova (a de escalaoManuelParaData, src/constants/manuel.ts).
  const idadeEm = (data) => {
    const [mm, dd, yy] = String(data || "").split("/").map(Number);
    if (!yy) return null;
    return yy - 2014 - (mm < 4 || (mm === 4 && dd < 29) ? 1 : 0);
  };
  const cabe = (nomeEsc, idade) => {
    const m = /^Boys\s+(\d+)(?:\s*-\s*(\d+))?$/.exec(String(nomeEsc).trim());
    return !!m && idade >= +m[1] && idade <= +(m[2] || m[1]);
  };
  const field = await fetch(`${APP}/uskids-field.json`, { cache: "no-store" }).then(r => r.json());
  const doManuel = [], outros = [];
  for (const t of field.torneios) {
    const comManuel = (t.escaloes || []).find(e => (e.jogadores || []).some(j => eManuel(j.nome)));
    const idade = idadeEm(t.date_inicio);
    const e = comManuel || (t.escaloes || []).find(x => cabe(x.nome, idade) && (x.jogadores || []).length);
    if (!e) continue;
    const faltam = (e.jogadores || []).filter(j => !nomesConhecidos.has(normNome(j.nome))).length;
    const al = { t: t.t, nome: t.name, escalao: e.nome, faltam, data: t.date_inicio };
    if (comManuel) doManuel.push(al);
    else if (faltam) outros.push(al); // escalão onde já temos toda a gente: nem se liga
  }
  // Os outros: os que trazem mais miúdos novos primeiro.
  outros.sort((a, b) => b.faltam - a.faltam);
  const alvos = [...doManuel, ...outros];
  console.log(`📋 Torneios do Manuel: ${doManuel.map(a => `${a.nome} (${a.escalao})`).join(" · ")}`);
  console.log(`📋 Outros com miúdos da idade dele por guardar: ${outros.length} (${outros.reduce((s, a) => s + a.faltam, 0)} nomes) — até ${MAX_FICHAS} fichas nesta volta.`);

  let pedidos = 0, recusa = null;
  async function pedir(op, extra, metodo) {
    if (recusa) return null;
    pedidos++;
    let r, txt;
    try {
      const url = metodo === "GET" ? `/plugins/links/admin/LinksAJAX.aspx?op=${op}&${extra}`
        : `/plugins/links/admin/LinksAJAX.aspx?op=${op}&${extra}&jbgr=${Math.floor(Date.now() / 1000)}&c=1`;
      r = await fetch(url, { method: metodo || "POST", credentials: "include" });
      txt = (await r.text()).trim();
    } catch (err) { recusa = { op, extra, status: 0, erro: String(err) }; return null; }
    await dormir(PAUSA_MS);
    if ([403, 429, 503].includes(r.status) || /too many requests/i.test(txt)) { recusa = { op, extra, status: r.status }; return null; }
    if (!txt) return {};
    try { return JSON.parse(txt); } catch { return null; }
  }

  const torneiosFeitos = [], membros = {};
  let gravacoes = 0;
  function gravar(parcial) {
    const agora = new Date();
    const carimbo = `${agora.toISOString().slice(0, 10)}-${String(agora.getHours()).padStart(2, "0")}${String(agora.getMinutes()).padStart(2, "0")}`;
    const ficheiro = { tipo: "uskids-membros", gerado_em: agora.toISOString(), fonte: "consola do browser (scripts/uskids-consola-membros-manuel.js)",
      parcial: !!parcial, recusa, pedidos, torneios: [...torneiosFeitos], membros: { ...membros } };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(ficheiro)], { type: "application/json" }));
    a.download = `membros-uskids-${carimbo}${parcial ? "-parcial" : ""}${gravacoes++ ? `-${gravacoes}` : ""}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    console.log(`💾 Gravado: ${a.download} (${Object.keys(membros).length} fichas de ${torneiosFeitos.length} escalão(ões); pasta Transferências).`);
  }
  window.uskidsGravarMembros = () => gravar(true);

  // ── 1 e 2: números ↔ nomes ──
  const fila = []; // { mid, name, country, place, t, escalao }
  const porPedir = () => fila.filter(f => !conhecidos || !conhecidos.has(f.mid)).length;
  for (const al of alvos) {
    if (recusa) break;
    if (porPedir() >= MAX_FICHAS) { console.log(`⏸ Já há ${porPedir()} fichas novas para esta volta — os outros torneios ficam para a próxima.`); break; }
    const meta = await pedir("GetMeta", `t=${al.t}`);
    const flights = Object.entries(meta?.flights || {});
    if (!flights.length) { torneiosFeitos.push({ ...al, motivo: "sem GetMeta" }); continue; }
    const tp = await pedir("GetTournamentPlayers", `t=${al.t}&f=${flights[0][0]}`);
    if (recusa) break;
    const mids = (tp?.PlayerNodeId || []).map(String);
    const soma = flights.reduce((s, [, fl]) => s + (parseInt(fl.registered, 10) || 0), 0);
    if (soma !== mids.length) { torneiosFeitos.push({ ...al, motivo: `contagens diferentes (${mids.length} números vs ${soma} inscritos)` }); console.warn(`⚠️ ${al.nome}: ${mids.length} números vs ${soma} inscritos — não se liga`); continue; }
    // Bloco(s) do escalão dele (um escalão pode vir partido em várias flights com o mesmo nome).
    let i = 0;
    const blocos = [], idsDoEscalao = [];
    for (const [fid, fl] of flights) {
      const n = parseInt(fl.registered, 10) || 0;
      const ag = meta.age_groups?.[fl.age_group]?.name || fl.name || "";
      if (ag === al.escalao) {
        const ids = mids.slice(i, i + n);
        const jogs = [], vistos = new Set();
        for (let p = 1; p <= 10 && !recusa; p++) {
          const d = await pedir("GetPlayerTeeTimes", `f=${fid}&r=1&p=${p}&t=0`);
          const fp = Object.entries(d?.flight_players || {});
          const antes = vistos.size;
          for (const [pid, pl] of fp) if (!vistos.has(pid)) { vistos.add(pid); jogs.push({ first: pl.first || "", last: pl.last || "", country: pl.country || "", place: pl.place || "" }); }
          if (vistos.size === antes || vistos.size >= n) break;
        }
        blocos.push(jogs); idsDoEscalao.push(...ids);
      }
      i += n;
    }
    if (recusa) break;
    const temManuel = blocos.flat().find(pl => eManuel(nomeDe(pl)));
    const conhecido = (mid) => (MANUEL_MIDS.includes(mid) && temManuel ? nomeDe(temManuel) : null);
    const { mapa, motivo } = associarPorOrdem(idsDoEscalao, blocos, conhecido);
    const manuelOk = !temManuel || MANUEL_MIDS.some(m => mapa[m] && eManuel(mapa[m].name));
    // Prova sem o Manuel: os números que já conhecemos têm de cair em nomes que conhecemos.
    const trocados = conhecidos ? Object.entries(mapa).filter(([mid, inf]) => conhecidos.has(mid) && !nomesConhecidos.has(normNome(inf.name))).length : 0;
    const falha = motivo || (!manuelOk ? "o Manuel não caiu no número dele" : trocados ? `${trocados} número(s) já conhecido(s) caíram noutro nome` : null);
    if (falha) {
      torneiosFeitos.push({ ...al, motivo: falha });
      console.warn(`⚠️ ${al.nome} ${al.escalao}: ${falha} — não se liga`);
      continue;
    }
    const ligados = Object.keys(mapa).length;
    torneiosFeitos.push({ ...al, motivo: null, numeros: idsDoEscalao.length, ligados, mapa });
    console.log(`✅ ${al.nome} ${al.escalao}: ${ligados}/${idsDoEscalao.length} números ligados a nomes`);
    for (const [mid, info] of Object.entries(mapa)) if (!fila.some(f => f.mid === mid)) fila.push({ mid, ...info, t: al.t, escalao: al.escalao });
  }

  // ── 3: a carreira de cada um — só de quem ainda não a temos guardada ──
  const novos = (conhecidos ? fila.filter(f => !conhecidos.has(f.mid)) : fila).slice(0, MAX_FICHAS);
  if (conhecidos) console.log(`📚 Já guardados: ${fila.filter(f => conhecidos.has(f.mid)).length} de ${fila.length} — não se voltam a pedir.`);
  else console.warn("⚠️ Sem a lista dos já guardados — peço as fichas de todos (até " + MAX_FICHAS + ").");
  fila.length = 0; fila.push(...novos);
  console.log(`🔎 Fichas a pedir: ${fila.length} (~${Math.ceil(fila.length * PAUSA_MS / 60000)} min)`);
  for (const [k, f] of fila.entries()) {
    if (recusa) break;
    const h = await pedir("GetMemberTournamentResults", `m=${f.mid}`);
    if (!h) continue;
    membros[f.mid] = { name: f.name, country: f.country, place: f.place, t: f.t, escalao: f.escalao, historico: h };
    console.log(`  [${k + 1}/${fila.length}] ${f.name} (${f.country}) — ${Object.keys(h).length} torneios`);
  }
  if (recusa) console.warn(`⛔ A USKids recusou (${recusa.status}) em ${recusa.op} — gravo o que já veio.`);
  gravar(!!recusa);
})();
