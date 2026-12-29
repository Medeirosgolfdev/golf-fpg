# Ranking PJA (página standalone e regras)

> Detalhe tirado do CLAUDE.md a 2026-09-15 (o CLAUDE.md fica só com o essencial e
> aponta para aqui). Datas entre parênteses = quando a regra ou a medição foi feita.

## Ranking PJA — página standalone + fonte única de regras (2026-08-12)

**`ranking-pja.vercel.app` NÃO é a app principal** — é uma página standalone
(`ranking-pja/index.html`, HTML único com motor inline) num 2º projecto Vercel
(`ranking-pja`, root directory = `ranking-pja/`) do MESMO repo. Ambos os
projectos fazem deploy a cada push no `main`. A página busca os dados via
rewrite `/data/* → golf-fpg.vercel.app/data/*` (ver `ranking-pja/vercel.json`).

**As REGRAS do ranking (elegibilidade, classificação DT/Aquapor/GG, GF,
multiplicadores, pontos) vivem numa fonte ÚNICA: `ranking-pja/pja-rules.mjs`**
(ESM puro sem dependências, tipos em `pja-rules.d.mts`), consumida por:
- `src/pages/FPGPage.tsx` — `isPJACore()` no filtro do `pjaRankingList` (o
  wrapper local só acrescenta `_manual`/`_origin === "PJA"` e a exclusão SSerra);
- `src/data/ranking/fpgRanking.ts` — `classifyPJAEvent`/`isGFTournament`/
  `getTournMultiplier`/`pjaPts` (as contas dos três rankings da /FPG, com
  testes; a `PJARankingView` só desenha — Tabela e Ranking, 23/10/2026);
- `src/pages/fpg/constants.ts` — `TOURN_PILLS` deriva de `PJA_TCODES`;
- `ranking-pja/index.html` — importa via `<script type="module">` (same-origin,
  a pasta é o root do projecto).

⚠ **Alterar regras do ranking SEMPRE em `pja-rules.mjs`** — nunca duplicar nos
consumidores (aconteceu 2026-08-12: o Amendoeira World Kids foi adicionado só
à FPGPage e a standalone ficou sem ele). Testes: `src/data/__tests__/pjaRules.test.ts`.
**Época de 2026 ENCERRADA** (29/12/2026, ela: «podes fechar o ranking de 2026; acabou com a prova do
dunas»): `PJA_EPOCAS_FECHADAS` no `pja-rules.mjs` — nada depois de 29/11/2026 conta, os jogadores são os
da lista `pja-members.json["2026"]` (sem olhar à etiqueta PJA) e as duas páginas dizem «Classificação
final». Abrir 2027 = lista de membros de 2027 + o ano no `ranking-pja/index.html`.

⚠ **`PJA_TCODES` é match por tcode SEM ccode** — não adicionar tcodes que a FPG
reutilize (ex: 10604-10606 = Amendoeira 2026 E Clube de Belas 2025 → o
Amendoeira entra por NOME em `isPJACore`, não por tcode).
O que fica FORA da fonte única: `shortTournName` (apresentação, cada superfície
tem a sua) e o motor de agregação/UI de cada lado.

### ⚠ O `pja-rules.mjs` é servido EM CRU ao browser (2026-08-31)

A standalone importa-o com `<script type="module">` **same-origin** — a pasta
`ranking-pja/` é o root do projecto Vercel — por isso o ficheiro é
descarregável tal e qual em `ranking-pja.vercel.app/pja-rules.mjs`,
**comentários incluídos**. Não é bundled nem minificado (ao contrário da app
principal, onde o Vite os deita fora).

Logo: **nada de notas internas nesse ficheiro** — processo interno, decisões
por confirmar, nomes de pessoas, raciocínio que fora de contexto se lê mal.
O que for preciso guardar vai para aqui (o CLAUDE.md nunca é servido).
Comentários curtos e neutros que expliquem o código chegam.

