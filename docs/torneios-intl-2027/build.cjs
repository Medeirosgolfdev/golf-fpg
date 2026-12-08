// Junta fichas.json (pesquisa de 19/10/2026) numa página HTML (dados embebidos + renderização no browser).
const fs = require("fs"), path = require("path");
const DIR = __dirname;
const all = JSON.parse(fs.readFileSync(path.join(DIR, "fichas.json"), "utf8"));

// [regex do nome, grupo, data (ISO, para ordenar), confirmado 2027?, nome curto, escalão do Manuel em 2027, aviso]
const META = [
  [/^Reid Trophy/, "eu14", "2027-08-03", true, "Reid Trophy", "Rapazes U14"],
  [/^Scottish U14/, "eu14", "2027-08-09", true, "Scottish U14 Open", "U14"],
  [/^Scottish Boys' U16/, "u16", "2027-07-06", true, "Scottish Boys' U16 Open", "U16 (sobe de escalão)"],
  [/^McGregor/, "u16", "2027-07-13", true, "McGregor Trophy", "U16 (sobe de escalão)"],
  [/^Irish U14/, "eu14", "2027-07-28", true, "Irish U14 & U16 Boys' Open", "Rapazes U14"],
  [/Champion of Champions/, "eu14", "2027-07-21", false, "Champion of Champions", "Under 15", "Só por convite (campeões nacionais). Não há U14 de rapazes: o Manuel jogaria Under 15."],
  [/^Belgian/, "eu14", "2027-07-01", true, "Belgian Int. U14 — Albert Vermeiren", "Boys U14"],
  [/^European Young Masters/, "u16", "2027-07-22", true, "European Young Masters", "U16 (por selecção)", "Só por selecção nacional (2 rapazes + 2 raparigas por país)."],
  [/^Malta/, "eu14", "2027-03-22", true, "Malta Junior Open", "U16 em stroke play (HCP ≤ 12) ou U14 em Stableford", "A categoria U14, nova em 2027, joga em Stableford; com 6,4 o Manuel pode inscrever-se no U16 (stroke play). Coincide com o CN de Clubes Sub-14 (24–26/03, Montado). 175 €."],
  [/Godillot/, "eu14", "2027-04-09", false, "French Int. U14 — Alexis Godillot", "U14"],
  [/Evian/, "eu14", "2027-09-22", false, "Amundi Evian Juniors Cup", "U14 (por selecção)", "Por selecção nacional (2 rapazes + 2 raparigas por país)."],
  [/^Faldo/, "pt", "2027-10-16", false, "Faldo Junior Tour Madeira", "Boys 16 & Under"],
  [/Marco Simone/, "usk", "2027-03-13", true, "US Kids Marco Simone Invitational", "Boys 12 (idade a 15/03)"],
  [/World Championship 2027/, "usk", "2027-07-22", true, "US Kids World Championship", "— (só até 12 anos)", "O Manuel já não entra: é só para 5–12 anos. A prova dele é o World Teen."],
  [/World Teen/, "usk", "2027-07-29", true, "US Kids World Teen Championship", "Boys 13"],
  [/European Championship/, "usk", "2027-05-26", false, "US Kids European Championship", "Boys 13 (idade a 31/05)"],
  [/Venice/, "usk", "2027-08-13", false, "US Kids Venice Open", "Boys 13"],
  [/Spanish Open/, "usk", "2027-11-20", false, "US Kids Spanish Open", "Boys 13-14"],
  [/Paris/, "usk", "2027-07-04", false, "US Kids Paris Invitational", "Boys 13-14"],
  [/World Junior Golf Championship \(WJGC\)/, "usa", "2027-02-24", true, "Daily Mail WJGC (BJGT)", "Boys 12-13"],
  [/^Optimist/, "usa", "2027-07-11", true, "Optimist International", "Boys 12-13"],
  [/Orange Bowl/, "usa", "2027-01-02", false, "Junior Orange Bowl", "— (só sub-19)", "Não tem escalão sub-14: é por convite, um só escalão de rapazes até 18 anos."],
  [/Doral/, "usa", "2027-12-18", false, "First Tee Miami Doral Jr. Classic", "Boys 12-13"],
  [/^FCG/, "usa", "2027-07-19", true, "FCG Callaway World Championship", "Boys 13-14 (por qualificação)"],
  [/^Junior World Golf/, "usa", "2027-07-12", true, "Junior World Golf Championships", "Boys 13-14"],
  [/^Portuguese International U14/, "pt", "2027-12-03", true, "Portuguese International U14", "U14"],
  [/^GreatGolf/i, "pt", "2027-02-15", false, "GreatGolf Junior Open", "Sub-14"],
  [/^World Kids Golf/, "pt", "2027-07-29", false, "World Kids Golf (Amendoeira)", "Sub-14"],
  [/^Global Junior Golf \(GJG\) — circuito/, "gjg", "2026-10-01", true, "Global Junior Golf — o circuito", "U14"],
  [/Algarve Season Opener/, "gjg", "2027-01-02", true, "GJG Algarve Season Opener", "U14"],
  [/Lisboa Junior Games/, "gjg", "2027-01-31", true, "GJG Lisboa Junior Games", "U14"],
  [/Blue Carpet/, "gjg", "2027-02-04", true, "GJG Blue Carpet Junior Classics", "U14"],
  [/Portuguese Juniors International/, "gjg", "2027-02-08", true, "GJG Portuguese Juniors International", "U14"],
  [/WeAreGlobalJuniorGolf/, "gjg", "2027-02-12", true, "#WeAreGlobalJuniorGolf Open", "U14"],
  [/OoM Junior Open/, "gjg", "2027-02-16", true, "GJG OoM Junior Open", "U14"],
  [/Madeira Juniors/, "gjg", "2027-02-25", true, "GJG Madeira Juniors International", "U14"],
  [/Season Kickoff(?! 2027 Number 2)/, "gjg", "2027-01-02", true, "GJG Season Kickoff", "U14", "Os U14 rapazes jogam amarelas: não contam para o WAGR nem para a OoM."],
  [/Valle Romano/, "gjg", "2027-01-11", true, "GJG Valle Romano Juniors International", "U14"],
  [/European Spring Junior/, "gjg", "2027-03-01", true, "GJG European Spring Junior", "U14"],
  [/Spanish Juniors International/, "gjg", "2027-03-05", true, "GJG Spanish Juniors International", "U14"],
  [/^Rock Golf League — World WAGR Series U14 em La Manga/, "eu14", "2027-02-16", false, "Rock Golf League — La Manga (WAGR)", "U14", "Datas de 2027 por publicar (em 2026: 16–18 Fev). Campo U14 pequeno (11–20 rapazes, quase todos britânicos). Houve também uma edição de Outono (Out/Nov 2025) e uma etapa em Al Hamra (EAU, Mar 2026)."],
  [/^Rock Golf League — World WAGR Series U14 em Fairmont/, "eu14", "2027-08-10", false, "Rock Golf League — St Andrews (WAGR)", "U14", "Datas de 2027 por publicar (em 2026: 10–12 Ago). Pode coincidir com o Scottish U14 (9–10 Ago)."],
  [/^Snowy Golf/, "eu14", "2026-12-05", true, "Snowy Golf Spanish Series (Costa del Sol)", "Sem quadro U14", "Conta para o WAGR, mas em 2025–26 não houve quadro U14: o Manuel jogaria com os mais velhos (5,5–5,9 km). Santa Clara Dez/2026 esgotada."],
  [/^Nicos Severis/, "u16", "2027-02-15", false, "Cyprus Junior Open", "U16 (sobe de escalão)", "Não tem U14: o Manuel jogaria U16 (HCP ≤ 28). Datas de 2027 por publicar; o site da federação cipriota está suspenso."],
  [/^Golf Mad Turkish/, "u16", "2027-02-11", true, "Golf Mad Turkish Junior Open", "U16 (sobe de escalão)", "Só U16 e U21 com WAGR (sem U12/U14 publicado). Há também edição em Dez/2026 e um «Rob Rock Junior Tour» em Abr/2027."],
  [/^5 Stars Junior Cup/, "eu14", "2027-05-01", false, "5 Stars Junior Cup (Polónia/Chéquia)", "U14", "Datas de 2027 por publicar (2026: Mai–Ago, 4 etapas). Campo quase só polaco; tees U14 de 5,8–6,0 km."],
  [/^Dutch Junior Open/, "u16", "2027-07-14", true, "Dutch Junior Open", "U21 (experiência)", "Prova de elite até 21 anos em 6 143 m — para ganhar experiência, não para disputar."],
  [/^Austrian Juniors Golf Tour/, "eu14", "2027-04-03", true, "AJGT Áustria (6 etapas)", "U14", "Circuito: cada etapa tem quadro U14 próprio (21–32 rapazes) e aceita estrangeiros."],
  [/^Finnish International Junior/, "eu14", "2027-06-23", false, "Finnish International U14", "U14", "Aceita estrangeiros por ordem de inscrição (até 60), HCP ≤ 14, 120 €. Datas de 2027 por publicar (última semana de Jun)."],
  [/^North of England U14/, "eu14", "2027-07-28", true, "North of England U14", "U14 (idade a 1 Jan)", "Aberta a todas as nacionalidades, HCP ≤ 15, £45. Coincide com o US Kids World Teen e com o Irish U14."],
  [/^Reply Italian International U16/, "u16", "2027-09-01", true, "Italian Int. U16 — Trofeo Soldati", "U16 (sobe de escalão)"],
  [/^Hungarian Junior Open/, "eu14", "2027-08-10", true, "Hungarian Junior Open", "Categoria B (U12+U14, HCP ≤ 13)", "U12 e U14 jogam juntos na categoria B (azuis). Coincide com o Scottish U14 (9–10 Ago)."],
  [/^Grand Prix Jeunes Majeur U14/, "eu14", "2027-03-20", false, "FFG Grand Prix Jeunes Majeur U14 (4/ano)", "U14", "Aberto a estrangeiros no papel (índice ≤ 10,4), mas a lista faz-se pelo Mérite Jeunes francês: sem lugar no Mérite fica-se no fim da lista de espera. Datas de 2027 por publicar (visto a 11/11/2026)."],
  [/^JGT — Junior Golf Tour/, "eu14", "2027-01-02", true, "JGT — Junior Golf Tour (Tunísia e Europa)", "U14 (campo fraco)"],
  [/^Austrian Girls & Boys/, "eu14", "2027-07-23", true, "Austrian Girls & Boys U10–U21", "U14"],
  [/^Quinta do Lago Junior Open/, "pt", "2026-12-27", false, "Quinta do Lago Junior Open", "U14", "Datas por confirmar. 11 rivais estrangeiros do Manuel jogaram-no em 2025–26."],
  [/^BJGT European Open Italy/, "eu14", "2027-07-27", true, "BJGT European Open Italy", "Boys 12-13 (idade a 24/06)"],
  [/^Srixon Winter Open/, "eu14", "2027-03-15", false, "Srixon Winter Open (Múrcia)", "Sem U14 (quadro único)", "Quadro único para nascidos 2007–13 com HCP ≤ 3,0 — não tem U14; confirmar se 2014 entra em 2027."],
  [/^Latvian Junior Open/, "eu14", "2027-06-28", true, "Latvian / Lithuanian Junior Open", "U16 (sem quadro U14)", "Não há quadro U14: o Manuel jogaria U16."],
  [/^Leinster U14/, "eu14", "2027-07-07", false, "Leinster U14 Open (Irlanda)", "Rapazes U14", "Datas de 2027 por publicar. Os U14 provinciais rodam: 2025 Leinster e Munster, 2024 e 2026 Ulster e Connacht — é provável que 2027 traga este, mas não está confirmado."],
  [/^Munster U14/, "eu14", "2027-07-03", false, "Munster U14 Open (Irlanda)", "Rapazes U14", "Datas de 2027 por publicar; provável em 2027 pela rotação (2025 sim, 2024 e 2026 não). Em 2025 GolfGenius e EGR divergem no vencedor (empate) e na sede."],
  [/^Ulster U14/, "eu14", "2027-07-01", false, "Ulster U14 Open (Irlanda do Norte)", "Rapazes U14", "Datas de 2027 por publicar. Jogou-se em 2024 e 2026; pela rotação, 2027 pode não ter."],
  [/^Connacht U14/, "eu14", "2027-07-06", false, "Connacht U14 Open (Irlanda)", "Rapazes U14", "Datas de 2027 por publicar. Jogou-se em 2024 e 2026; pela rotação, 2027 pode não ter."],
  [/^Douglas Johns Trophy/, "eu14", "2027-07-29", false, "Douglas Johns Trophy (Inglaterra)", "U15 (sem prémio U14)", "Quadro U15: o Manuel jogaria com rapazes até um ano mais velhos. Não confirmado se aceita estrangeiros."],
  [/^Fairhaven Trophies/, "u16", "2027-04-30", true, "Fairhaven Trophies (Inglaterra)", "U18 (sem U14)", "Quadro único U18 de ~6400 m. Um português jogou em 2026 (Francisco Anahory Assis, não passou o corte)."],
  [/^Danish Juniors International 2027/, "eu14", "2027-03-21", true, "Danish Junior Games + Juniors International (GJG)", "U14 (HCP ≤ 19)", "Duas provas seguidas em Esbjerg (21–24 e 25–28 Mar). Em 2027 todos os rapazes jogam o mesmo tee (~5,9–6,0 km); em 2026 o U14 jogou 5231 m. Campo U14 pequeno (13 em 2026)."],
  [/^Falkenstein International Junior Open/, "eu14", "2027-08-11", false, "Falkenstein Int. Junior Open (Hamburgo)", "AK14 (HCPI ≤ 18,4)", "Datas de 2027 por publicar (Agosto). Campo U14 pequeno (8–9 rapazes); 219 €."],
  [/^Slovenian International Boys/, "eu14", "2027-06-24", true, "Slovenian International Boys & Girls", "U14 (HI ≤ 11,4)", "Local de 2027 por anunciar. Vencedor U14 de 2026 não encontrado."],
  [/^Estonian Junior Open/, "eu14", "2027-08-03", true, "Estonian Junior Open (WAGR)", "Boys U14", "Coincide com o Reid Trophy (3 Ago)."],
  [/^Global Junior Golf — provas na Alemanha/, "eu14", "2027-03-21", true, "GJG Alemanha, Itália e Suíça (10 provas)", "U14 (campo pequeno)", "Quadros U14 de 4–11 jogadores. Em Bogogno os U14 jogam as amarelas e, pela regra da GJG, ficam fora do WAGR."],
  [/^Bavarian Youth Open/, "u16", "2027-08-03", true, "Bavarian Youth Open (Holledau)", "U18 (sem U14; HCP ≤ 7,4)", "Quadro único de ~6,3 km com corte; só há classificação «AK 16 e mais novos». Coincide com o Reid Trophy e o Estonian."],
  [/^Troféus juvenis WAGR em Itália/, "u16", "2027-06-03", false, "Lucio Visonà e PGAI Junior Trophy (Itália)", "U18 (sem U14)", "Quase só italianos; não confirmado se aceitam estrangeiros sem filiação na FIG. O melhor U14 de 2026 foi 3.º e 4.º."],
  [/^GJG UAE Junior Championship/, "gjg", "2027-02-05", false, "GJG UAE Junior Championship (Al Ain)", "U14 (HCP ≤ 15; pretas, conta WAGR)", "Datas de 2027 por publicar (2026: 5–8 Fev). 390 €. Campo de 6185 m para todos os rapazes; quadro U14 de 8 em 2026."],
  [/^Paul McGinley Junior Cup/, "pt", "2027-08-20", false, "Paul McGinley Junior Cup (Quinta do Lago)", "U14 (Douradas)", "Datas de 2027 por publicar (fim de Agosto). 2 voltas; 150 €. Muitos portugueses: Nuno Palmares Jr. ganhou o U14 em 2026."],
  [/^Campeonato Internacional Individual Infantil de Andaluc/, "eu14", "2027-07-03", false, "Internacional Infantil de Andalucía", "Infantil (≤ 14 a 31 Dez)", "Estrangeiros só pelas 8 vagas por HCP (3 para rapazes de 13 anos). Datas de 2027 por publicar (2026: 4–5 Jul)."],
  [/^Campeonato de Canarias Juvenil/, "eu14", "2027-09-24", false, "Campeonato de Canarias Juvenil (Infantil)", "Infantil (amarelas)", "A mais perto da Madeira; aceita licenças de outras federações desde 2025. Nível baixo e sem estrangeiros até agora. 3 voltas, 60 €."],
  [/^Berlin Juniors International/, "gjg", "2027-07-28", false, "GJG Berlin Juniors International", "U14 (HCP ≤ 17)", "Datas de 2027 por publicar (2026: 28–31 Jul). 18–21 rapazes U14; 200 €."],
  [/^European Juniors International/, "gjg", "2027-08-08", false, "GJG European Juniors International (Alemanha)", "U14 (quadro a encolher)", "Clube e datas mudam todos os anos; o quadro U14 caiu de 19 (2024) para 1 rapaz (2026)."],
  [/^Ljunghusen Junior Games/, "gjg", "2027-04-06", false, "GJG Ljunghusen Junior Games (Suécia)", "U14 (exige 13 anos feitos)", "A classe U14 exige 13 anos feitos: o Manuel só os faz a 29/04/2027, e a prova costuma ser em Abril. HCP U14 ≤ 10."],
  [/^Lübker Junior Open/, "gjg", "2027-10-08", false, "GJG Lübker Junior Open (Dinamarca)", "U14 (HCP ≤ 15)", "Datas de 2027 por publicar (início de Out). Quadro U14 pequeno (5–13) e scores altos; 210 €."],
  [/^GJG Finnish Juniors International/, "gjg", "2027-06-01", false, "GJG Finnish Juniors International (+ Fream)", "U14 (HCP ≤ 14)", "Datas de 2027 por publicar (Jun/Jul). Dá para juntar ao Finnish International U14 (FIJC) e ao Junior Fream Challenge da semana seguinte."],
  [/^GJG Season Kickoff 2027 Number 2/, "gjg", "2027-01-02", true, "GJG Season Kickoff Nº2 (Alferini)", "U14 (Ivory, como os mais velhos)", "Mesmas datas do Season Kickoff (Flamingos). U14 das Ivory: 6217 m, CR 73,6 — campo comprido; 389 €."],
  [/^GJG Spanish Junior Classics 2027/, "gjg", "2027-01-07", true, "GJG Spanish Junior Classics (Alferini)", "U14 (Green, fora do WAGR)", "Os U14 jogam do Green (metros e CR não publicados) e por isso não contam para o WAGR nem para a OoM. 379 €."],
  [/^The Valle del Este Challenge/, "gjg", "2027-01-17", true, "GJG Valle del Este Challenge (Almería)", "U14 (Caimán, 5693 m)", "1.ª edição em 2027: sem histórico. 375 €."],
  [/^GJG Spring Junior Games 2027/, "gjg", "2027-03-25", true, "GJG Spring Junior Games (Aroeira 2)", "U14 (brancas, 6367 m)", "Brancas de 6367 m (CR 73,0) para todos os rapazes. 385 €; HCP U14 ≤ 15."],
  [/^GJG Juniors International 2027/, "gjg", "2027-03-29", true, "GJG Juniors International (Aroeira 1)", "U14 (brancas, 6044 m)", "Logo a seguir ao Spring Junior Games. Brancas de 6044 m (CR 72,1). 385 €; HCP U14 ≤ 15."],
  [/^SA Juniors International 2027/, "gjg", "2027-03-01", true, "SA Juniors International (Cidade do Cabo)", "U14 (amarelas)", "2000 ZAR; HCP U14 ≤ 14. Quadro U14 de 13 em 2026, nível alto (219 e 216)."],
  [/^Czech International Boys/, "u16", "2027-07-15", true, "Czech International Boys & Girls", "U18 (sem U14; HCP ≤ 6,0)", "O regulamento confirma que não há quadro U14."],
];

// Distância de referência para o Manuel (rapaz, 13 anos em 2027): o tee do escalão dele na edição mais
// recente; sem esse escalão, o quadro geral de rapazes. Nunca raparigas nem escalões mais novos.
const NAO = /girl|rapariga|U ?1[0-2]\b|sub-?1[0-2]\b|10-11|Boys 12\b(?!-)|Refer/i;
const ESC = /12-13|Boys 13|13-14|U ?14|Sub-?14|AK ?14/i;
function distRef(ds) {
  const ok = (ds || []).filter((d) => d.metros && d.ano && !NAO.test(d.escalao || ""));
  const prefer = ok.filter((d) => ESC.test(d.escalao || ""));
  const pool = prefer.length ? prefer : ok;
  if (!pool.length) return null;
  const ano = Math.max(...pool.map((d) => d.ano));
  const doAno = pool.filter((x) => x.ano === ano).sort((a, b) => a.metros - b.metros);
  const d = doAno[(doAno.length - 1) >> 1]; // várias etapas/tees no mesmo ano → a mediana
  return { metros: d.metros, ano: d.ano, escalao: d.escalao || "", par: d.par ?? null, doEscalao: prefer.length > 0 };
}

const out = all.map((t) => {
  const m = META.find(([re]) => re.test(t.nome));
  if (!m) throw new Error("sem META: " + t.nome);
  const [, grupo, data, conf, curto, esc, aviso] = m;
  return { ...t, grupo, data, conf, curto, esc: t.escalaoJogador ? esc : esc, aviso: aviso || null, escNota: t.escalaoJogador || null, ref: distRef(t.distancias) };
}).sort((a, b) => a.data.localeCompare(b.data));

const tpl = fs.readFileSync(path.join(DIR, "page.tpl.html"), "utf8");
const json = JSON.stringify(out).replace(/</g, "\\u003c");
fs.writeFileSync(path.join(DIR, "torneios-2027.html"), tpl.replace("/*__DATA__*/[]", json));
console.log(out.length, "torneios");
if (process.env.LISTAR_WAGR) out.filter((t) => t.wagr).sort((a, b) => (a.ref?.metros ?? 9e9) - (b.ref?.metros ?? 9e9))
  .forEach((t) => console.log((t.ref ? `${t.ref.metros} ${t.ref.ano} ${t.ref.escalao.slice(0, 32)}${t.ref.doEscalao ? "" : " [geral]"}` : "—").padEnd(52), "|", t.curto.slice(0, 38).padEnd(38), t.wagr.power.toFixed(1)));
