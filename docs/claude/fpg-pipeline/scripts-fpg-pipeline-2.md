# FPG — scripts do pipeline (resultados, Drive, inscrições, draws, federados, torneios recentes) — parte 2 de 3

> Parte de [fpg-pipeline.md](../fpg-pipeline.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — FPG Pipeline (continuação)

### Template de torneios FUTUROS em destaque — `FEATURED_TOURNAMENTS` (2026-07-10)

Generalização da injecção sintética que existia hardcoded para o Nacional 2026:
`src/data/featuredTournaments.ts` é a config única de torneios futuros que devem
aparecer na sidebar da FPGPage (lista geral "Todos" + secção Jovens) ANTES de
haver resultados em pull-torneios/jovens_YYYY.json — com tabs Inscrições/Draw
automáticas (TournamentDetail). O Nacional 2026 vive agora lá (meta importada de
`NACIONAL_2026_META`); primeiros torneios do template novo: Amendoeira 2026
(`179/10604-10606`, adicionados 2026-07-10 ainda só com draw).

**DrivePage (2026-07-10):** o mesmo template cobre torneios Drive futuros —
entradas com `series: "tour"|"challenge"|"aquapor"` (+ `region`) são injectadas
na sidebar da DrivePage (useMemo `driveEntries`) em vez de /FPG/jovens; o
detalhe Drive já usa o mesmo `TournamentDetail` (renderFull), logo tabs +
verificação live vêm de borla. O construtor do sintético é partilhado:
`buildFeaturedSynthetic()` + `inferEscalao`/`stripEscalaoSuffix` exportados de
`featuredTournaments.ts`. Dedup por ccode/tcode em ambas as páginas: quando o
torneio real chega aos ficheiros de resultados, o sintético deixa de entrar.

**Prova com tcode provisório e tcode real ao mesmo tempo — `tcodeReal` (2026-11-12):**
quando os inscritos completos só existem em listas PDF (entradas `_manual` com tcode
provisório `9xxxx`) e a FPG abre entretanto o torneio no scoring só com parte deles
(Castro Marim U14 2026: provisórios `000/90872` rapazes e `000/90873` raparigas; real
`000/10946`, só com os federados portugueses), a entrada do destaque leva
`tcodeReal: "10946"`. Efeitos: (1) o `mergeJovensWithAdmissions` não injecta a entrada
só-inscrições do tcode real enquanto ela não tiver draws — fica UMA carta, com as
listas completas; (2) a carta (`TournSidebarItem`, `_tcodeFpg`) e o cabeçalho do
detalhe mostram o tcode real e os links Inscrições/Draw/Scoring da Federação apontam
para ele (`tcodeFpg` no TournamentDetail). O federado de quem a FPG lá inscreve é o
«federado da própria prova»: copia-se para a lista manual (mesmo nome + mesmo HCP).
Quando o tcode real tiver draws/resultados volta a aparecer — é a altura de passar
tudo para ele (destaque, JSON, `prova` das hcp-listas, regra de tees) e apagar os
provisórios.

**Quinta do Lago Junior Open 2026 (2026-11-12) — prova de clube só com a Entry List em PDF:**
27-29/12/2026, Laranjal, clube 962. A FPG ainda não tinha a prova no scoring, por isso
vive em quatro entradas `_manual` com tcode provisório «909» + escalão — `962/90912`
(U12), `90914` (U14), `90916` (U16), `90921` (U21) — uma carta com quatro separadores.
A lista (PDF do clube, botão «Entry List» de
`quintadolago.com/en/events/quinta-do-lago-junior-open/`) só traz nome, sexo, categoria e
handicap: federado/clube/nascimento vêm do `federados.json` (nome + idade + handicap e as
listas das provas anteriores do clube); quem não tem federado leva `escalao` = a categoria
do PDF (sem ele a regra de tees recebia «sem escalão» e dava o tee dos mais velhos) e
`juniorId` quando o PDF escreve o nome de outra maneira. Handicap com «-» no PDF fica
vazio, com o texto na marca (o mesmo PDF usa «+» para os plus). Tees:
`QDL_JUNIOR_OPEN_TEE_RULE` (o «Silver» dos Termos é o «Brancas» do scoring). Actualizar a
lista = reler o PDF e regravar `admissions.players` (quem sair vai para `saidos`).
**26/12/2026:** a FPG abriu a prova (links na página do clube): `10086` (U21 + U16), `10087` (U14), `10088` (U12) →
`tcodeReal` + scope com o `ack`. O auto-extend não a apanhava: a `TournamentsLST` só traz provas até hoje e a sondagem
de códigos só cobre os clubes Drive — **prova de clube futura = pôr o código real no scope à mão**. Os resultados do
real passam para as abas por escalão no `separarPeloTcodeReal`.

**Morgado International Junior Classic 2026 (2026-11-23) — prova do Portugal Junior Tour, não da FPG:**
4-6/12/2026, NAU Morgado (clube 966, o das «NAU Morgado Open»), WAGR, 3 voltas. Pedido dela: primeiro na /major,
depois «coloca isto em FPG em vez de em major» — segue o modelo do Quinta do Lago: duas entradas `_manual` com tcode
provisório `966/96601` (rapazes) e `96602` (raparigas), uma carta com dois separadores. A lista é a Entry List em
PDF do PJT (só nome, HCP com «+» nos plus e país, por sexo; sem categorias); 25 de 36 ligados a federados por nome +
handicap (homónimos afastados pelo HCP), o Miguel Ferreira sem ligação. Sem regra de tees: os Termos da página carregam
por JavaScript e não foram lidos. Pormenores no `_note` das entradas. Actualizar = reler o PDF novo e regravar
`admissions.players`.

**Entry Lists do PJT sem PDF nem browser (2026-12-09, «verifica os inscritos de cada torneio»):** o botão «Entry
List» da página de cada prova gera o PDF no browser a partir de uma função do servidor do site (TanStack Start), que
responde a um pedido HTTP simples — sem Chrome nem Cloudflare: `GET https://portugaljuniortour.pt/_serverFn/<id>?payload=<json>`
com o cabeçalho `x-tsr-serverFn: true`. O `<id>` está no `assets/events._slug-*.js` (`L({method:"GET"}).handler(E("…"))`;
a 09/12 era `5221e0125ccff1bdea174b9f11982fe15896efe55d8a6ac5bcb201f1d4e789d8`; muda quando o site muda — tirá-lo da
página da prova). O `payload` é o envelope do seroval: `{"t":{"t":10,"i":0,"p":{"k":["data"],"v":[{"t":10,"i":1,"p":{"k":["slug"],"v":[{"t":1,"s":"<slug>"}]},"o":0}]},"o":0},"f":63,"m":[]}`
(sem o `f`/`m` dá «Seroval Error (step: 3)»). Resposta no mesmo formato (`t` 10 objecto, 9 lista, 1 texto, 0 número):
`name`, `dates`, `players` (nome, `handicap` com o plus em negativo, `country` como o jogador escreveu — «Estonian»,
«Française» —, `gender`), `groups` (lugares reservados por grupo), `reservedSpots` e `generatedAt`. Prova sem lista →
0 + 0; prova escondida → erro «Event unavailable» (Palmares IV e Grand Final a 09/12). Os slugs vêm do `/schedule`
(o Vilamoura é `portuguese-international-u16-championship` e o Óbidos `…-u18-championship`). Com isto as 13 provas
leem-se num minuto; aplicar as diferenças continua a ser à mão (quem sai: regra das listas manuais).

**Provas da Global Junior Golf em Portugal na /FPG (2026-12-09, «cria entradas iguais a esta [Palmares II] para cada
torneio em Portugal»):** o mesmo modelo do PJT — `gjgEmPortugal([...])` + `linksGjg` no `featuredTournaments.ts` e
`_manual` no `fpg-admissions-draws.json`. As 10 provas da GJG em Portugal de 2026/27 (Algarve JI, Season Opener, Lisboa
Junior Games, Blue Carpet, Portuguese JI, #WeAreGJG Open, OoM Junior Open, Madeira JI, Spring Junior Games, Juniors
International) → 16 entradas: **tcode provisório = «9» + `tournamentid` da GJG + sexo** (1 rapazes, 2 raparigas, 0 sem
sexo enquanto a lista está vazia — 94571 = Madeira, rapazes); ccode do clube que a FPG usou nas edições GJG anteriores
desses campos (177 Praia d'El Rey/West Cliffs, 152 Royal Óbidos, 029 Aroeira, 190 Quinta do Vale) ou do clube do campo
(189 Montado, 059 Palheiro); 000 na Quinta de Cima. Inscritos: `https://globaljuniorgolflive.com/gjgdb/2021entryList.php?tournamentid=N&gender=1|2`
(HTML; nome «Apelido, Nome», bandeira em gif numerado, ano de saída do liceu, HCP, AG). **Só a lista do Algarve JI
está ligada na página da prova; as outras existem no mesmo endereço e acham-se pelo número** (426–479 a 09/12; o
«Live Scoring» das páginas ainda aponta para o tid da edição anterior). HCP da GJG: «+» = normal, «−» = plus (gravado
negativo, conferido com a FPG); o ano de liceu não serve de ano de nascimento. Há listas em UTF-8 e listas em
cp1252 (ler em UTF-8 e, se aparecer «�», em windows-1252). Bandeiras: o gif 182 é **EUA** (o `COUNTRY_GIF_MAP` do
`scrape-gjgl.js` diz FIN — erro). 17 inscritos ligados a federados FPG pelo nome + clube/HCP (notas no `_note` de
cada entrada). Quando a FPG abrir a prova (em 2026 abriu as do Praia d'El Rey, Óbidos e Aroeira, só com os
federados): `tcodeReal`. **Tees:** `GJG_PT_TEE_RULE` em `src/utils/teeRegulation.ts` (todas as provas: rapazes
Brancas, raparigas Azuis, pelos info sheets), registada para os três tcodes de cada prova (`GJG_PT_PROVAS` — prova
nova entra lá também). Sem regra, a coluna TEE caía na tabela da FPG pelo escalão da prova («Sub 14-23» → Amarelas;
apanhado por ela a 09/12/2026). **Pill do tee no cabeçalho** (09/12/2026, «quero que tenha um destaque (pill) com as
distâncias»): `TeesDaProvaPills`/`useTeesDaProva` (`pages/fpg/fpgCourseTab.tsx`) — em qualquer prova com regra de
tees própria, um pill na cor de cada tee de que se joga, com os metros do campo da lista (CR e Slope ao passar o
rato); sem sexo no separador, rapazes e raparigas. Provas sem regra não mostram pill (a tabela genérica engana).

**Draw das provas do Portugal Junior Tour pelo GolfBox (2026-12-02, «quando o draw do Morgado sair no GolfBox,
traz-o»):** o PJT faz horários e resultados no GolfBox (cliente 2766; Morgado = competição 5897611, classes U23/U14
Boys e Girls). `scripts/golfbox-draw-manual.js` lê a lista de saídas (Tee Times, `TeeTimesHandler/GetTeeTimes`:
por volta, a hora, o buraco, o tee, a classe, o HCP e o país de cada jogador) e grava os `draws` das entradas
`_manual` que `scripts/golfbox-draw-manual-scope.json` lhe dá (966/96601 = U23 Boys + U14 Boys; 96602 = as Girls) —
só nessas, nunca nas da FPG. **Os Tee Times são a única fonte antes de a volta começar** (03/12/2026: os da R1 do
Morgado publicados e os quatro leaderboards vazios); o leaderboard de cada classe só preenche as voltas que eles não
tenham. Federado só das inscrições da MESMA prova, pelo nome (igual, mesmas palavras noutra ordem, ou um contido no
outro com um só candidato), contando também o nome completo desse federado no `federados.json` («Maria Ferreira» no
GolfBox = «Maria Madalena Neves Ferreira», 57587, inscrita como «Madalena Ferreira»); tee pelo nome do GolfBox
(«SYSTEM_WHITE» → «Brancas»; no leaderboard casado pelos metros do `InfoHandler/GetInfo`; sem cor → «5786 m»);
classe → `escalao` («U14» → «Sub 14»; quem está em duas classes conta pela principal, `IsMain` — no Morgado há
raparigas em U14 Girls + U23 Girls). Voltas sem hora (00:00) ficam de fora; volta que já lá está e perde mais de
metade dos jogadores não se grava sem `--force`. O ficheiro regrava-se igual (`JSON.stringify(…, null, 2)`, com o
CRLF da pasta de trabalho). `--publicar` aplica o mesmo draw ao blob do `origin/main` e empurra um commit só com
esse ficheiro (hash-object → read-tree num índice à parte → commit-tree → push), sem levar alterações por gravar
de outras conversas; `--ensaio` faz o commit sem o empurrar; `--dry` só mostra. Nada de horas no que se grava: a
cópia local e a publicada têm de ser iguais, senão o `git pull --autostash` de 10 em 10 minutos dá conflito. Corre
pela tarefa do Agendador «Golf FPG - draw do GolfBox» (`scripts/agendador/golfbox-draw-manual.ps1`, registada por
`registar-golfbox-draw.ps1`; de 30 em 30 min até 06/12/2026 21:00, o Agendador apaga-a um dia depois): sem
`-Publicar` traz para a pasta local e avisa numa janela; com `-Publicar` corre `npm test` + `npm run build` e
publica, e se falharem pára (`logs\golfbox-draw\parado.txt`). **Escolha da Mariana (02/12/2026): «Só traz e
avisa»** — a tarefa está registada sem `-Publicar` e não se regista com `-Publicar` sem ela pedir; o draw publica-se
com o «Sim, publica» dela (`node scripts/golfbox-draw-manual.js --publicar`, depois de `npm test` e `npm run build`).
GolfBox com erro: só fica no registo, sem janela (ela não quis aviso para isso, 02/12/2026). Registo em `logs\golfbox-draw.log`. Outra prova do PJT =
acrescentar a competição ao scope e voltar a registar com `-Ate`.

**Cloudflare no GolfBox (03/12/2026):** desde as 12:50 o `scores.golfbox.dk` inteiro (Handlers e `api/js`) responde
a quem não é browser com o desafio «Just a moment…» (HTTP 403); no browser abre. **Nunca se contorna** (nada de
User-Agent falso nem resolver o desafio). Enquanto durar, a tarefa do Agendador falha (fica no registo) e o draw
traz-se à mão: na página da prova, no Chrome dela, pedir os mesmos handlers pelo JSONP da própria página
(GetCompetition, GetInfo, GetTeeTimes e o GetLeaderboard de cada classe), gravar
`{ competitionId, competition, info, teetimes, leaderboards: { [classId]: … } }` e correr
`node scripts/golfbox-draw-manual.js --de <ficheiro>` (junta-se a `--dry`/`--publicar`; só corre a competição do
ficheiro). Assim veio a R1 do Morgado a 03/12/2026. O `scrape-golfbox.js` (provas do GolfBox na /major) também
fica parado enquanto durar. Desde 04/12/2026 a leitura no Chrome tem receita com código e testes,
`scripts/golfbox-leitura-chrome.js` (ver «Resultados ao vivo das provas em destaque», abaixo); o «compacto-1» dela
não traz os tee times — para o draw continua o `--de`.

**Edições anteriores das provas de jovens da Quinta do Lago (2026-11-12):** as edições
de 2024 e 2025 vêm sem `escalao`, com o escalão colado ao nome («… - U12», «… - Under 14»)
e com os mais velhos num só código («U21 & U16», «Under 18 & 16»). Em
`pages/fpg/fpgPastEditions.tsx` o Junior Open e o Paul McGinley têm família própria
(`deriveEscFromName`) e `escsFromName` dá à prova conjunta UMA divisão por escalão — é a
edição anterior do Sub 16 e do Sub 21. A aba só conta as edições em que o escalão aberto
existiu. Antes: o U12 de 2026 dizia «Sem edições anteriores com dados» e o U16 nem tinha a aba.
A prova conjunta parte-se pela **idade que a FPG dá a cada jogador na própria classificação**
(`player_age` — ⚠ a idade que faz NESSE ANO, ano − ano de nascimento, não a do dia: ver as armadilhas; `player_gender`): até ao número do escalão mais novo é desse
(«U21 & U16»: ≤ 16 → Sub 16, o resto → Sub 21), com o lugar recalculado dentro do escalão
(`porEscalao`). O `scrape-classif-node.js` grava agora `age` e `sex` em cada jogador
(`mapPlayer`); as 15 provas do clube 962 já gravadas foram completadas a 12/11/2026 (leitura
da `ClassifLST`, casadas por `scoreId`). Sem idades gravadas não se separa: a prova fica
inteira nos dois escalões. ⚠ O dropdown `DpClassif` da página tem as classificações do clube
(«Stroke Play U21», «Strokeplay U16», «U16 Girls»), mas a `ClassifLST` devolve sempre os 60
com `classiforder`/`Classi` diferentes — não serve para filtrar.

**Cartão que a FPG deixa de dar (29/12/2026, 962/10086):** com a prova a decorrer, a FPG recriou o registo de dois
jogadores (outro `scoreId`): os totais ficaram, os cartões passaram a vir vazios. O `scrape-classif-node.js` vai buscá-los
ao `scoreId` da lista da R1 (`outroScoreId`); se nem aí, guarda os que já tinha (`manterCartoes`, `scripts/lib/fpg-classif.js`) se o nome for único na prova e as voltas somarem o total actual.

**Drives futuros AUTO-DESCOBERTOS (2026-07-10):** sem config manual — dois
mecanismos em cadeia: (1) o `INCLUDE_RX` da Fonte 3 do
`scrape-fpg-admissions-draws-node.js` ganhou `/\bdrive\s+(tour\b|chall)/i` (prefixo "chall": a FPG abrevia os nomes longos)
e `/\baquapor\b/i` (desde 10/12/2026 são `DRIVE_NOME_RE` e `CPG_NOME_RE` de
`src/constants/drivePoints.ts`, por `scripts/lib/drive-points.cjs` — a mesma regra do
site; o `CPG_NOME_RE` apanha também o **Circuito Portugal Golf**, o nome do AQUAPOR
desde 2027, cujos torneios vêm em 8 quadros escalão × sexo), por isso o cron `--auto-extend` (Sex/Sáb/Dom) descobre os
torneios Drive futuros na TournamentsLST e scrapa admissions/draws; (2) a
DrivePage (`/FPG/drive`) auto-injecta qualquer torneio do `fpg-admissions-draws.json` cujo
nome bata esses regex (`serieDriveDoNome`) e que ainda não exista nos `drive-data-*` (série
inferida do nome: aquapor/challenge/tour; região por
madeira/açores/norte/tejo/sul; fallback null).
**Fonte 5 — o calendário da FPG (16/12/2026, a fonte principal dos futuros):** o
auto-extend lê `public/data/fpg-eventos.json` (gerado todas as noites pelo
`build-fpg-eventos.js`) e põe no scope cada quadro dos eventos Drive/Circuito Portugal Golf
que ainda não acabaram, com a **data do evento**, o nome «título – quadro» e o **ack** do link
(`torneiosFuturosDoIndice`, `scripts/lib/fpg-eventos.js`; tcode repetido noutro evento → fica
o link com ack). Também no `--tcodes` sem `--auto-extend`. Motivo: a Fonte 4 só tinha
apanhado 3 quadros dos 6 Drive Challenge de 2027, gravados SEM data — e a `/FPG/drive`
arruma por ano, por isso não apareciam (Mariana: «não tem ainda os torneios drive de 2027
porquê?»). Trazer já à mão: `node scripts/scrape-fpg-admissions-draws-node.js --tcodes
988:10318,…` (os tcodes saem do índice) → `node scripts/build-drive-admissions.js`.
⚠ A TournamentsLST NÃO devolve torneios futuros (confirmado 2026-07-10 via
`scripts/probe-tournlist-future.js` — max(started_at) = hoje). A descoberta
de futuros é a **Fonte 4** do auto-extend (`scanDriveFutureProbes`): os
organizadores Drive alocam tcodes sequencialmente (Madeira 982: 5º=10212-16,
6º=10227-31, 7º=10232-36), por isso sonda-se a página de admissions dos
tcodes acima do máximo conhecido de cada ccode com ≥2 torneios drive/aquapor
(pára após 5 misses seguidos, tecto +20); página válida entra no scope com a
data real. ⚠ `--tcodes` com ccode explícito faz match no scope por
(ccode,tcode) — nunca por tcode isolado (a FPG reutiliza tcodes entre clubes;
herdar a data do clube errado gerava falsos `_suspect` que apagavam dados
bons — caso dos Drive Challenge remarcados por mau tempo); sem entrada no
scope o `--tcodes` usa `date: null` (sem validação _suspect). A verificação live no
`TournamentDetail` cobre QUALQUER sintético admissions-only
(`_sourceFile === "fpg-admissions-draws.json"`, incl. jovens auto-detectados
da FPGPage), não só os FEATURED; `live: false` na config continua a desligar.

**Checklist para adicionar um torneio futuro:**
1. Entrada em `FEATURED_TOURNAMENTS`: `{ ccode, tcode }` chega — nome/data/campo/
   escalão vêm do scrape; overrides opcionais (name, escalao, date, campo, rounds,
   region, extraLinks).
2. Entrada(s) em `scripts/fpg-admissions-scope.json` com `"date": null` (⚠ null
   salta a validação `_suspect` — obrigatório quando a data ainda não é conhecida)
   e `_src: "manual-jovens"`.
3. Scrape inicial: `node scripts/scrape-fpg-admissions-draws-node.js --tcodes {ccode}:{tcode},...`
   (o cron Sex/Sáb/Dom mantém depois; quando a data real for conhecida, preenchê-la
   no scope para o `--since` do cron ser preciso).
4. Sem dados scraped, a entrada da config fica dormente (não aparece nada) — o
   `if (!ad) continue` na injecção (2) da FPGPage garante isso.

**Verificação LIVE ao abrir (2026-07-10):** para torneios FEATURED ainda não
jogados (`live !== false` e sem rondas), o `TournamentDetail` chama
automaticamente `/api/inscricoes?ccode=X&tcode=Y` (hook
`src/hooks/useLiveAdmissions.ts`, cache 3 min) — a tab Inscrições mostra a
lista ACTUAL da FPG com badge `🟢 live FPG · hora · N inscritos` e diff
"+N novos / −N saíram" face ao último scrape; se o live falhar cai no scrape
(`💾 live indisponível`). Ambos os endpoints foram GENERALIZADOS (aceitam
qualquer ccode/tcode, antes hardcoded 10935-10944 + club=000): função Vercel
`api/inscricoes.js` (agora via gateway linkpage.aspx; precisa do env
`FPG_ADMISSIONS_COOKIES` no Vercel) e middleware dev em `vite.config.ts`
(cache key `ccode/tcode` para clubes ≠000 no `inscricoes_nacionais.json`).
No Nacional 2026 o `live: false` está posto (evento já disputado).

**scrape-classif-node.js** — Node puro (2026-04-22). Substitui `pull-torneios.js` browser-console. GET linkpage warmup + POST `classif.aspx/ClassifLST` paginado + POST `classifAgregate.aspx/ScoreCard` por jogador. Output formato compatível com `pull-torneiosNNN.json`. Scope: `scripts/classif-scope.json` (~218 torneios já processados) ou flags CLI. Workflow: `update-classif.yml` (Dom/Seg 01:00 UTC). Corre pela sessão pública (ack, sem cookies); o Secret `DATAGOLF_SCORING_COOKIES` é só fallback — ver "Quem já corre sem cookies".
```bash
node scripts/scrape-classif-node.js --tclub 000 --tcode 10825
node scripts/scrape-classif-node.js --scope scripts/classif-scope.json --out public/data/pull-torneios-node.json
node scripts/scrape-classif-node.js --scope scripts/aroeira-2026-scope.json --concurrency 2
```

**pull-torneios.js** (`scripts/_archive/browser-console/`) — Browser Console em `scoring.datagolf.pt`. **Legacy** — usar `scrape-classif-node.js` para novos torneios. Mantido como fallback para casos em que Node não funciona (e.g. ad-hoc num torneio de clube com `ccode` desconhecido). Movido da raiz para `scripts/_archive/browser-console/` em 2026-06-23.

**fpg-download-whs-only.js** (`scripts/_archive/browser-console/`) — **LEGADO** (v4; substituído pelo WHS Node-puro do `fpg-scrape-node.js`). Browser Console em `scoring.fpg.pt/lists/PlayerWHS.aspx?no=52884`. Download ~2-5 min. Se a página refreshar, alterar `START_INDEX`. Movido da raiz em 2026-06-23.

**Utilitários** (todos em `scripts/`):
- `node scripts/make-scorecards-ui.js 52884` / `--all` — gera UI scorecards (= `npm run scorecards`)
- `node scripts/enrich-players.js` → `player-stats.json`
- `node scripts/merge-courses.js` — consolida campos duplicados
- `node scripts/find-tcodes.js` — varre ccode/tcode, imprime torneios (movido da raiz em 2026-06-23)
- `node scripts/validate-encoding.js` — valida encoding dos JSON

### Resultados ao vivo das provas em destaque

`scripts/resultados-ao-vivo.js` (04/12/2026, pedidos dela: «podes já fazer scrape dos resultados
até agora?» — o Morgado, no GolfBox — e «e neste também?» — o Castro Marim U14, no live da FPG).
Uma prova em destaque com tcode provisório não tem resultados da FPG enquanto decorre: isto põe na
/FPG o que a fonte ao vivo já mostra, até haver os oficiais.

- **Que entrada recebe o quê:** `scripts/resultados-ao-vivo-scope.json` — por prova, a `fonte`
  (`golfbox` + `competitionId`, ou `fpg-livescoring` + `ccode`/`tcode`) e as `entradas` do site
  (`classes: boys|girls` no GolfBox; `sexo: M|F` no live da FPG, que joga rapazes e raparigas num
  só tcode). Cada entrada fica com quem está na SUA lista de inscritos (nunca se adivinha: quem está
  nas duas ou em nenhuma fica de fora, com aviso) e o lugar conta-se dentro dela. Nome, federado,
  clube e país vêm das inscrições da mesma entrada (`casarInscrito`).
- **GolfBox — no Chrome dela** (o `scores.golfbox.dk` pôs a Cloudflare a 03/12/2026; não se
  contorna): receita do `scripts/golfbox-leitura-chrome.js` — abrir a página do leaderboard no
  Chrome dela (desafio interactivo → é ela que o faz) → `--codigo <id> [classIds]` dá o código para
  o `javascript_tool` (sem classes, lê todas) → `get_page_text` → `--do-transcript <conversa.jsonl>
  --saida <ficheiro>` tira os bytes exactos do ÚLTIMO dump que as ferramentas devolveram (nunca do
  que se escreveu na conversa; o ficheiro fica no scratchpad) → `resultados-ao-vivo.js --golfbox
  <ficheiro>`. O leaderboard traz todas as voltas de cada jogador (`Rounds`). Quem acaba uma volta
  passa a ter no «thru» (`HoleText`) a hora da seguinte («09:40»): os buracos vêm então do cartão.
- **Live da FPG:** `node scripts/scrape-fpg-livescoring-browser.js --tcodes 000:10946` →
  `public/data/fpg-livescoring.json` (quando a volta muda, a última captura da anterior fica em
  `voltasAnteriores` — é daí que sai a R1 fechada durante a R2) → `node scripts/resultados-ao-vivo.js`
  (sem `--golfbox` lê só o live; com ele, as duas fontes). ⚠ O live só mostra um jogador depois de
  lançado o cartão dos 9 buracos, 3h20 a 3h50 depois da hora de saída (Castro Marim, 04/12/2026).
  A classificação só se actualiza de 9 em 9 buracos e o cartão pode ir à frente (`_cartaoDiverge`;
  04/12, 13:42: Aylin Baudy com 18 buracos no cartão — 76, +4 — e «+2» aos 9 na classificação):
  contam então os buracos e o ±par do CARTÃO, o mais recente (da 2.ª volta em diante, as anteriores
  pelo total da classificação menos o «Hoje»); sem o par dos 18, ficam os da classificação, com aviso.
- **Saída:** `public/data/resultados-ao-vivo.json` (`{ geradoEm, provas: { "ccode-tcode": … } }`,
  `writeJsonGuarded`); `--dry` mostra sem gravar; a prova que não se lê nesta corrida fica como
  estava. Exit 0 gravou · 2 nada de novo · 1 erro.
- **No site** (`src/data/resultadosAoVivo.ts`, pelo `fpgPageLoader`): só entra numa prova SEM
  jogadores — os oficiais ganham sempre, e a prova deixa de usar o ficheiro sozinha quando a FPG os
  publicar — e só quando alguém já jogou um buraco (antes disso fica o draw). A volta a meio vai
  marcada (`_emCurso`, `_holesPlayed`; `_openRound` na prova) e a nota diz a fonte, a hora da
  leitura e como se conta o lugar. Com uma volta aberta, a volta (`ScorecardLB`), o Resumo
  (`AccumulatedLB`) e os Scorecards (`useAllRoundsData`) ordenam pelo ±par dos buracos jogados, como
  o leaderboard da fonte (pelo total, quem levava 4 buracos ficava em 1.º); as médias são só de quem
  acabou; a «Dificuldade por buraco» diz «N a meio da volta» e tira-os da média (`resumoDaVolta`).
  No Morgado os rapazes U23 (brancas) e U14 (azuis) vão numa só lista pelo ±par — o GolfBox
  classifica por classe; a nota di-lo.
- **Testes:** `scripts/resultados-ao-vivo.test.js`, `scripts/golfbox-leitura-chrome.test.js`,
  `src/data/__tests__/resultadosAoVivo.test.tsx`, `src/data/__tests__/dificuldadeBuraco.test.ts`.

### Refresh de federados (`scrape-federados-node.js`)

Refresh COMPLETO de `public/data/federados.json` (~17,9k activos em 2026-09, `FedStat=9`)
via Node puro. Substitui o antigo `scrape-federados.js` (browser console).
Endpoint `POST /pt/FederatedsList_V2.aspx/HandicapsLST`, paginado a 100
(200+ → HTTP 500), ~180 páginas. Apanha fotos novas (paths antigos →
404), novos federados e mudanças de clube/HCP.

```bash
node scripts/scrape-federados-node.js                 # full refresh, grava só se mudou
node scripts/scrape-federados-node.js --check-only    # compara sem gravar
node scripts/scrape-federados-node.js --force         # grava mesmo sem alterações / parcial
node scripts/scrape-federados-node.js --max-pages 5   # debug (parcial — exige --force p/ gravar)
node scripts/scrape-federados-inativos.js             # script separado: federados-inativos.json (FedStat=7)
```

Corre pela sessão pública (gate `fedlist_v2`, sem cookies — ver "Quem já corre
sem cookies"); as cookies (`DATAGOLF_SCORING_COOKIES` / ficheiro
`api/.scoring-datagolf-cookies.json`) ficam só como fallback.
Compara byte-a-byte (ignorando timestamps) e tem guardas anti-overwrite (recusa
gravar 0 registos, run incompleto, ou perda >10% sem `--force`). Exit codes:
**0** = actualizado, **2** = sem alterações (não é erro), **1** = erro.
Workflow: `update-federados.yml` (Quarta 17:00 UTC).

---

