/**
 * pja-provas-2027.config.cjs — as provas do separador «⛳ Provas 2027» do site
 * do ranking PJA (ranking-pja.vercel.app) e o que os regulamentos dizem.
 *
 * Fonte única destes dados: o `scripts/build-pja-provas.js` lê este ficheiro e
 * junta-lhe os campos (master-courses.json), as provas já jogadas e os
 * jogadores do PJA; a página só mostra. As datas têm de bater com o
 * `src/data/calendarEvents.ts` (o teste `build-pja-provas.test.js` confere).
 *
 * Textos públicos: registo formal, só o facto. Onde o regulamento de 2027
 * ainda não saiu, diz-se de que ano é o texto.
 *
 * Marcas por escalão: chaves `sub12m`, `sub12f`, `sub14m`, `sub14f`, `sub16m`,
 * `sub16f`, `sub18m`, `sub18f` (m = rapazes, f = raparigas). `null` = a confirmar.
 * Em vez de um mapa pode vir `observado: true`: as marcas saem da edição
 * anterior no mesmo campo (homens → rapazes, senhoras → raparigas), lidas nos
 * cartões e no sexo de cada federado.
 */
"use strict";

const FPG = "https://competicoes.fpg.pt/evento/";
const UP = "https://competicoes.fpg.pt/wp-content/uploads/";
// Regulamentos dos rankings (não das provas). Cópias em Golfe\Arquivo_GOLF7 (para se ver o que muda).
const RN_REG = { url: UP + "2026/12/Ranking-Nacional-BPI-2027.pdf", rotulo: "Regulamento do Ranking Nacional BPI 2027 (03/12/2026)" };
const CPG_REG = { url: UP + "2026/12/Regulamento-do-Circuito-Portugal_Golf_2027.pdf", rotulo: "Regulamento do Ranking do Circuito Portugal Golf 2027 (03/12/2026)" };
// Calendário Geral FPG 2027, actualizado a 09/12/2026 (cópia em Golfe\Arquivo_GOLF\2027): o link das
// provas que ainda não têm página na FPG.
const CAL_0912 = UP + "2026/12/Calendario-Geral-Oficial_09_12_26.pdf";
const CAL_0912_ROTULO = "Calendário Geral FPG 2027 (09/12/2026) — a página da prova ainda não existe";
const CAL_1712 = UP + "2026/07/Calendario-Geral-Oficial_17_12_26.pdf";
const CAL_1712_ROTULO = "Calendário Geral FPG 2027 (17/12/2026) — a página da prova ainda não existe";
const WAGR_0912 = "Calendário Geral FPG 2027 (actualizado a 09/12/2026): torneio assinalado «*WAGR»";

/** Níveis do Ranking Nacional BPI 2027 (regulamento de 03/12/2026): a linha que vai nas regras de cada prova. */
const RN_NIVEIS = {
  A: "Ranking Nacional BPI 2027 — Nível A: 500 pontos ao 1.º, 330 ao 2.º, 188 ao 3.º.",
  B: "Ranking Nacional BPI 2027 — Nível B: 250 pontos ao 1.º, 165 ao 2.º, 94 ao 3.º.",
  C: "Ranking Nacional BPI 2027 — Nível C: 125 pontos ao 1.º, 83 ao 2.º, 47 ao 3.º.",
};

/** Todas as provas do Ranking Nacional BPI 2027, por nível, como no regulamento (quadro do separador). */
const RANKING_NACIONAL = {
  titulo: "Ranking Nacional BPI 2027",
  regulamento: RN_REG,
  publicado: "03/12/2026",
  niveis: [
    { nivel: "A", pontos: "500 · 330 · 188", provas: ["Campeonato Nacional Absoluto – Lexus", "Taça da Federação Portuguesa de Golfe – BPI", "Campeonato Nacional de Profissionais (sem data no calendário da FPG)"] },
    { nivel: "B", pontos: "250 · 165 · 94", provas: ["Timestamp Golf Tour (sem datas de 2027 no calendário da FPG)", "Taça RS Yeatman", "Aberto do Estoril", "Taça Kendall", "Lisbon Cup", "Taça Mendes D'Almeida", "Classificação geral do Circuito Portugal Golf (sem os escalões Sub 14)"] },
    { nivel: "C", pontos: "125 · 83 · 47", provas: ["Stroke play do Campeonato Nacional de Clubes – Solverde", "Stroke play da Taça da Federação Portuguesa de Golfe"] },
  ],
  internacionais: "Contam também as provas internacionais elegíveis para o WAGR, no escalão absoluto (também as que se jogam em Portugal): os pontos são o Power Ranking × 50 (em 2026 era × 10).",
  mudancas: "Face a 2026: as cinco provas abertas (Kendall, Lisbon Cup, Estoril, Yeatman, Mendes D'Almeida) sobem do Nível C ao B; o Circuito Portugal Golf deixa de contar prova a prova e conta a classificação geral; sai o PT Tour; entra o Campeonato Nacional de Profissionais.",
};

const TODOS = (m, f) => ({ sub12m: m, sub14m: m, sub16m: m, sub18m: m, sub12f: f, sub14f: f, sub16f: f, sub18f: f });

