# FPG — sites, endpoints, gémeos, proxy e história da descoberta — parte 1 de 3

> Parte de [fpg-apis.md](../fpg-apis.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Sites e links de dados

> **Mapa completo de links (2026-09-15):** `docs/links-conhecidos.html` — todos
> os endereços conhecidos (FPG, USKids, GolfGenius, GolfBox, Espanha, França,
> WAGR/EGR, outros), com o tipo de acesso (público / sessão pública / só browser /
> login / limite / efémero / parado), exemplos reais e o script que usa cada um.
> Publicado também como artifact. **Quando se descobrir um link novo, acrescentá-lo lá.**
> Tem uma secção **por clube** (~120 códigos, com o `ack` de cada clube, federados
> activos/juniores/seguidos e os links já montados). ⚠ **O código do CAMPO não é o
> do clube**: `course.asp?ncourse=055` é o Santo da Serra (o clube 055 é Évora);
> 025 é o Estoril. O `course.asp` leva só o número; o `show_strokeindex.asp` leva
> campo-percurso (`025-1`).
> **Ordens de Mérito de clube decifradas (2026-09-15)** — lista e classificação
> saem sem login pelo portão (`ranklist`/`rankclassif` → `RankingsLST` /
> `RankingsClassifLST`), ver `docs/api-fpg-endpoints.md` §15.2. ⚠ A OM Juniores
> do CGSS **é** publicada (`OMCGSSJr24`/`Jr25` com classificação); a `OMCGSSJr26`
> existe mas sem dados — só por isso o `build-om-cgss-junior.js` ainda faz falta.
> **Cartões e campos por GET simples (2026-09-15, §15.3):** `scorecard.asp?id={score_id}`
> dá o cartão completo de qualquer volta sem portão; `show_card.asp?ncourse={campo}-{n}`
> dá todos os tees de um percurso (metros, par, SI, CR/Slope H/S); `all_courses.asp`
> lista os 81 campos / 108 percursos com o código. Ainda não ligados a scripts.

| Site | URL | Para quê | Auth |
|------|-----|----------|------|
| scoring.datagolf.pt | `scoring.datagolf.pt/pt/tournaments.aspx` | Torneios DRIVE+AQUAPOR+pull; WHS (gate `fedhcp`) | Público com entry-gate (sessão pública via `1PreparePage.aspx`) |
| scoring.fpg.pt | `scoring.fpg.pt/lists/linkpage.aspx` | Inscrições, draw, classificação | Público (sessão emitida pelo `linkpage`) |
| area.my.fpg.pt | `area.my.fpg.pt/login/` | Login FPG (SSO) | SSO |
| my.fpg.pt | `my.fpg.pt/Home/PlayerWHS.aspx?no=52884` | WHS — **gémeo de scoring.datagolf.pt**; fallback do `fpg-scrape-node.js` | Login |
| golf-portugal.pt | `golf-portugal.pt/api/*` | Proxy público FPG (REST) | Público |
| signupanytime.com | `www.signupanytime.com` | Torneios USKids | Público |
| tournaments.uskidsgolf.com | `tournaments.uskidsgolf.com/tournaments/international` | Calendário torneios | Público |
| GolfGenius (Doral) | `firstteemiamidoraljrclassic.golfgenius.com` | Doral Jr. Classic | Público |

### scoring.fpg.pt — URLs públicas (linkpage.aspx)

O `scoring.fpg.pt` expõe publicamente (sem auth) páginas de inscrições, draw, live scoring e resultados de **todos os torneios FPG**. Padrão:

```
https://scoring.fpg.pt/lists/linkpage.aspx?page={page}&club={ccode}&tourn={tcode}[&round={n}]&ack={ack}
```

**⚠ Os `ack` tokens são UNIVERSAIS — não são específicos por torneio.** Os mesmos dois valores funcionam para qualquer `tcode`:

| Página | `page=` | `ack=` universal | Params extra |
|---|---|---|---|
| Inscrições | `admissions` | `XH256YF450` | — |
| Draw (pairings) | `draw` | `8428ACK987` | `&round={1|2|3}` |
| Resultados (classificação) | `classif` | `8428ACK987` | — |
| Live Scoring | — (app própria, ver secção abaixo) | — | `/live-scoring/1.aspx?pa=classif&c={ccode}&t={tcode}&r=0` |

`club` é normalmente `000` (três dígitos, com zeros à esquerda) para Campeonatos Nacionais; outros ccodes aplicam-se a torneios organizados por clubes. `tcode` é o identificador numérico do torneio (ex: `10941` para Sub-12 Masculino Jovens 2026 Aroeira, `10935-10944` para o conjunto Sub 10/12/14/16/18 M+F).

Estas URLs são úteis para scrapar dados **pré-jogo** (quem está inscrito, tee times) que não vêm nos endpoints de classificação usados pelo `scrape-classif-node.js`.

#### ⚠ `linkpage.aspx` é o gateway canónico — NÃO ir directo às páginas alvo

**Descoberta 2026-04-22 via `scripts/_archive/testes-diagnostico/probe-admissions-sources.js`.** Ir directamente às páginas alvo (`tournAdmissions.aspx`, `classifications.aspx`, etc.) com os cookies certos funciona *às vezes*, mas é frágil — devolve `Param Error` (HTTP 200 com título "Param Error") se a sessão do servidor não estiver "aquecida" pelo `linkpage.aspx` logo antes. Depois do `linkpage.aspx` rodar, o directo passa a funcionar na mesma sessão (estado server-side).

**Consequência prática:** sempre usar `linkpage.aspx?page=...` como ponto de entrada. O servidor FPG faz automaticamente o redirect 302 para a página alvo (`tournAdmissions.aspx`, etc.). ⚠ Sem cookies, o `fetch` com `redirect: 'follow'` perde a sessão emitida no caminho — seguir os redirects à mão (`Sessao.get` de `scripts/lib/fpg-session.js`). Nunca saltar o linkpage em clientes server-side em que o warmup não está garantido.

**Sintoma de bug escondido se ignorares isto:** o middleware em `vite.config.ts` apontava para `tournAdmissions.aspx` directamente e funcionava em 99% dos casos (porque corridas anteriores aqueciam a sessão). Após restart do Vite, a primeira chamada podia devolver "Param Error" silenciosamente — o parser parsearia 0 linhas e a UI ficaria vazia. Mudar para `linkpage.aspx` eliminou essa fragilidade.

#### ⚡ `linkpage.aspx` cobre admissions, draw e classif — cross-domain

**Descoberta alargada 2026-04-22 via probe:** o padrão `linkpage.aspx?page=...` funciona nos dois domínios gémeos (`scoring.fpg.pt/lists/` e `scoring.datagolf.pt/pt/`) para as **três páginas** principais de um torneio:

| Página | `page=` | `ack=` universal | Forma de obter dados | Scraper Node puro |
|---|---|---|---|---|
| **admissions** | `admissions` | `XH256YF450` | GET (HTML com tabela) | ✓ linkpage GET basta |
| **draw** (pairings) | `draw` + `&round=1/2/3` | `8428ACK987` | GET (HTML com tabela) | ✓ linkpage GET basta |
| **classif** (resultados) | `classif` | `8428ACK987` | GET linkpage (warmup) + POST `classif.aspx/ClassifLST` | ✓ dois passos |

**Testado e confirmado em 3 casos reais** (futuro, passado 1 ronda, passado 3 rondas), ambos domínios, 17 pares comparados, 0 divergências entre `scoring.fpg.pt` e `scoring.datagolf.pt`.

#### 4ª página: LIVE SCORING — `/live-scoring/` (app separada, com scorecards)

**URL a guardar** (o "género que já conhecemos", mas noutra app):

```
https://scoring.fpg.pt/live-scoring/1.aspx?pa=classif&c={ccode}&t={tcode}&r=0
```

Não é `linkpage.aspx` nem usa `ack`: é uma aplicação ASP.NET à parte, com
**entry gate próprio** (`1.aspx`) que guarda o torneio NA SESSÃO e faz 302 para
`/live-scoring/Home/ls_classif.aspx`. Ir directo a `ls_classif.aspx` dá sempre
HTTP 500 — falta contexto, não cookies. **Não precisa dos cookies do Chrome 90**
(emite sessão própria, como o `linkpage.aspx` e o `1PreparePage.aspx`).

**Porque interessa:** é a ÚNICA fonte com o jogo a decorrer — posição, buraco
em que cada um vai (ou tee time se ainda não saiu), to-par do dia — **e tem
scorecards buraco-a-buraco** (na UI abre-se um por um, clicando no nome).
A `classif.aspx/ClassifLST` só publica depois de fechada, e a `TournamentsLST`
nem sequer lista o torneio enquanto decorre (confirmado 2026-07-18: o 4º
Aquapor de nesse dia não aparecia em nenhuma das duas).

⚠ **EFÉMERO** — só existe enquanto a prova decorre. Não há backfill: o que não
for capturado durante o jogo perde-se.

| Recurso | Chamada |
|---|---|
| Gate (obrigatório 1º) | `GET /live-scoring/1.aspx?pa=classif&c={ccode}&t={tcode}&r={ronda}` |
| Leaderboard | `POST /live-scoring/Home/ls_classif.aspx/lsClassifLST?jtSorting=Topar_cl ASC` · body **só** `{jtSorting}` |
| **Scorecard de 1 jogador** | `POST /live-scoring/Home/ls_classif.aspx/ScoreCard?score_id={Score_id}&Classi={n}` → `Records[].scdisplay` (HTML) |

Campos do record: `Player_name`, `Score_id`, `Team_description`, `Nholes`,
`Tee_Time`, `ScoreStatusId`, `Topar`, `Topar_day`, `Tot_R1..R3`.
`Nholes=0` → ainda não saiu (mostrar `Tee_Time`); `Topar_cl>900` → sem posição
(`ScoreStatusId` 20/30=DQ, 40=NR, 99=NS). `Classi` = tipo de classificação do
dropdown `DpClassif` (1=Gross, 2=Medal Net, 3=Stableford Gross, 4=Stableford
Net, 5=Bogey par).

⚠ **Os PageMethods só respondem à chamada disparada pela NAVEGAÇÃO que
renderiza a página.** Medido em 2026-07-18 na mesma prova e sessão: navegação
real do browser → 200; `fetch()` na própria página → 500; `jQuery.ajax` na
própria página → 500; `$(…).jtable('load')` na própria página → 500; Node → 500.
Eliminadas por medição as hipóteses de cookies/sessão, IP/rate-limit,
fingerprint TLS e headers/body (interceptados no XHR e replicados à letra).
⇒ **Para automatizar, é preciso navegar mesmo a página num browser** e ler o
DOM. Detalhe completo no cabeçalho de `scripts/scrape-fpg-livescoring.js`.

**Captura que funciona (07/11/2026, Final Drive Tour 000-10947):**
`node scripts/scrape-fpg-livescoring-browser.js --tcodes ccode:tcode` — Playwright
navega o gate, lê a tabela e abre o cartão de cada jogador em jogo, um de cada
vez (~45 s para 23 cartões; a página recarrega-se sozinha a cada 120 s).
Grava em `fpg-livescoring.json` com `par/si/metros/gross` por jogador; cartão
que não bate com o resultado da tabela (o jogador avançou entretanto) fica com
`_cartaoDiverge` (no site contam então os buracos e o ±par do cartão — ver «Resultados ao vivo»
em `fpg-pipeline/scripts-fpg-pipeline-2.md`). As colunas lêem-se pelo cabeçalho: da 2.ª volta em diante a
FPG acrescenta «Hoje» (±par da volta, gravado em `hoje`; é com ele que o cartão
se confere) e «V1», «V2»… (gross das voltas anteriores, em `voltas`). Com `r=0`
a chave é a mesma todos os dias: ao mudar de volta (`volta`, lida do «(Round N)»
do título), a última captura da anterior fica em `voltasAnteriores`. Para repetir durante uma prova: tarefa do Agendador do Windows
(scrape → commit só desse ficheiro → pull → push).

**Quem o lê (04/12/2026, Castro Marim U14, 000/10946):** o `scripts/resultados-ao-vivo.js` passa-o
às entradas do site — as provisórias 000/90872 (rapazes) e 000/90873 (raparigas): a FPG joga os
dois num só tcode, cada entrada fica com quem está na SUA lista de inscritos e o lugar conta-se
dentro dela — em `public/data/resultados-ao-vivo.json`, que a /FPG mostra até haver resultados
oficiais. Receita: [scripts-fpg-pipeline-2.md](../fpg-pipeline/scripts-fpg-pipeline-2.md#resultados-ao-vivo-das-provas-em-destaque).
⚠ Nessa prova o live só mostrava um jogador depois de lançado o cartão dos 9 buracos (todos a «9»),
3h20 a 3h50 depois da hora de saída: às 12:30 ia nos grupos das 09:10, às 13:11 e às 13:23 nos
das 09:35. Quem saiu do 10 vem com os buracos 10–18 no sítio certo.

**O `ack` é universal cross-domain** (mesma infra ASP.NET partilhada) — `XH256YF450` para admissions, `8428ACK987` para draw/classif, iguais em ambos os domínios.

⚠ **Excepção (02/11/2026):** o 985/10246 (Final Drive Tour 2026) recusa o `XH256YF450` (`Param_Errors.aspx?Err=400`) e só abre com o ack do link da FPG, `K4KLCDCAAB`. Acks destes guardam-se no campo `ack` da entrada em `scripts/fpg-admissions-scope.json`; o `scrape-fpg-admissions-draws-node.js` usa-o nas inscrições (os draws continuam com o `8428ACK987`). Sem ele o scraper cai no fallback directo, que traz os inscritos mas não o estado («Inscrições fechadas»). A API live (`api/inscricoes.js`) não precisa: entra pela sessão pública (`1PreparePage`).

**Links de inscrições na interface — `fpgAdmissionsUrl` (`utils/format.ts`, 12/12/2026).** O `tournAdmissions.aspx` directo só abre a quem já tem sessão no scoring (Mariana: «sem ele [o ack] já se sabe que pode não abrir»). Regra, conferida no browser a 12/12: **clube 000** → `scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=000&tourn=X&ack=XH256YF450` (o link das páginas de evento da FPG; redirecciona para o `tournAdmissions.aspx` com tudo); **torneio de clube** → o linkpage dá «Link address inválido» (004/10588, 982/10173) e o que abre é `scoring-pt.datagolf.pt/scripts/admissions.asp?club=…&tourn=…&LANG_TXT=PT&ack=XH256YF450` (num browser também acaba no `tournAdmissions.aspx`); **ack conhecido** (o do índice das páginas de evento, `fpg-eventos.json`, ou o do clube, ex. 985) → linkpage com esse ack. Nunca escrever o URL à mão.

Implicação para o middleware: as duas fontes (`FPG_URL_1` e `FPG_URL_2`) passam a ser ambas linkpage — redundância real, não mais "scoring.datagolf.pt só por esperança". Em cada pedido esperamos os mesmos inscritos dos dois domínios; se divergirem, o log marca como "novos" os de cada fonte e sabes que uma está desincronizada.

```
FPG_URL_1 = scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=000&tourn=X&ack=XH256YF450
FPG_URL_2 = scoring.datagolf.pt/pt/linkpage.aspx?page=admissions&club=000&tourn=X&ack=XH256YF450
```

Cada um usa os seus próprios cookies (`.fpg-admissions-cookies.json` e `.scoring-datagolf-cookies.json` respectivamente).

#### ✅ `scripts/admissions.asp` + `scripts/draw.asp` são PÚBLICOS (sem cookies) — 2026-08-20

Correcção ao "dead end" abaixo: com o **`ack` na query string**, as duas páginas
ASP clássicas do `scoring-pt.datagolf.pt` respondem a `fetch` puro, **sem
cookies nenhuns** (o redirect para `datalinkpt.html` só acontece sem `ack`).
Qualquer um dos acks universais serve — medidos os 4 conhecidos
(`XH256YF450`, `8428ACK987`, `XH256YF45T`, `MN0JF0I697`) no mesmo torneio, todos
com resposta idêntica.

```
https://scoring-pt.datagolf.pt/scripts/admissions.asp?club={ccode}&tourn={tcode}&LANG_TXT=PT&ack=XH256YF450
https://scoring-pt.datagolf.pt/scripts/draw.asp?club={ccode}&tourn={tcode}&round_number={n}&ack=XH256YF450
```

Traz **menos** que a `tournAdmissions.aspx` autenticada (sem posição de
inscrição, data de registo, VAC nem reservas — a lista vem por ordem alfabética),
por isso é **fallback, nunca primeira escolha**: o `scrapeAdmissions` do
`scrape-fpg-admissions-draws-node.js` só lá vai quando o linkpage falha ou
devolve lista vazia (`parseAdmissionsPt`, log `fallback admissions.asp
(público)`). Vale ouro porque é exactamente o que salva o scrape quando as
cookies de `scoring.fpg.pt` estão expiradas (duram ~9h — ver "As cookies duram
~9 HORAS").

**Dead ends confirmados no mesmo probe (não voltar a testar):**
- ~~`scoring-pt.datagolf.pt/scripts/admissions.asp`~~ — **RESOLVIDO 2026-08-20**, ver acima (faltava o `ack`).
- `scoring-pt.datagolf.pt/scripts/tournAdmissions.asp` — HTTP 404 (path não existe).
- `golf-portugal.pt/api/tournaments/{tcode}/admissions` e variantes — HTTP 404. O proxy não expõe admissions, só WHS/scorecards por jogador.

---

#### 📊 Estatísticas de Clubes — `scripts/stat_*.asp` (público) — 2026-09-07

O ASP clássico do `scoring-pt.datagolf.pt` serve **30 vistas de estatísticas
agregadas** de toda a federação. É público (fetch puro, sem cookies), e não
estava mapeado em lado nenhum até agora. Detalhe completo, com as colunas de
cada vista, em `docs/api-fpg-endpoints.md` §14.

```
https://scoring-pt.datagolf.pt/scripts/stat_all.asp?club={ccode|ALL}&ack={ack}
```
É um frameset: `stat_all_options.asp` (barra de opções) + `stat_nfed.asp`
(vista corrente). Cada vista abre também sozinha.

⚠ **O `ack` decide o ÂMBITO.** Os links que os clubes publicam trazem um ack
**de clube** (ex. `64K06NJFI7` = Palheiro/059), que prende o painel àquele
clube — 26 opções no `<select>`. Com o ack **master `XH256YF45T`** (o mesmo do
`tournlist`/`draw.asp`) o selector abre nos **312** e aceita `club=ALL`: 286
clubes em 36 páginas. Os acks de admissions/classif (`XH256YF450`,
`MN0JF0I697`, `OT342GH16T`) são recusados aqui.

⚠ Um ack errado devolve **HTTP 200 com 106 bytes** e o texto `Key not
authorized` — testar pelo conteúdo, nunca por `res.ok`.

Params: `club` · `ack` · `data1`/`data2` (YYYY-MM-DD) · `selyear1`/`selyear2` ·
`course` · `counttype` (`hcp`|`all`) · `order`/`ordertype` · `pagesize`/`npage`
· **`origin=1` obrigatório** no grupo TORNEIOS (`stat_scores_*`).

O que vale a pena (medido a 2026-09-07):

| Vista | Dá |
|---|---|
| `numresults` | **ranking nacional de actividade** — nome, nº de voltas, **fed**, clube+ccode, HCP, estado. ⚠ tecto de **2000 registos** (paginar por clube) |
| `stat_ages` | **demografia júnior por clube** — escalões 0-10 · 11-12 · 13-14 · 15-16 · 17-18, por ano desde 2006 |
| `stat_tourns_players` | nº de torneios por federado, cruzando clube ORGANIZADOR × anos × clube dos jogadores |
| `stat_rounds` | voltas/torneios/EDS por clube |
| `<select name="club">` | **tabela clube→ccode dos 286 clubes** (`Palheiro-059`, `Santo da Serra-007`, `FPG_DRIVE-988`) — o repo casa clubes por NOME, isto é o mapa oficial |

⚠ **`stat_cba`/`stat_cba_course` NÃO são o PCC.** É o CBA antigo (CONGU/EGA),
buckets −2(D)/−2/−1/0/+1, **agregado em %** por clube ou campo — sem valor por
dia/torneio. Não substitui o `backfill-pcc.js`.

⚠ Tudo o que sai daqui é **agregado**; as vistas por jogador (`numresults`,
`stat_tourns_*`, `stat_highscores_players`) dão contagens, nunca resultados.

---

#### 👥 Lista de Sócios — `scripts/members.asp` (público) — 2026-09-15

```
https://scoring-pt.datagolf.pt/scripts/members.asp?club={ccode}&ack=XH256YF45T&order=name
```
Um clube inteiro numa página: **nº de sócio · nome · fed · clube de FEDERAÇÃO
· HCP · estado**. `order` ∈ memberno/name/nfed/club/hcp/hcpstatus. Detalhe em
`docs/api-fpg-endpoints.md` §15.

- **Sócio ≠ federado pelo clube.** ACP Golfe (103): 2680 sócios, só 1922
  federados pelo 103. Santo da Serra (007): 451, 380 pelo 007 e 18 pelo
  Palheiro. O `federados.json` só sabe o clube de federação — isto dá a
  pertença a vários clubes.
- Traz **sócios não federados** (sem fed, clube `-`): 305 no ACP.
- ⚠ Como no `stat_*`, o `ack` de clube (o do link publicado, `GG2TRU5VQ1` =
  103) prende a página a esse clube (`Club not authorized`, 106 B noutro); o
  master `XH256YF45T` e o `8428ACK987` abrem qualquer um. **Não há
  `club=ALL`** (tabela vazia) — é um pedido por clube.

#### ✅ O WHS também é público — gate `page=fedhcp` (2026-09-15)

O nome de cada sócio linka para a ficha do federado, e o gate dessa ficha
(`datalinkpt.html?page=…&fedno=…` → `1PreparePage.aspx`) tem uma variante que
**serve o histórico WHS inteiro sem login**:

```
GET  scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=XH256YF45T       (aquecer)
GET  scoring.datagolf.pt/pt/1PreparePage.aspx?user=fpguser&page=fedhcp&fedno={fed}&pagelang=PT
POST scoring.datagolf.pt/pt/PlayerWHS.aspx/HCPWhsFederLST   {fed_code, jtStartIndex, jtPageSize:"100"}
POST scoring.datagolf.pt/pt/fed_hcp.aspx/ScoreCard          {score_id, scoringtype, competitiontype}
```

Medido contra o que o `fpg-scrape-node.js` traz com login do my.fpg.pt:
**172 de 172 voltas do Manuel iguais por `id`** (`score_id`, `sgd`, `cba`,
datas, campo, tipos — só aparece a mais `confirm_status`) e o cartão de
12-09 igual buraco a buraco, com CR/Slope/tee. Funciona com qualquer
federado (2871, que não é dos nossos: 478 voltas, a paginar).

⚠ O gate irmão **`page=federated`** (`Federated.aspx`) NÃO serve para isto:
lá o `HCPWhsFederLST`/`ResultsLST` respondem *"Acesso negado. Por favor faça
login"*; só o `ViewFedDET` (= o cadastro que já temos) e o `ScoreCard` são
públicos.

⚠ Testar com o `Sessao` (`scripts/lib/fpg-session.js`), nunca com `curl -L`:
o curl dá 500 no `1PreparePage` no mesmo minuto em que o `Sessao` passa.

**Ligado ao `fpg-scrape-node.js` a 2026-09-15** — público primeiro, cookies
como fallback, pelo mesmo `criarRoteador` do `fpg-session.js` (entrada
`PlayerWHS.aspx/*` → `criarSessaoWhs`; o `ScoreCard` é reencaminhado para
`fed_hcp.aspx/ScoreCard`). Corre sem cookies nenhumas; `FPG_AUTH_MODE` força um
lado. Verificado com `FPG_AUTH_MODE=publico --full` no 52884 e no 60382: os
`whs.json` saem **byte a byte iguais** aos do login.

- `normalizarRegistosWhs` tira o `confirm_status` das voltas e repõe o HTML do
  `scdisplay` como o my.fpg.pt o dá (cabeçalho `Tee`, `/Content/Images/`). Sem
  isto, cada troca entre os dois caminhos reescrevia os ~200 `whs.json` — o
  scraper compara por `JSON.stringify`.
- ⚠ Um `--full` mostra 158 de 292 cartões do Manuel "diferentes" — é só o
  `scdisplay` dos cartões antigos, que a FPG passou entretanto a gerar com
  `Volta : 1` em vez de `Round : 1` (e a imagem sem foto noutra pasta). Não é
  do caminho público: o login devolve hoje o mesmo. Nenhum consumidor lê o
  `scdisplay`, e o modo normal nunca volta a pedir cartões que já temos.
- Uma sessão pública serve todos os federados (o `fedno` do gate só escolhe a
  página de entrada) — abre-se uma por corrida e reabre-se se um pedido falhar.
- Todos os jogadores a falhar passou a ser **exit 1** (antes era 2, "nada de
  novo", e o cron ficava verde sem ter descarregado nada).

---

