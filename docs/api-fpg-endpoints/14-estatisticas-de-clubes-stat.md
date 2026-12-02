# Documentação completa das APIs FPG e golf-portugal.pt — parte 3 de 3

> Parte de [api-fpg-endpoints.md](../api-fpg-endpoints.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## 14. Estatísticas de Clubes (`stat_*.asp`) — público, sem cookies

> Descoberto 2026-09-07 (a utilizadora apanhou o frameset no DevTools de uma
> página do Palheiro). **Não estava em lado nenhum do repo** — nem o host, nem
> as páginas, nem o `ack`.

O ASP clássico do `scoring-pt.datagolf.pt` serve um painel de **estatísticas
agregadas** com 30 vistas. É **público**: responde a `fetch`/`curl` puro, sem
cookies e sem sessão aquecida — como o `admissions.asp`/`draw.asp` da §5.

### 14.1 Entrada

```
https://scoring-pt.datagolf.pt/scripts/stat_all.asp?club={ccode|ALL}&ack={ack}
```

É um **frameset** de duas filas:

| Frame | Ficheiro | Papel |
|---|---|---|
| `stat_all_options` | `stat_all_options.asp?club=…&ack=…` | barra de opções (o `<select>` com as 30 vistas) |
| `stat_all_target` | `stat_nfed.asp?club=…&ack=…` | vista corrente (arranca no nº de federados) |

Cada vista funciona também **sozinha** — é só trocar o nome do ficheiro.

### 14.2 ⚠ O `ack` decide o ÂMBITO, não é decoração

Medido a 2026-09-07 no `stat_nfed.asp`, contando as opções do `<select
name="club">`:

| `ack` | Origem | Efeito |
|---|---|---|
| **`XH256YF45T`** | o mesmo do `tournlist` / `draw.asp` | **"master": 312 opções, com `TODOS` (`club=ALL`)** → qualquer clube |
| `64K06NJFI7` | ack próprio do Palheiro (059) | 26 opções, **travado** no clube do link |
| `8428ACK987` | classif/draw/rankingresult | idem — travado no `club=` passado |
| `XH256YF450` · `MN0JF0I697` · `OT342GH16T` | admissions / admissions.asp / classif.asp | `Key not authorized` (106 bytes) |

Ou seja: os links que os clubes publicam trazem um ack **de clube**, que serve
só para prender o painel àquele clube. Com o ack master abre-se tudo —
`stat_nfed.asp?club=ALL` devolve **286 clubes** em 36 páginas.

⚠ Um ack errado **não dá erro HTTP**: devolve `200` com 106 bytes e o texto
`Key not authorized`. Testar pelo tamanho/conteúdo, nunca por `res.ok`.

### 14.3 Parâmetros comuns

| Param | O quê |
|---|---|
| `club` | ccode a 3 dígitos, ou `ALL` (só com o ack master) |
| `ack` | ver acima |
| `data1` / `data2` | intervalo, `YYYY-MM-DD` (vistas CBA) |
| `selyear1` / `selyear2` | intervalo de anos (vistas por época) |
| `course` | ex. `032-1` (`stat_cba_course`) |
| `counttype` | `hcp` (só voltas que contam p/ handicap) · `all` |
| `order` / `ordertype` | coluna e `ASC`/`DESC` |
| `pagesize` / `npage` | paginação (`numresults` aceita até 500) |
| `origin=1` | **obrigatório** no grupo TORNEIOS (`stat_scores_*`) |

### 14.4 Catálogo das 30 vistas (colunas reais, medidas com `club=ALL`)

**Federados** — uma linha por clube, ordenável:

| Página | Título | Colunas |
|---|---|---|
| `stat_nfed` | Nº de Federados | Clube · Total · % · com HCP · % · Total federados |
| `stat_gender` | por Sexo | Jogadores · Homens/% · Senhoras/% |
| `stat_ages` | Idades | escalões **0-10 · 11-12 · 13-14 · 15-16 · 17-18** · 19-21 · 22-29 · 30-39 · 40-49 · 50-64 · ≥65 (n e %) |
| `stat_hcp` | por Handicap | médias + categorias C1…C6 (n e %) |
| `stat_hcp_status` | Estados de HCP | EGA · Caducado · HCP Perdido · Suspenso · Sem HCP |
| `stat_nations` | Nacionalidade/Clube | Nacionais/% · Internacionais/% |
| `stat_nations_countries` | Nacionalidades por País | Nacionalidade · Total · % |
| `stat_firstscore` | Primeiro Handicap | Total · Min./Max./Média HCP |
| `stat_generalplay` | General Play | Descidas · Subidas · Iguais (n e %) |
| `stat_foreignhcp` | HCP do Estrangeiro | idem |
| **`numresults`** | **Nº Resultados por Jogador** | **Nome · Nº voltas · Federado · Clube+ccode · HCP · Estado HCP** |

**Revisão de handicap · CBA:**

| Página | Colunas |
|---|---|
| `stat_ahr` | Revisão Anual: estado, datas, nº jogadores, revistos/não revistos, subidas/descidas |
| `stat_cba` | por clube: voltas totais/calculadas + distribuição −2(D) · −2 · −1 · 0 · +1 e média |
| `stat_cba_course` | o mesmo **por campo** (+ `data1`/`data2`/`course`) |

**Voltas e scores:**

| Página | Colunas |
|---|---|
| `stat_rounds` | Clube · Jogadores · Torneios · Voltas · Voltas HCP/% · **EDS/%** · Estrangeiro/% |
| `stat_roundsbyclub` | voltas por clube de filiação |
| `stat_avg_playersbyround` | média de resultados por volta de torneio |
| **`stat_tourns_players`** | **Federado · Nome · Clube · Nº resultados** (cruza clube ORGANIZADOR × anos × clube dos jogadores) |
| `stat_tourns_members` | idem, por sócio |
| `stat_highscores` / `_players` | pontuações altas por clube / por jogador (com HCP e média) |
| `stat_scores_internationals` | scores de **não federados**: oficiais vs extras |

**Torneios** (`&origin=1`):

| Página | Colunas |
|---|---|
| `stat_scores_results` | por clube: total/válidos/DQ/NR + **histograma de pontos stableford** (0-19 … >49) |
| `stat_scores_results_prev` | o mesmo, época anterior |
| `stat_scores_avgpoints` | média de pontos **por categoria de HCP** |
| `stat_scores_resulttype` | válidos/DQ/NR em % + média |
| `stat_scores_buffer` / `_cat` | Buffer Zone: acima/dentro/abaixo (por clube / por categoria) |

### 14.5 O que se tira daqui — e o que NÃO

**Vale a pena:**

- **`numresults` com `club=ALL`** é o ranking nacional de actividade: quem
  entregou mais cartões no ano, com **fed_code, clube e HCP**. Medido em
  2026: Rui Mário M. de Meireles (Belas, 182 voltas) · John Malkin (Palheiro,
  140). ⚠ **Tecto de 2000 registos** — para ir além, paginar por clube.
- **`stat_ages` dá a demografia júnior por clube** (0-10 / 11-12 / 13-14 /
  15-16 / 17-18), por ano, desde 2006 — quantos miúdos tem cada clube e como
  isso evoluiu. Não temos nada equivalente.
- **`stat_tourns_players`** responde a "quem joga mais torneios" sem passar
  pelo WHS de cada um.
- **Tabela `clube → ccode` completa (286 clubes)** — está no `<select>` destas
  páginas em texto simples (`Palheiro-059`, `Santo da Serra-007`,
  `FPG_DRIVE-988`, `FPG-000`). O repo casa clubes **por nome**; isto é o mapa
  oficial.

**Não serve para:**

- ⚠ **O `stat_cba*` NÃO é o PCC do WHS.** É o **CBA** antigo (CONGU/EGA), com
  buckets −2(D)/−2/−1/0/+1, e vem **agregado em percentagens** por clube ou
  campo — não há valor por dia/torneio. Não substitui o `backfill-pcc.js`
  (ver CLAUDE.md, "PCC — o ajuste que chega SEMPRE depois do scrape").
- Não há dados por volta nem scorecards: tudo o que sai daqui é **agregado**,
  excepto as vistas por jogador (`numresults`, `stat_tourns_*`,
  `stat_highscores_players`), que dão contagens — nunca resultados.
- Não expõe contactos (email/telefone) — isso é o backoffice da §13.

### 14.6 Links prontos (ack master)

```
https://scoring-pt.datagolf.pt/scripts/stat_all.asp?club=ALL&ack=XH256YF45T
https://scoring-pt.datagolf.pt/scripts/stat_nfed.asp?club=ALL&ack=XH256YF45T
https://scoring-pt.datagolf.pt/scripts/stat_ages.asp?club=ALL&ack=XH256YF45T
https://scoring-pt.datagolf.pt/scripts/stat_tourns_players.asp?club=ALL&ack=XH256YF45T
https://scoring-pt.datagolf.pt/scripts/stat_scores_results.asp?club=ALL&ack=XH256YF45T&origin=1
https://scoring-pt.datagolf.pt/scripts/numresults.asp?club=ALL&ack=XH256YF45T&selyear1=2026&selyear2=2026&counttype=all&order=nresults&ordertype=DESC&pagesize=500
```

As restantes 24 seguem o mesmo molde: `{pagina}.asp?club=ALL&ack=XH256YF45T`
(+ `&origin=1` no grupo TORNEIOS).

---

## 15. Lista de Sócios por clube (`members.asp`) — público, sem cookies

Medido a 2026-09-15. Mesmo ASP clássico da §14, `fetch` puro:

```
https://scoring-pt.datagolf.pt/scripts/members.asp?club={ccode}&ack={ack}&order={col}
```

`order` ∈ `memberno` · `name` · `nfed` · `club` · `hcp` · `hcpstatus`
(`oldorder` é só o estado anterior do link de ordenação — dispensável). Sem
paginação: vem o clube inteiro numa página (ACP Golfe = 860 KB).

Colunas: **nº de sócio · nome · nº federado · clube de FEDERAÇÃO (`Nome-ccode`)
· HCP exacto · estado HCP** (`Válido` / `Sem HCP`). O nome linka para
`federated.asp?nfed=…`, que devolve 302 para o gate
`datalinkpt.html?page=federated&fedno=…` (ver abaixo).

### O que isto dá que o `federados.json` não dá

1. **Um sócio não é necessariamente federado pelo clube.** A coluna "Clube" é
   o clube por onde a pessoa é federada. ACP Golfe (103): 2680 sócios, dos
   quais só 1922 são federados pelo 103 — os outros vêm do Lisbon SC-002 (41),
   Quinta do Peru-038 (29), Oitavos-083 (26)… Santo da Serra (007): 451
   sócios, 380 federados pelo 007, 18 pelo Palheiro-059. O `federados.json` só
   conhece o clube de federação; isto dá **pertença a vários clubes**.
2. **Sócios que não são federados** — linha sem nº federado e clube `-`
   (ACP: 305 dos 2680). Não existem em mais lado nenhum.
3. O nº de sócio interno do clube.

### O `ack`

| ack | `club=103` | `club=007` | `club=ALL` |
|---|---|---|---|
| `GG2TRU5VQ1` (do link do ACP) | ✅ 2680 | ❌ `Club not authorized` (106 B) | — |
| `XH256YF45T` (master) | ✅ 2680 | ✅ 451 | ❌ tabela vazia (717 B) |
| `8428ACK987` (draw/classif) | ✅ | ✅ 451 | — |
| `XH256YF450` (admissions) | — | ❌ 106 B | — |

Como na §14: um ack **de clube** prende a página a esse clube; o master abre
qualquer um. **Não há `club=ALL`** — para a federação inteira é um pedido por
clube (a lista dos 286 ccodes sai do `<select name="club">` do `stat_all`).
Testar a resposta pelo conteúdo (`Sócios  = N`), nunca por `res.ok`.

```
https://scoring-pt.datagolf.pt/scripts/members.asp?club=007&ack=XH256YF45T&order=name
```

### 15.1 Ficha do federado — o WHS é PÚBLICO pelo gate `fedhcp`

O nome de cada sócio linka para `federated.asp` → 302 para
`datalinkpt.html?page=federated&fedno=…`, o gate em JavaScript da §14/§8. O
`DataGolfeRedirect` dessa página só constrói uma URL:

```
https://scoring.datagolf.pt/pt/1PreparePage.aspx?user=fpguser&page={federated|fedhcp}&fedno={fed}&loggedfed=&pagelang=PT
```

O `1PreparePage` emite a sessão e faz 302 para `federated.aspx?fedno=` ou
`fed_hcp.aspx?fedno=`. Os dois gates **não dão o mesmo**:

| Gate | PageMethod | Sem cookies |
|---|---|---|
| `federated` | `Federated.aspx/ViewFedDET` | ✅ — mas é o cadastro do `federados.json` (sem `permit`/`encryptedfedcode`) |
| `federated` | `Federated.aspx/HCPWhsFederLST` · `ResultsLST` · `HCPFederLST` | ❌ `Acesso negado. Por favor faça login` |
| `federated` | `Federated.aspx/ScoreCard` | ✅ |
| **`fedhcp`** | **`PlayerWHS.aspx/HCPWhsFederLST`** `{fed_code, jtStartIndex, jtPageSize}` | ✅ **o histórico WHS completo** |
| `fedhcp` | `fed_hcp.aspx/ScoreCard` `{score_id, scoringtype, competitiontype}` | ✅ cartão buraco a buraco |
| `fedhcp` | `fed_hcp.aspx/HCPFederLST` | ✅ mas vazio (é o histórico EGA antigo) |

**Validado a 2026-09-15 contra o que temos do my.fpg.pt (login):**

- Manuel (52884): **172 de 172 voltas iguais por `id`** — `score_id`, `sgd`,
  `cba`, `hcp_dateStr`, `exact_handicap`, campo, `score_origin`, tipos. Os
  campos são os mesmos 38, mais `confirm_status`.
- Cartão de 12-09-2026 (score 4385632): gross/par/metros/SI **iguais** ao
  `output/52884/scorecards.json`, com CR 65.9 / Slope 125 / tee VERMELHAS.
- 60382 (2 voltas, uma de 9 buracos): iguais.
- 2871 (não é dos nossos): **478 voltas**, paginação para lá das 100 a
  funcionar.

⚠ **Testar com o `Sessao` de `scripts/lib/fpg-session.js`, nunca com
`curl -L`.** O curl dá HTTP 500 no `1PreparePage` — até no `fedlist_v2`, que
em produção funciona — no mesmo minuto em que o `Sessao` passa. É a mesma
armadilha do `redirect:"follow"` que já custou três scrapers.

⚠ Uma sessão por federado: o `DG_Lists_URL` guarda o contexto da página (o
`fedno`), como na descoberta de torneios.

**Em produção desde 2026-09-15:** o `fpg-scrape-node.js` (WHS + scorecards
dos nossos) usa este caminho primeiro e as cookies do my.fpg.pt como fallback,
via `criarRoteador`/`criarSessaoWhs`/`normalizarRegistosWhs` em
`scripts/lib/fpg-session.js` (testes em `fpg-session-whs.test.js`).

Duas diferenças de forma, normalizadas para o output ficar igual ao do login:
- as voltas trazem a mais `confirm_status`;
- o `scdisplay` (HTML do cartão) vem com o cabeçalho da coluna do tee vazio e
  `src="Content/Images/…"` sem a `/` inicial.

Uma sessão aberta para um federado serve o WHS e os cartões de **qualquer**
outro — o `fedno` só escolhe a página de entrada.

### 15.2 Ordens de Mérito de clube — públicas, decifradas (2026-09-15)

O mesmo portão (`page=ranklist` / `page=rankclassif`) dá as Ordens de Mérito de
qualquer clube sem login. Corpos apanhados num browser e replicados em Node com
o `Sessao`:

```
GET  scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=XH256YF45T        (aquecer)
GET  scoring.datagolf.pt/pt/1PreparePage.aspx?user=fpguser&page=ranklist&ccode={cc}&year=&pagelang=PT
POST scoring.datagolf.pt/pt/rankings.aspx/RankingsLST?jtStartIndex=0&jtPageSize=100&jtSorting=initial_date%20DESC
     {club:"{cc}", ano:"0", jtStartIndex, jtPageSize, jtSorting:"initial_date DESC"}      ← ano "0" = todos
GET  …/1PreparePage.aspx?user=fpguser&page=rankclassif&ccode={cc}&ranking={rk}&pagelang=PT
POST scoring.datagolf.pt/pt/rankings_classif.aspx/RankingsClassifLST?Club={cc}&Rk_Code={rk}&jtStartIndex=0&jtPageSize=100
     {Club, Rk_Code, jtStartIndex, jtPageSize}
POST …/rankings_classif.aspx/RankingsPlayersLST?Club=&Rk_Code=&fed_code=              (detalhe por jogador)
```

- `RankingsLST` devolve `rk_code` (com espaços à direita), `rk_desc`,
  `rk_stat` Open/Finished, datas `/Date()/`, `eclectic`. Medido: Santo da Serra
  15, Palheiro 13, Miramar 79.
- `RankingsClassifLST` devolve `rk_pos`, `federated_code`, nome, clube,
  `points_total`/`points_real`, `numtourn`, `hcpexact_avg/ini/final`,
  `hcpplay_*`. OMCGSSH26: 37 jogadores.
- ⚠ **A OM Juniores do CGSS É publicada**: `OMCGSSJr24` e `OMCGSSJr25` têm
  classificação (15 juniores em 2025, Mateus Penucho 1.º). A `OMCGSSJr26` está
  criada mas ainda sem dados — daí o `build-om-cgss-junior.js` continuar a fazer
  falta para 2026.
- `page=drawsnext`/`drawlist` e `page=singlescores` também abrem sem login, mas
  a tabela vem montada no servidor (sem PageMethod) e a 15 Set estava vazia.

### 15.3 Mais páginas ASP públicas — encontradas a rastrear (2026-09-15)

Um rastreador (partindo das páginas conhecidas, seguindo os links `.asp`, 1
pedido de cada vez) deu 50 páginas distintas. As novas que valem a pena, todas
GET simples, **sem portão nem sessão**:

| Página | Dá |
|---|---|
| `scorecard.asp?id={score_id}&displayclassif=1&club=ALL&ack=XH256YF45T` | **cartão completo de uma volta**: jogador, torneio, data, campo, par/SI/metros/gross por buraco, CR/Slope, HCP exacto e de jogo, ajuste CBA (PCC), estado. `displayclassif=0` = todas as pontuações |
| `show_card.asp?ncourse={campo}-{percurso}&inframe=Y&stat=Y&info=Y&ack=8428ACK987&club=ALL` | **cartão do percurso com todos os tees**: metros por buraco de cada tee, par, SI, CR/Slope H e S por tee |
| `all_courses.asp?club=ALL&ack=XH256YF45T` | os **81 campos / 108 percursos** com código, zona e nome — o mapa campo→código |
| `course.asp?ncourse={campo}&ack=8428ACK987&club=ALL` | ficha do campo (proprietário, morada, mapa) com os links show_card de cada percurso |
| `stat_club_access.asp?club=ALL&ack=XH256YF45T` | registo de acessos ao servidor por clube |

- ⚠ **O código do campo não é o do clube**: campo 055 = Santo da Serra (clube
  007; o clube 055 é Évora), campo 025 = Estoril. `course.asp` leva só o
  número; `show_card`/`show_strokeindex` levam `campo-percurso`.
- `classif.asp` e `tourn_admissions.asp` já não são públicos: reencaminham para
  o portão (`page=tournclassif&score=1` / `page=admissions`).
- `playerresults.asp` (visto numa conversa de 7 Set) dá **404** — já não existe.
- Nada disto está ainda ligado a scripts: o `scorecard.asp` é a reserva mais
  simples para os cartões, e o `show_card.asp` a fonte oficial de tees/ratings
  para o `master-courses.json`.
