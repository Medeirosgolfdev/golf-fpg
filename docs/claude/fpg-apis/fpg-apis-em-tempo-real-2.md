# FPG — sites, endpoints, gémeos, proxy e história da descoberta — parte 3 de 3

> Parte de [fpg-apis.md](../fpg-apis.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## FPG — APIs em tempo real (descobertas 2026-04-14) (continuação)

### Histórico de tentativas server-side (ambos os backends)

#### `my.fpg.pt`

| Tentativa | Resultado |
|---|---|
| `fetch` Node com só `ASP.NET_SessionId` | ❌ Param_Errors |
| `fetch` Node com 5 cookies visíveis (sem `.AspNet.ApplicationCookie`) | ❌ Param_Errors — conclusão errada: "há cookie invisível" |
| Adicionar Sec-Fetch-*, Sec-Ch-Ua-*, Origin, Priority, etc. | ❌ Nenhum desbloqueia |
| Playwright Chromium bundled + `--disable-features` | ❌ Chromium v100+ ignora flags SameSite (hard-coded) |
| Playwright `channel: "chrome"` com perfil limpo | ❌ Sem as flags chrome://flags configuradas |
| Copiar `ASP.NET_SessionId` do header `x-cookie-session-id` do golf-portugal | ❌ Sessão IP-bound a Google Cloud IPs |
| **`fetch` Node com 6 cookies (incluindo `.AspNet.ApplicationCookie`), capturados em Chrome 90** | **✅ FUNCIONA — Result:"OK", 138 rondas Manuel** |

#### `scoring.datagolf.pt`

| Tentativa | Resultado |
|---|---|
| GET direto a `/pt/tournaments.aspx` | ❌ HTTP 500 ou 302 → Param_Errors?Err=999 |
| GET a `/pt/` ou `/pt/Default.aspx` | ❌ HTTP 500 (bug ASP.NET sem sessão) |
| GET a `/pt/FederatedsList_V2.aspx` | ⚠ Outrora setava `ASP.NET_SessionId` mas agora também devolve 500 |
| Chamar `1EntryPage.aspx` de Node com hash copiado do browser | ❌ HTTP 500 (hash validado contra estado server-side da sessão que o pediu) |
| POST a `tournaments.aspx/GetTournamentList` (nome inventado) | ❌ HTTP 500 Runtime Error (endpoint não existe) |
| **POST a `tournaments.aspx/TournamentsLST` com 2 cookies do Chrome 90 (`ASP.NET_SessionId` + `DG_Lists_URL`)** | **✅ FUNCIONA — Result:"OK", 25 torneios, TotalRecordCount=83131** |
| Teste IP-binding: mesmos cookies via hotspot 4G (IP completamente diferente) | ✅ **Continuam a funcionar** → NÃO IP-bound |

**Insight chave:** durante meses pensámos que havia um cookie httpOnly
"invisível" que faltava. Na verdade o cookie `.AspNet.ApplicationCookie`
é visível na Application tab do DevTools — mas só quando o browser
consegue persisti-lo, o que requer SameSite desactivado. Em Chrome
moderno o cookie era rejeitado silenciosamente no momento de setting,
logo nunca aparecia em lado nenhum — nem no DevTools, nem em `document.cookie`,
nem em `cookieStore`, nem em Playwright. A ilusão de "cookie invisível"
era na verdade "cookie ausente".

### Estratégias disponíveis (em ordem de preferência, 2026-04-14 tarde)

> ⚠ **Histórico.** Desde 2026-08-30/09-15 a primeira escolha é a **sessão
> pública** (`scripts/lib/fpg-session.js`, gates `linkpage`/`1PreparePage`/
> `fedhcp`); as cookies ficaram de fallback e duram ~9h, não uma semana.

1. **⭐ Primário — server-side direto com `.AspNet.ApplicationCookie`**
   - Login manual em Chrome 90 → copiar cookies do DevTools → guardar em
     `api/.datagolf-cookies.json` (listado no `.gitignore` mas versionado) → proxy/scripts lêem o ficheiro
     e usam como `Cookie:` header
   - Endpoints diretos em `my.fpg.pt/Home/*` (ou `scoring.datagolf.pt/pt/*`)
   - Refresh ~1×/semana via novo login manual (validade do token ASP.NET Identity)
   - **Sem dependência de golf-portugal.pt, sem Playwright, sem Cloud Run**
   - Prova de conceito: `scripts/test-fpg-auth.js`
   - Implementado: `scripts/fpg-scrape-node.js` (bulk scrape) e o proxy
     `api/datagolf.js` refeito (ver abaixo)

2. **Fallback — `golf-portugal.pt/api/*` via proxy `api/datagolf.js`**
   - Se os nossos cookies expirarem e o user não puder refrescar logo
   - Hospedado em Google Cloud Run; mantém pool de cookies FPG vivos
   - Headers: `x-cookie-provider: FPG`, `x-cookie-session-id`, `x-cookie-timestamp`
   - CORS `MISSING` → precisa do nosso proxy server-side
   - Endpoints:
     - `/api/clubs/{anyCode}/players/{fed}/results?startIndex=0&limit=N`
     - `/api/clubs/{anyCode}/players/{fed}` (perfil)
     - `/api/clubs/{anyCode}/players/{fed}/handicaps`
     - `/api/scorecards/{score_id}` (hole-by-hole)

3. **Alternativa manual — console browser script**
   - `scripts/console-fpg-whs-scrape.js` — colar na consola de `my.fpg.pt`
     ou `scoring.datagolf.pt` (gémeos)
   - Scrape bulk dos feds colados (ex.: os do `players.json`); descarrega
     `fpg-whs-YYYY-MM-DD.json`
   - Ainda útil quando queres snapshot datado sem configurar pipeline
   - A app **já não** lê um `public/data/fpg-whs.json` (21/10/2026: o ficheiro
     nunca existiu e cada sessão dava um 404); o `datagolfClient.ts` vai sempre
     ao proxy live

### Proxy `api/datagolf.js` — arquitectura actualizada 2026-04-14/15

Depois dos breakthroughs do `.AspNet.ApplicationCookie` e dos cookies do
`scoring.datagolf.pt`, o proxy `api/datagolf.js` foi refactorizado.
Comportamento actual:

**Fluxo de autenticação (`dgGetSession`) — por ordem de preferência:**

1. **Env var `DATAGOLF_COOKIES`** (produção Vercel) — ler cookieHeader directo.
   Opcional: `DATAGOLF_HOST` (default "my.fpg.pt").
2. **Ficheiro `api/.datagolf-cookies.json`** (dev local; listado no `.gitignore` mas versionado) com
   formato `{host, cookieHeader, ...}`. Quando `host` é `"my.fpg.pt"`, o
   proxy seta `DG_BASE = https://my.fpg.pt/Home` e `DG_PP = "N"`.
3. **Fallback: `golf-portugal.pt` + `x-cookie-session-id`** — só usado se
   response foi `r.ok` (bug corrigido: antes usava mesmo em HTTP 500, e o
   session ID vinha mas era inválido para outros fed codes → Param_Errors).
4. **Último recurso: GET simples** a páginas que setavam `ASP.NET_SessionId`.
   Hoje quase todas devolvem 500 sem contexto do browser.

**Fluxo de scraping (`tryBoth`) — por ordem de preferência:**

Se há cookies locais (`hasLocalDgCookies()` retorna true):
1. Tentar **datagolf PRIMEIRO** (com os nossos cookies, ~2-6 segundos)
2. Fallback ao **golf-portugal.pt** só se o datagolf falhar

Se NÃO há cookies locais:
1. Tentar **golf-portugal.pt PRIMEIRO** (comportamento histórico)
2. Fallback ao datagolf

**Razão da inversão:** antes, o código tentava sempre GP primeiro — e como
o GP tenta 5 clubs × 3 retries com backoff (~10-15s de esperas), a latência
total era ~30s para jogadores que o GP não suporta. Com os nossos cookies a
funcionar directamente no `my.fpg.pt`, ir lá primeiro corta latência de 30s
→ 3-6s.

**Paginação obrigatória (confirmado 2026-04-14):**
- `my.fpg.pt/Home/PlayerWHS.aspx/HCPWhsFederLST` **rejeita `jtPageSize > 100`
  com HTTP 500** ("There was an error processing the request")
- Proxy pagina em batches de 100 (`jtStartIndex` 0, 100, 200, …) até
  atingir `TotalRecordCount` ou o `limit` pedido
- O 1.º pedido lê o `TotalRecordCount`; as páginas em falta são pedidas em
  paralelo (`Promise.all`)

**Normalização FPG → WhsRound (`normalizeFpgWhsRecord`):**

`my.fpg.pt/HCPWhsFederLST` e `golf-portugal.pt/api/.../results` devolvem os
mesmos dados mas com nomes diferentes. A UI em `datagolfClient.ts` (tipo
`WhsRound`) espera o formato do golf-portugal. O proxy converte os records
do `my.fpg.pt` antes de devolver à UI:

| Campo WhsRound (UI) | Campo my.fpg.pt |
|---|---|
| `id` | `score_id` (ou `id` se faltar) |
| `federation_code` | `federated_code` |
| `tournament_description` | `tourn_name` |
| `course_description` | `course_description` ✓ |
| `score_dateStr` | `hcp_dateStr` ou `mov_dateStr` |
| `hole_count` | `holes` |
| `par_total` | `par` |
| `exact_hcp` | `exact_handicap` |
| `calc_hcp_index` | `exact_handicap` (aproximação — FPG não expõe index separado) |
| `calculated_stablnet_total` | `stableford` |
| `score_differential` | `sgd` |
| `score_origin` | `score_origin` ✓ ("Torn", "Indiv", etc.) |
| `cba_value` | `cba` |
| `status_name` | `score_status` |
| `gross_total` | **não devolvido** pelo `HCPWhsFederLST` — disponível via `ScoreCard` endpoint |

Campos originais são preservados via `...r` spread, para não quebrar código
que possa vir a inspeccionar campos não-canónicos.

---


### Pitfall histórico: não copiar o cookie do `x-cookie-session-id`

Parece tentador porque o header do golf-portugal expõe literalmente
`ASP.NET_SessionId=gmjub...` — mas é uma sessão IP-bound a Google Cloud IPs,
logo usá-la a partir de outro IP falha. **Isto continua verdade** — mas
agora é irrelevante porque com o `.AspNet.ApplicationCookie` (e o teu
`ASP.NET_SessionId` local do próprio login) a autenticação funciona sem
dependências externas.

### Padrão recomendado para chamar PageMethods FPG

**Nunca hardcodar paths/bodies.** Sempre auto-descobrir o endpoint via DOM:

```js
// Em qualquer página com jTable carregado (PlayerWHS.aspx etc.)
const parent = document.querySelector(".jtable-main-container").parentElement;
const jt = jQuery.data(parent, "hik-jtable");
const u = new URL(jt.options.actions.listAction, location.href);

// Extrair params extra (todos excepto jt*) → têm de ir no body também
const extraParams = {};
for (const [k, v] of u.searchParams) {
  if (!k.startsWith("jt")) extraParams[k] = v;   // fed_code, pp:"N", etc.
}

const body = {
  ...extraParams,                 // OBRIGATÓRIO espelhar params extra
  jtStartIndex: "0",
  jtPageSize: "100",              // máximo aceite (200+ → HTTP 500)
  // jtSorting: NÃO incluir incondicionalmente (my.fpg.pt rejeita)
};

const response = await fetch(u.pathname + u.search.replace(/fed_code=\d+/, `fed_code=${targetFed}`), {
  method: "POST", credentials: "include",
  headers: { "Content-Type": "application/json; charset=utf-8", "X-Requested-With": "XMLHttpRequest" },
  body: JSON.stringify(body),
});
```

Implementação canónica: `scripts/console-fpg-whs-scrape.js`.

### Códigos de resposta e erros conhecidos

| Cenário | Status | Body / Mensagem |
|---|---|---|
| GET `/pt/` puro | 500 | "Server Error in '/pt' Application" |
| GET `/pt/PlayerWHS.aspx?no=X` (sem sessão prévia) | 500 | "Runtime Error" |
| GET `/pt/FederatedsList_V2.aspx` (sem sessão) | 500 (antes: 200 com "Erro 999" e `Set-Cookie: ASP.NET_SessionId`) | Já não serve para obter sessão — usar o gate `fedlist_v2` / `1PreparePage.aspx` (`scripts/lib/fpg-session.js`) |
| POST PageMethod sem cookie / sem auth válida | 200 | `{"d":{"Result":"ERROR","Message":"Error executing child request for Param_Errors.aspx."}}` |
| POST PageMethod com auth + body certo | 200 | `{"d":{"Result":"OK","Records":[...],"TotalRecordCount":N}}` |
| POST PageMethod com `jtSorting` no `my.fpg.pt` | **500** | Internal Server Error |
| POST PageMethod com `pageSize > 100` | **500** | Internal Server Error |
| POST `golf-portugal.pt` transitório | 500 ocasional | `{"error":"Failed to fetch player results"}` — retry resolve |

### Lições aprendidas (ATUALIZADAS 2026-04-14)

1. **Os cookies crave de autenticação são 2, não 1.** Para `my.fpg.pt` é
   o `.AspNet.ApplicationCookie` (ASP.NET Identity token). Para
   `scoring.datagolf.pt` é o par `ASP.NET_SessionId` + `DG_Lists_URL`.
   Sem eles, nenhum PageMethod autentica. Com eles + cookies acompanhantes,
   server-side funciona em Node `fetch` puro.

2. **"Cookie invisível" era "cookie ausente".** SameSite enforcement do
   Chrome moderno rejeita cookies da FPG silenciosamente antes de persistir
   (o servidor FPG não seta `SameSite` nos Set-Cookie headers). Resultado:
   testávamos sempre sem o cookie de auth e concluíamos que havia algo
   httpOnly escondido — não havia, simplesmente não tinha sido guardado.
   **Debug heuristic:** quando um cookie parece "não existir" no browser,
   verificar F12 → Network → Response Headers → Set-Cookie e comparar com
   F12 → Application → Cookies. Se aparece no Set-Cookie mas não em
   Application, o browser rejeitou-o na chegada (SameSite, Secure, domain
   mismatch, etc.).

3. **Chrome 90 + SameSite OFF é a combinação fundadora.** Qualquer browser
   headless/moderno falha na captura. Chrome 91+ removeu as flags da UI;
   Chrome 94+ removeu a flag CLI. Playwright/Chromium bundled nunca vai
   conseguir — as features estão hard-coded desde v100+.

4. **Os cookies da FPG NÃO são IP-bound ao servidor.** Testado explicitamente
   2026-04-14 via hotspot 4G (IP completamente diferente do login original) —
   cookies continuaram a funcionar. Isto contradiz a conclusão anterior
   ("sessão ASP.NET FPG é IP-bound") que era baseada em testes com o
   `ASP.NET_SessionId` do `golf-portugal.pt` (que É IP-bound, mas por causa
   da infra deles, não do ASP.NET em geral). **Consequência prática:**
   GitHub Actions pode usar cookies capturados localmente.

5. **`scoring.datagolf.pt` exige passagem por um entry-gate.** GET
   directo a `/pt/tournaments.aspx` devolve sempre 500 ou redirect para
   Err=999. O `1EntryPage.aspx` valida um hash SHA-1 que não se replica de
   Node — ⛔ *mas desde 2026-08-30 há entrada pública pelo `1PreparePage.aspx`
   (ver "As cookies NÃO são precisas para os resultados"); o hash só importa
   ao caminho autenticado, que ficou de fallback.*

6. **Nunca hardcodar paths/bodies de PageMethods FPG.** Auto-descobrir
   sempre via `jt.options.actions.listAction`. As subtilezas `/pt/` vs
   `/Home/` (pp=N obrigatório num, ausente noutro; jtSorting obrigatório
   num, proibido noutro) quebram silenciosamente com HTTP 500.

7. **Os 2 sites são gémeos no nome, primos na implementação.** Mesma
   origem de dados, mas frontends ASP.NET separados com configurações
   diferentes. Ver tabela "Websites gémeos" para diferenças exactas.

8. **Para descobrir endpoints novos: DevTools Network + Copy as cURL.**
   O fluxo padrão:
   - Abrir página no Chrome 90 com sessão válida
   - F12 → Network → limpar (Ctrl+L)
   - Interagir com a página (reload, filtrar, paginar) para disparar XHR
   - Encontrar o pedido certo → botão direito → Copy → Copy as cURL
   - Colar numa conversa ou num script de teste — tens o endpoint exacto,
     body, headers e cookies

9. **golf-portugal.pt degradado a fallback.** Era a solução primária antes
   (proxy externo que mantinha pool de cookies FPG). Agora só serve se os
   nossos cookies expirarem e o user não puder refrescar. Evitar dependência
   externa — somos donos da pipeline agora.

10. **Browser console > Playwright para testes exploratórios.** Quando
    precisares de testar um endpoint novo, colar um script na consola do
    browser logado é mais rápido e fiável que configurar Playwright.

11. **Playwright só é necessário para (a) captura inicial de cookies — e
    nem isso, porque o Chrome 90 do user resolve — ou (b) scraping de
    sites não-FPG que tenham protecção extra.** Para FPG, **não precisamos
    mais de Playwright** — excepto o **live scoring** (`/live-scoring/`), cujos
    PageMethods só respondem à navegação real da página.

12. **Documentação completa em `docs/api-fpg-endpoints.md`** — secções §1-§15
    com tudo o que descobrimos. Consultar em caso de dúvida antes de
    redescobrir.

### Playbook — cookbook para futuras sessões

**Cenário 1: "Os cookies expiraram, preciso de os refrescar"**
1. Abrir Chrome 90
2. Navegar para `https://scoring.datagolf.pt/pt/tournaments.aspx` → F12 →
   Application → Cookies → copiar `ASP.NET_SessionId` + `DG_Lists_URL`
3. Navegar para `https://my.fpg.pt/Home/PlayerWHS.aspx?no=52884` → login
   se pedir → F12 → Application → Cookies → copiar os 6 cookies
4. Atualizar GitHub Secrets (`DATAGOLF_SCORING_COOKIES`, `FPG_COOKIES`,
   `FPG_ADMISSIONS_COOKIES`; o `DATAGOLF_COOKIES` é só a variável do proxy na Vercel) ou
   ficheiro local `api/.datagolf-cookies.json`
5. Correr `node scripts/test-fpg-auth.js` e `node scripts/test-datagolf-node.js`
   para confirmar que ambos devolvem `Result:"OK"`

**Cenário 2: "Quero automatizar scraping novo endpoint"**
1. Identificar o que a página faz ao carregar (abrir no Chrome 90 + F12 Network)
2. Copy as cURL do pedido XHR que devolve os dados
3. Replicar em Node (`scripts/test-<endpoint>.js`) — manter os mesmos
   cookies, headers, body
4. Se funcionar, integrar no pipeline (script Node puro, não Playwright)
5. Se não funcionar, verificar:
   - Cookies completos? (especialmente `.AspNet.ApplicationCookie` e `DG_Lists_URL`)
   - Headers obrigatórios? (`X-Requested-With: XMLHttpRequest`, `Referer`)
   - Body no formato exacto? (ASP.NET é sensível a tipos — tudo como string)

**Cenário 3: "GitHub Action parou de funcionar"**
1. Ver logs do último run — procurar `HTTP 500` ou `Result:"ERROR"` ou
   `Param_Errors`, e por onde foi (`sessão pública` ou `cookies`)
2. ⚠ **HTTP 500 NÃO prova cookies expirados** — ver "HTTP 500 da FPG NÃO é
   prova de cookie expirado": correr o `fpg-liveness` / abrir o linkpage no
   browser. `fonte-em-baixo` → esperar (a avaria de 30-08 durou ~9h)
3. Se a FPG responde e a sessão pública falha → o gate mudou, seguir Cenário 2
4. Se só o caminho autenticado falha (admissions) → cookies, seguir Cenário 1
5. Se timeout → site lento ou bloqueado, dar retry manual

**Cenário 4: "Parece que um cookie não existe"**
1. F12 → Network → encontrar a response que devia setar o cookie
2. Response Headers → procurar `Set-Cookie:` — está lá?
3. Se sim mas cookie não aparece em Application → Cookies: browser rejeitou
   - Ver atributos (SameSite, Secure, domain) — algum a bloquear?
   - Chrome moderno → SameSite quase sempre a causa, usar Chrome 90
4. Se não está no Set-Cookie do servidor: servidor não o está a enviar
   - Falta algum passo no fluxo (ex: redirect intermédio, POST de login)
   - Ver o Network completo: há algum request "anterior" que deveria
     setá-lo e não foi chamado?

### Ficheiros de dados relacionados

- `public/data/federados.json` (~18 MB, ~17,9k activos em 2026-09 — `FedStat=9`)
- `data-archive/federados-inativos.json` (~42 MB, 42.636 inactivos — `FedStat=7`; fora do deploy)
- `public/data/federados-inativos-stats.json` (~25 KB, agregados)
- `public/data/federados-inativos-jovens.json` (~2.7 MB, Sub-10 a Sub-21)
- `api/.datagolf-cookies.json` (cookies capturadas no browser / pelo `run-cookie-refresh.bat`; ⚠ está no git, é committado com os refrescos)
