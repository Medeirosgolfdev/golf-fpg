# USKids — scripts, procura de torneios, API signupanytime e tcodes — parte 4 de 4

> Parte de [uskids.md](../uskids.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## ⛔ Recusa desde 07/11/2026 — estado e o que NÃO se fez (11/11/2026)

- **Facto:** desde ~07/11/2026 o signupanytime responde **HTTP 403** (às vezes 429) aos pedidos dos nossos
  scripts, no GitHub e no PC de casa. Todos os workflows da USKids estão a ser recusados; os inscritos de 99
  dos 100 torneios ficaram com a data de 06/11.
- **Defeito nosso, corrigido:** o `fetch-uskids-field.js` só reconhecia a recusa em TEXTO («Too many
  requests»); o 403 lia-se como «falha de rede» e a Fase 2 fez ~100 pedidos por dia, 5 dias seguidos, contra um
  servidor que já tinha dito não. Passou a usar `ehRecusa` (`lib/uskids-recusa.js`: 403/429/503 ou o texto),
  como os outros scripts: pára à primeira, sem repetir. O canário toca quando há recusa E a fronteira não
  avança há 4+ dias (`DIAS_RECUSA_SEGUIDA`) — senão um bloqueio que dura ficava verde até aos 21 dias.
- **O que se observou na página pública** (aberta no browser, a 11/11): os pedidos dela são
  `POST LinksAJAX.aspx?op=…&jbgr=<hora em segundos>&c=1` (o `c=1` é a cache deles; código em
  `includes/js/Utils.js`), e no `GetPlayerTeeTimes` o `p` e o `t` são sim/não («quero jogadores», «quero
  horas»), não números de página — a resposta traz o escalão inteiro num pedido. Os nossos scripts fazem
  `GET`, sem `jbgr`/`c`, e pediam «páginas» `p=1..N` que não existem (N pedidos repetidos por escalão).
- ⛔ **NÃO se alterou a forma dos pedidos para passar a recusa.** Pôr um script a imitar os pedidos do browser
  depois de um 403 é contornar um bloqueio, não respeitá-lo; a tentativa de o testar fora do browser foi
  travada e ficou por aí. Decisão da Mariana — as opções estão no documento do assunto (04).
- `USKIDS_DELAY_FETCH_MS` abranda a Fase 2 numa corrida feita à mão (por omissão 400 ms).
- ⏸ **Os 6 workflows da USKids estão PAUSADOS desde 11/11/2026** (decisão da Mariana: «esperar uns dias»,
  sem pedidos): `uskids-field.yml`, `uskids-results.yml`, `uskids-member-history.yml`,
  `uskids-refresh-all.yml`, `update-uskids-edicoes.yml`, `update-uskids-rich-players.yml`. Estão desligados no
  GitHub (`disabled_manually`), não no ficheiro. Rever a partir de 18/11/2026 — só se ela pedir; não há tarefa
  agendada para os religar. Para religar: `gh workflow enable <ficheiro>` (um a um), de preferência começando
  só pelo `uskids-field.yml` e vendo se a recusa passou antes de ligar os outros. Enquanto estiverem
  desligados os dados da USKids ficam como estavam a 10/11 (inscritos de 06/11 em 99 de 100 torneios).
- **Teste a 21/11/2026** (pedido dela): `uskids-field.yml` ligado e corrido uma vez — recusado logo no 1.º pedido
  (descoberta), 0 pedidos na Fase 2, registos anteriores mantidos. Voltou a ser desligado. A corrida sai «verde» mesmo
  recusada: ver as linhas «fim: rate-limit» e «recusas da fonte neste run» no log, não a cor.
- **Datas da USKids e «prova a decorrer»: `scripts/lib/uskids-datas.js`** (21/11/2026) — `parsearDataISO` (M/D/AAAA →
  ISO; estava copiada em discovery, draws, field e results) e `torneioParcial`. O resumo diário (`digest-extract.js`)
  não anuncia vencedores de uma prova parcial: o Spanish Open saiu no email de 21/11 com «vencedor» depois da R1.
- **16/11/2026 — a recusa continua; o mesmo sistema responde em dois domínios.** Um único `GET …LinksAJAX.aspx?op=GetMeta&t=23132`
  a partir do PC deu **HTTP 403**. A página pública da USKids («Tournament Field») embebe hoje o iframe de **`https://tourcaddiepro.com/plugins/links/front/linksviews.aspx?v=field&fmt=nohead&ax=2739&t={t}`**
  (o mesmo «Links Tournament Manager», outro domínio, `ax=2739`). ⚠ Correcção (Mariana, 16/11): o signupanytime **não** foi abandonado — `https://www.signupanytime.com/plugins/links/front/linksviews.aspx?v=field&fmt=nohead&ax=2739&t=23132` mostra a mesma lista no browser. São dois endereços do mesmo sistema; a recusa (403) é aos pedidos sem browser nos dois. Hipótese dela, coerente com o que se vê: defesas contra robôs (tráfego de IA). Aberta no browser, a lista lê-se bem (escalões
  num `<select>`; desistências marcadas «WD» a seguir ao nome). Os scripts continuam a apontar ao
  `www.signupanytime.com`. **Por decidir (Mariana):** passar os scripts para o domínio novo e testar UM pedido antes
  de religar os workflows. **Feito no mesmo dia (ela: «Sim, testa um»): um único `GET
  https://tourcaddiepro.com/plugins/links/admin/LinksAJAX.aspx?op=GetMeta&t=23132`, com os cabeçalhos dos scripts →
  HTTP 403**, a mesma página nginx do signupanytime. Mudar de domínio não resolve; os scripts ficaram como estavam e
  os workflows pausados. O que sobra: escrever à USKids a pedir uma via autorizada, ou ler as listas no browser.
- **Estados do jogador** (`LINKS_GLOBALS.PLAYER_STATUS` da própria página, lido a 16/11/2026): 0 IN Inactive ·
  **1 AC Active** · 2 IE Active Ineligible · 7 NS No Show · **8 WD Withdrawn** · 9 DQ Disqualified. Quem desiste
  continua no `GetPlayerTeeTimes` com `status: 8` (a página escreve «WD» em expoente ao lado do nome). Os nossos
  scripts só contam `status === 1` (`fetch-uskids-field.js`, `-draws`, `-results`), por isso um WD sai dos
  inscritos e o diff põe-no em `removed` — foi assim que se tratou o Klabin Basilio (16/11, `status: 8`).
  ⚠ **No `GetMeta`, `registered` conta os WD; `active` não** (16/11/2026: 23 de 1318 flights diferentes). O
  `inscritos` do `uskids-field.json` é o `active` desde então (`f.active ?? f.registered`); antes gravava-se o
  `registered` e a contagem ficava acima do nº de nomes.
  Os desistentes não se perdem (Mariana, 16/11/2026): os WD (status 8) entram em `removed` com `wd: true`, mesmo
  os nunca vistos inscritos; `removed` fica até o torneio sair do ficheiro (já não há janela de 60 dias); e cada
  escalão grava `desistentes` = `registered − active`.
  Nesse dia, lido no browser: Spanish Open (23132) só com uma mudança — Antonio Klabin Basilio (Boys 12) **WD** →
  passado à mão para `removed` no `uskids-field.json`; Holiday Classic (23670) Boys 12 igual (39).

## API Signupanytime

Base: `https://www.signupanytime.com/plugins/links/admin/LinksAJAX.aspx?op={OP}&…`
Em Playwright, navegar primeiro para o iframe: `…/front/linksviews.aspx?v=results&fmt=nohead&ax=1129&t={t}`

| Endpoint | Método | Descrição | Retorna |
|----------|--------|-----------|---------|
| `GetMeta&t={tcode}` | GET | Metadados: flights, age_groups, **flight_courses** (par+yards reais!), courses, flight_rounds | tournament, flights, age_groups, flight_courses{pars[], lengths[]}, flight_rounds |
| `GetTournamentPlayers&t={tcode}&f={fid}` | GET | Lista de **memberIDs USKids globais** num flight (não pids locais) | PlayerNodeId: number[] |
| `GetPlayerTeeTimes&f={fid}&r={round}&p={page}&t=1&pt=undefined&jbgr={ts}&c=1` | **POST** | **Scores buraco-a-buraco + nomes + país.** Paginado, 20/pág. **⚠️ Tem de ser POST (não GET) e tem de incluir `t=1` + `pt=undefined&jbgr={Date.now()}&c=1`.** Endpoint descoberto via DevTools Network 2026-05-12 (validado em t=15573 e nos 6 tcodes PT 2023). Old endpoint `GET t=0` devolve `flight_players: {}` silenciosamente para torneios encerrados | `flight_players: {[pid]: {first,last,country,place(cidade!),rounds:{[rn]:{strokes[],num_strokes,num_holes,course_name}}}}` |
| `GetMemberTournamentResults&m={memberID}` | GET | Histórico completo de carreira | `{[tcode]: {t_name, t_start_date, p_age_group, p_place, p_strokes, p_country?, p_rounds:{[rn]:{strokes, course_name, num_strokes, num_holes}}}}` |

**Armadilhas críticas dos endpoints USKids:**
- O `pid` no `flight_players` (ex: `1108352`) é **local ao flight, NÃO é o memberID USKids global** (ex: `591440`). Para mapear nome→mid usa o `GetTournamentPlayers` em paralelo + match por strokes/place/gross dentro de (tcode, ageGroup).
- O `place` no `flight_players` é a **CIDADE** (ex: "Lisbon, Lisboa"), não a posição. A posição calcula-se ordenando por `num_strokes`.
- `flight_courses` no `GetMeta` é indexado por `flight_round_id`, **NÃO por flight_id**. Para mapear: `flight_rounds[frId].flight === flightId && flight_rounds[frId].round === 1` → `flight_courses[frId].{pars,lengths}`.
- Em flights 9H, `flight_courses[].pars` tem 18 entries mas só as 9 jogadas têm `par > 0`; `flight_courses[].lengths` tem yards completos do percurso (todos > 0). **Filtrar AMBOS pelos índices onde par > 0 para alinhamento.**

Em Playwright: intercettar `GetMeta` via `page.on('response')` é mais fiável do que chamar directamente.

---

## t= codes USKids conhecidos

### Tcodes internacionais conhecidos (lista de referência — não há constante no código)

| t= | Nome | Data | Tipo |
|----|------|------|------|
| 8300 | European Championship 2022 | Mai 2022 | EURO |
| 11604 | World Championship 2022 | Ago 2022 | WORLD |
| 12093 | Red White & Blue Inv. 2022 | Jul 2022 | USA |
| 12229 | Venice Open 2022 | Ago 2022 | EURO |
| 13568 | European Championship 2023 | Mai 2023 | EURO |
| 14029 | World Championship 2023 | Ago 2023 | WORLD |
| 14218 | Red White & Blue Inv. 2023 | Jul 2023 | EURO |
| 14302 | Venice Open 2023 | Ago 2023 | EURO |
| 15573 | Real Club de Golf El Prat | Oct 2023 | EURO (9H) |
| 15704 | European Championship 2024 | Mai 2024 | EURO |
| 15807 | World Championship 2024 | Ago 2024 | WORLD |
| 16428 | Venice Open 2024 | Ago 2024 | EURO |
| 16705 | Red White & Blue Inv. 2024 | Jul 2024 | EURO |
| 18124 | World Championship 2025 | Jul 2025 | WORLD |
| 18242 | European Championship 2025 | Mai 2025 | EURO |
| 18438 | Marco Simone Invitational 2025 | Mar 2025 | EURO |
| 18719 | Red White & Blue Inv. 2025 | Jul 2025 | USA |
| 19418 | Venice Open 2025 | Ago 2025 | EURO |
| 20175 | Rome Classic 2025 | Out 2025 | EURO |
| 20895 | Sandestin Championship 2026 | Jan 2026 | USA |
| 21004 | Desert Shootout 2026 | Fev 2026 | USA |
| 21080 | Marco Simone Invitational 2026 | Mar 2026 | EURO |
| 21239 | Mississippi State Inv. 2026 | Mar 2026 | USA |
| 21131 | European Championship 2026 | 26 Mai 2026 | EURO |

### Tids legados (`src/ui/TabelaGlobal.tsx`, com sufixo `_bN` — ex. `desert26_b9`)

| Nome no JSON | tid | Notas |
|-------------|-----|-------|
| Desert Shootout 2026 | `desert26` | |
| Sandestin Championship 2026 | `sandestin26` | |
| 2026 Mississippi State Invitational | `msstate26` | |
| Real Club de Golf El Prat | `elprat23` | 9H |

### Futuros (`ALL_TCODES` do fetch-uskids-member-history.js; o 21573 só na descoberta)

| t= | Nome | Data |
|----|------|------|
| 21573 | Marco Simone Local Tour 2026 | 2026 |
| 21610 | World Championship 2026 | Set 2026 (a ocorrer) |
| 22243 | Venice Open 2026 | Ago 2026 (jogado) |

> **Nota (2026-06-12):** European Championship 2026 (`21131`) já ocorreu a **26 Mai 2026** — movido para a tabela de conhecidos acima (estava erradamente marcado "Ago 2026"). O Venice Open 2026 (`22243`) já se jogou (Agosto); o World 2026 (`21610`) confirmar no `uskids-field.json`.

### Regionais USA (em LINKS_EXTRA / REGIONAL_CHAMPIONSHIPS)

20895, 21004, 21133 (Jekyll Island), 21620 (Texas), 22037 (Palmer Kids), 21471 (Hawaii), 21628 (Tennessee), 21629 (Wisconsin), 21631 (Nevada), 21650 (Northwest), 21722 (Arkansas), 21845 (Florida Spring), 21846 (N. California), 21847 (Arizona), 21848 (N. Carolina), 22059 (Illinois), 22062 (Georgia), 22080 (Oklahoma), 22088 (Ohio), 22090 (Missouri), 22099 (Texas Spring), 22121 (Washington), 22122 (Virginia).

## A página /uskids no CircuitShell (2026-10-20)

Pedido da Mariana: tudo o que é página de circuito vive no `CircuitShell`. A /uskids foi a última.
- **Torneios e Resultados = o mesmo shell** (`src/pages/uskids/uskidsCircuit.tsx` = adaptador; a `USKIDSPage` faz as entradas e os filtros). Um torneio = uma `CircuitEntry` (`id` = `t`); escalões = divisões, juntos pelo `age_group` (resultados + inscritos). Torneios = por disputar, o mais próximo primeiro (`sidebarOrder: "asc"`); Resultados = jogados, o mais recente primeiro; anos anteriores num bloco por ano (`olderYearsByYear`).
- **Escalão com resultados** → `renderFull` = `TournamentDetail` (`tabParam="rt"`, Draw R{n}, notas `_nota`) com «Edições anteriores» e «Scout» do shell. **Só inscritos** → Inscrições (`AdmissionsTab`, desinscritos marcados) + Draw + Edições + Scout na barra de secções. **Por disputar** → 1.ª pílula «Todos» = a grelha `TabCampoDetalhe` (abre por omissão; com `rt=scout` abre o escalão do Manuel).
- **Opções novas do shell** (servem qualquer página): `matchDivision` (a /uskids casa só nome ou sexo+idade, sem ±1), `scoutDivisions` (escalão de onde cada um vem), `scoutTCode`, `tabParam`, `sidebarOrder`, `olderYearsByYear`, `CircuitEntry.defaultDivKey`; a cache de divisões recarrega quando a página entrega outro `loadDivisions` (resultados/draws chegam depois dos inscritos).
- Os links antigos `?t=…&tab=campo|resultados&rt=…` funcionam. O `TabResultados.tsx` saiu.
- **A vista «Rivais» saiu** (mesmo dia, segundo passo): os torneios do Manuel = Torneios/Resultados com o ★ Manuel; o detalhe de rivais = a aba **Scout** do escalão (ganhou, para todos os circuitos, a coluna Carreira → «Torneios» — `n` no `juniors-scout.json`, escrito pelo `util/scout.js` — e o «Nº de N» no tooltip de cada edição anterior); a **Tabela global** (`TabelaGlobal.tsx`) = vista do menu ⓘ Info do shell, deep-link `?info=tabela`. `?tab=rivais` redirecciona: com `t` → o Scout desse torneio (`rt=scout`, em Resultados se já foi jogado), sem `t` → Torneios. Saíram `TorneioRivaisDetalhe.tsx`, `FieldEscalaoTable.tsx`, `fmtPosRivais` e `fmtToParRivais`.

**Links do torneio** (`uskidsLinks`, `src/ui/TabCampoDetalhe.tsx`; os mesmos no cabeçalho de cada escalão e na grelha «Todos»): 📋 Inscritos (`v=field`) · 🕐 **Draw** (`v=teetime` — horas e grupos de cada volta, por escalão; 20/11/2026, ela: «falta o link para o draw no signup») · 🏆 Resultados (`v=results`) · **USKids** (página do torneio em tournaments.uskidsgolf.com). A página USKids não vem nos dados: está à mão em `LINKS_EXTRA` (`src/ui/uskidsData.ts`, `{ label: "USKids ↗", url }`). Para a achar: `https://tournaments.uskidsgolf.com/node/<nº>` redirecciona para o endereço certo (o nº está no endereço de inscrição do torneio). Spanish Open 2026 = 519224, Holiday Classic 2026 = 519796.

**Resultados de UM torneio, à mão** (20/11/2026, ela: «é para ir buscar os resultados de 1 único torneio… ainda está a decorrer, mas quero já dos escalões que já acabaram»; e, sobre a consola grande ir buscar listas à app: «ir buscar a golf-fpg?? wtf?»): `scripts/uskids-consola-torneio.js` — só fala com o signupanytime; o torneio é o `t=` da página aberta. GetMeta + GetPlayerTeeTimes de cada escalão e volta; guarda TUDO o que já houver, também as voltas a meio (ela: «não é para quando todos acabarem, é para descarregar o que já houver»); em cada escalão pára na primeira volta sem nenhum buraco jogado. A tabela no fim diz, por escalão, até que volta veio e quantos já acabaram a volta a meio. **Voltas acabadas não se pedem duas vezes** (20/11/2026, ela: «escusa de estar sempre a fazer os pedidos dos que já temos»): ficam no localStorage do signupanytime (`uskidsTorneio:<t>`, `{ "<fid>:<volta>": páginas }`) e entram no ficheiro sem pedido; só se pedem o GetMeta e as voltas a meio ou novas. Sem nada novo não grava ficheiro — uma volta a meio só conta como nova se os buracos lançados mudaram desde a corrida anterior (assinatura `meio:<fid>:<volta>` na mesma memória). `uskidsEsquecer()` na consola apaga a memória desse torneio. **Também o DRAW** (20/11/2026, ela: «não dá para correr só um pequeno para os resultados e draw? o grande acho demais»): as voltas pedidas para os resultados já trazem os grupos (sem pedido a mais); a volta seguinte (até ao dia de amanhã) custa um pedido por escalão em `t=0`; só entra com `group_number` (draw publicado), fica guardado no browser (`draw:<fid>:<volta>`) e vai na secção `draws` do ficheiro (mesmo formato do script grande — `fetch-uskids-draws.js --replay`); a consola mostra o grupo e a hora do Manuel. Uma volta só se pede a partir do seu dia (R2 = dia a seguir ao `start_date` do GetMeta…). Pede cada lista nas DUAS variantes, **`t=0`** (ordem do draw) e **`t=1`** (a da página de resultados), e de cada jogador fica a com mais buracos lançados: a USKids guarda cada variante em cache e refresca-as em alturas diferentes (20/11/2026: às 15:50 a `t=1` já tinha o Piskorz 75 e o Aldridge 84 do Boys 12 e a `t=0` não; às 16:00 um teste de `t=0..3` deu 3 cartões em `t=0/2/3` e 2 em `t=1` — os mesmos 21 jogadores em todas). Grava a lista junta como página 1. «Sem resultados publicados» = a USKids ainda não lançou nenhum cartão desse escalão (lança no fim da volta — a 20/11/2026 o Boys 15-18 ficou horas com 17/26: na página oficial faltavam os mesmos 9). Grava `uskids-AAAA-MM-DD-HHMM.json` no formato da consola (só `resultados`, com `todos_escaloes`), que a tarefa «USKids - aplicar ficheiro da consola» aplica (`fetch-uskids-results.js --replay`). Copiar: `Get-Content C:\golf-fpg\scripts\uskids-consola-torneio.js -Raw | Set-Clipboard`.

**Inscritos de UM torneio com os nomes de TODOS os escalões** (15/12/2026, ela, sobre o European Championship 2027, t=23949: «quero ter os inscritos de todos os escalões. dá-me um scrape para correr apenas isso»): `scripts/uskids-consola-inscritos-torneio.js` — o torneio é o `t=` da página aberta no signupanytime; GetMeta + uma lista (GetPlayerTeeTimes) por escalão com gente, 3 s entre pedidos, pára à primeira recusa e então não grava (a app apagaria nomes). Lê a app só para mostrar quem entrou e saiu. Grava `uskids-AAAA-MM-DD-HHMM.json` com `torneios: [{t, modo: "completo"}]` e **`todos_escaloes: [t]`**: o `fetch-uskids-field.js --replay` guarda os nomes de todos os escalões e marca o torneio no `uskids-field.json` (`todos_escaloes: true`, junta-se aos torneios do Manuel em `TODOS_ESCALOES`); daí em diante a consola grande também pede os nomes de todos os escalões desse torneio (só quando a contagem muda). Teste: `scripts/lib/uskids-replay-todos-escaloes.test.js`. Copiar: `Get-Content C:\golf-fpg\scripts\uskids-consola-inscritos-torneio.js -Raw | Set-Clipboard`.

**Portugueses destacados** (20/11/2026, ela: «temos uma regra para destacar os jogadores portugueses… porque é que ela não funciona no uskids?»): a USKids não marcava ninguém. Agora `src/data/uskids/toTournament.ts` marca por `isPtCountry(pais)` — `_isPortuguese` nas classificações/Scorecard, `isPortuguese` no Draw e nas Inscrições → `.row-portuguese` (o Manuel tem a sua). As Inscrições (`AdmissionsTab`) passaram a respeitar `isPortuguese` da fonte, como o `DrawTab` já fazia (nas listas da FPG não se põe — são todos portugueses).

**SD dos resultados nas provas com sede** (20/11/2026, ela: «porque é que não mostra os SD dos resultados?» / «o circuit shell aplica o SD… porque é que aqui não foi aplicado?»): o shell calcula o SD de quem tem CR/Slope, mas a conversão dos resultados USKids (`escalaoToTournament`) só lia o CR/Slope do `TEES_LOOKUP` — o Spanish Open tem-no na sede (`USKIDS_SEDES[t].teeOficial` → tees curados de San Roque), que só as abas «O campo»/«Previsão» usavam. Agora `teesOficiaisDaSede(t)` (`src/data/uskidsVenues.ts`, carrega os campos curados por import dinâmico — não pesa no arranque) dá o tee oficial de cada escalão e o `loadDivisions` da /uskids e do Kids 2 passa-o ao `uskidsDivisions` (`teesDaSede`). Escalões sem CR/Slope publicado (9 buracos, Boys 9, Girls 11-12) continuam sem SD.

**Tarefa «aplicar ficheiro da consola» presa** (20/11/2026): a janela de aviso (MessageBox) deixava a tarefa «a correr» até alguém carregar em OK, e o Agendador recusava as passagens seguintes (resultado 0x800710E0) — o ficheiro das 15:28 ficou por aplicar. Agora o aviso abre num processo à parte (`Start-Process … -EncodedCommand`) e a tarefa acaba logo.
