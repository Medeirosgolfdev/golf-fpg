# USKids — scripts, procura de torneios, API signupanytime e tcodes — parte 1 de 4

> Parte de [uskids.md](../uskids.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — USKids (Playwright)

**fetch-uskids-results.js** — Scorecards completos + par/yards reais por buraco. Torneios em curso: atualiza auto. Históricos configurados no array `HISTORICOS`.
```bash
node scripts/fetch-uskids-results.js
```
Output: `public/data/uskids-results.json`
`--only t1,t2` corre só esses tcodes (acrescentar edições sem gastar pedidos com o resto — a fonte tem rate limit). Edições anteriores de um torneio entram nos `HISTORICOS` com os `age_groups` do torneio de hoje; servem as abas «Edições anteriores»/«Scout» da /uskids (do CircuitShell desde 20/10/2026 — `src/pages/uskids/uskidsCircuit.tsx`; o «Scout» compara com o escalão do ano anterior — idade − anos de diferença, `scoutEscaloes`).

**fetch-uskids-member-history.js** — Histórico completo de carreira USKids de cada jogador nos flights configurados. Matching memberID→nome por strokes fingerprinting. Grava em adição: cada jogador guardado e cada "já visto" vai logo para `data-archive/uskids-member-diario.jsonl` (reposto no início da corrida seguinte, apagado no fim de uma corrida completa) — seguro interromper em qualquer ponto. Torneios vivos com a mesma assinatura (inscritos por escalão + acabou/aberto) usam o guardado: 1 GetMeta em vez de ~30-40 pedidos. Uma corrida sem novidades leva ~7 s.
```bash
node scripts/fetch-uskids-member-history.js         # scrape (só novos)
node scripts/fetch-uskids-member-history.js --clean  # re-match nomes offline (sem browser)
```
Output: `data-archive/uskids-member-history-NNN.json` (chunks; o monolítico `uskids-member-history.json` só é lido como semente, já não é escrito)

**fetch-uskids-rich-players-node.js** — **Node puro** (sem Playwright). Pipeline RICA por jogador (não por torneio). Para cada memberID no slim + novos descobertos: `GetMemberTournamentResults` → cruza para `(tcode, age_group)` → `GetMeta` (cached) → `GetPlayerTeeTimes` (cached) → escreve `data-archive/uskids-rich-players/{memberID}.json` com TODOS os campos da API (teeMarkerName, teeMarkerColor, startHole, startTime, groupNumber, playerNumber, status, points, handicap, place, etc.). **Sem filtros TOP-N nem MAX_AGE_TODAY** — carreira completa.

Cache separada do member-history: `uskids-rich-flight-cache.json.gz` (re-fetch só se torneio ≤15d). **É gzipada de propósito** (2026-08-24): em claro são ~84 MB a crescer ~20 MB/semana e passou os **100 MB** do GitHub a 17 Ago — o push era rejeitado e, como o commit era ÚNICO, levava atrás as fichas dos jogadores desse run (2 segundas-feiras seguidas, ~10h de scrape perdidas). Gzipada dá ~8 MB e o histórico do repo deixa de levar um blob de 100+ MB por semana. O `loadFlightCache` ainda lê um `.json` legado para migrar; o primeiro save grava o `.gz` e apaga-o. ⚠ O workflow faz **dois commits com pushes separados** (fichas primeiro, cache depois) — um ficheiro problemático nunca mais pode custar os dados novos. Skip-existing por `lastUpdated` (default `--since-days 14`). Matching memberID→pid local via fingerprint de strokes (mesmas salvaguardas `MIN_FINGERPRINT_HOLES=6`, `MIN_FINGERPRINT_DISTINCT=3` do member-history). Exit code 2 = sem novidades.

```bash
node scripts/fetch-uskids-rich-players-node.js                    # default (skip-existing 14d)
node scripts/fetch-uskids-rich-players-node.js --limit 10         # smoke test
node scripts/fetch-uskids-rich-players-node.js --players 630106,591440
node scripts/fetch-uskids-rich-players-node.js --since-days 30
node scripts/fetch-uskids-rich-players-node.js --force-rebuild    # ignora todos os caches
node scripts/fetch-uskids-rich-players-node.js --discovery-only   # só descobre novos mids
node scripts/fetch-uskids-rich-players-node.js --force            # regrava fichas com menos torneios
```

**Um pedido de cada vez e parar à primeira recusa (2026-10-20).** Até aqui a
Fase 1 corria com um pool de 4 workers (`--concurrency 4` no workflow) e o
`apiGet` repetia 3× qualquer erro, 429 incluído. Agora:
- tudo **sequencial**; `--concurrency` é ignorado (com aviso) e saiu do workflow;
- recusa = HTTP **403/429/503** ou «Too many requests» em texto com 200
  (`scripts/lib/uskids-recusa.js`, partilhado com results/draws): à primeira,
  **nenhum pedido mais** nesta corrida (nem retries) — discovery, carreiras e
  Fase 2 param;
- um torneio apanhado a meio **não entra na flight-cache** (ficaria como
  completo e nunca mais seria pedido);
- só se gravam fichas de jogadores com **todos** os torneios enriquecidos; os
  outros ficam para o próximo run (não actualiza o `lastUpdated`);
- ficha nova com **menos torneios** do que a do disco não é regravada (`--force`);
- flight-cache ilegível é **erro** (antes «re-descobria tudo» = milhares de
  pedidos numa corrida); a cache não se grava se perder >10% dos torneios.
Exit: 0 gravou (também depois de uma recusa, com `::warning::`) · 2 nada de novo · 1 erro.

**fetch-uskids-results.js / fetch-uskids-draws.js (2026-10-20)** — mesma regra:
os pedidos saem de dentro da página (Playwright) por `pageJSONcomRecusa`, que
reconhece a recusa; à primeira, o torneio em curso é **descartado** e não se
pede mais nada. Guarda anti-encolhimento **por torneio** (`deveManterAntigo`):
um torneio novo com >15% menos jogadores, ou sem um escalão que tinha
jogadores, não substitui o do disco (`--force` substitui). Escrita atómica.
Exit 2 = nada de novo (o `uskids-results.yml` trata-o). O draws deixou de
tratar um `uskids-draws.json` ilegível como vazio (regravava-o só com a corrida
actual).

Workflow: `update-uskids-rich-players.yml` (Seg 02:00 UTC, depois do member-history). Sem secrets (signupanytime é público server-side).

**build-member-history-slim.js** — Converte os ficheiros numerados `uskids-member-history-XXX.json` (em `data-archive/`) num único `uskids-member-history-slim.json` (em `public/data/`). Remove campos duplicados entre jogadores, mantém apenas gross+strokes por ronda.
```bash
node scripts/build-member-history-slim.js
```

**fetch-uskids-field.js** — Corre 1x/dia (`uskids-field.yml`, 07:00 UTC). Fase 1
descobre torneios novos (→ `uskids-discovery-cache.json`), Fase 2 recolhe
inscritos por escalão (→ `uskids-field.json`). O `fetch-uskids-results.js` lê a
MESMA cache para saber que torneios estão em curso — descoberta partida = sem
resultados também.
```bash
node scripts/fetch-uskids-field.js
node scripts/fetch-uskids-field.js --only 23132,23670   # só estes torneios: sem Fase 1, os outros ficam como estão
node scripts/fetch-uskids-field.js --backfill 400       # enche mais depressa o catálogo para trás (default 150/corrida)
node scripts/fetch-uskids-field.js --force              # grava mesmo perdendo >30% dos inscritos
```

Exit **0** = gravou · **2** = guarda anti-encolhimento recusou (ficheiro
anterior intacto, não é erro) · **1** = erro.

### Lista de espera e Priority Status (2026-09-23)

- **A waitlist não existe na API.** O `GetMeta` só dá `registered`, `active` e
  `max_entry`, e o `registered` nunca passa do tecto — quem está em lista de
  espera é invisível nos nossos dados. As páginas públicas do evento também não
  a mostram.
- **A posição vê-se só na conta:** `tournaments.uskidsgolf.com` → *Tournament
  Registrations*, onde a inscrição aparece como `#N on Waitlist`. Precisa de
  login (o Chrome da Mariana não tem sessão guardada — pedir-lhe a ela).
- **A fila é por ordem de chegada** — "entries into all events are subject to
  availability on a first-come, first-served basis" (*Registration Information*
  de cada evento). O Priority Status só decide **quando** cada nível pode
  inscrever-se, não a ordem da fila.