⚠ As restantes secções do ficheiro ainda têm comentários desse género
(o motivo do ×1.75 do Royal Óbidos, as notas do Amendoeira/Clube de Belas,
o "legacy confirmado contra o Excel oficial" de 2025). Ficaram como estavam —
limpar quando houver decisão sobre cada um.

### Notas públicas do ranking — `PJA_NOTAS` (2026-08-31)

O que o público lê sobre elegibilidade vive em `PJA_NOTAS` + `notasPJA(ano,
hoje)` no `pja-rules.mjs`, e é renderizado por AMBAS as superfícies
(`RankingNotas` na `PJARankingView` — só no Ranking PJA, não no Sub-12 nem nas
Classificações —, `renderNotas()` na standalone). O texto
está na fonte única pela mesma razão que as regras: senão as duas páginas
acabam a dizer coisas diferentes.

- `tipo: "fora"` — prova do calendário que não conta (fica indefinidamente).
  Desde 2026-11-13 aparece como **uma linha discreta** («Não conta para o
  ranking: <titulo> — <texto>»): na standalone dentro da caixa das regras
  (`#fora`), na app como linha `muted` por cima das caixas — nunca como aviso
  laranja (ela: «não precisa ter tanto destaque»). O `titulo` é só o nome da
  prova e as datas.
  ⚠ Só entram aqui as exclusões que alguém de fora **iria estranhar** (uma
  prova do calendário sem coluna no ranking). O Sub-10 do Miramar não tem nota
  pública de propósito: não há Sub-10 no circuito, ninguém dá pela falta, e a
  nota só levantava uma pergunta que não existia.
- `tipo: "info"` + `ate: "YYYY-MM-DD"` — nota de agenda, desaparece sozinha
  depois dessa data (senão o site fica a anunciar provas já jogadas).
- O bloco é desenhado ANTES do fetch dos dados — aparece mesmo que o
  carregamento falhe.

### ⚠ TOP-14 voltas: mostrar QUAIS caíram (2026-08-31)

O total é a soma das **14 MELHORES voltas** do ano — caem as piores. ⚠ São
**voltas, não provas**: uma prova de 3 rondas gasta 3 lugares, por isso o tecto
aperta muito antes das "14 provas" (medido a 31-08: João Rocha 13 voltas em 6
provas, Nuno Palmares 12 — o Torre e a Grande Final passam-nos os dois).

Os dois motores já ordenavam por pontos e cortavam no 14 — o que faltava era
**dizê-lo na tabela**. A `PJARankingView` chegava a calcular `inTop14` por
volta e nunca o usava no render; a standalone nem isso. Resultado: a partir da
15ª volta a linha deixava de somar para o total e não havia como perceber
porquê ("as contas não batem").

Agora, nas duas superfícies:
- volta fora do top-14 → **esbatida** (`opacity .35`) + tooltip "Fora das 14
  melhores voltas — não soma";
- colunas **Vlt** e **Total** mostram DOIS números quando o tecto morde: o que
  conta em tamanho normal e, a seguir, o que se jogou em pequeno e esbatido —
  `14/18` e `276/309`. Quem não passou as 14 mantém um número só.
  ⚠ **Na mesma linha, nunca empilhados** (`display:block`): empilhar punha a
  linha da tabela a **38-46px contra os 26px** das outras e dava muito nas
  vistas. Inline a altura fica igual à das restantes (medido: excesso 0);
- a linha de regras explica-o em texto.

**⚠ A Grande Final SOMA por cima das 14 (2026-11-13).** As voltas da Grande
Final (×1,5: par = 37,5, ±1,5 por pancada) NÃO entram no top-14 nem
substituem as piores: o total é a soma das 14 melhores voltas da época MAIS os
pontos das voltas da Final (Mariana: «os pontos da final SOMAM aos
existentes»; em 2025 já era assim, `gfTotal`). Nos dois motores: `fpgRanking.ts`
(ramo 2026+, `isGF` fora do `sorted`, teste em `fpgRanking.test.ts`) e o
`ranking-pja/index.html` (`gf` em cada volta). Houve umas horas, no mesmo dia,
com «as 2 piores que contam» a vermelho — saiu, porque com esta regra a pior
volta não importa. Regulamento 2.8: quem não tem 14 voltas não pode jogar a
Grande Final.

