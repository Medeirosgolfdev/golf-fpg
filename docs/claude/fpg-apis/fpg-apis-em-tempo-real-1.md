# FPG — sites, endpoints, gémeos, proxy e história da descoberta — parte 2 de 3

> Parte de [fpg-apis.md](../fpg-apis.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## FPG — APIs em tempo real (descobertas 2026-04-14)

Documentação completa em `docs/api-fpg-endpoints.md`. Resumo crítico:

### ⚡ DUPLO BREAKTHROUGH (2026-04-14, tarde) — automação server-side TOTAL

Depois de dezenas de tentativas falhadas em sessões anteriores, descobriu-se
num único dia a solução para **ambos os backends da FPG**: `my.fpg.pt`
(autenticado) e `scoring.datagolf.pt` (público mas com proteção). Os dois
funcionam agora em Node puro com `fetch`, sem Playwright, sem
`golf-portugal.pt`, sem browser automation.

**Impacto:** toda a pipeline FPG (federados, WHS, scorecards, torneios, drive,
aquapor) pode correr em GitHub Actions ou Node.js local. Playwright deixa de
ser necessário para estes domínios.

---

#### Backend 1: `my.fpg.pt` (autenticado — WHS, scorecards, federados)

**Cookie em falta:** `.AspNet.ApplicationCookie` (ASP.NET Identity auth token).

**Por que nunca o tínhamos visto antes:** o servidor FPG não seta `SameSite`
nos cookies. O Chrome moderno aplica `SameSite=Lax` por default →
**rejeita o cookie silenciosamente antes de o persistir** → nenhuma ferramenta
(DevTools UI, `document.cookie`, `cookieStore`, Playwright `context.cookies()`)
o mostra, porque nunca chegou a existir na sessão do browser.

A conclusão histórica "há um cookie httpOnly invisível" estava errada. **O
cookie não era invisível — era ausente**, bloqueado na fase de setting pelo
próprio browser.

**Solução:** instalar **Chrome 90** (última versão com flags SameSite
toggleáveis em `chrome://flags`), desactivar:
- `SameSite by default cookies` → **Disabled**
- `Cookies without SameSite must be secure` → **Disabled**
- `Schemeful Same-Site` → **Disabled** (opcional)

Depois fazer login em `area.my.fpg.pt/login/` → navegar para
`my.fpg.pt/Home/PlayerWHS.aspx?no=52884` → F12 → Application → Cookies →
copiar os 6 cookies que aparecem (incluindo `.AspNet.ApplicationCookie`).

Qualquer script Node com `fetch` + esse `Cookie:` header autentica
imediatamente. Teste confirmado 2026-04-14: `POST /Home/PlayerWHS.aspx/HCPWhsFederLST`
devolveu `Result:"OK"` com 138 rondas do Manuel.

**IP-binding:** **CONFIRMADO NÃO IP-BOUND** (teste 2026-04-15 — cookies do
Firefox capturados num IP continuaram a funcionar noutro IP diferente).
GitHub Actions pode usar estes cookies via GitHub Secret `FPG_COOKIES` (os
scripts também aceitam a env var `DATAGOLF_COOKIES`, mas nenhum workflow a define).

**Armadilha encontrada (para não repetir):** o `scripts/test-fpg-auth.js`
tinha inicialmente o cookie header **hardcoded** numa constante, em vez
de ler de `api/.datagolf-cookies.json`. Resultado: actualizar o ficheiro
de cookies não mudava nada no teste, e durante horas debitei "cookies
inválidos" quando na realidade estava a testar sempre com os cookies
expirados originais. **Lição:** scripts de teste devem SEMPRE ler cookies
de ficheiro/env var — nunca hardcoded. Actualmente corrigido.

---

#### Backend 2: `scoring.datagolf.pt` (público — torneios, drive, aquapor)

> ⚠ **Histórico (2026-04).** Desde 2026-08-30 os scrapers entram neste host
> pela **sessão pública** (`1PreparePage.aspx` / `linkpage.aspx`, sem cookies —
> ver "As cookies NÃO são precisas para os resultados"); o que se segue sobre o
> hash do `1EntryPage.aspx` só vale para o caminho autenticado, que ficou de
> fallback.

**Cookies necessários:** dois, **ambos obrigatórios**:
- `ASP.NET_SessionId` — sessão ASP.NET (HttpOnly, SameSite=None)
- `DG_Lists_URL` — cookie de "entry context" que prova que o browser passou
  pela `1EntryPage.aspx` com hash válido

**Gotcha crítico:** `GET /pt/tournaments.aspx` **direto devolve HTTP 500 ou
302 → Param_Errors.aspx?Err=999**. A página não é acessível sem passar
primeiro por `1EntryPage.aspx?user=fpguser&dt=X&page=Y&hash=Z&...` — esse
entry page seta o `DG_Lists_URL` e valida o hash server-side.

**O hash NÃO é replicável de fora do browser.** Tentámos chamar
`1EntryPage.aspx` com o hash copiado do browser a partir de Node → 500.
O servidor valida o hash contra estado só conhecido pela sessão do browser
que o pediu originalmente (provavelmente timestamp + user-agent + alguma
entropy server-side).

**Solução:** capturar cookies uma vez do Chrome 90 (depois de navegar
normalmente para `scoring.datagolf.pt/pt/tournaments.aspx`), guardar em
ficheiro/secret, e usar via `fetch` Node.

**IP-binding:** **CONFIRMADO NÃO IP-BOUND** (teste 2026-04-14 via hotspot 4G
com IP completamente diferente do login original — os cookies continuaram a
funcionar). Isto valida **GitHub Actions** como alvo viável.

Teste confirmado: `POST /pt/tournaments.aspx/TournamentsLST` devolveu
`Result:"OK"` com 25 torneios, `TotalRecordCount=83131`.

---

#### Fluxo prático de captura de cookies (Chrome 90)

Para **qualquer** dos dois backends, o fluxo é o mesmo:

1. Abrir Chrome 90 com SameSite flags desactivadas
2. Fazer login (para `my.fpg.pt`) ou apenas navegar (para `scoring.datagolf.pt`)
3. F12 → **Network** → reload da página
4. Encontrar qualquer pedido XHR/Fetch → botão direito → **Copy as cURL (bash)**
5. Extrair o header `cookie:` do cURL — isso dá os cookies completos
6. Guardar em `api/.datagolf-cookies.json` (listado no `.gitignore` mas versionado — é committado com os refrescos) ou em GitHub Secret

Alternativa sem cURL: F12 → **Application** → **Cookies** → clicar no
domínio → copiar cada linha (nome=valor). Ambos os métodos dão os mesmos
cookies.

Validade dos cookies: **medida a 2026-08-30 — ~9 horas** (ver "As cookies
duram ~9 HORAS, não uma semana"). As estimativas antigas desta secção ("dias a
semanas", "assumir 1 semana") estavam erradas.

---

#### Scripts de prova de conceito

- `scripts/test-fpg-auth.js` — valida cookies `my.fpg.pt` com POST a
  `HCPWhsFederLST`. Devolve `Result:"OK"` se cookies válidos.
- `scripts/test-datagolf-node.js` — valida cookies `scoring.datagolf.pt`
  sondando `TournamentsLST` e `HandicapsLST`; exit 0 = ok · 1 = sem cookies/erro ·
  2 = indeterminado (a FPG responde mas os endpoints falham — confirmar no
  browser antes de refrescar) · 3 = FPG em baixo (diagnóstico via `lib/fpg-liveness.js`).

### Chrome 90 — setup detalhado (INSTRUÇÕES PARA NÃO REDESCOBRIR)

Chrome 90 é **a última versão** com as flags SameSite toggleáveis em
`chrome://flags`. Chrome 91+ removeu as flags da UI; Chrome 94+ removeu a
flag CLI `--disable-features=SameSiteByDefaultCookies`. Playwright/Chromium
bundled nunca vai conseguir — as features estão hard-coded desde v100+.

**Passos exactos (testados 2026-04-14):**
1. Download Chrome 90 offline installer (arquivos históricos — pesquisar
   "Chrome 90.0.4430.93 offline installer" em sites como slimjet.com)
2. Instalar numa pasta dedicada ou como perfil portátil (evitar substituir
   Chrome principal)
3. Abrir, ir a `chrome://flags`, procurar "SameSite"
4. Desactivar:
   - `SameSite by default cookies` (ID `#same-site-by-default-cookies`)
   - `Cookies without SameSite must be secure` (ID `#cookies-without-same-site-must-be-secure`)
   - `Schemeful Same-Site` (ID `#schemeful-same-site`) — opcional
5. Clicar "Relaunch" em baixo
6. Usar **exclusivamente para FPG** — não para navegação geral (Chrome 90
   tem 5+ anos de vulnerabilidades não patchadas)

⚠ Se as flags não aparecerem: estás a ver Chrome moderno, não o 90. Confirmar
versão em `chrome://version` — deve dizer exactamente `Chrome/90.0.4430.93`
ou similar.

### Endpoints descobertos — referência completa

#### `my.fpg.pt/Home/*` (autenticado)

| Endpoint | Método | Body/Params | Devolve |
|---|---|---|---|
| `/Home/PlayerWHS.aspx/HCPWhsFederLST?fed_code=X&pp=N&jtStartIndex=0&jtPageSize=100` | POST | `{fed_code, pp:"N", jtStartIndex, jtPageSize}` **sem jtSorting** | Lista rondas WHS (~38 campos/ronda) |
| `/Home/PlayerWHS.aspx/ScoreCard?score_id=X&scoringtype=Y&competitiontype=Z&pp=N` | POST | `{score_id, scoringtype, competitiontype, pp:"N"}` | Scorecard hole-by-hole (par_1..18, gross_1..18, meters_1..18, stroke_index_1..18, stbgross_1..18, stbnet_1..18, bogey_1..18). **Atenção:** `scoringtype` e `competitiontype` TÊM de estar na URL E no body (descoberto 2026-04-15). Valores vêm do record da lista WHS (`scoring_type_id` e `competition_type_id`). Hardcodar valores fixos (1/10 para tudo) falha com "An error occurred while processing this request". |
| `/Home/PlayerWHS.aspx/View20Scores?fed_code=X` | POST | `{fed_code}` | 20 rondas do cálculo WHS |
| `/Home/PlayerWHS.aspx/ViewWHSCalc?fed_code=X` | POST | `{fed_code}` | Cálculo WHS detalhado (soft/hard cap) |
| `/Home/FederatedsList_V2.aspx/HandicapsLST` | POST | ver `scripts/scrape-federados-node.js` | Lista de federados (32 campos, incl. `encryptedfedcode`) |

Headers obrigatórios: `Cookie:` (6 cookies), `Content-Type: application/json`,
`X-Requested-With: XMLHttpRequest`, `Referer: https://my.fpg.pt/Home/PlayerWHS.aspx?no=X`.

#### `scoring.datagolf.pt/pt/*` (público com entry-gate)

| Endpoint | Método | Body | Devolve |
|---|---|---|---|
| `/pt/tournaments.aspx/TournamentsLST?jtStartIndex=0&jtPageSize=25&jtSorting=started_at%20DESC` | POST | `{ClubCode, dtIni, dtFim, CourseName, TournCode, TournName, jtStartIndex, jtPageSize, jtSorting}` | Lista de torneios (name, ccode, tcode, started_at, etc.) |
| `/pt/Classifications.aspx/ScoreCard?...` | POST | `{score_id, classifround:1}` | Scorecard de torneio (1 ronda) |
| `/pt/classifAgregate.aspx/ScoreCard` | POST | `{score_id, classifround:""}` | Scorecards de torneio agregado (array, 1 record por ronda) — USAR para torneios >1 ronda |
| `/pt/classif.aspx/ClassifLST?jt*` | POST | ver "Body ClassifLST" abaixo | Classificação geral de torneio (paginada, todos os inscritos) |

**⚠ Não confundir `Classifications.aspx` (maiúsculo, é a página jTable shell) com `classif.aspx` (minúsculo, é o PageMethod que devolve os dados).** O CLAUDE.md histórico tinha `Classifications.aspx/GetClassifications` mas esse endpoint devolve sempre HTTP 500 — não existe. Confirmado 2026-04-22 via probe.

**Body ClassifLST** (todos os campos são strings, filtros em default abertos):
```json
{
  "Classi": "1",
  "tclub": "{ccode}",    "tcode": "{tcode}",
  "classiforder": "1",   "classiftype": "I",
  "classifroundtype": "D","scoringtype": "1",
  "round": "1",          "members": "0",
  "playertypes": "0",    "gender": "0",
  "minagemen": "0",      "maxagemen": "999",
  "minageladies": "0",   "maxageladies": "999",
  "minhcp": "-8",        "maxhcp": "99",
  "idfilter": "-1",
  "jtStartIndex": "0",   "jtPageSize": "100",
  "jtSorting": "score_id DESC"
}
```
Os params `jt*` vão também na query string além do body. Headers: `Content-Type: application/json; charset=utf-8`, `X-Requested-With: XMLHttpRequest`. Cross-domain: mesmo endpoint em `scoring.fpg.pt/lists/classif.aspx/ClassifLST`.

⚠ **`classifroundtype` decide se a classificação é POR VOLTA ou AGREGADA**
(medido 2026-09-06 no PJA Torre 2026, 192/10024):

| valor | `round` | devolve |
|---|---|---|
| `"D"` | `"1"`, `"2"`… | a classificação **daquela volta** |
| `"A"` | `""` | a classificação **agregada** (soma das voltas) |

Com `"D"` os campos `classif_pos`/`gross_total`/`to_par_total` são os da volta
pedida — num torneio a 2 voltas, ficar-se pela R1 põe o 5.º classificado (148)
à frente do 4.º (155). Provas com mais de uma volta têm de fazer **uma segunda
passagem em `"A"`** e sobrepor `pos`/`grossTotal`/`toPar` casando por
`score_id`; os scorecards continuam a vir volta a volta. É o que o
`update-cgss-draw-results.js` faz.

Headers obrigatórios: `Cookie:` (2 cookies), `Content-Type: application/json`,
`X-Requested-With: XMLHttpRequest`, `Origin: https://scoring.datagolf.pt`,
`Referer: https://scoring.datagolf.pt/pt/tournaments.aspx`.

**Body mínimo do `TournamentsLST` (testado)**:
```json
{"ClubCode":"0","dtIni":"","dtFim":"","CourseName":"","TournCode":"","TournName":"","jtStartIndex":"0","jtPageSize":"25","jtSorting":"started_at DESC"}
```
`ClubCode:"0"` = todos os clubes. Paginar via `jtStartIndex` (múltiplos de 25).

### Estrutura dos cookies

#### `my.fpg.pt` — 6 cookies

```
.AspNet.ApplicationCookie=<~600 chars base64>    ← auth token (crítico)
ASP.NET_SessionId=<24 chars>                     ← sessão
PlayerArea=photo=&fedStatId=9                    ← estado player
playerIsLogin=<N>                                ← user-id interno
_ga=GA1.1.X.Y                                    ← GA
_ga_LLMN8JTFJ6=GS2.1.sX$o1$g0$tY$j56$l0$h0       ← GA
_ga_SBKT3JPZ7V=GS2.1.sX$o1$g1$tY$j56$l0$h0       ← GA
```

#### `scoring.datagolf.pt` — 2 cookies

```
ASP.NET_SessionId=<24 chars>                     ← sessão
DG_Lists_URL=OriginalUrl=https%3a%2f%2fscoring.datagolf.pt%3a443%2fpt%2f1EntryPage.aspx%3fuser%3dfpguser%26dt%3dXXXX%26page%3dtournlist%26hash%3d<40-char hash SHA-1>%26ccode%3dAll%26pagelang%3dPT%26callcontext%3ddirect
```

O `DG_Lists_URL` é URL-encoded. Descodificado: `1EntryPage.aspx?user=fpguser&dt=XXXX&page=tournlist&hash=<SHA-1>&ccode=All&pagelang=PT&callcontext=direct`.
O `hash` (40 chars hex) é gerado pelo browser ao entrar pela primeira vez e
validado server-side. **Não replicável de Node puro.**

---

**IP-binding em Actions:** `scoring.datagolf.pt` CONFIRMADO não IP-bound
(teste via hotspot 4G). `my.fpg.pt` CONFIRMADO não IP-bound (teste cross-IP
2026-04-15). Os mesmos cookies do user funcionam em qualquer IP — Actions
OK.

**Quando os cookies expiram:** user refresca no browser (Firefox com
SameSite=off em about:config, ou Chrome 90) → copia via DevTools → actualiza
GitHub Secret no repo + `api/.datagolf-cookies.json` local. Validade medida:
~9 horas (ver "As cookies duram ~9 HORAS") — e desde 2026-08-30 só são
precisas como fallback (e para as admissions).

---

### Websites gémeos da FPG (CRÍTICO — diferenças subtis)

`scoring.datagolf.pt/pt/*` e `my.fpg.pt/Home/*` são **quase o mesmo backend** —
mesma estrutura jTable + ASP.NET PageMethods, mesmos dados de origem, mesmos
nomes de método. **MAS** têm diferenças no formato exacto do POST body que
fazem código hardcoded falhar com **HTTP 500** ao chamar o endpoint do gémeo
errado.

| Diferença | `scoring.datagolf.pt/pt/` | `my.fpg.pt/Home/` |
|---|---|---|
| Path base | `/pt/` | `/Home/` |
| Auth | Sessão pública (gate `fedhcp` / `1PreparePage.aspx`, sem login — desde 2026-09-15) | **Login SSO obrigatório** (area.my.fpg.pt) |
| listAction da `PlayerWHS.aspx` | `/pt/PlayerWHS.aspx/HCPWhsFederLST?fed_code=X` | `/Home/PlayerWHS.aspx/HCPWhsFederLST?fed_code=X&pp=N` |
| Body do POST WHS | `{ fed_code, jtStartIndex, jtPageSize }` (o `fpg-scrape-node.js` manda o mesmo body nos dois, com `pp:"N"`, e ambos respondem) | `{ fed_code, pp:"N", jtStartIndex, jtPageSize }` (**sem `jtSorting`!**) |
| `jtSorting` no body | aceite, não obrigatório (medido 2026-04 como obrigatório; o caminho público de 2026-09-15 funciona sem ele) | rejeitado (devolve HTTP 500) |
| Param `pp:"N"` | inexistente | obrigatório (na URL E no body) |

**Lição aprendida:** nunca hardcodar o path nem o body do POST. Sempre fazer
auto-descoberta via `jt.options.actions.listAction` (string com URL completo
incluindo query params extra como `pp=N`). Os params extra (excepto `jt*`)
têm de ser **espelhados no body**.

Padrão recomendado em scripts/clientes:
```js
const u = new URL(jt.options.actions.listAction, location.href);
const extraParams = {};
for (const [k, v] of u.searchParams) if (!k.startsWith("jt")) extraParams[k] = v;
const body = { ...extraParams, fed_code: fed, jtStartIndex: "0", jtPageSize: "100" };
```

Implementação de referência: `scripts/console-fpg-whs-scrape.js`.

### PageMethods descobertos em `PlayerWHS.aspx`

POST JSON com `Cookie: ASP.NET_SessionId=X` + Referer da própria página.

| Endpoint | Body | Devolve |
|---|---|---|
| `PlayerWHS.aspx/HCPWhsFederLST?fed_code=X` | `{ fed_code, jtStartIndex, jtPageSize, jtSorting }` | Lista de rondas WHS (~38 campos/ronda) |
| `PlayerWHS.aspx/ScoreCard?score_id=X` | `{ score_id, scoringtype, competitiontype }` | Scorecard hole-by-hole (`par_1..18`, `gross_1..18`, `meters_1..18`, `stroke_index_1..18`, `stbgross_1..18`, `stbnet_1..18`, `bogey_1..18`) |
| `PlayerWHS.aspx/View20Scores?fed_code=X` | `{ fed_code }` | 20 rondas do cálculo WHS |
| `PlayerWHS.aspx/ViewWHSCalc?fed_code=X` | `{ fed_code }` | Cálculo WHS detalhado (soft/hard cap, etc.) |
| `FederatedsList_V2.aspx/HandicapsLST` | Ver `scripts/scrape-federados-node.js` | Lista de federados (32 campos — o `encryptedfedcode` é token único por jogador) |

### Autenticação — cookies necessários

São 6 cookies. **O crítico é o `.AspNet.ApplicationCookie`** (ASP.NET Identity
token de autenticação). Sem ele o servidor devolve `Param_Errors.aspx`;
com ele devolve `Result:"OK"`. Os outros 5 são necessários em conjunto
mas nenhum isolado chega.

| Cookie | Papel | Obtenção |
|---|---|---|
| `.AspNet.ApplicationCookie` | **Token de autenticação (crítico)** | Setado por SSO em `area.my.fpg.pt/login/` após submit de credenciais |
| `ASP.NET_SessionId` | Sessão ASP.NET | Setado pelo GET inicial a qualquer página `my.fpg.pt` |
| `PlayerArea` | Estado da área do jogador (`photo=&fedStatId=9`) | Setado pelo server após login |
| `playerIsLogin` | Flag de login (valor numérico, aparenta ser user-id interno) | Setado após login |
| `_ga`, `_ga_LLMN8JTFJ6`, `_ga_SBKT3JPZ7V` | Google Analytics | Benignos, mantêm-se por consistência |

Validade: não testada, mas `.AspNet.ApplicationCookie` de ASP.NET Identity
tipicamente dura dias a semanas (configurável no servidor). Refresh feito
re-fazendo login manual em `area.my.fpg.pt`.

### Gotcha crítico: Chrome SameSite enforcement bloqueia a captura do cookie

O servidor FPG **não seta `SameSite` nos cookies**. O Chrome moderno
aplica por default `SameSite=Lax` → **cookies de autenticação rejeitados
silenciosamente antes de serem persistidos** → sessão inválida → FPG
devolve "Erro 999" a pedir que desactives as flags SameSite.

**O user comum faz isto no Chrome dele e tudo funciona.** As flags a
desactivar (até estarem disponíveis):
- `SameSite by default cookies` → **Disabled**
- `Cookies without SameSite must be secure` → **Disabled**

**Problema:** essas flags **foram REMOVIDAS do `chrome://flags` no Chrome 91**
(Mai 2021) e a flag de linha de comandos `--disable-features=SameSiteByDefaultCookies`
foi removida no Chrome 94. Em Chrome 94+, tentar desactivar não é possível
nem via flags nem via args.

**✅ SOLUÇÃO QUE FUNCIONA:** instalar **Chrome 90** (última versão com as
flags ainda na UI), configurar `chrome://flags` → fazer login em
`area.my.fpg.pt` → copiar cookies do DevTools (Application → Cookies →
my.fpg.pt). O `.AspNet.ApplicationCookie` fica visível e copiável.

⚠ Segurança: Chrome 90 tem 5+ anos de vulnerabilidades não patchadas. Usar
**apenas para FPG**, não para navegação geral. Idealmente numa instalação
portátil isolada, ou num perfil dedicado.

**Tentativas falhadas anteriormente:**
- Playwright Chromium bundled + `--disable-features=SameSiteByDefaultCookies`
  → Chromium v100+ ignora (hard-coded)
- Playwright `channel: "chrome"` → abre Chrome do user com perfil limpo,
  sem as flags configuradas
- `channel: "chromium"` + warmup multi-step → falha no passo 3 com 500

Alternativa futura sem Chrome 90: Playwright conectado via CDP a Chrome
do user já aberto e logado (`--remote-debugging-port=9222`). Permite
extrair cookies incluindo httpOnly via `Network.getAllCookies`. Não testado
mas tecnicamente viável.