- **Calendário de convites:**
  `tournaments.uskidsgolf.com/sites/default/files/{ano}_regional_invitation_schedule.pdf`
  (datas M/D/YY, desbloqueio às 15:30 ET, um nível por semana). Holiday Classic
  2026: L/14/13 11 Ago · 12-11 18 Ago · 10-9 25 Ago · 8-7 1 Set · 6-5 8 Set ·
  nível 4 15 Set · inscrição geral 22 Set. Fecha a 18 Dez; em 2026 sem Open
  Applications.
- **Dá para seguir a fila sem entrar na conta:** num escalão cheio, cada nome
  que desaparece é uma vaga que passa ao primeiro da lista. Medido no Holiday
  Classic 2026: 3 saídas em 9 dias nos 180 inscritos dos escalões cheios (~1 por
  escalão cada duas semanas). E o tecto não é rígido — o Boys 12 acabou com 40 a
  47 jogadores em seis dos últimos sete anos, contra um tecto actual de 39.

### ⚡ Procura só para a frente, um pedido de cada vez (2026-09-14)

A varredura das secções seguintes (Passagem A + densa +1500 + sondas +20000,
5 em paralelo, sem pausa) fazia **4.400–6.000 pedidos por dia** e levou a
USKids a bloquear-nos a 12/09 — no GitHub e, em teste, também no PC de casa.
Substituída por `scripts/lib/uskids-frontier.js` (puro, com testes) +
`descobrirTorneios`. O que a justifica, **medido a 14/09**:

