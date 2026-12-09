# Internacionais júnior 2027

Pesquisa de 19/10/2026: as provas internacionais que interessam ao Manuel em 2027,
cada uma com datas, links, distâncias do escalão dele, histórico 2023–2026 e
portugueses que lá jogaram.

- `fichas.json` — os dados (40 fichas). Fontes: calendário EGA 2027, sites dos
  organizadores, GolfBox/GolfGenius/US Kids e os ficheiros de `public/data/`.
- `build.cjs` + `page.tpl.html` → `torneios-2027.html` (`node docs/torneios-intl-2027/build.cjs`).
- Publicada como página do Claude (privada; partilha pelo menu da página):
  https://claude.ai/artifact/7C5ptpVAWuTGvHWQB1R58W
- Os links principais de cada prova estão também em `docs/links-conhecidos.html`
  (secção "Internacionais júnior 2027").

Notas que mudam os planos:
- US Kids World Championship é só até aos 12 anos; em 2027 a prova do Manuel é o
  **World Teen** (29–31 Jul, Pinehurst).
- Marco Simone 2027: idade a 15/03 → ainda **Boys 12**.
- Orange Bowl não tem escalão sub-14. Champion of Champions é por convite e não tem U14 de rapazes (o Manuel jogaria Under 15).
- Evian e European Young Masters são por selecção nacional.
- Nas datas "por publicar" a página usa a data de 2026 como aproximação.
- As distâncias aqui estão certas; na app, vários ficheiros GolfGenius/BlueGolf
  têm jardas gravadas como metros — ver `docs/claude/convencoes-e-armadilhas.md`.

## Na app: /provas (08/12/2026)

As fichas entram também na página `/provas` do golf-fpg, no mesmo calendário e na mesma análise que as provas de Portugal.
O que se junta à mão a cada ficha (grupo, data, datas confirmadas, nome curto, escalão do Manuel, aviso) vive em
`scripts/lib/intl-2027.cjs`, usado por este `build.cjs` e por `scripts/build-provas-intl.js`, que escreve
`public/data/provas-intl-2027.json`. **Depois de mexer nas fichas, correr os dois:**

```bash
node docs/torneios-intl-2027/build.cjs && node scripts/build-provas-intl.js
```

O teste `scripts/build-provas-intl.test.js` falha se o JSON ficar atrás das fichas.

**Prova com inscritos no site nunca fica «por confirmar»** (Mariana, 08/12/2026, sobre o Quinta do Lago Junior Open
— 86 inscritos e o calendário dizia «datas por confirmar»): o `build-provas-intl.js` lê o `fpg-admissions-draws.json`
e, quando a prova lá está (nome sem ano nem quadro, data a ±60 dias), as datas são as da inscrição e o cartão liga a
cada quadro (`/FPG/torneio/ccode-tcode`) com o nº de inscritos. Faz o mesmo às provas de Portugal (`inscritosPt`:
PJT, Castro Marim). Depois de copiar uma Entry List nova, voltar a correr os dois scripts.

Depois destes, `node scripts/build-provas-egr.js` acrescenta as provas júnior do EGR jogadas em 2026 (circuito
«EGR»); as que são a mesma prova de uma ficha (nome + data ±10 dias, nunca com escalões diferentes no nome) não se
repetem — a ficha ganha os quadros do EGR.

**Datas e links de 2027 — `scripts/provas-pesquisa-2027.json`** (08/12/2026; Mariana: «isto está tudo sem datas
certas… e com links que não vão bater ao sítio certo» → «pesquisa isso direito»). Os dois construtores aplicam-no
(`scripts/lib/provas-pesquisa.cjs`), por id de prova:
- **uma data só entra com a página onde foi lida** (`fonte.url` + a citação; sem ela o construtor falha). Sem data
  publicada a prova fica «sem data de 2027» — fora do calendário, numa lista à parte que mostra a data de 2026 como
  de 2026; nunca mais «≈ por confirmar»;
- `nao-se-realiza` tira a prova; `nao-publicada`/`sem-fonte` guardam onde se procurou (`verificado`) e **tiram a
  data que a ficha tivesse**; `fonte.provisorio` marca os calendários provisórios; `nota` diz o que muda em 2027;
- `link` é a página da PRÓPRIA prova, `resultados2026` a classificação de 2026, `trocar`/`mortos` os endereços
  mortos (trocados ou retirados).
Como se fez (para repetir quando saírem mais calendários): um agente por país a ler os calendários dos
organizadores, e depois **tudo conferido de forma independente** — cada `fonte.url` reaberta e a data procurada
lá (PDF incluídos); os calendários em imagem ou com colunas (BWGV, Bélgica, NGF, GVSH, Golf Ireland, Eslovénia)
lidos à vista; BlueGolf, GolfBox e sites que recusam robôs lidos no Chrome dela. Correspondências «por exclusão»
(a etapa que ocupa o lugar de outra) não contam como data. Estado a 08/12/2026: 248 provas com data lida, 74 por
publicar (Federgolf, RFEG regionais, 5 Stars, vários GJG…), 12 que não se realizam, 6 sem fonte do organizador.
Editar o JSON à mão quando uma data sair; `node scripts/build-provas-intl.js && node scripts/build-provas-egr.js`.
