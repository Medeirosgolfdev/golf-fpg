# kids2 — KIDSdataLoader e agregador de juniores — parte 4 de 4

> Parte de [kids2-agregador.md](../kids2-agregador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Fonte DGV — Alemanha (2026-10-10)

`scripts/scrape-dgv.js` → `public/data/dgv_{tournamentNumber}.json` (1 JobFile por prova) → adapter `sources/dgv.js` (sourceId `dgv`, fonte FRACA: nome + país, chave forte `dgv{dgvPlayerId}`). Cobre as provas juvenis do Deutscher Golf Verband desde 2022: DM AK 14/16/18, DM-Vorausscheide, DMM da juventude e German International Boys/Girls (98 provas na 1.ª corrida). Divisão «AK 14 Jungen» → idade máx. 14 + sexo; Boys/Girls → 18.

- **Só voltas individuais contam.** Nas DMM o foursome (Vierer, `partnerNumber` > 0) dá uma pancada por par: fica em `teamRounds` e o agregador ignora-o. Quem só jogou o foursome não é participação (fica como roster).
- **Handicap:** o «plus» da DGV vem com sinal menos — é a nossa convenção, guarda-se tal como vem. Vem com vírgula ou ponto conforme a prova.
- **Estrangeiros:** clube 8 e o nome do clube é o país em alemão → ISO2 (tabela `COUNTRY_DE` no scraper).
- **Cartões:** o buraco a buraco é uma imagem PNG; do cartão só se lê par, CR, Slope, percurso e tee (`membership-card-api.golf.de/…/details`).
- **Workflow** `update-dgv.yml` (segunda 06:00 UTC, 1× por semana — decisão dela, 04/11/2026): janela de −21 a +7 dias; a pedido com `ids` ou `from_days`. Guarda anti-encolhimento por nº de jogadores com voltas; exit 2 = nada mudou.
- Ainda **não** está na `/major` (só kids2). Mapa de links: secção «DGV — Alemanha» em `docs/links-conhecidos.html`.

## Fonte «Condados ENG» — `ggcondados` (03/11/2026)

Uma só fonte (pill «Condados ENG») que lê DUAS pastas, com o mesmo formato JobFile (`dirs` no `buildJobfileSource`): `public/data/gg-condados/` (circuitos no GolfGenius — BB&O, PING, Cheshire; `scrape-gg-condados.js`) e `public/data/ig-condados/` (sites das associações de condado em intelligentgolf — Surrey, Kent, Lancashire…; `scrape-ig-condados.js`). Fonte FRACA (nome + país GB + clube). Cada ficheiro traz a sua série (`ggc-bbo`, `igc-surrey`…). Por resultado o `hcpJogo` (handicap de jogo do dia, não o HI) → pill «🎯 HCP de jogo» na ficha. Detalhe: [england.md](../england.md).

## FPG — as provas de jovens em que o Manuel jogou (03/11/2026)

Pedido dela: «procura mais miúdos com quem já jogamos, pelos torneios que jogamos». A whitelist
da fonte `fpg` deixava de fora o Miramar Open, o World Kids 2024, o Drive Tour Norte e as quatro
provas PJA sem «PJA» no nome (AT&T Pebble Beach, Aroeira Master by Details, Ribagolfe Oaks
Masters, Race to Dunas G. Final — vão pelo `PJA_TCODES` de `ranking-pja/pja-rules.mjs`).

- **Regra** (`provasDeJovensDoManuel`, `sources/fpg.js`): entra o escalão que tem o Manuel
  (fed 52884) **e os escalões irmãos** (mesmo clube e mesmo dia), desde que o nome tenha marcador
  juvenil (Drive Tour, Jovens, Junior, Kids, PJA, Sub NN, U NN) ou tcode PJA. Lê também os
  `drive-data-*.json`. Torneios de clube de adultos (Rali, Taça Presidente, Taça Yeatman…) ficam
  fora, mesmo com o Manuel; escalões adultos (Sub 24) também. Com as duas voltas juntas
  («10674+10676») os dias soltos saem.
- **⛔ Fora: a Madeira e o Drive Challenge** (`foraDoKids2`). Ela: «não quero os miúdos (fracos)
  da Madeira no kids 2». Na 1.ª versão entraram o Drive Challenge e o Drive Tour da Madeira, os
  Regionais, o CGSS Junior e a Academia do Palheiro, e o topo dos cruzamentos encheu-se de
  miúdos da Madeira (Íris Costa 26×…). Fica fora tudo o que se joga na Madeira (região
  «madeira», CGSS 007, Palheiro 059, campos da ilha) e o Drive Challenge, regional ou Final
  Nacional — o circuito de iniciação, por onde esses miúdos chegavam.
- **⛔ Federado e escalão vêm da PRÓPRIA prova** (regra no `CLAUDE.md`). Sem número na
  classificação, o fed vem das inscrições/draw da mesma prova (`fedDoJogador` ←
  `fpg-admissions-draws*.json`, chave ccode|tcode|ano + nome): Ryan Dantas, Frederico Almeida da
  Silva, Maria Madalena Neves Ferreira… Na 1.ª versão casei por nome + clube noutras listas e
  ela corrigiu: «tens o número também de federado dele… estás sempre a insistir no mesmo erro».
- **Data de nascimento** dos federados não seguidos vem do `federados.json` pelo número; o roster
  GolfBox (`util/golfbox-dob.js`) já não dá data a federados da FPG — pelo nome, um miúdo Sub-12
  (Francisco Silva, 48649) ficava com a de 1990 do adulto homónimo.
- **Provas abertas a adultos** (Miramar Open U25): saem os federados com mais de 18 anos no ano da
  prova. Os estrangeiros não têm federado nem escalão na prova — ficam.
- **Estrangeiros com a licença nas inscrições da própria prova** (12/11/2026, ela: «o diego não
  tem» / «há mais espanhóis na prova»). A classificação do Miramar 2026 diz «Diego Gross», sem
  número, e ele ficava numa ficha anónima à parte da do Diego Gross Paneque. As inscrições/draws
  curadas da prova trazem a ficha da RFEG em `_rfeg` (licença, nome canónico, nascimento, sexo):
  `lerRfegDasProvas`/`rfegDoJogador` (`util/feds-das-provas.js`) → a fonte `fpg` cria o jogador
  com a chave `anon|rfeg:<licença>` e `extra.rfegLic` → o identity-matcher (passo 2a) junta-o à
  entidade `rfeg:<licença>`, antes de qualquer casamento por nome; sem ficha da RFEG no agregador,
  a licença fica na ficha (id «r…»). Vale para todas as provas com `_rfeg` nas inscrições
  (a 12/11/2026: Miramar 003/10652 e 10653, e três provas de 2024 do clube 107 com um jogador cada).
- **Série do Miramar Internacional Open** (`seriesFromTournName`): o nome muda todos os anos
  («X Miramar…», «… U25 ( Sub10)», «… - sub 10»); as edições U25 ficam numa série e as do
  Sub-10 noutra (é outra prova, 9 buracos por dia).
- 9 buracos: `holesPerRound` = 9 quando o par tem 9 (Nacionais Sub-10).
- Efeito: o Manuel passou de 29 para 38 provas; miúdos no mesmo escalão 325 → 391; topo dos
  cruzamentos = Ricardo Castro-Ferreira, João Rocha, Pedro Costa Alemão… Miúdos de clubes da
  Madeira: 19 fichas antes, 21 depois (os do Miramar e da AT&T).
- No mesmo dia: o European Open WAGR 2025 («LTQ» = Le Touquet) tinha a data de 1 de Julho por
  omissão; `EDICAO` em `sources/eowagr.js` dá 11/08/2025 e o campo (voltas WHS do Manuel).

## Listas de inscritos sem números — ligar sem errar de pessoa (03/11/2026)

Pergunta dela: «como é que podemos fazer para isso de cruzar uma lista de inscritos que ainda
não tem números de federado com o jogador errado?». Medido antes (1130 ligações automáticas
nas 18 listas, 1129 só pelo nome) e aplicado com o «sim» dela, em `util/hcp-listas.js`:

1. **O número primeiro.** A licença FFG que a lista traz (`licFFG`, GP Jeunes) liga à ficha
   dessa licença; o federado que a PRÓPRIA prova dá ao inscrito (`lista.prova` = {ccode, tcode}
   → inscrições/draw, `util/feds-das-provas.js`, partilhado com a fonte `fpg`) liga à ficha
   desse federado — e só a essa. As 5 listas de Castro Marim têm `prova` 000/90872 (rapazes)
   e 000/90873 (raparigas). Quem já esteve na lista e saiu fica em `admissions.saidos`
   (11/11/2026: a FPG tirou quem tinha HI acima de 6,0) e conta na mesma — as listas antigas
   continuam a tê-lo. Apanhou logo um erro: o «Ricardo Ferreira» da lista (11.3) é o
   Ricardo ROCHA Ferreira (51180, Miramar, n. 2015), não o 45366 do Oporto (2012).
2. **Homónimos na federação inteira**, não só no Kids 2: PT (federados.json), ES (licenças
   RFEG, uma pessoa = data de nascimento ou 6 dígitos finais), FR (licenças FFG) — pelo nome
   exacto e pelos nomes contidos (mesmo 1.º e último). Dois compatíveis em sexo e idade → não
   liga.
3. **Contradições = não liga:** outra licença FFG na ficha; handicap recente (FPG oficial de
   hoje; RFEG/FFG com data a ≤ 6 meses; da FFG conta o índice do Mérite, `merite.idx` — o
   `hcp` da ficha é o de uma prova: a Zélie Guilloux tinha 3.9 e o índice +2.6) a mais de 5.
4. **Confirmação:** único na federação, clube igual (pela raiz: Münchener GC ~ München),
   handicap recente a ≤ 3, ou ano de nascimento conhecido dentro do escalão. Sem nada →
   `porConfirmar`: aparece na página com a etiqueta «ficha por confirmar», mas NÃO escreve
   o handicap na ficha.
5. **A mesma ficha para duas pessoas da lista** (handicaps a mais de 3) não fica ligada a
   nenhuma: Ben Smith (5.4 / 17), George Naylor (7.9 / 22.5), Harry Burgess (1.5 / 8.1).

Resultado (03/11): 1017 ligadas e confirmadas, 115 por confirmar (quase todas inglesas e
alemãs — sem lista completa da federação), 3 fichas desligadas por servirem duas pessoas.
Testes com os casos reais em `util/hcp-listas.test.js`. O campo `ficha` (ligação à mão)
continua a passar por cima de tudo.

## Fonte FIG — Itália (02/11/2026)

`public/data/federgolf/{id}.json` (a /fig, `scrape-federgolf.js`) + `federgolf-ranking.json` →
adapter `sources/fig.js` (sourceId `fig`, pill «FIG», cor `--source-fig`). M e F da mesma prova
juntam-se num torneio com dois flights (`fgChaveProva`); links para `/fig/{id}` e para a Federgolf.
Nomes, país dos estrangeiros, chave da prova e ano de nascimento vêm de
`src/data/federgolf/nomes.ts` — o MESMO ficheiro da /fig, lido pelo Node como o whsCalc (o
`build-juniors.yml` não instala dependências: nada de esbuild; trava em
`scripts/federgolf-nomes-loader.test.js`).

**Casamento — passo 5b do identity-matcher** (regra dela: «apenas o D é que não se liga»).
Os italianos não têm data nem país fiável (≈400 têm a ficha com outro país — residentes,
Mónaco…), por isso a `fig` fica FORA dos passos 4–5 (nome + país) e casa assim:
1. já junto pela data (roster GolfBox + nome, passo 4) — ~280;
2. **A** a ficha com uma prova em comum (≤ 3 dias, as mesmas pancadas — `mesmasPancadas`) — ~830;
3. **B/C** senão, a ÚNICA ficha com esse nome (ordem dos nomes indiferente) — ~80;
4. **D** várias fichas possíveis sem prova em comum → não casa (ficha própria) — 8;
5. nenhuma → ficha nova — ~180, id `i{sha1(id Federgolf)}` (o hash do nome colidia com
   os homónimos do passo 5.9). Uma ficha com outra fonte mantém o id de sempre.
Nunca casa com outro sexo nem com o ano contra: data da ficha > ano anual de outra fonte
(EGR/GolfBox) > escalões USKids (como o `nascimento-uskids.js`). O ano da Federgolf bate com
a data real em 66/66 e com o ano USKids em 191/192. Um 2.º id da Federgolf com o mesmo nome
(homónimo) fica à parte (`fig` é fonte forte). As cópias EGR das provas italianas saem antes
do matcher (`egr-dedup`), mas ficam em `egr.tournamentsRemovidos` para servirem de prova no 5b.
Testes: `resolution/casamento-fig.test.js`. Linha do log: «casamento por provas (fig)».

## Resumos leves para as páginas dos circuitos (2026-10-20)

As páginas dos circuitos não podem carregar o canónico (~180 MB). O agregador
escreve um resumo só (desde 23/10/2026; o `juniors-form.json` entrou nele), lido pela aba **Scout**
(`src/ui/circuit/Scout.tsx`, ex-«Quem repete» — CircuitShell, /uskids e Kids 2 «Próximos torneios»),
pelo Ranking e ficha do kids2 e pelos Próximos torneios (`buildExtraRivals`, sem a base de ~188 MB):
- `f` — a forma (`util/form.js`): últimos torneios e confrontos com o Manuel no mesmo escalão.
- `x` — resultados WJGC/Doral/EOWAGR por junior (tids de `src/data/kidsTid.ts`, partilhado com o
  browser) e, no topo, a ficha desses torneios.
- `juniors-scout.json` (`util/scout.js`, ~3 MB) — nível (tier), vitórias, top-3, HCP, data de nascimento,
  clube, país e provas em comum com o Manuel `[data, torneio, lugar, lugar do Manuel, pancadas − Manuel]`.
  Desde 21/10/2026 também `r: [ano de nascimento, sexo, posição]` — o ranking por coorte do `computeRanking`;
  a ficha do kids2 (`HeroIdentity`) e a `/kids2/ranking` leem-no com `useScoutRanking()`
  (`kids2/useScoutRanking.ts`; `decodeRanking` do `juniorCalc.ts` reconstrói percentil, tier e tamanho da
  coorte) em vez de o recalcular sobre ~38 mil juniores. Por isso o scout leva todos os juniores com ranking.

## Índice das setas ↗ — `juniors-links.json` (21/10/2026)

`util/links.js` escreve `public/data/juniors-links.json` (~1,5 MB, compacto):
`{ j: [[id, nome canónico, aliases?, memberId USKids?, fed FPG?, licença FFG?], …] }` (0 = falta; zeros do
fim cortados). É o que lê o `useKidsLinkMap` (setas ↗ do CircuitShell, `ui/ranking/RankingPage` e /uskids) e
a lista de jogadores da /ffg (`useJuniorsLinks`) — antes descarregavam o `juniors.json` inteiro (~52 MB).
⚠ O `build-juniors.yml` tem de committar também este ficheiro.

As contas são as do kids2, **no mesmo ficheiro**: `src/pages/kids2/juniorCalc.ts` (tipos, tier, vitórias,
confrontos, peso dos torneios) não tem imports, e o Node carrega-o directamente (como o `whsCalc.ts`).
O `data.ts` e o `tournWeight.ts` re-exportam daqui. Nada de `enum`/`namespace` nem imports nesse ficheiro.
Os resumos e o índice são ficheiros gerados — em conflito de git, regenerar (`node scripts/aggregator/index.js`).
- **HCP dito pelo jogador** (19/11/2026, ela: «o william disse que era HCP 4… coloca na ficha dele do kids2»): ficha manual em `juniors-overrides.json` → `manualPlayers` com `hcp: { valor, data, fonte }` + `forceMerge` para a conta da fonte. Entra no `hcpHistory` com essa data (`source: "declarado"`), por isso chega ao Scout (`h`/`hh`) e às colunas HCP do Draw/Inscrições; um HCP oficial mais recente passa-lhe à frente. Primeiro caso: William Clarke (USKids 586893), HCP 4 a 19/11/2026.
- **Par dos torneios USKids a decorrer** (20/11/2026, ela: «corrige o par do spanish open»): a fonte `uskids` só tirava o par dos «completos» e do histórico dos jogadores (slim) — num torneio a decorrer nenhum dos dois o tem e o flight ficava com `par: []`; o ±par do ano do jogador (`v` no Scout) ficava vazio porque UMA volta sem par apaga a média. Agora, sem par, usa o `par`/`yards` da própria volta do `uskids-results.json`.