- **Os tcodes são todos da USKids e seguidos.** O "buraco de 632" (21610→22243)
  não existia: 11 de 12 números amostrados lá dentro são torneios USKG (Local
  Tours, State Invitationals, Tour Championships). O código antigo chamava
  "vazio" a tudo o que o filtro excluía.
- Número que ainda não existe = **HTTP 200 com corpo vazio**. Na zona viva o
  maior falhanço seguido medido é de 15.
- A USKids cria **~6 números por dia** (23588 a 23/08 → 23714 a 14/09).
- Em **6 meses de histórico** nenhum torneio apareceu atrás da fronteira por si:
  os 87 "atrás" caem todos em dias em que mudámos as regras.
- **Abrir a página de inscritos no browser custa 13 pedidos** (+ analytics); o
  GetMeta pedido de dentro da página, 1.

O que faz agora, por corrida:

| Parte | Pedidos | Como |
|---|---|---|
| Fronteira | ~6 + 40 | do último número que existe para a frente, 1 de cada vez (1,2 s), até **40 seguidos inexistentes**. Sem resposta → **pára** e recomeça no mesmo número na corrida seguinte (nunca passa à frente de um número por confirmar) |
| Buracos | poucos | inexistentes deixados para trás revistos durante 7 dias |
| Catálogo | 150 | `uskids-tcode-catalog.json` guarda **todos** os números vistos, incluindo os excluídos (tipo, tour, datas, estado); enche-se para trás até `PISO_BACKFILL` (22240). Uma mudança de regras **reclassifica em casa, 0 pedidos** |
| Inscritos | ~250–400 | `planearFase2`: **todos os torneios todos os dias** (decisão dela, 15/09 — *"a qualquer momento quero ver se é vantajoso me inscrever"*): contagens e vagas a 1 pedido por torneio; escalão com a contagem mudada volta a pedir os nomes; 1×/semana (`t % 7`) os nomes refazem-se por inteiro. O Manuel e `scripts/uskids-seguir-diario.json` vão primeiro. Página aberta **uma vez**; tecto `ORCAMENTO_FASE2 = 800` |

À **primeira recusa** pára tudo (Fase 1 e Fase 2); os torneios que faltam ficam
com o registo anterior. Total típico: **~150–300 pedidos/dia**, contra ~6.000.

Regras de inclusão (14/09, `uskids-classify.js`): entram pelo tipo os
Regionais (1), Teen Series (2, 13), **Mundiais (3, 4 — o World Championship é
tipo 4)**, **todos** os Tour Championships (6, EUA incluídos), State (7) e
Internacionais (8). **Ficam fora os Girls (12) — "não procures os GIRLS" — e os
Pais/Filhos (9)**, e por nome o Veteran Qualifier e as Van Horn Cup. Na página
`/uskids` há chips por categoria ao lado do ★ Manuel (só com ele desligado); por
defeito vêem-se os Internacionais e os Mundiais.

---

⛔ **HISTÓRICO — as secções seguintes, até "Datas de inscrição USKids",
descrevem a varredura antiga, substituída a 2026-09-14 (acima).** Ficam pelo
registo das avarias que ensinaram as regras. As secções "Datas de inscrição
USKids" e "O NOME não classifica o torneio" continuam em vigor, com as regras de
inclusão por tipo alargadas a 2026-09-14 (acima).