/** O que vale para todas as provas de um circuito. */
const CIRCUITOS = {
  dt: {
    nome: "Drive Tour",
    regulamento: { url: UP + "2026/11/Drive-Tour-_-Termos-de-Competicao_V1.pdf", rotulo: "Termos de Competição 2027 (3.ª versão, 16/12/2026)", ano: 2027 },
    quem: "Jogadores amadores Sub 18 filiados na FPG, com índice de handicap até 27,0. O Sub 16 joga das marcas do Sub 18, mas desde a 3.ª versão dos Termos (16/12/2026) tem classificação e prémio próprios.",
    classificacoes: "Geral, Raparigas, Sub 18, Sub 16, Sub 14 e Sub 12 (sem distinção de género, excepto a de Raparigas). Os prémios não se acumulam: conta primeiro a Gross Geral, depois a Gross Geral Senhoras e depois a de cada escalão.",
    precoPorDias: { 1: "18 €", 2: "36 €", 3: "45 €" }, // Termos v3 (16/12/2026): 18 € (18 buracos) · 36 € (36) · 45 € (54; na v2 era 54 €); 18 buracos por dia
    aviso: "Actualizado a 16/12/2026: a FPG publicou hoje uma 3.ª versão dos Termos de Competição do Drive Tour 2027 (as páginas das provas já apontam para ela). Muda: passa a haver classificação e prémio Sub 16; a inscrição nas provas de 54 buracos baixa de 54 € para 45 € (18 e 36 buracos continuam a 18 € e 36 €); o play-off nas provas de 54 buracos passa a ser só para o 1.º lugar da classificação conjunta Sub 18 e Sub 16, para efeito do WAGR; na Final deixa de haver prémio para o 2.º Gross Geral. Não muda: marcas, handicap máximo 27, Final e tabela de pontos. (Na 2.ª versão, de 03/12/2026, a inscrição tinha passado de 15 €, 30 € e 35 € para 18 €, 36 € e 54 €, e tinham aparecido as provas de 54 buracos.)",
    inscricao: "Online, na página da prova em competicoes.fpg.pt, até às 12:00 do dia indicado no formulário. Pagamento por referência Multibanco até às 12:00 da quarta-feira anterior ao torneio.",
    regras: [
      "Stroke play, com resultado máximo de 10 pancadas por buraco.",
      "Empates: decidem-se pelos melhores últimos 18, 9, 6, 3 e último buraco, depois a favor do handicap mais alto e por fim por sorteio; nas provas de 54 buracos, um empate no 1.º lugar da classificação conjunta Sub 18 e Sub 16 decide-se por play-off de morte súbita (só para o 1.º lugar, para efeito do WAGR).",
      "Com mais inscritos do que vagas, têm prioridade os jogadores dos clubes da região do torneio; depois, os de VAC-F mais baixo.",
      "Não são permitidos caddies.",
      "É obrigatório ter a quota da FPG em dia e o Exame Médico-Desportivo válido.",
      "Ranking por região: cada jogador conta numa só região (a escolha faz-se até 1 de Fevereiro de 2027; sem escolha, conta a região do clube). A Final Nacional junta os 15 primeiros de cada região com pelo menos 3 torneios.",
      "Os jogadores «RIO» (assim nos Termos) contam no ranking da região da morada registada na FPG; o pedido para mudar de região tem de levar comprovativo de morada.",
      "Calendário Geral FPG 2027 de 09/12/2026: ainda sem data o 6.º torneio Sul (Amendoeira, a confirmar), os 4 torneios da Madeira e os 4 da Terceira; a Final do circuito é a 23 e 24 de Outubro de 2027, em Oeiras Green Valley.",
    ],
    marcas: { sub12m: "Vermelhas", sub12f: "Vermelhas", sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" },
    marcasFonte: "Termos de Competição 2027",
    marcasFonteCurta: "Marcas do regulamento 2027",
    voltasFonte: "Termos 2027",
  },
  // Drive Challenge: o circuito de iniciação das crianças (o Manuel jogou a Final Nacional de 2026).
  // Pedido dela a 04/12/2026 («sim, acrescenta»). Sem campo: os Termos têm torneios de 9 e de 18 buracos
  // sem dizer que escalão joga quantos, por isso não se mostram metros, só as marcas.
  dc: {
    nome: "Drive Challenge",
    regulamento: { url: UP + "2026/10/Termos-de-Competicao-Drive-Challenge-2027_I.pdf", rotulo: "Termos de Competição Drive Challenge 2027 (23/11/2026)", ano: 2027 },
    quem: "Amadores filiados na FPG. Escalões de 2027: Sub 10 (nascidos em 2017 ou depois), Sub 12 (2015 e 2016), Sub 14 (2013 e 2014) e Sub 18 (2008 a 2012; não há Sub 16). Índice de handicap até 54,0 no Sub 10 e no Sub 12; entre 10,0 e 54,0 no Sub 14 e no Sub 18 (em 2026 era entre 5,0 e 54,0 para todos). Quem tiver menos de 10,0 no Sub 14 ou no Sub 18 não pode jogar. Cinco regiões: Norte, Tejo, Sul, Madeira e Açores (os torneios dos Açores ainda não estão no calendário da FPG).",
    classificacoes: "Gross e Medal Net por escalão, sem distinção de género.",
    formato: "Stroke play de 9 ou de 18 buracos, com resultado máximo de 10 pancadas por buraco (os Termos não dizem que escalão joga quantos buracos).",
    preco: "13 € (9 buracos) · 26 € (18 buracos). Em 2026 era 10 € e 20 €.",
    precoCurto: "13 € / 26 €",
    precoPorBuracos: { 9: "13 €", 18: "26 €" }, // o curto, quando se sabe quantos buracos (cartões da edição anterior)
    inscricao: "Online, na página da prova em competicoes.fpg.pt, até às 12:00 do dia indicado no formulário. Pagamento por referência Multibanco até às 12:00 da quarta-feira anterior ao torneio. Máximo de 20 jogadores por escalão; com mais inscritos, têm prioridade os dos clubes da região e saem os VAC-F mais altos.",
    regras: [
      "Ranking por região (Gross e Net): contam os 4 melhores resultados dos torneios antes da Final Regional. Pontos: 250 ao 1.º, 165 ao 2.º, 94 ao 3.º, 75, 64, 53, 45, 38, 33, 30 ao 10.º… Na Final Regional: 375, 248, 141, 113, 96, 80, 68, 57, 50, 45 ao 10.º…",
      "Cada jogador conta numa só região: a escolha faz-se até 1 de Fevereiro de 2027; sem escolha, conta a região do clube. Os jogadores «RIO» (assim nos Termos) contam na região da morada registada na FPG.",
      "Final Regional: os 15 primeiros de cada escalão do ranking gross, com pelo menos 3 torneios; 9 buracos; inscrição automática; 10 €.",
      "Final Nacional: o 1.º e o 2.º do ranking gross e o 1.º do ranking net de cada escalão e região; 18 buracos (Sub 10: 9); marcas Sub 18 rapazes Brancas, Sub 14 rapazes Amarelas, Sub 12 Vermelhas, Sub 10 Roxas. Prémio por equipas (as regiões).",
      "Caddies só no Sub 10 e no Sub 12. Prémios: 1.º, 2.º e 3.º gross e net de cada escalão (não acumuláveis).",
      "Ranking de clubes: 1 ponto por vitória em cada escalão, na região do clube (não há nos Açores).",
      "Quota da FPG em dia e Exame Médico-Desportivo válido. Sub 10: marcas Roxas.",
    ],
    marcas: { sub12m: "Verdes", sub12f: "Verdes", sub14m: "Vermelhas", sub14f: "Verdes", sub16m: "Amarelas", sub16f: "Vermelhas", sub18m: "Amarelas", sub18f: "Vermelhas" },
    marcasFonte: "Termos de Competição 2027 (o Sub 16 joga no Sub 18; marcas adaptáveis ao campo)",
    marcasFonteCurta: "Marcas do regulamento 2027",
  },
  cpg: {
    nome: "Circuito Portugal Golf",
    regulamento: null,
    links: [CPG_REG, RN_REG],
    nivel: "B",
    // Escalões do circuito (Termos do 1.º torneio): Sub 14, Sub 16, Sub 18 e +18 — não há Sub 12
    // (ela, 10/12/2026: «no circuito portugal golf eles não falam do sub-12, não coloques»).
    escaloes: ["sub14", "sub16", "sub18"],
    // Mas quem tem idade de Sub 12 joga no Sub 14 («Sub 14 — nascidos a partir de 2013», Termos do
    // 1.º torneio; ela, 10/12/2026: «o sub-12 pode ir jogar ao escalão acima»): com o filtro Sub-12,
    // as provas aparecem com a marca do Sub 14.
    sobe: { sub12: "sub14" },
    nivelNota: "No Ranking Nacional conta a classificação geral do circuito, sem os escalões Sub 14 (não cada torneio, como em 2026).",
    // Termos do 1.º, 2.º e 4.º torneios publicados a 07/12/2026 e do 3.º a 09/12/2026 (ligados nas
    // páginas das provas a 14/12/2026); os do 5.º e da Final ainda não saíram. Iguais nos quatro, menos
    // as datas, o número de jogadores e os metros.
    quem: "Termos dos 1.º a 4.º torneios (07 e 09/12/2026; os do 5.º e da Final ainda não foram publicados): amadores filiados na FPG, com a quota em dia e o exame médico-desportivo válido. Sub 14 — nascidos a partir de 2013, VAC-F até 86,9 (rapazes) e 89,9 (raparigas); Sub 16 — nascidos em 2011 e 2012, até 84,9 e 87,9; Sub 18 — nascidos em 2009 e 2010, até 82,9 e 85,9; +18 — nascidos antes de 2009, até 80,9 (homens) e 83,9 (senhoras). No Sub 14 (e nas raparigas Sub 16), quem é admitido no circuito continua elegível, seja qual for o VAC-F de cada torneio.",
    classificacoes: "Sub 14, Sub 16, Sub 18 e +18, rapazes e raparigas. Prémios ao 1.º e ao 2.º gross de cada escalão, masculino e feminino (Termos dos 1.º a 4.º torneios).",
    formato: "Termos dos 1.º a 4.º torneios: 36 buracos em stroke play, 18 por dia.",
    preco: "Termos dos 1.º a 4.º torneios: 35 € até aos 18 anos · 55 € dos 19 aos 24 · 80 € a partir dos 25 (em 2026: 35 € até aos 24 e 70 € a partir dos 25).",
    precoCurto: "35 € (Sub 18)",
    inscricao: "Só pelo formulário online da página da prova no portal da FPG. Nos 1.º a 4.º torneios fecham na segunda-feira da semana da prova, às 12:00, e paga-se por referência Multibanco (Área do Jogador); sem pagamento, a inscrição é cancelada.",
    regras: [
      "Ranking do circuito 2027 (regulamento de 03/12/2026): contam os 5 torneios e a Final, por escalão. Torneios: 25 pontos ao 1.º, 17 ao 2.º, 10 ao 3.º, 8, 7, 6, 5, 4, 4 e 3 ao 10.º; Final: 50, 33, 19, 15, 13, 11, 9, 8, 7 e 6. Prémios para os três primeiros do ranking gross. Os 48 primeiros do ranking (6 rapazes e 6 raparigas por escalão) vão à Final, no Belas Clube de Campo, a 20 e 21 de Novembro de 2027 — o 6.º do calendário da FPG (Termos dos 1.º a 4.º torneios). No ranking não há desempates: os pontos dos lugares empatados somam-se e dividem-se.",
      "Termos dos 1.º a 4.º torneios: 72 jogadores no 1.º e no 2.º, 18 por escalão (9 rapazes e 9 raparigas); 96 no 3.º e no 4.º, 24 por escalão (12 rapazes e 12 raparigas). Com mais inscritos, saem os VAC-F mais altos. Vagas de um sexo que sobrem passam ao outro, no mesmo escalão; depois, à lista de espera, por VAC-F e sem olhar ao escalão. Cada escalão precisa de pelo menos 3 jogadores no tee.",
      "Vagas reservadas a 2 rapazes e 2 raparigas dos Açores e a 2 rapazes e 2 raparigas da Madeira, de qualquer escalão, com clube de filiação e residência fiscal na região, por ordem crescente de VAC-F (Termos dos 1.º a 4.º torneios).",
      "A FPG pode admitir directamente até 6 jogadores fora do VAC-F, com índice de handicap até 16,0. Ficam impedidos os jogadores que não devolveram o resultado ou faltaram sem justificação num torneio anterior do circuito.",
      "Sem caddies no Sub 14 (Termos dos 1.º a 4.º torneios).",
    ],
    voltas: 2,
    voltasFonte: "Termos dos 1.º a 4.º torneios",
    // Marcas: até 10/12/2026 eram as que os rapazes jogaram no próprio circuito em 2026
    // (AQUAPOR, Brancas em todos os escalões, lidas nos cartões — ela, 07/12/2026). Os Termos
    // do 1.º torneio de 2027 (07/12/2026) põem o Sub 14 mais curto (5760 m = Amarelas do
    // Morgado) — ela, 10/12/2026: «está visto que os tees para os sub14 são outros, de acordo
    // com os termos da competição». Nos torneios cujos Termos ainda não saíram (5.º e Final, a
    // 15/12/2026): as cores do 1.º, ditas como prováveis. Nunca as de outro circuito (ela, 30/11/2026).
    marcas: { sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" }, // sem Sub 12: o circuito não tem esse escalão (ela, 10/12/2026: «eles não falam do sub-12, não coloques»)
    marcasFonte: "Prováveis: as cores do 1.º torneio de 2027, cujos Termos (07/12/2026) dão, no Morgado, Sub 14 — rapazes 5760 m (Amarelas), raparigas 4850 m (Vermelhas); Sub 16, Sub 18 e +18 — rapazes 6400 m (Brancas), raparigas 5500 m (Azuis). Aqui, as marcas com o mesmo nome neste campo; a confirmar nos Termos deste torneio. Nos Termos do 2.º ao 4.º torneio os metros são os de cada campo e nem sempre dão estas cores (no Oporto, o Sub 16 e mais velhos jogam das Pretas; no Vidago Palace, o Sub 14 das Douradas). Em 2026 (AQUAPOR) os rapazes de todos os escalões jogaram das Brancas",
    marcasFonteCurta: "Prováveis (como no 1.º torneio de 2027)",
  },
  rn: {
    nome: "Ranking Nacional",
    regulamento: null,
    quem: "Regulamento de 2027 por publicar. Na edição de 2026, os rapazes jogaram com os homens e as raparigas com as senhoras (cartões da prova).",
    formato: null,
    preco: null,
    inscricao: "Regulamento de 2027 por publicar: ver a página da prova.",
    // Regulamento do ranking (não da prova): vai como link a mais em todas as provas do circuito.
    links: [RN_REG],
    regras: [],
    observado: true,
    marcasFonte: "Como na edição anterior (a confirmar no regulamento de 2027)",
    marcasFonteCurta: "Marcas da edição anterior",
  },
  nac: {
    nome: "Nacionais de jovens",
    regulamento: null,
    regras: [],
  },
  gjg: {
    nome: "Global Junior Golf",
    regulamento: null,
    wagr: "15–23", wagrFonte: "Global Junior Golf: as classes 15–18 e 19–23 contam para o WAGR; a U14 só quando joga das mesmas marcas",
    quem: "Circuito internacional Global Junior Golf, pontuável para o WAGR. Escalões U14 (12 a 14 anos), 15–18 e 19–23. É preciso ser membro da GJG e de um clube registado.",
    formato: "54 buracos em stroke play (18 por dia), com volta de treino na véspera.",
    inscricao: "Na conta de jogador da GJG; confirmação até 3 dias antes. A taxa paga-se ao clube anfitrião.",
    regras: [],
    marcasFonte: "Ficha da prova (GJG)",
    marcasFonteCurta: "Marcas da ficha da prova",
    voltas: 3,
    voltasFonte: "ficha da prova",
  },
  pja: {
    nome: "PJA",
    regulamento: null,
    quem: "Torneio que contou para o ranking PJA em 2026.",
    voltasFonte: "como em 2026",
    inscricao: "Na página da prova em competicoes.fpg.pt ou no clube organizador.",
    regras: [],
    marcasFonte: "Marcas jogadas por cada escalão na edição de 2026, lidas nos cartões (a confirmar no regulamento de 2027)",
    marcasFonteCurta: "Marcas jogadas em 2026",
  },
  intl: {
    nome: "Internacionais da FPG",
    regulamento: null,
    quem: null,
    formato: null,
    inscricao: null,
    regras: [],
    marcas: null,
    marcasFonte: "Por confirmar",
    marcasFonteCurta: "Marcas por confirmar",
  },
  pjt: {
    nome: "Portugal Junior Tour",
    regulamento: null,
    wagr: "15–23", wagrFonte: "Portugal Junior Tour: a classificação geral (15 a 23 anos) conta para o WAGR; os Sub-14 só para o EGR",
    quem: "Circuito Portugal Junior Tour 2026/27. Classificação geral dos 15 aos 23 anos, que conta para o WAGR; os Sub-14 jogam uma competição à parte, que só conta para o EGR. Handicap máximo: 10,0 na geral e 18,0 no Sub-14. Prémios U23, U18, U16 e U14.",
    formato: "54 buracos em stroke play (18 por dia), com volta de treino oficial na véspera.",
    preco: "275 € por prova: volta de treino oficial, 3 voltas, course guide, 2 fichas de bolas por dia, trolley manual e fruta/água. Desistência até 2 semanas antes do treino: devolvem 50%.",
    precoCurto: "275 €",
    regulamento: { url: "https://portugaljuniortour.pt/events/international-palmares-junior-classic/terms", rotulo: "Termos dos Classics (PJT)", ano: 2027 },
    inscricao: "No site do circuito (portugaljuniortour.pt), até às 18:00 do dia de fecho.",
    voltas: 3,
    voltasFonte: "termos do PJT",
    regras: [],
    marcas: null,
    marcasFonte: "Por confirmar",
    marcasFonteCurta: "Marcas por confirmar",
  },
};

/**
 * As provas. `campo` = courseKey do master-courses.json (null = campo por
 * confirmar). `anterior` (só onde `observado`) = expressão que encontra a
 * edição anterior nas provas já jogadas no mesmo campo.
 */
// O draw do Morgado do PJT de Dezembro de 2026 (GolfBox, R1): U23 rapazes Brancas, U14 e raparigas Azuis.
// Vale também para os Classics II e III no mesmo campo, até haver o draw deles.
const MARCAS_MORGADO_PJT = { sub12m: "Azuis", sub14m: "Azuis", sub16m: "Brancas", sub18m: "Brancas", sub12f: "Azuis", sub14f: "Azuis", sub16f: "Azuis", sub18f: "Azuis" };

const PROVAS = [
  // ── Drive Tour 2027 ──
  // Os 10 com página na FPG (desde 30/11) e, pelo Calendário Geral de 09/12/2026, mais 5 e a Final,
  // ainda sem página (o link é o calendário). Sem data nesse calendário: 6.º Sul (Amendoeira, TBC),
  // os 4 da Madeira e os 4 da Terceira — ficam de fora até terem data. Os três 4.ºs (04–06/06) estão
  // marcados «*WAGR» no calendário.
  { circ: "dt", nome: "1.º Torneio Drive Tour Sul", ini: "2027-01-16", fim: "2027-01-16", campo: "vilamoura-millennium", local: "Vilamoura Millennium", regiao: "Sul", link: FPG + "1o-torneio-drive-tour-sul-millenium/",
    inscricao: "Na FPG, de 18 de Dezembro de 2026 a 11 de Janeiro de 2027, às 12:00." },
  { circ: "dt", nome: "1.º Torneio Drive Tour Tejo", ini: "2027-01-17", fim: "2027-01-17", campo: "montado", local: "Montado Golf Resort", regiao: "Tejo", link: FPG + "1o-torneio-drive-tour-tejo-montado-golf-resort/" },
  { circ: "dt", nome: "1.º Torneio Drive Tour Norte", ini: "2027-01-17", fim: "2027-01-17", campo: "vale-pisao", local: "Vale Pisão", regiao: "Norte", link: FPG + "1o-torneio-drive-tour-norte-vale-pisao/",
    inscricao: "Na FPG, de 18 de Dezembro de 2026 a 11 de Janeiro de 2027, às 12:00.",
    aviso: "Mudou de campo: o Calendário Geral de 09/12/2026 dava «Oporto GC (TBC)»; a página da prova (18/12/2026) diz Vale Pisão." },
  { circ: "dt", nome: "2.º Torneio Drive Tour Sul", ini: "2027-02-06", fim: "2027-02-06", campo: "quinta-do-vale", local: "Quinta do Vale", regiao: "Sul", link: FPG + "2o-torneio-drive-tour-sul-quinta-do-vale/" },
  { circ: "dt", nome: "2.º Torneio Drive Tour Tejo", ini: "2027-03-07", fim: "2027-03-07", campo: "ncourse-105-1", local: "Oeiras Green Valley", regiao: "Tejo", link: FPG + "1o-torneio-drive-tour-tejo-oeiras-green-valley/" },
  { circ: "dt", nome: "3.º Torneio Drive Tour Sul", ini: "2027-03-27", fim: "2027-03-27", campo: "penina-resort-course", local: "Penina Resort Course", regiao: "Sul", link: FPG + "1o-torneio-drive-tour-tejo-penina-resort-course/" },
  { circ: "dt", nome: "2.º Torneio Drive Tour Norte", ini: "2027-03-30", fim: "2027-03-30", campo: "miramar", local: "CG Miramar", regiao: "Norte", link: FPG + "2o-torneio-drive-tour-tejo-cg-miramar/" },
  { circ: "dt", nome: "3.º Torneio Drive Tour Tejo", ini: "2027-04-03", fim: "2027-04-04", campo: "campo-real", local: "Dolce Campo Real", regiao: "Tejo", link: FPG + "3o-torneio-drive-tour-tejo-dolce-campo-real/" },
  { circ: "dt", nome: "3.º Torneio Drive Tour Norte", ini: "2027-04-03", fim: "2027-04-04", campo: "vidago-palace", local: "Vidago Palace", regiao: "Norte", link: FPG + "3o-torneio-drive-tour-tejo-vidago-palace/" },
  { circ: "dt", nome: "4.º Torneio Drive Tour Sul", ini: "2027-06-04", fim: "2027-06-06", campo: null, local: "Vilamoura (campo por confirmar)", regiao: "Sul", link: CAL_0912, linkRotulo: CAL_0912_ROTULO, wagr: true, wagrFonte: WAGR_0912,
    aviso: "Só no Calendário Geral da FPG de 09/12/2026, como «Vilamoura (TBC)»: Vilamoura tem vários campos e a página da prova ainda não existe." },
  { circ: "dt", nome: "4.º Torneio Drive Tour Tejo", ini: "2027-06-04", fim: "2027-06-06", campo: "ncourse-105-1", local: "Oeiras Green Valley", regiao: "Tejo", link: FPG + "4o-torneio-drive-tour-tejo-oeiras-green-valley/", wagr: true, wagrFonte: WAGR_0912 },
  { circ: "dt", nome: "4.º Torneio Drive Tour Norte", ini: "2027-06-25", fim: "2027-06-27", campo: "vale-pisao", local: "Vale Pisão", regiao: "Norte", link: CAL_1712, linkRotulo: CAL_1712_ROTULO, wagr: true, wagrFonte: "Calendário Geral FPG 2027 (actualizado a 17/12/2026): torneio assinalado «*WAGR»",
    aviso: "Mudou de data no Calendário Geral de 17/12/2026: era 4–6 de Junho, passou a 25–27 de Junho (Vale Pisão deixou de estar «a confirmar»). A página da prova ainda não existe." },
  { circ: "dt", nome: "5.º Torneio Drive Tour Sul", ini: "2027-08-04", fim: "2027-08-05", campo: "boavista", local: "Boavista", regiao: "Sul", link: FPG + "5o-torneio-drive-tour-boavista/" },
  { circ: "dt", nome: "5.º Torneio Drive Tour Tejo", ini: "2027-09-03", fim: "2027-09-04", campo: "quinta-do-peru", local: "Quinta do Peru", regiao: "Tejo", link: FPG + "5o-torneio-drive-tour-tejo-quinta-do-peru/" },
  { circ: "dt", nome: "5.º Torneio Drive Tour Norte", ini: "2027-09-25", fim: "2027-09-26", campo: "amarante", local: "Amarante (a confirmar)", regiao: "Norte", link: CAL_0912, linkRotulo: CAL_0912_ROTULO,
    aviso: "Só no Calendário Geral da FPG de 09/12/2026, com o campo «Amarante (TBC)»; a página da prova ainda não existe." },
  { circ: "dt", nome: "Final do Circuito Drive Tour", ini: "2027-10-23", fim: "2027-10-24", campo: "ncourse-105-1", local: "Oeiras Green Valley", link: CAL_0912, linkRotulo: CAL_0912_ROTULO,
    aviso: "Só no Calendário Geral da FPG de 09/12/2026; a página da prova ainda não existe. Jogam os 15 primeiros de cada região com pelo menos 3 torneios (Termos 2027)." },

  // ── Circuito Portugal Golf (ex-AQUAPOR) ──
  // Termos de Competição do 1.º ao 4.º torneio publicados a 07 e 09/12/2026 (cópias em
  // Golfe\Arquivo_GOLF\2027). Dão os metros de cada escalão, não a cor: a cor é a marca do campo
  // com os metros mais próximos (master-courses.json; diferenças até 44 m, nas Vermelhas do Morgado).
  { circ: "cpg", nome: "1.º Torneio do Circuito Portugal Golf", ini: "2027-01-09", fim: "2027-01-10", campo: "morgado-golf", local: "Morgado do Reguengo", link: FPG + "1o-torneio-do-circuito-portugal-golfe-morgado-do-reguengo/",
    regulamento: { url: UP + "2026/07/1-Torneio-Circuito-Portugal-Golf.pdf", rotulo: "Termos de Competição do 1.º Torneio (07/12/2026)", ano: 2027 },
    formato: "36 buracos em stroke play, 18 por dia.",
    voltasFonte: "Termos de Competição",
    inscricao: "Só pelo formulário online da página da prova no portal da FPG, até às 12:00 de segunda-feira, 4 de Janeiro de 2027; conta o VAC-F nessa hora. A referência Multibanco aparece na Área do Jogador (my.fpg.pt → Documentos → Docum. Pagamentos) a partir das 12:00 de 4 de Janeiro e paga-se até às 12:00 de 6 de Janeiro; sem pagamento, a inscrição é cancelada.",
    marcas: { sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" }, // sem Sub 12: o circuito não tem esse escalão (ela, 10/12/2026: «eles não falam do sub-12, não coloques»)
    marcasFonte: "Termos de Competição do 1.º Torneio (07/12/2026), que dão os metros: Sub 14 — rapazes 5760 m, raparigas 4850 m; Sub 16, Sub 18 e +18 — rapazes 6400 m, raparigas 5500 m (a Comissão Técnica pode alterá-los). A cor é a marca do Morgado com esses metros: Amarelas 5760 m, Vermelhas 4806 m, Brancas 6412 m, Azuis 5521 m. Quem tem idade de Sub 12 joga no Sub 14",
    marcasFonteCurta: "Metros dos Termos de 2027",
    anterior: "aquapor|circuito portugal" },
  // Termos do 2.º, 3.º e 4.º torneios (07 e 09/12/2026, ligados nas páginas a 14/12/2026). Repetem, por
  // lapso da FPG, as datas de pagamento do 1.º (4–6 de Janeiro): diz-se o que lá está, sem corrigir.
  { circ: "cpg", nome: "2.º Torneio do Circuito Portugal Golf", ini: "2027-02-20", fim: "2027-02-21", campo: "quinta-do-peru", local: "Quinta do Peru", link: FPG + "1o-torneio-do-circuito-portugal-golfe-morgado-do-reguengo-2/",
    regulamento: { url: UP + "2026/07/2o-Torneio-do-Circuito-Portugal-Golf-Quinta-do-Peru.pdf", rotulo: "Termos de Competição do 2.º Torneio (07/12/2026)", ano: 2027 },
    formato: "36 buracos em stroke play, 18 por dia.",
    voltasFonte: "Termos de Competição",
    inscricao: "Só pelo formulário online da página da prova no portal da FPG, até às 12:00 de segunda-feira, 15 de Fevereiro de 2027; conta o VAC-F nessa hora. Paga-se por referência Multibanco na Área do Jogador (my.fpg.pt → Documentos → Docum. Pagamentos); sem pagamento, a inscrição é cancelada. Para o pagamento, os Termos indicam as mesmas datas do 1.º torneio (das 12:00 de 4 de Janeiro às 12:00 de 6 de Janeiro).",
    marcas: { sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" },
    marcasFonte: "Termos de Competição do 2.º Torneio (07/12/2026), que dão os metros: Sub 14 — rapazes 5560 m, raparigas 4550 m; Sub 16, Sub 18 e +18 — rapazes 5970 m, raparigas 5370 m (a Comissão Técnica pode alterá-los). A cor é a marca da Quinta do Peru com esses metros: Amarelas 5564 m, Vermelhas 4529 m, Brancas 5979 m, Azuis 5377 m. Quem tem idade de Sub 12 joga no Sub 14",
    marcasFonteCurta: "Metros dos Termos de 2027",
    anterior: "aquapor|circuito portugal" },
  { circ: "cpg", nome: "3.º Torneio do Circuito Portugal Golf", ini: "2027-04-17", fim: "2027-04-18", campo: "oporto", local: "Oporto GC", link: FPG + "3o-torneio-do-circuito-portugal-golfe-oporto/",
    regulamento: { url: UP + "2026/07/3-Torneio-Circuito-Portugal-Golf.pdf", rotulo: "Termos de Competição do 3.º Torneio (09/12/2026)", ano: 2027 },
    formato: "36 buracos em stroke play, 18 por dia.",
    voltasFonte: "Termos de Competição",
    inscricao: "Só pelo formulário online da página da prova no portal da FPG, até às 12:00 de segunda-feira, 12 de Abril de 2027; conta o VAC-F nessa hora. Paga-se por referência Multibanco na Área do Jogador (my.fpg.pt → Documentos → Docum. Pagamentos); sem pagamento, a inscrição é cancelada. Para o pagamento, os Termos indicam as mesmas datas do 1.º torneio (das 12:00 de 4 de Janeiro às 12:00 de 6 de Janeiro).",
    marcas: { sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Pretas", sub16f: "Amarelas", sub18m: "Pretas", sub18f: "Amarelas" },
    marcasFonte: "Termos de Competição do 3.º Torneio (09/12/2026), que dão os metros: Sub 14 — rapazes 5400 m, raparigas 4960 m; Sub 16, Sub 18 e +18 — rapazes 5690 m, raparigas 5400 m (a Comissão Técnica pode alterá-los). A cor é a marca do Oporto com esses metros: Amarelas 5408 m, Vermelhas 4969 m, Pretas 5692 m (as Brancas têm 5640 m). Quem tem idade de Sub 12 joga no Sub 14",
    marcasFonteCurta: "Metros dos Termos de 2027",
    anterior: "aquapor|circuito portugal" },
  { circ: "cpg", nome: "4.º Torneio do Circuito Portugal Golf", ini: "2027-05-08", fim: "2027-05-09", campo: "vidago-palace", local: "Vidago Palace", link: FPG + "4o-torneio-do-circuito-portugal-golfe/",
    regulamento: { url: UP + "2026/07/4-Torneio-Circuito-Portugal-Golf.pdf", rotulo: "Termos de Competição do 4.º Torneio (07/12/2026)", ano: 2027 },
    formato: "36 buracos em stroke play, 18 por dia.",
    voltasFonte: "Termos de Competição",
    inscricao: "Só pelo formulário online da página da prova no portal da FPG, até às 12:00 de segunda-feira, 3 de Maio de 2027; conta o VAC-F nessa hora. Paga-se por referência Multibanco na Área do Jogador (my.fpg.pt → Documentos → Docum. Pagamentos); sem pagamento, a inscrição é cancelada. Para o pagamento, os Termos indicam as mesmas datas do 1.º torneio (das 12:00 de 4 de Janeiro às 12:00 de 6 de Janeiro).",
    marcas: { sub14m: "Douradas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" },
    marcasFonte: "Termos de Competição do 4.º Torneio (07/12/2026), que dão os metros: Sub 14 — rapazes 5688 m, raparigas 4790 m; Sub 16, Sub 18 e +18 — rapazes 6300 m, raparigas 5450 m (a Comissão Técnica pode alterá-los). A cor é a marca do Vidago Palace com esses metros: Douradas 5688 m, Vermelhas 4797 m, Brancas 6308 m, Azuis 5454 m. Quem tem idade de Sub 12 joga no Sub 14",
    marcasFonteCurta: "Metros dos Termos de 2027",
    anterior: "aquapor|circuito portugal" },
  { circ: "cpg", nome: "5.º Torneio do Circuito Portugal Golf", ini: "2027-07-13", fim: "2027-07-14", campo: "penina-golf-course", local: "Penina", link: FPG + "5o-torneio-do-circuito-portugal-golfe-penina/",
    aviso: "O calendário da FPG diz «Penina» e o título da página da prova diz «Penina Resort». A Penina tem dois campos de 18 buracos; aqui mostra-se o campo principal (Championship) até a FPG confirmar.",
    ref2026: { url: UP + "2025/09/1o-Torneio-do-Circuito-AQUAPOR-2026.pdf", rotulo: "Termos 2026 do circuito (AQUAPOR, Morgado)" }, anterior: "aquapor|circuito portugal" },
  { circ: "cpg", nome: "6.º Torneio do Circuito Portugal Golf", ini: "2027-11-20", fim: "2027-11-21", campo: "belas", local: "Belas Clube de Campo", link: FPG + "6o-torneio-do-circuito-portugal-golfe-belas/",
    aviso: "Os Termos dos 1.º a 4.º torneios (07 e 09/12/2026) marcam para o Belas Clube de Campo, a 20 e 21 de Novembro de 2027, a Final do circuito, só para os 48 primeiros do ranking: 6 rapazes e 6 raparigas por escalão.",
    ref2026: { url: UP + "2025/09/6o-Torneio-do-Circuito-AQUAPOR-2026-2.pdf", rotulo: "Termos 2026 (AQUAPOR, Belas)" }, anterior: "aquapor|circuito portugal" },

  // ── Torneios do Ranking Nacional (* elegível WAGR) ──
  { circ: "rn", nivel: "B", nome: "Taça Kendall", ini: "2027-04-23", fim: "2027-04-25", campo: "oporto", local: "Oporto GC", link: FPG + "taca-kendall-oporto-gc-2/", anterior: "kendall",
    links: [{ url: UP + "2024/03/kendall.pdf", rotulo: "Regulamento da prova (sem ano; o último que a FPG tem, de Mar/2024)" }],
    formato: "3 dias, segundo a página da prova na FPG (alterada a 04/12/2026); formato de 2027 por publicar.",
    aviso: "Datas alteradas pela FPG a 04/12/2026: a página da prova passou a 23–25 de Abril (3 dias; antes dizia 23–24). O calendário geral da FPG (actualizado a 17/11/2026) indica 24–25 de Abril." },
  { circ: "rn", nivel: "B", nome: "Lisbon Cup", wagr: true, wagrFonte: "Regulamento do Ranking Nacional BPI 2027: torneio elegível para o WAGR (assinalado com *)", ini: "2027-05-14", fim: "2027-05-16", campo: "lisbon-sports-club", local: "Lisbon Sports Club", link: FPG + "110o-lisbon-cup/", anterior: "lisbon cup",
    regulamento: { url: UP + "2025/09/TERMOSDECOMPETICAOLISBONCUP2026.pdf", rotulo: "Termos de Competição 2026", ano: 2026 },
    quem: "Em 2026: índice de handicap até 17,1 (homens) e 16,0 (senhoras); até 40 vagas para quem não é sócio do Lisbon Sports Club.",
    aviso: "Datas alteradas pela FPG a 04/12/2026: a página da prova passou a 14–16 de Maio (antes dizia 15–16), como o calendário geral da FPG.",
    formato: "Em 2026: 36 buracos em stroke play, em 2 dias. Para 2027 a FPG indica 3 dias (14–16 de Maio).",
    preco: "Em 2026, não sócios: 20 € até aos 24 anos · 60 € a partir dos 25.",
    precoCurto: "20 € (2026)",
    inscricao: "Em 2026: na secretaria do Lisbon Sports Club (geral@lisbonclub.com · 214 310 077) ou no site do clube, até às 17:00 de 6 de Maio (3 dias antes).",
    marcas: TODOS("Brancas", "Vermelhas"), marcasFonte: "Termos de Competição 2026", marcasFonteCurta: "Marcas do regulamento 2026" },
  { circ: "rn", nivel: "B", nome: "Aberto do Estoril", ini: "2027-05-21", fim: "2027-05-23", campo: "estoril", local: "Clube de Golf do Estoril", link: FPG + "torneio-aberto-do-estoril-2/", anterior: "estoril",
    links: [{ url: UP + "2024/03/2024_Torn.-Aberto-do-Estoril.pdf", rotulo: "Regulamento de 2024 (o último que a FPG tem)" }] },
  { circ: "rn", nivel: "B", nome: "Taça RS Yeatman", wagr: true, wagrFonte: "Regulamento do Ranking Nacional BPI 2027: torneio elegível para o WAGR (assinalado com *)", ini: "2027-06-18", fim: "2027-06-20", campo: "miramar", local: "CG Miramar", link: FPG + "taca-rs-yeatman-miramar-3/", anterior: "yeatman",
    links: [{ url: UP + "2024/03/regtaca-r-s-yeatman2024_1204.pdf", rotulo: "Termos de Competição de 2024 (os últimos que a FPG tem)" }],
    aviso: "Datas alteradas pela FPG a 04/12/2026: a página da prova passou a 18–20 de Junho (antes dizia 19–20), como o calendário geral da FPG." },
  { circ: "rn", nivel: "B", nome: "Taça Mendes D'Almeida", wagr: true, wagrFonte: "Regulamento do Ranking Nacional BPI 2027: torneio elegível para o WAGR (assinalado com *)", ini: "2027-08-13", fim: "2027-08-14", campo: "vidago-palace", local: "Vidago Palace", link: FPG + "taca-mendes-dalmeida-3/", anterior: "mendes d",
    links: [{ url: UP + "2024/03/Regulamento-Mendes-D%C2%B4almeida.pdf", rotulo: "Regulamento da prova (sem ano; o último que a FPG tem, de Mar/2024)" }],
    formato: "2 dias, segundo a página da prova na FPG (alterada a 04/12/2026); formato de 2027 por publicar.",
    aviso: "Datas alteradas pela FPG a 04/12/2026: a página da prova passou a 13–14 de Agosto (2 dias; antes dizia 14–15). O calendário geral da FPG (actualizado a 17/11/2026) indica 13–15 de Agosto." },

  // ── Drive Challenge 2027 (crianças): torneios da FPG a 04/12/2026; locais «TBC» como no calendário em PDF ──
  { circ: "dc", nome: "1.º Torneio Drive Challenge Sul", ini: "2027-01-10", fim: "2027-01-10", local: "Laguna GC", regiao: "Sul", dcCampo: "Laguna", link: FPG + "1o-torneio-drive-challenge-sul-laguna-g-c/" },
  { circ: "dc", nome: "1.º Torneio Drive Challenge Tejo", ini: "2027-01-23", fim: "2027-01-23", local: "Quinta do Peru", regiao: "Tejo", dcCampo: "Quinta do Peru", link: FPG + "1o-torneio-drive-challenge-tejo-quinta-do-peru/" },
  { circ: "dc", nome: "1.º Torneio Drive Challenge Madeira", ini: "2027-01-23", fim: "2027-01-23", local: "Palheiro", regiao: "Madeira", dcCampo: "Palheiro", link: FPG + "1o-torneio-drive-challenge-madeira-palheiro-2/" },
  { circ: "dc", nome: "2.º Torneio Drive Challenge Sul", ini: "2027-01-24", fim: "2027-01-24", local: "Millennium", regiao: "Sul", campo: "vilamoura-millennium", dcCampo: "Millenn?ium", link: FPG + "2o-torneio-drive-challenge-sul-millenium/" },
  { circ: "dc", nome: "1.º Torneio Drive Challenge Norte", ini: "2027-02-08", fim: "2027-02-08", local: "CG Miramar", regiao: "Norte", dcCampo: "^Miramar$", link: FPG + "1o-torneio-drive-challenge-norte-c-g-miramar/" },
  { circ: "dc", nome: "3.º Torneio Drive Challenge Sul", ini: "2027-02-14", fim: "2027-02-14", local: "Amendoeira", regiao: "Sul", dcCampo: "Faldo Course|O.?Connor", link: FPG + "3o-torneio-drive-challenge-sul-2/" },
  { circ: "dc", nome: "2.º Torneio Drive Challenge Tejo", ini: "2027-02-27", fim: "2027-02-27", local: "Montado (buracos 1 a 9)", regiao: "Tejo", dcCampo: "^Montado$", noves: "1-9", link: FPG + "2o-torneio-drive-challenge-tejo-montado-2/" },
  { circ: "dc", nome: "2.º Torneio Drive Challenge Madeira", ini: "2027-02-27", fim: "2027-02-27", local: "Santo da Serra", regiao: "Madeira", dcCampo: "Santo da Serra", link: FPG + "2o-torneio-drive-challenge-madeira-santo-da-serra-2/" },
  { circ: "dc", nome: "3.º Torneio Drive Challenge Tejo", ini: "2027-03-20", fim: "2027-03-20", local: "Estoril Blue Course", regiao: "Tejo", dcCampo: "Estoril Blue", link: FPG + "3o-torneio-drive-challenge-tejo-estoril-blue-course/" },
  { circ: "dc", nome: "3.º Torneio Drive Challenge Madeira", ini: "2027-03-20", fim: "2027-03-20", local: "Santo da Serra", regiao: "Madeira", dcCampo: "Santo da Serra", link: FPG + "5o-torneio-drive-challenge-madeira-santo-da-serra-3/" },
  { circ: "dc", nome: "2.º Torneio Drive Challenge Norte", ini: "2027-03-21", fim: "2027-03-21", local: "Vidago Palace", regiao: "Norte", dcCampo: "Vidago", link: FPG + "2o-torneio-drive-challenge-norte-vidago-palace/" },
  { circ: "dc", nome: "4.º Torneio Drive Challenge Sul", ini: "2027-04-11", fim: "2027-04-11", local: "Penina Resort", regiao: "Sul", dcCampo: "Penina Resort", link: FPG + "4o-torneio-drive-challenge-sul-penina-resort-2/" },
  { circ: "dc", nome: "3.º Torneio Drive Challenge Norte", ini: "2027-04-11", fim: "2027-04-11", local: "Por confirmar (no calendário da FPG: Estela GC)", regiao: "Norte", dcCampo: "^Estela$", link: FPG + "3o-torneio-drive-challenge-norte-tbc/" },
  { circ: "dc", nome: "4.º Torneio Drive Challenge Norte", ini: "2027-04-24", fim: "2027-04-25", local: "Quinta da Barca", regiao: "Norte", dcCampo: "Quinta da Barca", link: FPG + "5o-torneio-drive-challenge-norte-quinta-da-barca/" },
  { circ: "dc", nome: "4.º Torneio Drive Challenge Tejo", ini: "2027-04-24", fim: "2027-04-25", local: "Oeiras Valley", regiao: "Tejo", campo: "ncourse-105-1", dcCampo: "^Oeiras", link: FPG + "4o-torneio-drive-challenge-tejo-oeiras-valley/" },
  { circ: "dc", nome: "4.º Torneio Drive Challenge Madeira", ini: "2027-04-24", fim: "2027-04-25", local: "Porto Santo", regiao: "Madeira", dcCampo: "Porto Santo", link: FPG + "4o-torneio-drive-challenge-madeira-porto-santo-3/" },
  { circ: "dc", nome: "5.º Torneio Drive Challenge Norte", ini: "2027-05-22", fim: "2027-05-22", local: "Vale Pisão", regiao: "Norte", dcCampo: "Vale Pis", link: FPG + "4o-torneio-drive-challenge-norte-vale-pisao-3/" },
  { circ: "dc", nome: "5.º Torneio Drive Challenge Tejo", ini: "2027-05-22", fim: "2027-05-22", local: "Belas Clube de Campo", regiao: "Tejo", dcCampo: "^Belas$", link: FPG + "5o-torneio-drive-challenge-tejo-power-by-belas-clube-de-campo-golf-course-belas-c-c/" },
  { circ: "dc", nome: "5.º Torneio Drive Challenge Madeira", ini: "2027-05-22", fim: "2027-05-22", local: "Palheiro", regiao: "Madeira", dcCampo: "Palheiro", link: FPG + "3o-torneio-drive-challenge-madeira-palheiro-2/" },
  { circ: "dc", nome: "5.º Torneio Drive Challenge Sul", ini: "2027-05-23", fim: "2027-05-23", local: "Pine Cliffs", regiao: "Sul", dcCampo: "Pine Cliffs", link: FPG + "5o-torneio-drive-challenge-sul-pine-cliffs/" },
  { circ: "dc", nome: "6.º Torneio Drive Challenge Norte", ini: "2027-06-26", fim: "2027-06-27", local: "City Golfe", regiao: "Norte", link: FPG + "6o-torneio-drive-challenge-norte-city-golfe/" },
  { circ: "dc", nome: "6.º Torneio Drive Challenge Tejo", ini: "2027-06-26", fim: "2027-06-26", local: "Montado (buracos 10 a 18)", regiao: "Tejo", dcCampo: "^Montado$", noves: "10-18", link: FPG + "6o-torneio-drive-challenge-tejo-montado/" },
  { circ: "dc", nome: "6.º Torneio Drive Challenge Madeira", ini: "2027-06-26", fim: "2027-06-26", local: "Porto Santo", regiao: "Madeira", dcCampo: "Porto Santo", link: FPG + "6o-torneio-drive-challenge-madeira-porto-santo-2/" },
  { circ: "dc", nome: "6.º Torneio Drive Challenge Sul", ini: "2027-06-27", fim: "2027-06-27", local: "Vila Sol", regiao: "Sul", dcCampo: "Vila Sol", link: FPG + "6o-torneio-drive-challenge-sul-vila-sol-2/" },
  { circ: "dc", nome: "7.º Torneio Drive Challenge Madeira", ini: "2027-07-03", fim: "2027-07-03", local: "Santo da Serra", regiao: "Madeira", dcCampo: "Santo da Serra", link: FPG + "7o-torneio-drive-challenge-madeira-santo-da-serra-2/" },
  { circ: "dc", nome: "7.º Torneio Drive Challenge Sul", ini: "2027-07-10", fim: "2027-07-11", local: "Benamor", regiao: "Sul", dcCampo: "Benamor", link: FPG + "7o-torneio-drive-challenge-sul/" },
  { circ: "dc", nome: "7.º Torneio Drive Challenge Tejo", ini: "2027-07-10", fim: "2027-07-10", local: "Por confirmar (no calendário da FPG: Lisbon SC)", regiao: "Tejo", dcCampo: "Lisbon Sports Club", link: FPG + "7o-torneio-drive-challenge-tejo/" },
  { circ: "dc", nome: "Final Regional Drive Challenge Madeira", ini: "2027-07-11", fim: "2027-07-11", local: "Porto Santo", regiao: "Madeira", dcCampo: "Porto Santo", link: FPG + "final-regional-drive-challenge-madeira-porto-santo-2/", formato: "Final Regional: 9 buracos em stroke play, com resultado máximo de 10 pancadas por buraco.", preco: "10 €", precoCurto: "10 €", inscricao: "Automática para os apurados (os 15 primeiros de cada escalão do ranking gross da região, com pelo menos 3 torneios)." },
  { circ: "dc", nome: "Final Regional Drive Challenge Norte", ini: "2027-09-05", fim: "2027-09-05", local: "Oporto GC", regiao: "Norte", dcCampo: "^Oporto$", link: FPG + "final-regional-drive-challenge-norte-oporto-g-c/", formato: "Final Regional: 9 buracos em stroke play, com resultado máximo de 10 pancadas por buraco.", preco: "10 €", precoCurto: "10 €", inscricao: "Automática para os apurados (os 15 primeiros de cada escalão do ranking gross da região, com pelo menos 3 torneios)." },
  { circ: "dc", nome: "Final Regional Drive Challenge Tejo", ini: "2027-09-10", fim: "2027-09-10", local: "Oeiras Valley", regiao: "Tejo", campo: "ncourse-105-1", dcCampo: "^Oeiras", link: FPG + "final-regional-drive-challenge-tejo-oeiras-valley/", formato: "Final Regional: 9 buracos em stroke play, com resultado máximo de 10 pancadas por buraco.", preco: "10 €", precoCurto: "10 €", inscricao: "Automática para os apurados (os 15 primeiros de cada escalão do ranking gross da região, com pelo menos 3 torneios)." },
  { circ: "dc", nome: "Final Regional Drive Challenge Sul", ini: "2027-09-12", fim: "2027-09-12", local: "Quinta do Vale", regiao: "Sul", dcCampo: "Quinta do Vale", link: FPG + "final-regional-drive-challenge-sul-quinta-do-vale/", formato: "Final Regional: 9 buracos em stroke play, com resultado máximo de 10 pancadas por buraco.", preco: "10 €", precoCurto: "10 €", inscricao: "Automática para os apurados (os 15 primeiros de cada escalão do ranking gross da região, com pelo menos 3 torneios)." },
  { circ: "dc", nome: "Final Nacional Drive Challenge", ini: "2027-10-09", fim: "2027-10-10", local: "Local por anunciar", regiao: null, link: null,
    formato: "18 buracos em stroke play (Sub 10: 9), com resultado máximo de 10 pancadas por buraco.", preco: null, precoCurto: null,
    inscricao: "Automática para os apurados: o 1.º e o 2.º do ranking gross e o 1.º do ranking net de cada escalão e região. Ainda sem página na FPG (data do calendário em PDF de 17/11/2026).",
    marcas: { sub12m: "Vermelhas", sub12f: "Vermelhas", sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Vermelhas", sub18m: "Brancas", sub18f: "Vermelhas" },
    marcasFonte: "Termos de Competição 2027 — Final Nacional", marcasFonteCurta: "Marcas da Final Nacional (Termos 2027)" },

  // As outras provas do Ranking Nacional BPI 2027 com data no calendário da FPG (pedido dela a 04/12/2026:
  // «todas as provas do ranking deveriam aparecer lá, e com o nível»). Sem regulamento de 2027 ainda.
  { circ: "rn", nivel: "A", nome: "Campeonato Nacional Absoluto", wagr2026: "Campeonato Nacional Absoluto KIA, 4–7 Jun 2026", ini: "2027-06-10", fim: "2027-06-13", campo: "royal-obidos", local: "Royal Óbidos", anterior: "campeonato nacional absoluto", link: FPG + "campeonato-nacional-absoluto-royal-obidos/",
    nivelNota: "Em 2027 com o patrocínio Lexus.",
    quem: "Escalão absoluto. Regulamento de 2027 por publicar." },
  { circ: "rn", nivel: "C", nome: "Campeonato Nacional de Clubes – Solverde", wagr2026: "Campeonato Nacional de Clubes Solverde, 28 Ago 2026", ini: "2027-09-08", fim: "2027-09-11", campo: "oporto", local: "Oporto GC", anterior: "nacional de clubes solverde", link: FPG + "campeonato-nacional-de-clubes-solverde-oporto/",
    nivelNota: "Conta só a fase de stroke play.",
    quem: "Equipas dos clubes. Regulamento de 2027 por publicar." },
  { circ: "rn", nivel: "A", nome: "Taça da Federação Portuguesa de Golfe – BPI", wagr2026: "Portuguese Federation Cup – BPI, 3 Out 2026", ini: "2027-10-07", fim: "2027-10-10", campo: "santo-estevao-golf", local: "Santo Estêvão", anterior: "ta[cç]a da federa[cç][aã]o portuguesa", link: FPG + "taca-da-federacao-portuguesa-de-golfe-bpi-tba/",
    nivelNota: "A fase de stroke play conta também, à parte, no Nível C (125 pontos ao 1.º).",
    quem: "Escalão absoluto. Regulamento de 2027 por publicar.",
    formato: "4 dias, segundo o calendário da FPG; em 2026 foi stroke play e match play. Formato de 2027 por publicar." },

  // ── Nacionais de jovens ──
  { circ: "nac", nome: "Campeonato Nacional de Clubes Sub 14 & Sub 18", wagr: "Sub 18", wagrFonte: "Termos de Competição 2026: o Sub 18 conta para o WAGR", voltas: 3, voltasFonte: "Termos 2026", ini: "2027-03-23", fim: "2027-03-25", campo: "montado", local: "Montado Golf Resort", link: FPG + "campeonato-nacional-de-clubes-sub14-sub-18-montado/",
    regulamento: { url: UP + "2025/09/Campeonato-Nacional-de-Clubes-Sub-14-Sub-18-2026.pdf", rotulo: "Termos de Competição 2026", ano: 2026 },
    quem: "Equipas de clube: 4 jogadores amadores e 1 suplente facultativo (podem ser mistas). No regulamento de 2026: Sub-14 — «jogadores nascidos até 2012»; Sub-18 — «jogadores nascidos até 2008». Até 2 equipas por clube e escalão; os jogadores têm de ter como clube de filiação o clube que representam.",
    formato: "54 buracos em stroke play (18 por dia); em cada dia contam os 3 melhores resultados da equipa. Máximo de 10 pancadas por buraco.",
    preco: "160 € por equipa (2026).",
    precoCurto: "160 €/equipa (2026)",
    inscricao: "Pelo clube, online na página da FPG; em 2026 fechavam na segunda-feira da semana anterior, às 12:00.",
    regras: ["Só o capitão pode dar conselho; caddies só da mesma equipa e escalão, ou o capitão.", "O Sub 18 conta para o WAGR.",
      "Máximo de 30 equipas nos dois escalões: saem primeiro as equipas B e depois as de maior soma dos 3 índices mais baixos."],
    marcas: { sub12m: "Amarelas", sub14m: "Amarelas", sub12f: "Vermelhas", sub14f: "Vermelhas", sub16m: "Brancas", sub18m: "Brancas", sub16f: "Amarelas", sub18f: "Amarelas" },
    marcasFonte: "Termos de Competição 2026 (Sub 14: Vermelhas/Amarelas · Sub 18: Brancas/Amarelas); o Sub 12 joga no Sub 14 e o Sub 16 no Sub 18", marcasFonteCurta: "Marcas do regulamento 2026" },
  { circ: "nac", nome: "Campeonato Nacional de 2.ª, 3.ª e 4.ª Categorias", voltas: 2, voltasFonte: "Termos 2026", ini: "2027-04-10", fim: "2027-04-11", campo: "montebelo-caramulo-1-18", local: "Montebelo (Viseu)", link: FPG + "campeonato-nacional-de-2a-3a-e-4a-categorias-montebelo/",
    aviso: "O Montebelo tem 27 buracos; aqui mostra-se a combinação Caramulo (1-18), a mais jogada. A combinação da prova está por confirmar.",
    regulamento: { url: UP + "2025/09/Campeonato-Nacional-de-2a-3a-e-4o-Categorias-2026.pdf", rotulo: "Termos de Competição 2026", ano: 2026 },
    quem: "Amadores de qualquer idade com índice de handicap entre 5,1 e 27,0: 2.ª categoria 5,1–12,0 · 3.ª 12,1–19,0 · 4.ª 19,1–27,0.",
    formato: "36 buracos em stroke play (18 por dia), com máximo de 10 pancadas por buraco.",
    preco: "35 € até aos 24 anos · 65 € a partir dos 25 (2026).",
    precoCurto: "35 € (2026)",
    inscricao: "Online, na página da FPG; em 2026 fechavam na segunda-feira da semana da prova, às 12:00.",
    regras: ["Até 108 jogadores (18 homens e 18 senhoras por categoria)."],
    marcas: TODOS("Amarelas", "Vermelhas"), marcasFonte: "Termos de Competição 2026", marcasFonteCurta: "Marcas do regulamento 2026" },
  { circ: "nac", nome: "Campeonato Nacional de Jovens", wagr2026: "Campeonato Nacional de Jovens, 1 Mai 2026", voltas: 3, voltasFonte: "Termos 2026", ini: "2027-04-30", fim: "2027-05-02", campo: "troia-golf", local: "Troia Golf", link: FPG + "campeonato-nacional-de-jovens-sub10-12-14-16-18-tbc/",
    aviso: "O calendário da FPG põe o campeonato em Tróia; a página da prova ainda diz «TBA».",
    regulamento: { url: UP + "2025/09/Campeonato_Nacional_de_Jovens_Sub18-a-Sub-10.pdf", rotulo: "Termos de Competição 2026", ano: 2026 },
    quem: "Sub 18, Sub 16, Sub 14, Sub 12 e Sub 10, com índice de handicap máximo de 9,0 · 12,0 · 16,0 · 36,0 · 50,0. Os Sub 14, Sub 12 e Sub 10 têm de ter jogado e acabado pelo menos 3 torneios Drive Challenge ou Drive Tour nos últimos 12 meses (ou o Campeonato Nacional de Jovens).",
    formato: "Sub 18, 16, 14 e 12: 54 buracos em stroke play (18 por dia), sem corte; o Sub 12 com máximo de 10 pancadas. Sub 10: 27 buracos (9 por dia), também com máximo de 10 pancadas e sem corte.",
    preco: "Gratuito em 2026; quem cancela depois de publicado o draw paga 10 €.",
    precoCurto: "Gratuito (2026)",
    inscricao: "Online, na página da FPG; em 2026 fechavam na segunda-feira antes do campeonato, às 12:00.",
    regras: ["30 jogadores por escalão (15 rapazes e 15 raparigas); com vagas a sobrar, passam primeiro para o mesmo escalão.", "Com menos de 3 inscritos num escalão, esses jogadores podem jogar no escalão do mesmo género imediatamente acima.", "Não são permitidos caddies.", "O título de Campeão Nacional só pode ser entregue a cidadãos nacionais."],
    marcas: { sub12m: "Vermelhas", sub12f: "Vermelhas", sub14m: "Amarelas", sub14f: "Vermelhas", sub16m: "Brancas", sub16f: "Azuis", sub18m: "Brancas", sub18f: "Azuis" },
    marcasFonte: "Termos de Competição 2026 (Sub 10: Verdes)", marcasFonteCurta: "Marcas do regulamento 2026" },

  // ── PJA: os torneios que contaram para o ranking PJA em 2026 ──
  // O Miramar já tem data em 2027 (calendário FPG); os outros entram sem datas, um
  // de cada vez («quero uma entrada para cada um destes torneios»), com o campo de
  // 2026 e as marcas de cada escalão lidas nos cartões.
  { circ: "pja", nome: "Miramar Junior Open", wagr2026: "Miramar Junior Open U25, 19 Ago 2026", ini: "2027-08-25", fim: "2027-08-27", campo: "miramar", local: "CG Miramar", link: FPG + "miramar-junior-open-2/",
    anteriorEscalao: "miramar intern", voltas: 3, formato: "Em 2026 (Miramar Internacional Open U25): 3 voltas de stroke play.",
    quem: "Torneio que contou para o ranking PJA em 2026 (como Miramar Internacional Open U25). Regulamento de 2027 por publicar." },
  // Datas do cartaz de 2027 (Instagram greatgolf_, mandado por ela a 30/11/2026): 29–31 Jul, Vilamoura, Sub 12 / Sub 14 e WAGR.
  { circ: "pja", nome: "Greatgolf Junior Open", substitui: "Greatgolf Junior Open", ini: "2027-07-29", fim: "2027-07-31", campo: "vilamoura-laguna", local: "Vilamoura",
    link: FPG + "great-golf-junior-open-2026-laguna-golf-vilamoura/", linkRotulo: "Página da edição de 2026 na FPG",
    anteriorEscalao: "greatgolf", voltas: 3, voltasFonte: "como em 2026", wagr: true, wagrFonte: "Cartaz de 2027: uma classificação conta para o WAGR",
    quem: "Com a Fundação Luís Figo: classificações Sub 12, Sub 14 e uma classificação que conta para o WAGR (cartaz de 2027). Contou para o ranking PJA em 2026. Regulamento de 2027 por publicar.",
    formato: "Em 2026: 3 voltas de stroke play.",
    aviso: "O cartaz de 2027 diz só «Vilamoura»; em 2026 jogou-se no Laguna, que é o campo mostrado aqui até a organização confirmar." },
  // Página na FPG criada a 10/12/2026 (31/08–02/09/2027, ainda sem Termos); acrescentada a pedido dela a
  // 15/12/2026. Em 2026 (6–8/07, 004/10580 Escalão A e 10581 Escalão B) esteve no calendário do PJA mas
  // não contou para o ranking — a nota pública é a de PJA_NOTAS (ranking-pja/pja-rules.mjs); o texto
  // aqui é o mesmo, em registo formal. Campo: o de 18 buracos do Estoril (par 69), onde se jogaram as
  // edições de 2023 a 2026 (a imagem da página da FPG é do Blue Course). Nos cartões de 2026 os nomes
  // vêm como «T.V.P.M.».
  { circ: "pja", nome: "Taça Visconde de Pereira Machado", ini: "2027-08-31", fim: "2027-09-02", campo: "estoril", local: "Golf do Estoril", link: FPG + "campeonato-juvenil-taca-visconde-de-pereira-machado-estoril/",
    anteriorEscalao: "T\\.V\\.P\\.M|Visconde", voltas: 3, voltasFonte: "como em 2026 (Escalão A)",
    quem: "Campeonato Juvenil — Taça Visconde de Pereira Machado. Em 2026 esteve no calendário do PJA, mas não contou para o ranking: os tees de partida utilizados não corresponderam aos estabelecidos para as restantes provas do circuito. Termos de 2027 por publicar.",
    formato: "Em 2026: Escalão A em 3 voltas de stroke play; Escalão B, o dos mais novos, em 2 voltas." },
  { circ: "pja", nome: "Torneios do PJA 2026 sem data em 2027", semDatas: true, tipo: "pja2026" },

  // ── Global Junior Golf — provas em Portugal (fichas em docs/torneios-intl-2027) ──
  { circ: "gjg", nome: "GJG Algarve Season Opener 2027", ini: "2027-01-03", fim: "2027-01-05", campo: "quinta-de-cima", local: "Quinta da Ria — Quinta de Cima", ficha: "GJG Algarve Season Opener 2027",
    preco: "362 € para quem fica no Octant Praia Verde, 399 € para quem não fica: treino e 3 voltas, trolley e range nos 4 dias, jantar de boas-vindas, transfer do hotel e água/fruta.", precoCurto: "362–399 €" },
  { circ: "gjg", nome: "GJG Lisboa Junior Games 2027", ini: "2027-02-01", fim: "2027-02-03", campo: "montado", local: "Montado Golf Resort", ficha: "GJG Lisboa Junior Games 2027", precoCurto: "375 €" },
  { circ: "gjg", nome: "GJG Blue Carpet Junior Classics 2027", ini: "2027-02-05", fim: "2027-02-07", campo: "montado", local: "Montado Golf Resort", ficha: "GJG Blue Carpet Junior Classics 2027", precoCurto: "375 €" },
  { circ: "gjg", nome: "GJG Portuguese Juniors International 2027", ini: "2027-02-09", fim: "2027-02-11", campo: "ncourse-002-1", local: "Praia d'El Rey", ficha: "GJG Portuguese Juniors International 2027",
    preco: "392 € por pessoa, só o torneio, pagos ao Praia D'El Rey: treino e 3 voltas, trolley manual, bolas de aquecimento e 1 jantar. Os pacotes de hotel são opcionais.", precoCurto: "392 €",
    aviso: "A página da prova na GJG indica 6434 m para a marca dos rapazes (62); o cartão do campo dá 6158 m à marca mais comprida." },
  { circ: "gjg", nome: "#WeAreGlobalJuniorGolf Open 2027", ini: "2027-02-13", fim: "2027-02-15", campo: "west-cliffs", local: "West Cliffs", ficha: "#WeAreGlobalJuniorGolf Open 2027",
    preco: "392 € por pessoa, só o torneio, pagos ao Praia D'El Rey: treino e 3 voltas, trolley manual, bolas de aquecimento e 1 jantar. Os pacotes de hotel são opcionais.", precoCurto: "392 €" },
  { circ: "gjg", nome: "GJG OoM Junior Open 2027", ini: "2027-02-17", fim: "2027-02-19", campo: "royal-obidos", local: "Royal Óbidos", ficha: "GJG OoM Junior Open 2027",
    preco: "266 € («golf only»): treino e 3 voltas, range e 1 jantar.", precoCurto: "266 €" },
  { circ: "gjg", nome: "GJG Madeira Juniors International 2027", ini: "2027-02-26", fim: "2027-02-28", campo: "palheiro-golf", local: "Palheiro Golf", ficha: "GJG Madeira Juniors International 2027", precoCurto: "310 €" },
  { circ: "gjg", nome: "GJG Spring Junior Games 2027", ini: "2027-03-26", fim: "2027-03-28", campo: "pga-aroeira-no2", local: "PGA Aroeira 2", ficha: "GJG Spring Junior Games 2027 (Portugal)", precoCurto: "385 €" },
  { circ: "gjg", nome: "GJG Juniors International 2027", ini: "2027-03-30", fim: "2027-04-01", campo: "pga-aroeira-no1", local: "PGA Aroeira 1", ficha: "GJG Juniors International 2027 (Portugal)", precoCurto: "385 €" },

  // ── Campeonatos internacionais organizados pela FPG ──
  // Castro Marim U14: treino a 3/12, voltas a 4, 5 e 6/12 (Termos); no calendário da app começa no treino (`calIni`).
  // Marcas dos Termos: rapazes Amarelas, raparigas Vermelhas (CASTRO_MARIM_U14_TEE_RULE em src/utils/teeRegulation.ts).
  { circ: "intl", nome: "2nd Castro Marim Portuguese International U14 Championship", ini: "2026-12-04", fim: "2026-12-06", calIni: "2026-12-03", campo: "quinta-do-vale", local: "Quinta do Vale",
    link: FPG + "2nd-portuguese-international-u14-championship/",
    regulamento: { url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/2nd-Castro-Marim-Term-Of-Competition.pdf", rotulo: "Termos da Competição", ano: 2026 },
    quem: "Rapazes e raparigas Sub-14.",
    formato: "54 buracos em stroke play (18 por dia), com volta de treino na véspera.",
    inscricao: "Pelo formulário da página da prova na FPG; fechadas.",
    voltas: 3, voltasFonte: "Termos da Competição",
    marcas: { sub12m: "Amarelas", sub14m: "Amarelas", sub12f: "Vermelhas", sub14f: "Vermelhas" },
    marcasFonte: "Termos da Competição: rapazes das Amarelas, raparigas das Vermelhas",
    marcasFonteCurta: "Marcas dos Termos",
    // Resultados: as chaves do public/data/resultados-ao-vivo.json (rapazes, raparigas).
    aoVivo: ["000-90872", "000-90873"] },

  // ── Portugal Junior Tour 2026/27 (portugaljuniortour.pt/schedule) ──
  { circ: "pjt", nome: "Morgado International Junior Classic", ini: "2026-12-04", fim: "2026-12-06", campo: "morgado-golf", local: "NAU Morgado", link: FPG + "morgado-international-junior-classic/", inscricao: "No site do circuito; fecharam a 1 de Novembro de 2026, às 18:00.",
    // Os Termos não dizem as marcas; o draw da R1 no GolfBox (03/12/2026) diz: rapazes U23 das
    // Brancas, rapazes U14 e todas as raparigas das Azuis (Mariana, 03/12/2026).
    marcas: MARCAS_MORGADO_PJT,
    marcasFonte: "Draw da 1.ª volta no GolfBox (3 de Dezembro de 2026): rapazes U23 das Brancas, rapazes U14 e todas as raparigas das Azuis",
    marcasFonteCurta: "Marcas do draw da 1.ª volta",
    // Resultados ao vivo/finais: as chaves do public/data/resultados-ao-vivo.json (rapazes, raparigas).
    aoVivo: ["966-96601", "966-96602"] },
  { circ: "pjt", nome: "Millennium International Junior Classic", ini: "2027-01-04", fim: "2027-01-06", campo: "vilamoura-millennium", marcas: MARCAS_MORGADO_PJT, marcasFonte: "Prováveis: como no Morgado International Junior Classic de 4–6 de Dezembro de 2026 (o mesmo circuito; draw da 1.ª volta no GolfBox): rapazes U23 das Brancas, rapazes U14 e todas as raparigas das Azuis. Os Termos desta prova não dizem as marcas; a confirmar no draw", marcasFonteCurta: "Prováveis (como no Morgado de Dez. 2026)", local: "Millennium Vilamoura", link: FPG + "millennium-international-junior-classic/", inscricao: "No site do circuito (portugaljuniortour.pt), até 15 de Dezembro de 2026, às 18:00." },
  { circ: "pjt", nome: "Laguna International Junior Classic", ini: "2027-01-09", fim: "2027-01-11", campo: "vilamoura-laguna", marcas: MARCAS_MORGADO_PJT, marcasFonte: "Prováveis: como no Morgado International Junior Classic de 4–6 de Dezembro de 2026 (o mesmo circuito; draw da 1.ª volta no GolfBox): rapazes U23 das Brancas, rapazes U14 e todas as raparigas das Azuis. Os Termos desta prova não dizem as marcas; a confirmar no draw", marcasFonteCurta: "Prováveis (como no Morgado de Dez. 2026)", local: "Laguna Vilamoura", link: FPG + "laguna-international-junior-classic/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Dezembro de 2026, às 18:00." },
  { circ: "pjt", nome: "Vilamoura International Junior Championship", ini: "2027-01-14", fim: "2027-01-16", campo: "ncourse-008-1", local: "Pinhal Vilamoura", link: FPG + "vilamoura-international-junior-championship/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Dezembro de 2026, às 18:00.",
    quem: "Portugal Junior Tour 2026/27: para menores de 21 (classificação geral dos 14 aos 21 anos), handicap máximo 10,0; sem competição Sub-14. Prémios do 1.º ao 3.º U21.",
    regulamento: { url: "https://portugaljuniortour.pt/events/portuguese-international-u16-championship/terms", rotulo: "Termos da prova (PJT)", ano: 2027 } },
  { circ: "pjt", nome: "Palmares International Junior Classic", ini: "2027-01-22", fim: "2027-01-24", campo: null, local: "Palmares", link: FPG + "palmares-international-junior-classic/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00.", aviso: "O Palmares tem 27 buracos; a combinação está por confirmar." },
  { circ: "pjt", nome: "Palmares International Junior Classic II", ini: "2027-01-27", fim: "2027-01-29", campo: null, local: "Palmares", link: FPG + "palmares-international-junior-classic-ii/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00.", aviso: "O Palmares tem 27 buracos; a combinação está por confirmar." },
  { circ: "pjt", nome: "Morgado International Junior Classic II", ini: "2027-02-05", fim: "2027-02-07", campo: "morgado-golf", local: "NAU Morgado", marcas: MARCAS_MORGADO_PJT, marcasFonte: "Como no Morgado International Junior Classic de 4–6 de Dezembro de 2026 (o mesmo circuito e o mesmo campo), pelo draw da 1.ª volta no GolfBox: rapazes U23 das Brancas, rapazes U14 e todas as raparigas das Azuis. A confirmar no draw desta prova", marcasFonteCurta: "Marcas do Morgado de Dez. 2026", link: FPG + "morgado-international-junior-classic-ii/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00." },
  { circ: "pjt", nome: "Palmares International Junior Classic III", ini: "2027-02-10", fim: "2027-02-12", campo: null, local: "Palmares", link: FPG + "palmares-international-junior-classic-iii/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00.", aviso: "O Palmares tem 27 buracos; a combinação está por confirmar." },
  { circ: "pjt", nome: "Morgado International Junior Classic III", ini: "2027-02-17", fim: "2027-02-19", campo: "morgado-golf", local: "NAU Morgado", marcas: MARCAS_MORGADO_PJT, marcasFonte: "Como no Morgado International Junior Classic de 4–6 de Dezembro de 2026 (o mesmo circuito e o mesmo campo), pelo draw da 1.ª volta no GolfBox: rapazes U23 das Brancas, rapazes U14 e todas as raparigas das Azuis. A confirmar no draw desta prova", marcasFonteCurta: "Marcas do Morgado de Dez. 2026", link: FPG + "morgado-international-junior-classic-ii-2/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00." },
  { circ: "pjt", nome: "Álamos International Junior Classic II", ini: "2027-02-22", fim: "2027-02-24", campo: "alamos-golf", local: "NAU Álamos", link: FPG + "alamos-international-junior-classic/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Janeiro de 2027, às 18:00." },
  { circ: "pjt", nome: "Óbidos International Junior Championship", ini: "2027-03-05", fim: "2027-03-07", campo: "bom-sucesso", local: "Guardian Bom Sucesso", link: FPG + "obidos-international-junior-championship/", inscricao: "No site do circuito (portugaljuniortour.pt), até 1 de Fevereiro de 2027, às 18:00.",
    quem: "Portugal Junior Tour 2026/27: para menores de 18 (classificação geral dos 14 aos 18 anos).",
    regulamento: { url: "https://portugaljuniortour.pt/events/portuguese-international-u18-championship/terms", rotulo: "Termos da prova (PJT)", ano: 2027 } },
  { circ: "pjt", nome: "Palmares International Junior Classic IV", ini: "2027-03-21", fim: "2027-03-23", campo: null, local: "Palmares", link: FPG + "palmares-international-junior-classic-iv/", preco: null, precoCurto: null, inscricao: "No site do circuito (a página da prova ainda não foi publicada).", aviso: "O Palmares tem 27 buracos; a combinação está por confirmar. A página da prova no site do Portugal Junior Tour ainda não foi publicada." },
  { circ: "pjt", nome: "Lagos International Junior Championship / PJT Grand Final", ini: "2027-03-26", fim: "2027-03-28", campo: null, local: "Palmares", link: FPG + "pjt-grand-final/", preco: null, precoCurto: null, inscricao: "No site do circuito (a página da prova ainda não foi publicada).", aviso: "O Palmares tem 27 buracos; a combinação está por confirmar. A página da prova no site do Portugal Junior Tour ainda não foi publicada." },
];

const ESCALOES = [
  { id: "sub12", nome: "Sub-12" },
  { id: "sub14", nome: "Sub-14" },
  { id: "sub16", nome: "Sub-16" },
  { id: "sub18", nome: "Sub-18" },
];

module.exports = { CIRCUITOS, PROVAS, ESCALOES, RN_NIVEIS, RANKING_NACIONAL };
