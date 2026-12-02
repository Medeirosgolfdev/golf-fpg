# Dificuldade real dos campos

Alimenta a vista **«Dificuldade real»** da `/campos` (`src/pages/campos/DificuldadeRealView.tsx`; tipos e
filtros em `src/data/camposDificuldade.ts`). Duas partes:

- **Portugal · FPG** → `public/data/campos-dificuldade.json` (`modelo.js`).
- **USKids** → `public/data/campos-dificuldade-uskids.json` (`uskids.js`).

Pedido da Mariana a 02/12/2026: «revê também o ranking nacional. e faz uma tabela em /campos. TEM QUE SER
UMA COISA FIDEDIGNA»; depois «PORQUE É QUE A ANALISE NAO É FEITA?» (USKids), «deves colocar a info que são
em torneios diferentes» e «Sim, liga» (os fields completos da cache).

## A pergunta

Numa marca, o SD (Portugal) ou as pancadas (USKids) saem **abaixo** ou **acima** do que o nível do próprio
jogador faz esperar? Em Portugal, negativo = o rating (CR/Slope) «dá mais do que o campo tira»: é mais fácil
baixar o handicap lá. Na USKids não há handicap nem CR/Slope das distâncias: compara-se com a marca média do
escalão, por isso o comprimento conta.

## O modelo (`modelo-lib.js`, o mesmo para as duas partes)

`y = jogador-ano + marca + mês + tipo de prova (+ tendência por escalão na USKids) + erro`, por mínimos
quadrados (gradiente conjugado; dá o mesmo que os mínimos quadrados alternados, em segundos).

- **Portugal**: `y = SD − HI` do dia (SD oficial com PCC quando se sabe; senão o do `whsCalc`, Net Double
  Bogey). Marca = campo + tee + sexo + o **rating que as voltas usaram** (uma marca re-ratada a meio fica em
  duas linhas, «antigo» na tabela). Tipo de prova: jovens, Gross, Medal, Stableford, outro formato.
- **USKids**: `y = gross` (18 pancadas; a USKids tem tecto de 10 por buraco). Jogador-ano-escalão. Marca =
  campo + distância do escalão (≤ 75 jd da primeira) + escalão + **série do torneio** (Holiday Classic,
  Spring State Invitational, «Provas locais»…). Mês global + uma taxa de melhoria por escalão ao longo do ano
  (sem taxa nos escalões com poucos dados ou com taxas impossíveis, > 10 pancadas/ano).
- As marcas centram-se **por grupo** (sexo em Portugal, escalão na USKids): os grupos não partilham jogadores,
  cada um tem a sua escala — não se comparam marcas de grupos diferentes.

### Quando uma marca está «confirmada» (`avaliarMarcas` + `estadoDaMarca`)

1. Pelo menos 20 voltas, **5 torneios** e 8 jogadores, e ligada à rede do seu grupo.
2. Erro-padrão = o **maior** de dois bootstraps (por torneio e por jogador; o torneio junta as categorias do
   mesmo campo e dia). Limiar = **t de Student com (torneios − 1) graus de liberdade** (com poucos torneios a
   própria incerteza é incerta). O intervalo da tabela é efeito ± t × erro-padrão.
3. Passa a correcção de **Benjamini-Hochberg** (taxa de falsas descobertas 10 %): testam-se centenas de marcas.
4. Nenhum torneio com ≥ 60 % das voltas, nenhum jogador com ≥ 40 %, e aguenta-se **sem o torneio com mais
   voltas** (re-ajustado).
5. **Sem os da casa** (≥ 4 voltas e ≥ 40 % das voltas no CLUBE — percursos do mesmo clube juntos; nas ilhas,
   quem faz ≥ 25 % das voltas na região): pelo menos 20 voltas («sem jogadores de fora» se não houver) e o
   efeito mantém o sinal e pelo menos metade («efeito dos sócios» se não).
6. Portugal: o sinal igual nas provas Stableford e nas outras («depende da modalidade»).
7. USKids: o mesmo resultado com a época de Setembro a Agosto em vez do ano civil («depende das contas») —
   as provas que são sempre no mesmo mês (Holiday Classic em Dezembro) dependem de como se desconta a melhoria.

## Os dados

### Portugal (`juntar-voltas.js` → `data-archive/dificuldade-campos/voltas.json`)

Voltas de 18 buracos de jogadores com **HI ≤ 10 (e ≠ 0)**, **2024–2026**: ficheiros do site (drive-data,
jovens, pull-torneios) + cartões buscados à FPG (`buscar-cartoes.js`). Regras:
- casadas com a marca pelos metros de cada buraco (5 m; 12 m só com o rating do master; buracos noutra ordem —
  a Aroeira No.2 dos Nacionais de Jovens; desempate pelo nome da marca do cartão);
