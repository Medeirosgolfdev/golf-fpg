# USKids — scripts, procura de torneios, API signupanytime e tcodes — parte 2 de 4

> Parte de [uskids.md](../uskids.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — USKids (Playwright) (continuação)

### ⚠ "Too many requests" apagou o field inteiro (2026-09-12)

O `uskids-field.json` passou de **1,07 MB / 1172 escalões / 2018 inscritos**
para **39 KB e ZERO**, num commit que o workflow deu por bom e fez deploy. Os
87 torneios ficaram lá — só com `escaloes: []` e este erro em **87 de 87**:

```
"erro": "Unexpected token 'T', \"Too many r\"... is not valid JSON"
```

O signupanytime aplicou **rate limit** e responde-lhe com `Too many requests`
em **texto, HTTP 200** — não com 429. Três defeitos em cadeia:

1. **O corpo ia direito ao `JSON.parse`.** O erro de sintaxe lia-se como
   "torneio sem dados", não como "a fonte recusou-nos".
2. **Cada falha produzia uma entrada VAZIA** e a escrita final gravava
   `resultados` **do zero** — sem merge nem guarda. Um run 100% falhado
   apagava tudo. **É este o defeito que custou os dados**, e é independente
   da causa: qualquer falha geral da fonte teria feito o mesmo.
3. **O canário não protege os dados.** Corre DEPOIS do commit (de propósito,
   para o alarme nunca custar dados) e só olha para a varredura: disparou a
   dizer "rede degradada", e o email dizia `All jobs have failed` — mas o que
   se tinha perdido já estava commitado e no ar.

⚠ **A Fase 1 portou-se bem — a correcção lá é preventiva.** O log mostra
`60/60 sem resposta` em três intervalos seguidos, e esse contador só sobe com
o sentinela `ERRO` (o `catch`): na varredura o servidor recusou com **status de
erro**, não com 200+texto, e o disjuntor fez exactamente o que devia. A guarda
`ehRateLimit` no `metaTournament` cobre a *outra* variante (200 + corpo de
texto), que ali seria lida como "tcode não existe" — mas não foi o que se
passou a 12-09; não ler o log ao contrário numa próxima vez.

Corrigido em três camadas, pela ordem em que travam a avaria:

| | O quê |
|---|---|
| `ehRateLimit()` | reconhece o corpo pelo que é, nas duas fases (`esperarGetMeta` e `metaTournament`); na Fase 1 passa a ser falha de rede, nunca "tcode inexistente" |
| `preservarAnterior()` | um torneio que falha devolve o **registo anterior** marcado `stale`/`stale_desde`, em vez de uma entrada vazia. Só fica vazio quem nunca teve dados |
| **Guarda anti-encolhimento** | recusa gravar se perder **>30%** dos inscritos (`PERDA_MAXIMA`), salvo `--force`. **Exit 2**, ficheiro anterior intacto |

⚠ **A guarda compara só os torneios que estão nos DOIS lados** — não o total.
Um torneio que se joga sai do radar e leva os inscritos com ele: a **2026-08-01**
um único evento a sair fez o total cair **39% (1500→916)** num run perfeitamente
bom — nos torneios comuns os inscritos até subiram (913→916). Sobre o total, a
guarda teria recusado esse dia e **congelado o ficheiro em silêncio** (o
workflow fica verde com um `::warning::`), que é a falha que ela existe para
evitar. Medido sobre os 223 commits do ficheiro desde Março: só há **duas**
quedas >15% em seis meses — essa, legítima, e a de 12-09. Na métrica dos
comuns dão **0%** e **100%**.

O `uskids-field.yml` traduz **exit 2 → sucesso com `::warning::`**, e salta o
commit E o canário nesse run (`steps.field.outputs.degradado`): sem dados novos
não há nada para commitar, e o canário mediria uma varredura que o rate limit
já tinha estragado.

### Porquê só agora — e porque volta a acontecer

Medido nos runs e na cache (`varredura` do `uskids-discovery-cache.json`):

| dia | fim da varredura | blocos | sondas | degradados |
|---|---|---|---|---|
| 09-09 | fronteira-esgotada | 25 | 74 | 0 |
| 10-09 | fronteira-esgotada | 26 | 74 | 0 |
| 11-09 | fronteira-esgotada | 26 | 74 | 0 |
| **12-09** | **rede-degradada** | **2** | **0** | **3** |

**Não mudámos nada.** O último tcode vivo é o mesmo nos dois dias (23701), a
Fase 2 tinha os mesmos 87 torneios, e nenhum outro workflow nosso tocava no
signupanytime naquela janela (o `daily-digest` só arrancou às 11:41, depois).
A 11-09 a Fase 1 varreu 26 blocos + 74 sondas — **~6.000 GetMeta** — e passou;
a 12-09 o servidor cortou ao **terceiro intervalo**, ~180. O que mudou foi o
lado deles. De fora não há como saber se apertaram o limite ou se foi um pico
de carga.

⚠ **Mas a exposição é nossa, e é por desenho.** A Passagem B "nunca desiste
definitivamente num buraco" (densa até `últimoVivo+1500` + sondas até +20000) —
a cura da avaria das 7 semanas — custa **~6.000 pedidos por dia para descobrir
tipicamente zero a dois torneios**, e não tem backoff nenhum. Com esse volume
diário contra uma API pública de terceiros, bater num limite era questão de
tempo: o seguro contra "a varredura pára" foi pago em pedidos.

### O volume — resolvido em duas frentes (2026-09-12)

**1. Cadência: a varredura CARA passou a semanal.** Medido o custo real da
Fase 1, por dia:

| Parte | Pedidos | O que faz | Cadência |
|---|---|---|---|
| Passagem A (âncora → topo conhecido) | 1.459 | apanha um torneio criado DENTRO da zona já varrida | **semanal** |
| Densa (até `últimoVivo+1500`) | 1.500 | **é esta que descobre**; a margem é dinâmica, cada achado empurra o fim | **diária** |
| Sondas de salto (até +20.000) | 1.480 | seguro contra um buraco maior que a margem densa | **semanal** |
| | **4.439** | | |

Média semanal: **4.439 → 1.920/dia (−57%)**, sem tocar na rede que descobre.
`DIAS_VARREDURA_PROFUNDA = 7`; `--full-scan` força; a cache guarda
`ultima_varredura_profunda` e a `varredura` do diagnóstico passa a trazer
`profunda: true|false` (num dia leve `sondas: 0` é normal, não avaria).
*(Removidos a 2026-09-14 com a procura só para a frente — `DIAS_VARREDURA_PROFUNDA`,
`--full-scan` e `varrerIntervalo*` já não existem.)*

Verificado com o plano real (`inicio` = 23702, fronteira morta):

| cenário | leve (diária) | profunda (semanal) |
|---|---|---|
| torneios a +300 e +800 | **acha 2** | acha 2 |
| cadeia de 6 (+300 … +5300) | **acha 6** (a margem dinâmica segue-os) | acha 6 |
| buraco de +9.000 | acha 0 | **acha** |

Ou seja: o único caso que a cadência atrasa é o buraco maior que 1.500, e no
máximo 7 dias — muito dentro dos limiares do canário (30d sem descobertas,
21d sem a fronteira avançar).

**2. Parar quando a fonte diz não.** A 12-09 o scraper continuou a martelar
muito depois da primeira recusa: o disjuntor só olhava a intervalos inteiros,
e cada tcode ainda gastava **3 tentativas** (as que existem para rede
instável). Com concorrência 5 isso são 15 pedidos só para um bloco perceber
que está travado, e foram ~540 tcodes até desistir. Agora:

- `metaTournament` devolve `ERRO` **à primeira** num rate limit — uma recusa
  não se repete;
- `varrerIntervalo` verifica `rateLimitHits` entre tcodes e **abandona o
  bloco** (devolve `travado: true`);
- `varrerIntervaloFiavel` **não repete** um intervalo travado;
- a Passagem B pára com `fim: 'rate-limit'`.

Medido contra um servidor local que só responde `Too many requests`: um bloco
de 60 tcodes custa **≤10 pedidos** (só os que já iam em voo), contra 15+ antes
só para o detectar.

⚠ **`fim: 'rate-limit'` avisa mas NÃO falha o canário** — é auto-recuperável
(a densa do dia seguinte apanha o que faltou) e um alarme que toca por algo
que se resolve sozinho deixa de ser lido. Se persistir, os limiares de 21d/30d
disparam por si.

⚠ **E `rede-degradada` é o MESMO caso quando há prova de recusa (2026-09-13).**
A distinção acima estava mal calibrada: uma recusa da fonte chega às duas fases
com caras diferentes — na Fase 2 vem 200 + "Too many requests" (`fim:
rate-limit`), na Fase 1 vem com **status de erro**, que o disjuntor lê,
correctamente, como `rede-degradada`. Medido no run de 13-09: Fase 2 a acusar
rate limit em **87 de 87** torneios E Fase 1 a acabar em `rede-degradada`. Era o
mesmo corte a entrar por duas portas e só uma delas tocava o alarme — ou seja, o
caso auto-recuperável falhava o job **todos os dias**.

O `fetch-uskids-field.js` grava agora `rate_limit_hits` no topo do
`uskids-field.json` (a Fase 2 corre DEPOIS de a cache ser escrita, por isso a
prova do run vive lá e não na cache), e a decisão saiu do bloco `node -e` do
workflow para **`avaliarCanario`** (`lib/uskids-rate-guard.js`, 6 testes) +
`scripts/uskids-canary.js`:

| situação | canário |
|---|---|
| `rede-degradada` **com** recusas no run | ⚠ aviso |
| `rede-degradada` **sem** recusas | ❌ falha (como sempre) |
| `fim: rate-limit` | ⚠ aviso |
| >30d sem descobertas · >21d sem a fronteira avançar | ❌ falha **mesmo com rate limit** |

⚠ A última linha é a que impede isto de virar uma mordaça: calar o ruído diário
só é defensável porque os limiares de dias continuam a disparar se a recusa
persistir. Verificado com os ficheiros reais de 13-09 — com os 87 hits sai exit
0 + aviso, e a MESMA varredura com `rate_limit_hits: 0` continua a sair exit 1.

### Onde vive, e o que está testado

A lógica pura saiu do script para **`scripts/lib/uskids-rate-guard.js`**
(`ehRateLimit` · `erroRateLimit` · `perdaNosComuns` / `deveRecusarEscrita` ·
`avaliarCanario`; o `deveVarrerProfundo` saiu a 2026-09-14),
com **18 testes** em `uskids-rate-guard.test.js` — incluindo os DOIS casos
reais do histórico (01-08 legítimo → grava; 12-09 → recusa).

Mais **5 testes de integração** em `uskids-scan-abort.test.js` que exercitam a
varredura **REAL** (o `fetch-uskids-field.js` passou a exportar quando é
`require`d) contra um HTTP local a recusar — nunca tocam no signupanytime.
Duas env vars, ambas só para testes e nunca definidas em produção:
`USKIDS_API_BASE` aponta a API para o servidor de teste e `USKIDS_DATA_DIR`
manda a cache para um directório temporário.

⚠ Esses testes de integração valem o que custaram: **apanharam um defeito na
primeira versão desta correcção** — o corte no `varrerIntervalo` não servia de
nada enquanto o `metaTournament` continuasse a fazer 3 tentativas por tcode.

### ⚠ A correcção partiu o run seguinte — e os testes não deram por nada (2026-09-13)

O run de 13-09, o primeiro com a correcção acima, morreu ao fim de 4 minutos:

```
↻ Passagem A: t=22243…23701 (zona conhecida, varrida por inteiro) — primeira vez
Erro fatal: ReferenceError: Cannot access 'hojeISO' before initialization
```

Um `const hojeISO` **local**, declarado no FIM da `descobrirTorneios` (o carimbo
do canário), ensombra a função `hojeISO()` do módulo em **toda** a função — e a
Passagem A, que a chama centenas de linhas acima, caía na temporal dead zone. A
variável local passou a chamar-se `hoje`.

⚠ **Nenhum teste chegava a EXECUTAR a `descobrirTorneios`.** Os 17 unitários
cobriam a lib pura e os 3 de integração só a varredura — a função que orquestra
tudo nunca era chamada, por isso um erro que rebenta à primeira linha executada
passava a suite inteira. O teste que faltava é barato **por causa da própria
correcção**: contra a fonte a recusar as duas passagens abortam de imediato, por
isso a orquestração inteira corre em milissegundos e passa exactamente pela
linha que rebentou.

⚠ E esse teste novo apanhou logo um **segundo** defeito, este anterior a tudo
isto: `metaTournament` devolve o sentinela `ERRO` — que é um `Symbol`, logo
**truthy** — e o ciclo dos `FORCAR_INCLUIR` fazia `if (tn) guardar(t, tn)`. Uma
recusa da fonte ali ia direita ao `guardar()` e matava o run num `TypeError`,
antes sequer de a varredura começar. "Não respondeu" ≠ "não existe", e aqui as
duas coisas estavam a ser lidas como a mesma.

✅ **Os dados não sofreram** com nenhuma das duas falhas: o processo morreu antes
de qualquer escrita, e o `uskids-field.json` ficou nos 87 torneios / 1172
escalões / 2018 inscritos do último run bom (11-09). É o efeito lateral bom de
escrever só no fim.

⚠ **É a mesma classe de avaria do FCG** (`discover-fcg-scope.js`, 2026-08-17) e
do `build-course-players.js`: uma fonte que responde **200 com lixo** vale mais
do que um erro franco, porque passa por dados bons. A regra do repo aplica-se a
qualquer scraper novo — **nunca gravar um build muito mais pequeno do que o que
está em disco sem alguém ter dito que sim**.

### Datas de inscrição USKids — reconstruídas pelo `pid` (2026-08-23)

**A API não publica data de inscrição.** `GetPlayerTeeTimes` devolve
nome/país/cidade/tee/status e mais nada, e não existe `op=` de registos
(testados 9 nomes plausíveis — todos HTTP 200 com corpo vazio). Até aqui a UI
mostrava o `firstSeen`, que é só o dia em que o NOSSO scraper viu o jogador —
por isso num torneio acabado de descobrir o campo inteiro aparecia como
"inscrito hoje".

O que dá para usar é o **`pid`** (chave do `flight_players`): um auto-incremento
**global** da tabela de inscrições do signupanytime, que ordena sempre pela
ordem real de inscrição. Verificado duas vezes: 7/7 na ordem certa contra os
nossos `firstSeen` no Belgium Invitational (15 Mai → 5 Ago), e o William Clarke
com pids **consecutivos** (1813945/1813946) em dois torneios diferentes — as
duas inscrições feitas ao mesmo tempo.

`scripts/lib/uskids-reg-dates.js` (15 testes) transforma isso em datas:
- **Âncoras** = jogadores que apareceram DEPOIS de já seguirmos o torneio (aí o
  `firstSeen` é a data real ±1 dia). Acumulam-se entre corridas em
  `public/data/uskids-pid-anchors.json` (636 na primeira passagem).
- Tudo o resto sai por **interpolação linear** entre as âncoras à volta;
  `estimarDia` marca `fora: true` quando extrapola fora do intervalo calibrado.
- Cada jogador ganha `regDia` + `regObs` (true = observado, false = estimado). A
  UI (`TabCampoDetalhe`) prefere `regDia` e prefixa a pill com **`~`** quando é
  estimativa; o tooltip di-lo por extenso.

⚠ **O `firstSeen` do primeiro dia de monitorização NÃO serve de âncora** — essa
gente já lá estava inscrita antes de o torneio entrar no radar. Usá-la
carimbaria centenas de inscrições antigas com o dia em que começámos a olhar,
que é exactamente o erro que esta datação corrige.

⚠ **`KEYWORDS_EXCLUIR_SEMPRE` vence o `INCLUIR_FORTE`.** As variantes
`Parent/Child` herdam o nome do evento principal ("Holiday Classic Parent/Child
2026") e o `INCLUIR_FORTE` ignora o `KEYWORDS_EXCLUIR` — era por isso que cada
uma tinha de ser listada à mão em `FORCAR_EXCLUIR` (4 entradas). A guarda corre
ANTES de tudo e resolve a classe inteira.

### ⚠ O NOME não classifica o torneio — o `type` do GetMeta classifica (2026-08-30)

A decisão de que torneios entram no radar vive agora em
**`scripts/lib/uskids-classify.js`** (`incluirTorneio(t, name, type)`, 11 testes).
Enquanto foi só por palavras-chave sobre o nome, falhava nos dois sentidos —
o nome de um evento USKids é livre. Três **Regionais** com inscrições abertas
nunca chegaram à app (medidos 2026-08-30, todos dentro da zona já varrida):

| t | Torneio | Porque caiu |
|---|---|---|
| 22986 | PGA Golf Club Invitational 2026 | batia no exclude `'golf club'` — que existe para deitar fora os ~1200 eventos do Local Tour, que se chamam pelo nome do campo |
| 23318 | Colonial Williamsburg Classic 2026 | `'classic'` só existia colado a um sítio (`'venice classic'`, `'holiday classic'`) |
| 23420 | Monterey Challenge 2026 | `'challenge'` nem sequer era include |

O `tournament` do `GetMeta` já traz a taxonomia oficial — `tour`
("Domestic Championships Tour") e `type` (inteiro). Medido sobre os 1320
torneios vivos em t=22240…23640:

| type | tour | n | exemplo |
|---|---|---|---|
| **1** | Domestic Championships Tour | 5 | Seaview Open 2026 ← **Regional** |
| 2 | Teen Series Tour | 30 | Teen Series at Longleaf (NC) |
| 5 | `{cidade} Tour` | ~1150 | The Legends Golf Club ← **Local Tour** |
| 6 | `{cidade} Tour` (Tour Championship) | ~190 | Longleaf … (Tour Championship) |
| **7** | State Invitationals Tour | 8 | 2026 Kansas State Invitational |
| **8** | International Championships Tour | 14 | Venice Open 2026 |
| 9 | Team Golf Tour | 23 | Concord Local Parent/Child 2026 |
| 12 | Girls Invitationals Tour | 2 | 2026 Girls Invitational - Longleaf (NC) |
| 13 | International Teen Series Tour | 3 | International Teen Series at Al Hamra |

`TIPOS_INCLUIR = {1, 7, 8}` entram **sempre**, seja qual for o nome. ⛔ *Alargado
a 2026-09-14 aos tipos 2, 3, 4, 6 e 13 — ver "Procura só para a frente".*

⛔ *Substituído a 2026-09-14: entram TODOS os Tour Championships, EUA incluídos
(escondidos por defeito na página) — ver "Procura só para a frente".*
**`TIPOS_INCLUIR_SE_INTL = {6}` — Tour Championship, só fora dos EUA.** O
type 6 é a final de época de cada Local Tour de cidade (irmão do type 5, que
fica de fora): 184, das quais 133 por jogar. Todas no radar levariam a Fase 2
do monitor diário de 33 para ~166 torneios — 5× o trabalho — e a esmagadora
maioria é americana, onde não nos cruzamos com ninguém. Entram as **54 de fora
dos EUA**: Azata/Andaluzia, Venice, Milão, Turim, Toscana, Munique, Hamburgo,
Nuremberga, Lyon, Londres, Panamá, América Latina, Ásia, África.

⚠ **O sinal é o código de país ENTRE PARÊNTESES** no `tour` ("Lima (PE) Tour",
"Andalusia (ES) Tour"). Os tours americanos com sigla de estado usam
**vírgula** e nunca parênteses ("Charleston, SC Tour", "Central Valley, CA
Tour") — verificado nos 158 tours distintos do corpus: 14 com vírgula, zero
falsos positivos. E os únicos "(CA)" são Niagara e Vancouver, que são o
**Canadá**, não a Califórnia: entram de propósito. Efeito medido: **+64 no
corpus (54 futuros), 0 americanos**. As
palavras-chave ficam como camada **aditiva** — é só isso que continua a trazer
as etapas de Local Tour que seguimos de propósito (Azata/Andaluzia, Panamá,
Al Hamra, OPEN.9 Eichenried, Circolo Golf Venezia) sem abrir a porta às outras
~1200. `KEYWORDS_EXCLUIR_SEMPRE` (Parent/Child) corre antes do tipo e
`FORCAR_EXCLUIR` vence tudo. Diferença medida sobre os 1320: **+3, −0**.

⚠ **O `type` tem de ser guardado na cache.** O `descobrirTorneios` re-filtra as
entradas de `uskids-discovery-cache.json` à entrada; sem `tour`/`type`
persistidos, a re-entrada voltava a decidir só pelo nome e os Regionais caíam
outra vez na corrida seguinte. Entradas antigas sem `type` continuam a ser
lidas pelo nome (retrocompatível). O `uskids-field.json` também passa a
carregar `tour`/`type` por torneio.

**fetch-uskids-discovery.js** (legado — ainda com `T_MAX = 23000` e `MISS_LIMIT = 100`; a descoberta em uso é a do `fetch-uskids-field.js` com `scripts/lib/uskids-classify.js`, onde `FORCAR_INCLUIR = {21080, 21133, 21667}` e o 21573 está no `FORCAR_EXCLUIR`) — Varre IDs no signupanytime, filtra torneios internacionais por keywords. Forçar inclusão: `FORCAR_INCLUIR = new Set([21080, 21573, 21199, 21200, 21133, 21667])` (21667 = World Teen Championship 2026).