⚠ Não confundir com o `excluded` (GG Main R1, Aquapor de quem joga Drive Tour),
que continua **riscado** — são coisas diferentes: uma regra tirou-a vs. jogou-se
e vale, mas há 14 melhores.

⚠ O "total de todas" soma só as voltas ELEGÍVEIS (as `excluded` ficam fora dos
dois números, como já ficavam da contagem de voltas) — senão os dois totais
falavam de universos diferentes.

Validado num browser com dados reais + um torneio fabricado a forçar 18 voltas:
`14/18` e `276/309`, com 276 + (12+9+7+5) = 309 a fechar, e as 4 esbatidas a
serem exactamente as 4 piores.

### Provas do calendário 2026 que NÃO contam — e porquê

| Prova | ccode/tcode | Porque fica fora |
|---|---|---|
| Camp. Juvenil — Taça Visconde Pereira Machado (6-7 Jul, Estoril) | 004/10580 (Esc. A) + 004/10581 (Esc. B) | Os tees de partida não foram os estabelecidos para as restantes provas do circuito (jogou-se das **brancas**) — resultados não comparáveis. **Exclusão deliberada — não re-adicionar.** ⚠ A nota pública fica-se pelo facto, em registo formal: não entra em cores de marcas nem na mecânica dos pontos. |
| Final Drive Tour (7-8 Nov, Oeiras) — não está no calendário PJA, mas entrava sozinha pelo nome «Drive Tour» | 000/10947 (e as «Grande Final Drive Tour CN Jovens…» das inscrições) | Regulamento 2026, ponto 2.2: do Drive Tour só contam os «torneios de 1 dia, organizados por regiões». A Final é nacional, de 2 dias e só para apurados. Decisão da Mariana a 13/11/2026 («Sim, tirar»). Regra: `isDriveTourFinal` (Drive Tour + «final» no nome). **Sem nota pública** (não é prova do calendário). |
| Miramar Open — Sub-10 (19-21 Ago) | 003/10653 | Não há Sub-10 inscritos no PJA 2026 → nunca creditaria ninguém, só acrescentava uma coluna vazia. Do Miramar conta só o U25 (003/10652). Basta apagar a linha do `Sub 10` no `isPJACore` se um dia houver um. **Sem nota pública** (ver acima). |

⚠ Se alguma delas vier a entrar, entra **por NOME** em `isPJACore` — nunca por
`PJA_TCODES`. A FPG reutiliza os quatro números noutros clubes e anos: 10580 em
007/022/068, 10581 em 022, 10652 em 009/022, 10653 em 009/022. Pô-los na
whitelist por tcode arrastaria torneios que não têm nada a ver (mesma armadilha
do Amendoeira ↔ Clube de Belas).

## Separador «⛳ Provas Federação» (30/11/2026)

