# USKids — scripts, procura de torneios, API signupanytime e tcodes — parte 3 de 4

> Parte de [uskids.md](../uskids.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — USKids (Playwright) (continuação)

### USKids — Script browser (F12)

**uskids_scrape_courses - PERFEITO COM DISTANCIAS.js** (`scripts/`, movido da raiz em 2026-06-23) — **Activo, sem substituto Node** (gerador canónico dos completos). Colar em `www.signupanytime.com` (qualquer página). Gera `uskids_torneios_completos(N).json` com par+yards reais e scorecards completos. Suporta dois formatos de output: v1 (antigo, array) e v2 (novo, objecto com `signupanytime_t`).
- Configurar: editar array `TOURNAMENTS`: `{ t: "21080" }`
- Após download: copiar para `public/data/` e atualizar `TORNEIOS_COMPLETOS_COUNT` em `src/data/uskidsResultsLoader.ts` (actualmente **41**)

**uskids-consola-numeros-novos.js** — ARQUIVADO a 18/11/2026 (`scripts/_archive/…_v1_ate-2026-11-18.js`): os números
novos passaram para o `uskids-consola.js` (ver abaixo). 1.ª corrida (16/11/2026): 50 números (23893–23942), depois 25
vazios. Firefox: a consola só mostra as linhas com «Registos» ligado; o `copy()` perde-se se ela copiar o texto da
consola por cima — daí a consola gravar um ficheiro.

**uskids-consola.js** (`scripts/`, 16/11/2026; até ao fim desse dia `uskids-consola-inscritos.js`) — os **inscritos e os resultados à mão**, enquanto os workflows estão
pausados. Na consola de uma página do signupanytime: vai buscar à app (`golf-fpg.vercel.app/data`, CORS `*`) o
`uskids-field.json` e a `uskids-discovery-cache.json`; para cada torneio por jogar pede o `GetMeta` e, nos Boys 9–13,
o `GetPlayerTeeTimes` (sempre nos `seguido` e nos do Manuel; nos outros só onde o número mudou ou faltam nomes — a
regra «contagens»). 3 s entre pedidos, pára à primeira recusa, tecto 400. Mostra as alterações (entraram, saíram, WD,
contagens) e **descarrega** `uskids-inscritos-AAAA-MM-DD-HHMM.json` (respostas aparadas ao que a app usa). Um torneio
que fique a meio não vai no ficheiro. Aplicar: `node scripts/fetch-uskids-field.js --replay <ficheiro>` — sem browser
nem pedidos; o resto (firstSeen, `removed`, datas pelo pid, guarda anti-encolhimento, `seguido`) é o de sempre, e os
torneios que não vêm no ficheiro ficam como estavam (como no `--only`). Teste: `scripts/lib/uskids-replay.test.js`.
**Resultados** (mesmo script, depois dos inscritos): os torneios da `uskids-discovery-cache.json` que acabaram há menos
de 60 dias e não estão no `uskids-results-index.json` (índice só com os tcodes, ~1 KB, gerado sempre que se grava o
`uskids-results.json`; `node scripts/fetch-uskids-results.js --indice` regera-o). Para cada um: `GetMeta` inteiro e, nos
escalões Boys, `GetPlayerTeeTimes&r=<volta>&p=<página>&t=0` até ter `registered` jogadores. Vão na secção
`resultados: { torneios, respostas }` do ficheiro (agora `uskids-AAAA-MM-DD-HHMM.json`), chaves `GetMeta:<t>` e
`GetPlayerTeeTimes:<f>:<volta>:<página>`. Aplicar: `node scripts/fetch-uskids-results.js --replay <ficheiro>` (página
não pedida = vazia). Teste: `scripts/lib/uskids-results-replay.test.js`. Tecto 900 pedidos.
**Draws e números novos** (18/11/2026, ela: «já há os draws para o torneio… podemos aproveitar para ver se há resultados
novos e números de torneios novos, actualiza o script da consola para fazer tudo de uma vez só»). Ordem do script:
**1. draws → 2. inscritos → 3. resultados → 4. números novos**; tecto 1100 pedidos; o `GetMeta` de cada torneio pede-se
uma vez (os draws e os inscritos partilham-no).
- **Draws** (a regra da Fonte 1 do `fetch-uskids-draws.js`): torneios do `uskids-field.json` com o Manuel inscrito que
  começam daqui a ≤ 3 dias ou estão a decorrer (fim ≥ ontem) — o escalão dele e os Boys ±1 que existam (no Spanish
  Open 2026: Boys 12 + Boys 11; o 13 é «13-14»). Cada volta: `GetPlayerTeeTimes&f&r=<volta>&p=<página>&t=0` até ter o
  flight; a primeira volta sem nenhum `start_time`/`group_number` pára as seguintes (o draw ainda não saiu). Guarda
  `rounds[<volta>]` sem os `strokes`. Mostra uma tabela com a hora, o buraco e os parceiros do Manuel. Secção
  `draws: { torneios: [{ t, name, date_inicio, date_fim, campo, rondas, alvos }], respostas }`, chaves
  `GetPlayerTeeTimes:<f>:<volta>:<página>`. Aplicar: `node scripts/fetch-uskids-draws.js --replay <ficheiro>` — volta
  não pedida = sem grupos; a guarda anti-encolhimento e o cull são os de sempre (`fundirEGravar`).
- **Números novos**: do `fronteira_max_t_visto + 1` da `uskids-discovery-cache.json` da app para a frente, até 25 vazios
  seguidos (tecto 150). Secção `numeros: { inicio, fim, completo, entradas, vazios }` (`entradas` no formato do catálogo;
  `vazios` só os buracos no meio). Aplicar: `node scripts/fetch-uskids-field.js --numeros <ficheiro>` — catálogo (com
  `via: "consola DD/MM/AAAA"`), buracos, descoberta pela classificação de sempre (`incluirTorneio`), e a fronteira
  (`varredura_max_t` = `fronteira_max_t_visto` = último que existe); exit 2 se nada for novo. Os inscritos dos torneios
  acabados de descobrir só vêm na recolha seguinte (a consola lê a lista da app).
- **Buracos para trás** (04/12/2026, ela: «e será que não aparecem números para trás?» → «só os últimos 1000»): a
  revisão dos buracos (`DIAS_BURACO`) só corria no workflow, parado desde 07/11 — a 04/12 havia 71 números vazios entre
  22240 e 23987 nunca mais pedidos, e o 23714 (Royal Malta TC) já existia. Agora o `--numeros` (e a Fase 1) grava na
  descoberta `buracos_rever` = os números SEM entrada no catálogo nos 1000 abaixo da fronteira (`buracosRecentes`,
  `lib/uskids-frontier.js`; o catálogo não é servido pela app — 404 —, a descoberta é). A consola, depois dos números
  novos, pede cada um uma vez (31 a 04/12, ~1,5 min); os que existem entram em `numeros.entradas` como os novos
  (`buracos_vistos`, `buracos_achados` no ficheiro), os que continuam vazios não vão para `vazios`. A lista só se
  refaz quando um ficheiro com números é aplicado.
- **Resultados a decorrer** (18/11/2026, ela: «mas não apanha os resultados de cada dia, só quando o torneio acaba?»):
  a secção de resultados pede também os torneios que já começaram e ainda não acabaram (as voltas jogadas; as por jogar
  ficam vazias, como fazia o workflow com `estaEmCursoOuRecente`). O `uskids-results-index.json` ganhou `parciais`:
  gravado até ao último dia E com a última volta com menos jogadores do que a 1.ª (`torneioParcial`) — a consola volta a
  pedi-los até ficarem completos (senão a última volta nunca entrava, porque o índice já os tinha). A consola não repete
  um pedido na mesma corrida (`jaPedido`): draw, inscritos e resultados de um torneio a decorrer partilham as listas.
- ⚠ **Volta por publicar = todos às 08:00 com `group_number: 0`** (Spanish Open 2026 R2/R3, 18/11/2026). A hora não
  prova nada: `extrairGrupos` só aceita jogadores com grupo, e a consola só conta a volta como publicada se houver
  grupos. Os 17 «grupos» falsos já guardados (World Championship 2026 Boys 12 R2/R3 com 149 num grupo, 13 State
  Invitationals/Opens, Pueblo Viejo R1) saíram do `uskids-draws.json`.
- **Todos os escalões nos torneios do Manuel** (18/11/2026, ela: «como temos portugueses a participar nos escalões, quero
  descarregar tudo dos outros escalões também»): a consola traz o draw de TODOS os escalões (rapazes e raparigas; o dele
  `is_manuel`, os ±1 `adjacent`), os nomes dos inscritos de todos (o `fetch-uskids-field.js` guarda-os em
  `TODOS_ESCALOES` = torneios com o Manuel, além dos Boys 9–13) e os resultados de todos — também nas provas
  internacionais (tipo 8). O ficheiro marca-os em `resultados.todos_escaloes`, que o `fetch-uskids-results.js` trata como
  os premium (`TORNEIOS_ALL_AGE_GROUPS`). Uma corrida seguinte sem um escalão não o apaga (guarda anti-encolhimento).
- **HCP no Draw** (18/11/2026): o `DRAW_HIDE` da USKids já não esconde o HCP; o `DrawTab` usa o HCP do Kids 2 mais perto
  da data da prova (`hcpAt`, até 183 dias) e esconde a coluna quando ninguém o tem.
- Teste: `scripts/lib/uskids-draws-numeros-replay.test.js`.

**Semanal, pelo Agendador do Windows** (16/11/2026, ela: «quero que semanalmente se veja os inscritos» → «Sim, à
segunda 9h»; registar com `scripts/agendador/registar-uskids-consola.ps1 -Aplicar`, corre em pwsh):
- «USKids - lembrete da consola», segunda 9:00 — `uskids-lembrete-consola.ps1`: abre a página no Firefox, põe o
  script na área de transferência e mostra o que fazer. **Colar e Enter são dela**: pôr o Chrome a correr sozinho
  seria contornar a protecção da USKids (ela perguntou; ficou de fora).
- «USKids - aplicar ficheiro da consola», de 10 em 10 min — `uskids-aplicar-consola.ps1`: havendo
  `uskids-AAAA-MM-DD-HHMM*.json` nas Transferências, aplica o mais recente (draws `--replay`, números `--numeros`, inscritos e resultados `--replay` — cada um só se o ficheiro o trouxer; desde 18/11/2026 também grava `uskids-draws.json`, o catálogo e a descoberta), `npm test` com 30 s por
  teste (repete uma vez; desde 02/12/2026 — com os 5 s do vitest falhava só por tempo esgotado quando outras
  conversas corriam testes ao mesmo tempo) + `npm run build`, commit/push só dos `public/data/uskids-*`, arquiva em `logs/uskids-consola/` e mostra o
  resumo numa janela. **A janela diz o que mudou** (09/12/2026, ela: «o pop up que aparece poderia dar mais info
  sobre as alterações»): por escalão quem entrou e quem saiu (até 14 escalões, do torneio mais próximo para o mais
  longe; o resto «no registo»), os torneios com resultados (datas, voltas, a decorrer ou não), os draws (escalões e
  voltas publicadas) e os números novos com data e circuito (até 15). Ver o texto de um ficheiro sem aplicar nada:
  `pwsh scripts/agendador/uskids-aplicar-consola.ps1 -SoResumo <ficheiro>`. Falhou → desfaz os dados, ficheiro em `logs/uskids-consola/falhou/`, janela de aviso. Ficheiro
  sem torneios ou dados USKids por gravar no repo → não publica. Log: `logs/uskids-consola.log`. Testar sem janelas
  noutra pasta: `USKIDS_CONSOLA_PASTA=<pasta> USKIDS_CONSOLA_SEM_AVISOS=1`.
  **Git sem mexer no trabalho das outras conversas** (10/12/2026): a tarefa fazia `git commit` no índice
  partilhado e levou as renomeações `driveRanking`→`driveEpoca` que outra conversa tinha preparado (commit
  `9143872b87`): o `main` publicado deixou de compilar até essa conversa gravar o resto. Agora: `git fetch` e o
  `main` do PC só avança por fast-forward (nunca `pull --rebase --autostash`); os dados aplicam-se só se os
  ficheiros USKids do PC forem os do GitHub; o commit faz-se num **índice à parte** (`GIT_INDEX_FILE`: árvore do
  `origin/main` + os ficheiros USKids → `commit-tree`) e envia-se esse commit e mais nada
  (`push origin <sha>:refs/heads/main` — nem o índice alheio, nem commits locais por enviar). Push recusado →
  traz o GitHub e refaz por cima (3 vezes); se os dados USKids mudaram no GitHub a meio, desfaz e espera. A
  espera deixa o ficheiro nas Transferências e repete de 10 em 10 min; passados 30 min avisa uma vez
  (`logs/uskids-consola/espera-<ficheiro>.txt`). O git vive em `scripts/lib/git-publicar.js` (CLI `preparar` /
  `publicar --msg`; o mesmo do `process-draw-inbox.js`), com testes em `git-publicar.test.js`: índice alheio
  preparado, ficheiros por gravar, commit local por enviar, GitHub a avançar antes e durante, dados mudados no GitHub.

### Torneios no member-history (`ALL_TCODES` em fetch-uskids-member-history.js)

Os torneios a processar estão em `ALL_TCODES`; os flights Boys 9-13 de cada
tcode são auto-descobertos via `GetMeta` (o `FLIGHTS_MANUAL` ficou vazio a
2026-06-12). Para adicionar um torneio basta acrescentar o tcode a `ALL_TCODES`.

**Quem fica com a carreira completa (2026-09-18, decidido com a Mariana)** —
regra `podeEntrar` em `scripts/lib/uskids-geracao.js`. **Acabou o top-5.** Entra:
- **Gerações 2012-2015** em qualquer torneio seguido: um nascido em N está em
  `Boys (ano−N)` ou, com a data de corte (varia: Marco Simone 2026 = B11,
  European 2026 = B12), em `Boys (ano−N−1)`.
- **Boys 10-13 nos torneios do Manuel** (passados e inscrições futuras, lidos do
  histórico dele em cada corrida — não se acrescentam à mão) **e nos de
  `FULL_FIELD_TCODES`** (até 18/09 esta lista puxava todos os escalões, Boys 7
  incluídos).
- Fica de fora tudo o resto: raparigas, mais velhos, mais novos, edições
  antigas (as de 2013-2017 deixam de gerar pedidos sozinhas).

**Escalão antes de pedir.** O `GetMeta` dá `registered` por flight e a lista do
`GetTournamentPlayers` vem flight a flight nessa ordem → cortada em blocos dá o
escalão de cada inscrito (`escaloesPelaOrdem`; Venice 2026: 268/268, 188
confirmados). Quem não passa `podeEntrar` nem é pedido. Guardado em
`escaloes` na flight-cache (1 GetMeta por torneio, uma vez); se a lista guardada
não bater com os inscritos, pede-se a actual (1 pedido). Primeira corrida
(18/09): 3.211 raparigas não pedidas, 5.030 → 1.850 históricos.

**`--refresh-all` (segundas 09:00 UTC)** só pede quem jogou nos últimos 2 anos.
O `GetTournamentPlayers` pede-se uma vez por torneio (era uma por flight).

**Nomes dos inscritos sem cartões (regra C).** O `GetTournamentPlayers` devolve
os memberIDs do **torneio inteiro** (o `&f=` é ignorado), flight a flight pela
ordem do `GetMeta` e, dentro de cada flight, por apelido+nome. As
`flight_players` têm o nome mas a chave é o id da inscrição (`pid`), não o
memberID. `associarPorOrdem` reproduz a ordenação e emparelha por posição;
validado no Venice 2026 (187/187) e no Holiday Classic 2026 (160 confirmados,
0 falhas). Contagens diferentes ou uma única discordância com um nome já
conhecido → recusa tudo (compara só letras/dígitos: a USKids escreve
`"Tres"` e `(Tres)` para o mesmo miúdo). Guardado em `ordemNomes` na
flight-cache; quem ficou "?" numa corrida anterior ganha o nome depois.

⚠ `p_place` 0 = inscrição futura, não 1.º lugar — o filtro do top-5 contava-o
como top-5 até 2026-09-18.

**Nomes em falta (`scripts/fill-uskids-names-by-order.js`, 2026-09-18).** Para os "?" das gerações seguidas: pede só as `flight_players` do escalão onde está cada um (o bloco é contíguo na lista, sabido pelos `escaloes` guardados), ordena por apelido e emparelha. `--simular` mostra o plano sem pedidos. 1.ª corrida: 65 escalões, ~224 pedidos, 253 nomes, ~2.000 confirmações, 0 falhas. `mesmoNome` tolera gralhas no 1.º nome com o mesmo apelido (Alexaner/Alexander); nomes diferentes (Benji/Harley Botham) recusam o bloco. Depois: `split-member-history.js --from-chunks` + `build-member-history-slim.js`.

2.ª versão (mesmo dia): **irmãos com o mesmo apelido** ligam-se pelo nome, não pela posição (a USKids não os ordena pelo 1.º nome — World 2019 "Jaxon"/"Clarkson Johnson"); sobrando um nome e um miúdo liga-se, sobrando mais não se adivinha. `mesmoNome` aceita diminutivos (Sam/Samuel). **Escalão recusado → re-plano** com os outros torneios do miúdo (voltas até não haver progresso). Escalões **partidos em várias flights** com o mesmo nome juntam-se, um bloco por flight. Torneios sem `escaloes` (edições 2013-2018) ganham-nos com 2 pedidos (`lista` + `escaloes` na flight-cache). O miúdo tem de ser das gerações seguidas; o escalão que dá o nome pode ser qualquer um. Resultado: sem nome 427 → 239 (das gerações 2012-2015: 137 → 15).

**Recusa (HTTP 429) e já vistos (2026-09-18).** O script continuava a pedir
depois de um 429 e voltava a pedir, em cada corrida, o histórico dos ~5.000
jogadores que já tinham ficado de fora — foi o que levou ao bloqueio. Agora:
pára à primeira recusa em qualquer fase e grava o que já veio; quem foi pedido
e ficou de fora vai para `data-archive/uskids-member-skipped.json` (memberID →
tcodes em que foi visto) e só volta a ser pedido se aparecer num torneio novo.
**Mudar `SKIPPED_VERSAO` sempre que as regras de entrada mudarem** (senão os
já vistos nunca são reavaliados). Pausas: `DELAY_HIST` 400 ms, `DELAY_ORDEM`
1,2 s. Nomes pela ordem aceitam versões do mesmo nome (`mesmoNome`: primeiro
nome + último apelido, ou um contém o outro).

---

### Edições anteriores de todas as provas (2026-10-20)

Pedido da Mariana: «resultados de edições anteriores de todas as provas», 2021–2026.
- **Alvo** (`scripts/lib/uskids-edicoes.js`): provas = `uskids-results.json` + `uskids_torneios_completos(N)`; edições = torneios do `uskids-member-history-slim` (catálogo ~21 mil) da mesma família (`familyKey` = `tournamentFamilyKey` da página — mudar os dois juntos), de 2021 em diante, já jogados, que ainda não temos. A 20/10: 304 edições.
- **Fase 1, sem pedidos** (`build-uskids-edicoes-anteriores.js`): monta-as da `data-archive/uskids-rich-flight-cache.json.gz`, que guarda cada flight com todos os jogadores e cartões (validado contra o Rome 2025 e o PGA 2025: iguais). Saída `public/data/uskids-edicoes/{t}.json` + `index.json` (com `faltam`: escalões que a cache não tem). 245 edições / 1 390 escalões logo de início (~11 MB).
- **Fase 2, à fonte** (`fetch-uskids-edicoes-anteriores.js`, workflow `update-uskids-edicoes.yml` 03:30 UTC): busca os `faltam` com o `fetchTournamentRichData` do rich-players (que agora se pode importar), pausa 350 ms, **pára à primeira recusa** (403/429/503 ou «Too many requests»), orçamento por corrida; se parar a meio de um torneio repõe a cache desse torneio. ~2-3 pedidos por escalão.
- **Paginação do GetPlayerTeeTimes corrigida** (rich-players): com `t=1` a 1ª página já traz o flight todo — o ciclo seguia pelas páginas vazias com 2 pedidos cada (32 pedidos num flight de 37; agora 2). Pára na página vazia, sem novos, ou com tantos como os `registered` do meta.
- **Página:** a `USKIDSPage` lê o `index.json` e põe cada edição no `pastEditionsPool` do CircuitShell (`edicaoEntry`); o ficheiro só carrega quando a prova dela está aberta e pede as edições; não entram na barra lateral.

### Escalões com dois flights e lugares (2026-11-05)

- **Flights A/B:** nas provas grandes a USKids parte um escalão em dois flights com leaderboard próprio (World 2017 Boys 12, World 2023 Boys 10 — A em Legacy, B em Quail Ridge —, World Teen 2022/2023 Boys 15-18). O histórico de membros só diz o escalão. `build-uskids-flights-divididos.js` tira-os da flight-cache para `public/data/uskids-flights-divididos.json`; o agregador põe cada jogador no flight pelos cartões (o `pid` dos flights é local, os `memberIds` são da prova inteira) e cria «Boys 10 (flight B)», com o par do B quando jogou tudo num campo.
- **World 2024:** o «B» é quem falhou o cut (2 voltas) — não se parte; ficam depois dos que acabaram.
- **Sem flights na cache:** separa-se pelos lugares oficiais (`separarLeaderboards`, só com o leaderboard completo).
- Erros soltos da própria fonte que ficam como vêm: Parent/Child 2022 (um lugar 21 impossível — é 41), Page Belcher 2025 (cartão de 17 buracos, gross 78 em vez de 79), Stevenage 2025 Boys 9.

### CR/Slope dos escalões e SD (2026-11-03)

- A coluna SD da /uskids só existe com CR/Slope no `TEES_LOOKUP[tcode][age_group]` (`src/ui/uskidsData.ts`). Primeiro, sempre, o **PDF oficial da USKids** do evento (lista de nomes conhecidos no doc 04 da base de conhecimento).
- **Sem PDF → ESTIMADOS a partir dos tees oficiais do clube** (pedido da Mariana, 03/11/2026): a USKids calcula os ratings dos escalões ajustando o tee do clube pelas jardas com as fórmulas de comprimento da USGA (H: CR ±1 por 220 jd; S: ±1 por 180 jd; Slope pela diferença bogey−scratch). Conferido: a partir dos tees oficiais de Marco Simone (Verdi/Gialli/Rossi) reproduz **à décima** os CR dos 9 escalões do PDF; o Slope fica a 0–4 pontos nos rapazes pequenos e bate nas raparigas. Fórmula única: `lengthAdjustedRating` (`whsCalc.ts`); bases e resultados por torneio em `src/data/uskids/ratingsEstimados.ts` (rapazes a partir do tee de homens de comprimento parecido, raparigas do de senhoras), ligados ao `TEES_LOOKUP` com `ratingNota` e aos tees da /campos com `ratings.holes18.estimado`.
- **Marcados sempre:** SD em itálico com contorno tracejado (`_sdEstimate` → `SDPill est`), «(estimados)» junto ao CR/Slope; na /campos «estimado» nos tees e CR/Slope em itálico (title com a origem).
- Feito: **British Kids Championship 2026** (The Vale, t=22885) — base Wales Golf 2025 (Wales National Yellow 73.5/126, 6617 jd; Lake Yellow 70.3/123, 5986 jd; Lake Red F 74.9/134, 5745 jd). As jardas do Wales National vêm do cartão de 2020 (ratings de 2025). 9 buracos (Boys 7/8) ficam sem rating.
- Feito (19/11/2026): **Holiday Classic** (PGA National) — base NCRDB da USGA (`HOLIDAY25`): Fazio Boys 12 a partir do Tee 3 M (67.5/118), Boys 11 do Tee 4 M (65.6/113); Palmer B13-14 do Tee 2 M, G13-14 do Tee 3 F, G12 do Tee 3/4 F, G11 do Tee 4 F; Match Boys 10/Girls 11 do Sailboat M/F, Boys 9/Girls 10 do Helm M/F (o tee USKids do Match passou a dois tees, M e F). `TEES_LOOKUP[20878]` (2025; os results só trazem Boys 9–12, age_group 4–7). O de 2026 (t=23670) liga-se quando houver results. 9 buracos sem rating.