- até 4 buracos levantados num Stableford/Bogey contam como Net Double Bogey (sem isto só entravam as voltas
  boas do Stableford);
- fora: provas que não são individuais (`competition`), formatos de pares/equipas por nome, voltas com
  buracos preenchidos, provas com mediana de SD − HI < −7 (net gravado como gross);
- a mesma volta em duas fontes (jogador + campo + 18 pancadas a ≤ 7 dias) entra uma vez;
- modalidade pelo `torneios-fpg.json` (`listar-torneios.js`); provas de jovens também pelo nome.

### USKids (`uskids.js`, só leitura de ficheiros — nenhum pedido à USKids)

- **Fields completos** de ~12 mil torneios guardados em `data-archive/uskids-rich-flight-cache.json.gz`
  (até 11/11/2026, antes de a USKids recusar os nossos pedidos) + o histórico dos miúdos seguidos
  (`public/data/uskids-member-history-slim.json`) para os torneios que a cache não tem.
- **Identidade:** a cache não guarda o nº de membro. Quem está no histórico liga-se pelo nome nesse torneio e
  escalão; os outros pelo **nome + terra**. Medido nos miúdos com nº de membro: 0,23 % das chaves nome+terra
  juntam dois miúdos (homónimos); 27 % dos miúdos aparecem com duas terras (ficam como dois — seguro). Chaves
  com escalões incompatíveis no mesmo ano saem. O mesmo cartão com duas identidades entra uma vez.
- **Campos:** nomes juntos só com a sequência de pares compatível (`src/utils/chaveCampo.ts` + par);
  campos diferentes com o mesmo nome ficam separados («#2»).
- Fora: pais e filhos, equipas, as «Cups» regionais (jogam-se a pares: o cartão é o do parceiro) e qualquer
  torneio com ≥ 20 % de cartões repetidos entre jogadores.

## Verificação (02/12/2026)

Duas auditorias, 9 agentes independentes: duas reimplementações (Python/numpy e Node) deram os mesmos efeitos
(≤ 0,005). O que encontraram e foi corrigido está nas regras acima (Stableford levantados, Pares 3 de Porto
Santo, casa por clube/ilha, prova = torneio, Benjamini-Hochberg, t de Student, Cups da USKids, campos
homónimos, jardas encadeadas, mês na USKids). Limites conhecidos: SD oficial trocado entre voltas no site
em < 0,3 % das voltas; campos de Portugal fora da lista de torneios da FPG ficam só com as voltas do site.

## Refazer

```bash
node scripts/dificuldade-campos/listar-torneios.js --termos "Palheiro,Santo da Serra,Porto Santo"   # só leitura na FPG
node scripts/dificuldade-campos/buscar-cartoes.js       # cartões HI ≤ 10 dos torneios que o site não tem
node scripts/dificuldade-campos/juntar-voltas.js        # → data-archive/dificuldade-campos/voltas.json
node scripts/dificuldade-campos/modelo.js               # → public/data/campos-dificuldade.json (~1 min)
node --max-old-space-size=8192 scripts/dificuldade-campos/uskids.js --b 200   # → campos-dificuldade-uskids.json (~8 min)
```

Testes: `modelo-lib.test.js` (recupera efeitos conhecidos em dados simulados; filtros, torneio, casa por
clube/ilha, Benjamini-Hochberg, t de Student, estados) e `scripts/chave-campo-loader.test.js`.

## Por nível de handicap (`por-hcp.js`, 02/12/2026)

Pedido da Mariana, a propósito da Quinta do Fojo («um destes miúdos do drive joga lá e faz 1 acima do par…
e como é das brancas dá um SD óptimo»). O modelo acima só usa HI ≤ 10 e não vê o que um campo faz aos
handicaps altos. `por-hcp.js` → `public/data/campos-dificuldade-hcp.json`: cada volta de 18 buracos num
campo menos a média de (SD − HI) do **mesmo jogador** nas voltas de 18 buracos noutros campos a ±6 meses
(pelo menos 3), por faixa de HI de antes da volta (< 10 · 10–20 · 20–36), desde 2022. Fonte: os registos
WHS dos seguidos (`output/{fed}/whs.json`, SD oficial). Erro-padrão pelos jogadores. Campo pelo nome do
master (igual, ou o nome do master no início do da FPG). Na vista: secção «Por nível de handicap» em «Este
campo» e na aba «📊 Dificuldade» das provas; cor só com ≥ 5 jogadores e |diferença| > 2 erros-padrão
(`faixaHcpClara`). Limites: não separa os sócios; só jogadores seguidos. Correr à mão:
`node scripts/dificuldade-campos/por-hcp.js`. Quinta do Fojo a 02/12/2026: HI < 10 +2,7 (17 voltas, 6
jogadores) · 10–20 −1,5 (35, 14) · 20–36 −4,3 (26, 12).