Pedido da Mariana: «uma coisa para os jovens analisarem os campos das provas…
distâncias», «lê os regulamentos… link para cada página da federação», «como se
fosse uma análise de cada prova… com preço, distância por escalão» e «avança com
os extras». A página tem duas vistas no topo — «🏆 Ranking 2026» e «⛳ Provas
Federação» (o nome que ela escolheu; `#provas` no endereço; `#provas=<id>` abre uma
prova). Só os escalões masculinos (ela: «ignora os escalões femininos»). O calendário é uma
lista de cartões, um por prova (data · nome · circuito · 2R/3R · campo · preço), com os
escalões EM LINHAS à direita: a pílula roxa da app (`p-sub12`…`p-sub18`, tamanho normal),
a pílula da marca com a cor real e os metros, e por baixo, pequeno, de onde vêm as marcas
(«Marcas do regulamento 2027», «… 2026», «… da edição de 2026», «… da ficha da prova»,
«Marcas por confirmar»). Sem marcas conhecidas, «Marcas do campo»: uma por linha e só
Vermelhas, Amarelas e Brancas (as prováveis para jovens; ela: «exclui tees pouco
prováveis»), da mais curta para a mais comprida — `marcasProvaveis`, também na tabela da análise. Ela experimentou uma tabela (um escalão por coluna) e preferiu os cartões:
o que queria era a letra e as pílulas da app. Negrito só no nome da prova, no DOM e nas
pílulas («muita coisa em bold não chama a atenção para nada»). Letra DM Sans na página
toda (a da app, importada pelo estilo gerado). Escolha múltipla de escalões e de circuitos
(`FilterPillRow`: «Todos» + pills). Pílulas de voltas (2R/3R) e de buracos (18) da
app. Prova de UMA volta ao DOMINGO com o dia destacado a verde (ela: perfeita para ir
sem faltar às aulas — no site público o texto é neutro, «uma volta ao domingo»).

**Fluxo dos dados** (a página só mostra; nada se calcula duas vezes):