⚠ **A varredura de tcodes tem de ser em DUAS passagens (corrigido 2026-08-23).**
Os tcodes do signupanytime são sequenciais por criação mas só uma fatia pertence
à conta internacional (`ax=1129`) — o resto devolve `GetMeta` sem torneio. A
versão antiga começava na âncora (`ultimo_t+1`) e parava ao fim de **100 tcodes
seguidos vazios**; entre 21610 e o torneio conhecido seguinte (22243) há **632
vazios**, por isso morria sempre a ~21710 e **não descobria um torneio novo
desde 6 de Julho** (o site ficou preso em Outubro). Por cima disso havia um
`T_MAX = 23000` fixo, com os tcodes vivos já em ~23590. Agora:

- **Passagem A** — âncora → maior tcode conhecido: varrida **por inteiro, sem
  paragem antecipada** (é onde estão os buracos gigantes).
- **Passagem B** — acima do maior conhecido: segue o plano de
  `scripts/lib/uskids-scan-plan.js` (9 testes; apagado a 2026-09-14 com a procura só para a frente), que **nunca desiste
  definitivamente num buraco**. ⚠ Desde 2026-09-12 as **sondas** (e a Passagem
  A) correm só 1×/semana — ver "O volume" mais abaixo; a densa continua diária. Duas redes: (1) varredura **densa com margem
  dinâmica** — varre tudo até `últimoVivo + 1500`, e como a margem conta a
  partir do último tcode VIVO, cada torneio encontrado empurra o fim para a
  frente (enquanto houver vida a varredura não acaba); (2) **sondas de salto** —
  janelas de 20 tcodes de 250 em 250 até `últimoVivo + 20000`, para o caso de um
  buraco absurdo: se alguma acha vida, a densa RETOMA a partir dela. Só termina
  quando as sondas esgotam o alcance sem nada. Nunca há tecto absoluto.

⚠ **Um tcode que não responde NÃO é um tcode vazio.** `metaTournament` devolve o
sentinela `ERRO` (≠ `null`) ao fim das tentativas, e `varrerIntervaloFiavel`
repete qualquer intervalo que venha vazio com >25% de erros. Sem isto uma falha
de rede passageira parece o fim da fronteira e trunca a varredura em silêncio —
a mesma classe de avaria, por outra porta. Um **disjuntor** (3 intervalos
degradados seguidos) abandona a fronteira e marca `fim: 'rede-degradada'` — não
`fronteira-esgotada` — para o canário gritar e a Fase 2 ainda correr.

⚠ **Um tcode inexistente responde HTTP 200 com CORPO VAZIO.** Chamar `r.json()`
nesse corpo lança, e classificar essa excepção como falha de rede fazia cada
tcode inexistente custar 3 tentativas × 12 s — a fronteira, que por definição
acaba em milhares de tcodes vazios, deixava de ser varrível em tempo útil
(medido: 60/60 "sem resposta" num servidor que respondia perfeitamente). Ler
`r.text()` primeiro e tratar vazio/lixo como "não existe".

**🐤 Canário — a defesa que faltava.** A avaria durou 7 semanas porque o
workflow ficava VERDE a descobrir zero torneios. A cache guarda agora
`ultima_descoberta` / `dias_sem_descoberta` e `fronteira_avancou_em` /
`dias_sem_avanco` (o maior tcode vivo alguma vez visto), mais o diagnóstico da
varredura (`varredura: {fim, blocos, sondas, retomas, intervalos_degradados}`).
O passo **"Canário"** do `uskids-field.yml` corre DEPOIS do commit (para os
dados nunca se perderem por causa do alarme) e **falha o job** — logo o GitHub
manda email — com >30d sem torneios novos, >21d sem a fronteira avançar, ou >3
intervalos degradados. Limiares largos de propósito: isto avisa que a varredura
parou, não que houve uma semana fraca.
- `GetMeta` por **`fetch` directo** (`metaTournament`, sem browser — a API é
  pública server-side), concorrência 5. É o que torna viável varrer ~2000
  tcodes/dia; com `page.goto` cada tcode custava ~3,2 s. A Fase 2 continua no
  browser.
- A cache guarda `varredura_max_t` (último tcode vivo visto) — na corrida
  seguinte a Passagem A já cobre tudo o que foi varrido antes.

Primeira corrida com a correcção: **8 torneios novos** (Spanish Open 20 Nov,
South American Championship 31 Out, Australian Challenge 21 Set, Mexico
Invitational 12 Dez, Indian Championship 22 Dez, Florida Winter State 5 Dez,
Antalya Turkish Open 30 Jan 2027, Circolo Golf Venezia 3 Out).