| Peça | O que faz |
|---|---|
| `scripts/pja-provas-2027.config.cjs` | As provas (Drive Tour publicado, Circuito Portugal Golf, Ranking Nacional, Nacionais de jovens, GJG e Portugal Junior Tour) e o que os regulamentos dizem: link FPG, regulamento, quem pode jogar, formato, preço, inscrição, regras e **marcas por escalão** (`sub12m`…`sub18f`). Onde o regulamento de 2027 não saiu, o texto diz de que ano é. |
| `scripts/build-pja-provas.js` | Junta os campos (`master-courses.json`, marcas físicas com metros/par/SI e CR/Slope por sexo), as provas já jogadas (drive-data, pull-torneios, jovens: cada volta com cartão completo cai na marca cujos metros batem buraco a buraco, ±5 m) → dificuldade real por buraco e resultados de referência; as marcas de homens e senhoras na edição anterior (sexo pelo `federados-lite.json`); os jogadores do PJA no campo (`course-players.json` × `pja-members.json`); e as fichas GJG (`docs/torneios-intl-2027/fichas.json`). Corre no `predev`/`prebuild` (depois do `build-federados-lite.js`). |
| `public/data/pja-provas-2027.json` | O resultado (~600 KB, gerado, fora do git). A página lê-o por `/data/` (rewrite para a app); a /provas da app também. Gera-se também no `pretest` (09/12/2026): os testes da /provas lêem-no e a CI corre os testes antes do build. |
| `ranking-pja/provas.mjs` | A vista: lista por mês, análise de cada prova, buraco a buraco com a calculadora (drive e 2.ª pancada → o que falta ao green), resultados de referência, jogadores do PJA, «Comparar campos». Servido em cru: **sem notas internas**. |
| `scripts/build-pja-provas.test.js` | Contas do construtor e da página, e **as datas de cada prova iguais às do `src/data/calendarEvents.ts`** (mudar uma data no calendário obriga a mudá-la aqui). |
| `scripts/build-pja-estilo.js` | O **aspecto da app** no separador (ela: «quero o aspecto mais aproximado à nossa página»): copia, a cada build, as variáveis do `src/tokens.css` e as regras do `src/App.css` das peças usadas (`PECAS`: pílulas, filtros, `segmented-toggle`, `.dtable`, `.sc-table-modern`, KPIs, títulos, avisos), todas presas ao `#vista-provas` → `public/data/pja-estilo.css` (gerado, fora do git; a página liga-o por `/data/`). Peça nova no separador = acrescentar a classe a `PECAS`. |
| Resultados no cartão da prova | Prova com `aoVivo: ["<ccode>-<tcode>", …]` na config (as chaves do `public/data/resultados-ao-vivo.json`, o mesmo ficheiro da app) → a página lê esse ficheiro e mostra, no cartão fechado, o estado («🔴 Ao vivo · N.ª volta», «Depois da N.ª volta», «🏆 Resultados finais») e quem vai à frente em cada classificação, e, aberta, uma tabela por lista e escalão (lugar dentro do grupo com empates, pancadas por volta, total, ±par; portugueses destacados; links para a fonte e para os cartões na app) — `resultadosDaProva` em `provas.mjs`. Pedido dela, 07/12/2026: «à medida que forem acontecendo, podes colocar os resultados lá». Prova nova com live: acrescentar a chave ao `aoVivo` quando se publica a 1.ª leitura. Ligados: Morgado PJT (966-96601/02) e Castro Marim U14 (000-90872/73, circuito «Internacionais da FPG», `intl`; `calIni` = início no calendário da app quando este conta o dia de treino). |
| Filtro «🗓️ Ocultar as já decorridas» | Ligado por omissão (ela, 07/12/2026): esconde as provas cujo último dia é antes de hoje (`jaDecorreu`), em todas as vistas; desligado vai no endereço (`passadas=1`). A prova aberta por um link fica sempre à vista. |
| `scripts/serve-ranking-pja.js` | Ver a página em local como na Vercel (`node scripts/serve-ranking-pja.js` → http://localhost:5321/#provas). O Vite não serve bem esta página (os módulos inline ficam presos). |

**Regras:**
- Marca que o regulamento manda e o campo não tem (ex.: Azuis no Miramar, Brancas no
  Penina Resort Course) → «o campo não tem esta marca», nunca outra marca no lugar.
- Ranking Nacional sem regulamento: marcas «como na edição anterior» (homens → rapazes,
  senhoras → raparigas), lidas nos cartões, e dito assim na página.
- Circuito Portugal Golf 2027: ⛔ nunca as marcas de outro circuito (pus as do Drive Tour e ela
  perguntou «onde é que tiraste a info que vai ser das vermelhas e das amarelas» — tirado).
  De 07 a 10/12/2026 mostraram-se as que os rapazes jogaram no próprio circuito em 2026 (AQUAPOR,
  Brancas em todos os escalões, lidas nos cartões). **Desde 10/12/2026** (ela: «está visto que os
  tees para os sub14 são outros, de acordo com os termos da competição») mandam os Termos do 1.º
  torneio (07/12/2026), que dão METROS: no Morgado, Sub 14 rapazes 5760 m = Amarelas, raparigas
  4850 m ≈ Vermelhas; Sub 16/18/+18 rapazes 6400 m ≈ Brancas, raparigas 5500 m ≈ Azuis (a cor é a
  marca do campo com esses metros). Nos torneios sem Termos, as mesmas cores na config do
  circuito, ditas «Prováveis (como no 1.º torneio de 2027)»; quando saírem os Termos de cada um,
  `marcas` na prova com os metros deles. O `observadoCircuito` saiu do gerador.
- Provas sem página na FPG (as do Calendário Geral de 09/12/2026: Drive Tour 1.º Sul, 1.º Norte,
  4.º Sul, 4.º Norte, 5.º Norte e Final): o link é o PDF do calendário (`CAL_0912`), com aviso; campo
  «TBC» → `local` «(a confirmar)» e, se o sítio tiver vários campos (Vilamoura), `campo: null`.
  Quando a FPG criar a página, trocar o link.
- **Drive Challenge — 9 buracos, marcas e metros dos cartões** (07/12/2026, ela: «porquê é que
  não está a dizer as distâncias… porquê é que não colocaste nos drives todos?»). Cada prova da
  config tem `dcCampo` (regex do `campo` dos torneios em `drive-data-*.json`; `campo` quando o
  nome não chega ao `master-courses.json`). `edicaoDriveChallenge` escolhe a edição anterior no
  mesmo campo e região (a mesma ordem — 1.º, 2.º…, final — nos últimos 2 anos, senão a mais
  recente); `marcasDaEdicaoDC` dá a marca mais jogada por escalão; `noveDoCartao` descobre se se
  jogou o 1–9 ou o 10–18 pelos metros do cartão (`noves` na config fixa-o, ex. Montado). Cartão
  que não bate com o campo da lista → metros do cartão (`cartao: true`, «metros do cartão da
  prova»). Sem edição anterior: marcas do regulamento e os metros das duas metades («a / b»).
  Preço = `precoPorBuracos[9]` (13 €). SD com o CR/Slope de 9 buracos (`r9`). Na página, a
  pílula «9» ao lado dos metros e a nota da metade jogada. Sem fonte (07/12/2026): 6.º Norte
  (City Golfe — campo por confirmar) e a Final Nacional (local por anunciar).
- **Pílula WAGR** (07/12/2026, ela, com o quadro do regulamento do Ranking Nacional 2027 —
  «*Torneio Elegível para o WAGR»: «todos os que disser que contam para o wagr faz esse pill»):
  `pillWAGR` é CHEIA, âmbar (`.pv-wagr` no `index.html`, «🌍 WAGR»; ela: «tens que por a pill colorida
  para ter muito destaque» — a `p-rank`, clara, não se via). «WAGR» (+ escalão, ex. «Sub 18», «15–23») quando
  uma fonte de 2027 o diz — `wagr` + `wagrFonte` na prova ou no circuito (GJG e PJT: todas, 15–23;
  RN: só Lisbon Cup, Yeatman e Mendes D'Almeida, com asterisco); «WAGR 2026» (`wagr2026`) quando
  só a lista de torneios do WAGR (`wagr/wagr-events-list.json`) mostra que contou em 2026
  (Absoluto, Clubes Solverde, Taça FPG, Nacional de Jovens, Miramar Junior Open). A análise diz a fonte.
  Filtro «🌍 Só as que contam para o WAGR (N)» (ela: «podes por um filtro para escolher apenas os que
  são wagr»): `contaWAGR` (as duas), junta-se aos outros filtros e vai no endereço (`wagr=1`).
- **Ranking Nacional noutro campo**: sem edição no mesmo campo, `anterior` (regex do nome) vai à
  última edição noutro campo, e a página diz «Como na edição de {ano}, jogada noutro campo».
- **Portugal Junior Tour**: o Morgado de Dez. 2026 tem as marcas lidas no draw da 1.ª volta do
  GolfBox (`MARCAS_MORGADO_PJT`); o Classic II e III (o mesmo campo e circuito) usam-nas, ditas
  assim. Palmares, Millennium, Laguna, Pinhal, Álamos II e Óbidos: sem fonte, ficam por confirmar.
- Cada prova diz de onde vêm as marcas (`marcasFonte` longo na análise, `marcasFonteCurta` na lista).
- **Torneios do PJA** (ela: «acrescenta o Miramar Junior Open e os outros torneios que fizeram parte
  do PJA este ano» e «quero uma entrada para cada um destes torneios»): o construtor lê as regras do
  ranking (`pja-rules.mjs`, `isPJACore`/`classifyPJAEvent`) e junta os torneios de 2026 que contaram
  (fora Drive Tour e AQUAPOR) pelo nome curto (`nomeProvaPJA`: o Greatgolf principal/U14/U12 é um
  só, o World Kids idem). Cada um é uma entrada SEM DATAS («2027 · por anunciar»), no campo onde se
  jogou em 2026, com a marca que os rapazes de cada escalão lá jogaram (`marcasPorEscalao`: marca da
  volta casada pelos metros, escalão pelo ano de nascimento do federado — `escalaoNoAno`) e o link
  para a classificação de 2026 na FPG. O Miramar Junior Open tem data (25–27/08/2027, calendário
  FPG) e as marcas por escalão da edição de 2026 (`anteriorEscalao`).
- **«📊 Frequência do campo»** (3.ª vista, ao lado de «Calendário e análise» e «Comparar campos»;
  ela: «diz em cada um dos campos quantos torneios há nestes torneios que estamos a monitorizar»):
  por campo, o número de provas da lista (respeita o filtro de provas; as sem data contam), os
  circuitos com a contagem, a próxima data e as provas — cada uma abre no calendário.
- **Endereços para partilhar** (ela: «não vejo o url mudar quando clico nas coisas e deveria mudar»):
  cada desenho escreve o estado no endereço com `replaceState` — `#provas?vista=frequencia&esc=sub12,sub14&circ=dt&prova=<id>&aba=refs&marca=Amarelas`
  (`escreverEndereco`/`lerEndereco` no `provas.mjs`, com teste; `#provas=<id>` antigo continua a abrir a prova) e
  `#ranking?esc=Sub-14&detalhe=1` no ranking. Um link colado ou o «voltar» repõem o ecrã (`hashchange`).
  Botões «🔗 Copiar link» (ao lado das vistas) e «Copiar o link desta prova» (na análise).
- **Verificação de 30/11/2026** (antes de publicar, pedido dela: «confirma todas as informações»):
  metros e CR/Slope dos 32 campos conferidos com os cartões oficiais da FPG (`check-fpg-course-ratings.js`: nenhuma
  diferença nos nossos); 80 links abertos (6 info sheets GJG tinham mudado — corrigidos no `fichas.json`); cada texto
  dos regulamentos revisto por um agente contra os PDFs e as datas/taxas das provas contra as páginas oficiais (FPG,
  GJG, PJT) por outro. Corrigido: preço do Nacional de Jovens («Gratuito», os 10 € são a multa), taxas GJG (Praia
  d'El Rey/West Cliffs 392 € só o torneio, OoM 266 €, Algarve 362–399 €), PJT 275 € e termos/fechos por prova, GJG
  OoM a 17/02 (16 é o treino; também no calendário da app), textos «Em 2026» e nota «Termos de 2026», Ranking Nacional
  sem voltas inventadas (só os dias) e com aviso das datas que diferem entre o calendário geral e a página da prova.
- Os links da classificação da FPG (`linkpage.aspx`) dão HTTP 500 a um `fetch` sem sessão mas
  abrem no browser (entram pelo portão) — não são links partidos.
- GJG: os números da prova vêm da ficha (metros, CR/Slope); os buracos, do cartão do campo;
  se o total do cartão for diferente, a página diz-o (`metrosCampo`).
- Dificuldade e «onde atacar/defender» só com pelo menos 5 voltas oficiais nessa marca.
- **SD do par** (30/11/2026, pedido dela): em cada marca, o SD de quem faz o par = `calcSD(par, CR, Slope)` do whsCalc (`sdDoPar` no gerador), sempre com o rating de HOMENS (`sexos.M.sdPar` nos campos; nas marcas, só as chaves «m»). Sem rating de homens fica em branco — nunca o de senhoras.
- Provas novas (Drive Tour Sul 1 e 4, Norte 1 e 4, Madeira, Terceira, Final; regulamentos de
  2027) entram na config — e no calendário da app, com a mesma data.

## Separador «🇪🇺 Probabilidade de pontuar no EGR» (07/12/2026)

Nome escolhido por ela a 07/12/2026 (era «Fáceis de pontuar no European»: «não é o mais indicado»).

Pedido dela, 07/12/2026: «um separador chamado provas "faceis de pontuar para o european"… para
cada escalao (u14, u16 e u18 e u21)». Endereço `#egr?esc=U16&niv=9&hcp=6.4&acima=1&so=1`. Por omissão mostra só as provas do escalão escolhido; «Incluir provas dos escalões acima» junta as dos mais velhos (ela, 07/12: «no U14 estás a mostrar provas U18»).
**Público e genérico**: o jogador escolhe escalão, nível (pancadas por volta acima do CR) e handicap;
nunca se nomeia ninguém.

| Ficheiro | O quê |
|---|---|
| `scripts/pja-egr.config.cjs` | Os circuitos (regex do nome da prova no EGR, escalão, `mesma` = o mesmo torneio noutro quadro) e quem pode entrar (`ELEGIBILIDADE`: `sim`/`condicao`+`hcp`/`nao`/`selecao`/`confirmar`/`varia`, `choca` = provas nos mesmos dias em 2027, texto público). Níveis, escalões (U15 do EGR junta-se ao U14; contam 8 no U14, 9 nos outros) e anos (2025–2026). |
| `scripts/build-pja-egr.js` | Junta `egr/egr-events-index.json`, `egr/events/` e `egr/events-u21/` (resultados) e `egr-ranking.json` (pontos dos rapazes por escalão) → `public/data/pja-egr-provas.json` (gerado, fora do git; `predev`/`prebuild`). Estimativa: média sobre o CR de cada jogador; lugar e pontos = mediana dos 3 mais próximos; pior do que todos por mais de 0.5 → pontos do último que acabou. Provas de raparigas saem pelo nome (`FEM`). |
| `ranking-pja/egr.mjs` | A vista: regras, KPIs, «as N provas que mais pontos dariam» (sem repetir a mesma prova noutro quadro nem as que chocam), tabela de circuitos ordenável com as edições e link para o EGR. |
| `scripts/build-pja-egr.test.js` | Estimativa, escalões, coerência da config (`mesma`/`choca` apontam para chaves que existem, regex válidas), `podeEntrar`, `melhores`, endereço. |

- Os dados dos resultados U21 (`public/data/egr/events-u21/`) foram lidos a 07/12/2026 com o parser do
  `scrape-egr`; acrescentar provas = acrescentar ficheiros (dados EGR são aditivos).
- Elegibilidade nova ou confirmada → só no `pja-egr.config.cjs` (texto formal, só o facto).
- **Preço** (`preco` na `ELEGIBILIDADE`, texto com moeda e ano quando não é de 2027): aparece por baixo da pílula da entrada e no detalhe do circuito. Pedido dela, 07/12/2026.
- **Sem scroll horizontal** (ela, 07/12/2026): tabelas a 100%, texto parte nas células, colunas secundárias escondidas em ecrãs estreitos (`eg-tab-m`/`eg-tab-c`/`eg-tab-e` no `index.html`). No telemóvel as duas tabelas grandes têm `table-layout:fixed` com larguras por coluna (um nome sem espaços, ex. «#weareglobaljuniorgolf», alargava a tabela). O total das melhores provas fica num parágrafo por baixo da tabela (`eg-total`): uma célula com `colspan` empurrava os pontos para fora quando as colunas se escondem.
- **Global Junior Golf de todas as idades** (ela, 07/12/2026: «o Global junior tour tem torneios sem ser em portugal, podes por os outros deles… depois pões um filtro PT»): no EGR são o escalão **U23** (abertas até aos 23 anos; todas as U23 de 2025–2026 são da GJG). 138 provas lidas a 07/12/2026 para `egr/events-u21/` (o `copiar` põe lá tudo o que tem `ageNum` > 18). Escalão `U23` no `ESCALOES` com `todas: true` (não é botão: `ESCS` da página não o tem) e circuito `gjg_tour`. Na página entram em qualquer escalão com «Incluir Global Junior Golf (todas as idades)» (ligado por omissão; `gjg=0` desliga; `escaloesVistos`), e na tabela o escalão diz «Todas».
- **Filtro 🇵🇹 «Só provas em Portugal»** (`pt=1`; `passaPT` = país da edição `PRT`): aplica-se às melhores provas, aos circuitos e às edições. As melhores provas são da época mais recente que tenha alguma que dê pontos (`melhores(...).ano`): em 2026 o EGR só tem duas em Portugal (GJG Edge Mason, Jan; Faldo Madeira, U21), por isso com o filtro aparecem as de 2025, com nota. O Portuguese International U14 de 3–5/12/2026 ainda não estava no EGR a 07/12.
