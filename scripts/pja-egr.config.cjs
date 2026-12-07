/**
 * pja-egr.config.cjs — circuitos e quem pode entrar, para o separador
 * «🇪🇺 Probabilidade de pontuar no EGR» do ranking PJA (build-pja-egr.js).
 *
 * circuitos: a 1.ª regex do escalão (esc) que bate no nome da prova do EGR dá o
 *   circuito; «mesma» = o mesmo torneio noutro quadro (Irish U16 = Irish U14),
 *   os «*_outras» apanham o resto do escalão.
 * elegibilidade: estado (sim = aberta · condicao = com limite · nao = fechada ·
 *   selecao · confirmar · varia), texto para o público (sem nomes de jogadores),
 *   datas2027, hcp = HCP máximo de entrada, choca = circuitos nos mesmos dias em 2027.
 * Fontes: regulamentos 2026, calendário EGA 2027 e páginas das provas (07/12/2026).
 */
"use strict";
const CIRCUITOS = [
 {
  "chave": "reid",
  "regex": "Reid Trophy|English U14",
  "nome": "English U14 — Reid Trophy (Major)",
  "pais": "Inglaterra",
  "esc": "U14"
 },
 {
  "chave": "north_eng",
  "regex": "North of England U14",
  "nome": "North of England U14 Junior Stroke Play",
  "pais": "Inglaterra",
  "esc": "U14"
 },
 {
  "chave": "midlands",
  "regex": "Midlands Boys U14",
  "nome": "Midlands Boys U14 County Championship",
  "pais": "Inglaterra",
  "esc": "U14"
 },
 {
  "chave": "douglas",
  "regex": "Douglas Johns",
  "nome": "Douglas Johns Trophy (U15)",
  "pais": "Inglaterra",
  "esc": "U14"
 },
 {
  "chave": "faldo14",
  "regex": "Faldo Junior Tour U14",
  "nome": "Faldo Junior Tour U14 (Inglaterra)",
  "pais": "Inglaterra",
  "esc": "U14"
 },
 {
  "chave": "scot14",
  "regex": "Scottish U14|Scottish Under 14",
  "nome": "Scottish U14 Open (misto, Major)",
  "pais": "Escócia",
  "esc": "U14"
 },
 {
  "chave": "sgf",
  "regex": "SGF",
  "nome": "SGF U15 Championship (Stephen Gallacher)",
  "pais": "Escócia",
  "esc": "U14"
 },
 {
  "chave": "welsh",
  "regex": "Welsh U",
  "nome": "Welsh U14 Closed",
  "pais": "País de Gales",
  "esc": "U14"
 },
 {
  "chave": "rock",
  "regex": "Robert Rock|European Masters U14",
  "nome": "Rock Golf League — World WAGR Series U14",
  "pais": "Espanha/Escócia",
  "esc": "U14"
 },
 {
  "chave": "irish14",
  "regex": "Irish U14",
  "nome": "Irish U14 Boys Open",
  "pais": "Irlanda",
  "esc": "U14"
 },
 {
  "chave": "prov_irl",
  "regex": "Leinster|Munster|Connacht|Ulster",
  "nome": "U14 Open provinciais (Leinster/Munster/…)",
  "pais": "Irlanda",
  "esc": "U14"
 },
 {
  "chave": "belg_int",
  "regex": "Belgian International U14",
  "nome": "Belgian International U14 (Major)",
  "pais": "Bélgica",
  "esc": "U14"
 },
 {
  "chave": "belg_nat",
  "regex": "Belgian National Championship",
  "nome": "Belgian National Championship U14",
  "pais": "Bélgica",
  "esc": "U14"
 },
 {
  "chave": "belg_jr",
  "regex": "Junior U1[24]|Junior 14|Finals Junior U14",
  "nome": "Golf Belgium Junior U14 (No.1–6 e Final)",
  "pais": "Bélgica",
  "esc": "U14"
 },
 {
  "chave": "fr_int",
  "regex": "Internationaux de France U14|International French U14",
  "nome": "Internationaux de France U14 (Godillot, Major)",
  "pais": "França",
  "esc": "U14"
 },
 {
  "chave": "fr_champ",
  "regex": "Championnat de France U14",
  "nome": "Championnat de France U14",
  "pais": "França",
  "esc": "U14"
 },
 {
  "chave": "fr_gp",
  "regex": "Grand Prix Jeunes",
  "nome": "Grand Prix Jeunes Majeur U14",
  "pais": "França",
  "esc": "U14"
 },
 {
  "chave": "evian",
  "regex": "Evian Juniors",
  "nome": "Evian Juniors Cup (por selecção)",
  "pais": "França",
  "esc": "U14"
 },
 {
  "chave": "pt_int",
  "regex": "Portuguese International U14",
  "nome": "Portuguese International U14 (Major)",
  "pais": "Portugal",
  "esc": "U14"
 },
 {
  "chave": "es_closed",
  "regex": "Spanish National.*U14",
  "nome": "Campeonato de Espanha U14 (fechado)",
  "pais": "Espanha",
  "esc": "U14"
 },
 {
  "chave": "gjg",
  "regex": "GJG",
  "nome": "Global Junior Golf — U14/U15",
  "pais": "vários",
  "esc": "U14"
 },
 {
  "chave": "it_closed",
  "regex": "Italian National.*U14",
  "nome": "Campeonato de Itália U14 (fechado)",
  "pais": "Itália",
  "esc": "U14"
 },
 {
  "chave": "dgv_dm",
  "regex": "^DM |DGV DM|DM-Vorausscheid",
  "nome": "DGV — DM AK14 e Vorausscheid",
  "pais": "Alemanha",
  "esc": "U14"
 },
 {
  "chave": "falk",
  "regex": "Falkenstein",
  "nome": "Falkenstein International Junior Open U14",
  "pais": "Alemanha",
  "esc": "U14"
 },
 {
  "chave": "dgv_reg",
  "regex": "DGV|AK14|AK 14|Region 9|GVBB|Rheinland-Pfalz",
  "nome": "DGV — provas regionais AK14",
  "pais": "Alemanha",
  "esc": "U14"
 },
 {
  "chave": "ch_nat",
  "regex": "Swiss Golf",
  "nome": "Swiss Golf National U14 (série, Campeonato e Final)",
  "pais": "Suíça",
  "esc": "U14"
 },
 {
  "chave": "at_champ",
  "regex": "Austrian Boys U14",
  "nome": "Austrian Boys U14 (campeonato)",
  "pais": "Áustria",
  "esc": "U14"
 },
 {
  "chave": "wien",
  "regex": "Wiener",
  "nome": "Wiener Meisterschaften U14",
  "pais": "Áustria",
  "esc": "U14"
 },
 {
  "chave": "ajgt",
  "regex": "AJGT",
  "nome": "AJGT — Austrian Juniors Golf Tour U14",
  "pais": "Áustria",
  "esc": "U14"
 },
 {
  "chave": "fin_int",
  "regex": "Finnish International",
  "nome": "Finnish International Junior Championship U14",
  "pais": "Finlândia",
  "esc": "U14"
 },
 {
  "chave": "dormy",
  "regex": "Dormy",
  "nome": "Dormy Junior Haastajafinaali U15",
  "pais": "Finlândia",
  "esc": "U14"
 },
 {
  "chave": "dk",
  "regex": "Danish Juniors|Royal Copenhagen",
  "nome": "Danish Juniors Int. (Marbæk) / Royal Copenhagen U14",
  "pais": "Dinamarca",
  "esc": "U14"
 },
 {
  "chave": "nl",
  "regex": "Nationaal Strokeplay",
  "nome": "NSK Jongens U15 (Países Baixos)",
  "pais": "Países Baixos",
  "esc": "U14"
 },
 {
  "chave": "srixon",
  "regex": "Srixon",
  "nome": "Srixon Tour U15 (Noruega)",
  "pais": "Noruega",
  "esc": "U14"
 },
 {
  "chave": "pl",
  "regex": "5 Stars",
  "nome": "5 Stars Junior Cup (Adrian Meronk)",
  "pais": "Polónia",
  "esc": "U14"
 },
 {
  "chave": "est",
  "regex": "Estonian",
  "nome": "Estonian Junior Open (U16/U14)",
  "pais": "Estónia",
  "esc": "U14"
 },
 {
  "chave": "mcgregor",
  "regex": "McGregor",
  "nome": "English U16 — McGregor Trophy (Major)",
  "pais": "Inglaterra",
  "esc": "U16"
 },
 {
  "chave": "it_int16",
  "regex": "Italian International U16",
  "nome": "Italian International U16 — Trofeo Silvio Soldati (Major)",
  "pais": "Itália",
  "esc": "U16"
 },
 {
  "chave": "eym",
  "regex": "European Young Masters",
  "nome": "European Young Masters (EGA)",
  "pais": "vários",
  "esc": "U16"
 },
 {
  "chave": "scot16",
  "regex": "Scottish Boys' Under 16|Scottish Boys U16",
  "nome": "Scottish Boys U16 Open (Major)",
  "pais": "Escócia",
  "esc": "U16"
 },
 {
  "chave": "irish16",
  "regex": "Irish U16",
  "nome": "Irish U16 Boys Open",
  "pais": "Irlanda",
  "esc": "U16",
  "mesma": "irish14"
 },
 {
  "chave": "fin16",
  "regex": "Finnish International",
  "nome": "Finnish International Junior Championship U16",
  "pais": "Finlândia",
  "esc": "U16",
  "mesma": "fin_int"
 },
 {
  "chave": "est16",
  "regex": "Estonian",
  "nome": "Estonian Junior Open U16",
  "pais": "Estónia",
  "esc": "U16",
  "mesma": "est"
 },
 {
  "chave": "lt16",
  "regex": "Lithuanian",
  "nome": "Lithuanian Junior Open U16",
  "pais": "Lituânia",
  "esc": "U16"
 },
 {
  "chave": "lv16",
  "regex": "Latvian",
  "nome": "Latvian Junior Open U16",
  "pais": "Letónia",
  "esc": "U16"
 },
 {
  "chave": "welsh16",
  "regex": "Welsh U1",
  "nome": "Welsh U14/U16 Closed",
  "pais": "País de Gales",
  "esc": "U16"
 },
 {
  "chave": "fr_nat16",
  "regex": "French National U16",
  "nome": "Championnat de France U16",
  "pais": "França",
  "esc": "U16"
 },
 {
  "chave": "es_nat16",
  "regex": "Spanish National U16",
  "nome": "Campeonato de Espanha U16 (fechado)",
  "pais": "Espanha",
  "esc": "U16"
 },
 {
  "chave": "it_nat16",
  "regex": "Italian National Closed U16|Trofeo Giovanile Federale U16",
  "nome": "Itália — campeonato nacional e Trofeo Giovanile Federale U16",
  "pais": "Itália",
  "esc": "U16"
 },
 {
  "chave": "it_jr16",
  "regex": "Junior Trophy|Menaggio",
  "nome": "Itália — Junior Trophy e Menaggio Legacy 16",
  "pais": "Itália",
  "esc": "U16"
 },
 {
  "chave": "fjt16",
  "regex": "[Ff]oot[Jj]oy|FJT",
  "nome": "FootJoy Finnish Junior Tour U16",
  "pais": "Finlândia",
  "esc": "U16"
 },
 {
  "chave": "dgv16",
  "regex": "AK16|AK 16",
  "nome": "DGV — DM e regionais AK16",
  "pais": "Alemanha",
  "esc": "U16"
 },
 {
  "chave": "north_eng16",
  "regex": "North of England U16",
  "nome": "North of England U16",
  "pais": "Inglaterra",
  "esc": "U16"
 },
 {
  "chave": "midlands16",
  "regex": "Midlands U16",
  "nome": "Midlands U16 Boys Open Amateur Stroke Play",
  "pais": "Inglaterra",
  "esc": "U16"
 },
 {
  "chave": "irl_prov16",
  "regex": "(Connacht|Leinster|Munster|Ulster).*U16",
  "nome": "Irlanda — provinciais U16 (Connacht, Leinster, Munster, Ulster)",
  "pais": "Irlanda",
  "esc": "U16"
 },
 {
  "chave": "es_rank16",
  "regex": "Spanish National.*Rankings? Event",
  "nome": "Espanha — provas do ranking nacional U14/U16",
  "pais": "Espanha",
  "esc": "U16"
 },
 {
  "chave": "dk16",
  "regex": "DJGA|Kokkedal|Drenge U16",
  "nome": "Dinamarca — opens U16 (DJGA, Kokkedal, Dormy)",
  "pais": "Dinamarca",
  "esc": "U16"
 },
 {
  "chave": "it_vergnano",
  "regex": "Vergnano",
  "nome": "Trofeo Caffè Vergnano 1882",
  "pais": "Itália",
  "esc": "U16"
 },
 {
  "chave": "u16_outras",
  "regex": ".",
  "nome": "Outras provas U16",
  "pais": "vários",
  "esc": "U16"
 },
 {
  "chave": "rna",
  "regex": "R&A Boys",
  "nome": "R&A Boys Amateur",
  "pais": "Grã-Bretanha",
  "esc": "U18"
 },
 {
  "chave": "carris",
  "regex": "Carris",
  "nome": "English U18 — Carris Trophy",
  "pais": "Inglaterra",
  "esc": "U18"
 },
 {
  "chave": "ebtc",
  "regex": "European Boys' Team",
  "nome": "European Boys Team Championship (selecções)",
  "pais": "vários",
  "esc": "U18"
 },
 {
  "chave": "nl18",
  "regex": "Nationaal Strokeplay",
  "nome": "NSK Jongens U18 (Países Baixos)",
  "pais": "Países Baixos",
  "esc": "U18"
 },
 {
  "chave": "scot_open18",
  "regex": "Scottish Boys' Open",
  "nome": "Scottish Boys Open Championship",
  "pais": "Escócia",
  "esc": "U18"
 },
 {
  "chave": "fr_int18",
  "regex": "French International U18|Carlhian",
  "nome": "French International U18 — Trophée Michel Carlhian",
  "pais": "França",
  "esc": "U18"
 },
 {
  "chave": "de_int18",
  "regex": "German International Amateur",
  "nome": "German International Amateur Championship Boys",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "irish18",
  "regex": "Irish Boys",
  "nome": "Flogas Irish Boys Amateur Open",
  "pais": "Irlanda",
  "esc": "U18"
 },
 {
  "chave": "fairhaven",
  "regex": "Fairhaven",
  "nome": "Fairhaven Trophies",
  "pais": "Inglaterra",
  "esc": "U18"
 },
 {
  "chave": "pl18",
  "regex": "Polish|Sobienie",
  "nome": "Polish International Junior",
  "pais": "Polónia",
  "esc": "U18"
 },
 {
  "chave": "cz18",
  "regex": "Czech",
  "nome": "Czech International Boys",
  "pais": "Chéquia",
  "esc": "U18"
 },
 {
  "chave": "es_int18",
  "regex": "Spanish International U18",
  "nome": "Spanish International U18 Boys",
  "pais": "Espanha",
  "esc": "U18"
 },
 {
  "chave": "bav18",
  "regex": "Bavarian",
  "nome": "Bavarian Youth Open",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "be_nat18",
  "regex": "National Juniors Championship|Belgian National",
  "nome": "Campeonatos nacionais belgas U16/U18",
  "pais": "Bélgica",
  "esc": "U18"
 },
 {
  "chave": "be_open",
  "regex": "Junior Open (Hainaut|Arlon|Wallonie|Vlaanderen|Oudenaarde)|Oudenaarde Junior|Durbuy",
  "nome": "Junior Opens belgas (Hainaut, Arlon, Oudenaarde, Durbuy…)",
  "pais": "Bélgica",
  "esc": "U18"
 },
 {
  "chave": "it_closed18",
  "regex": "Italian National Closed|Trofeo Giovanile",
  "nome": "Itália — nacional fechado e Trofeo Giovanile U18",
  "pais": "Itália",
  "esc": "U18"
 },
 {
  "chave": "it_open18",
  "regex": "Iservice|Visona|PGAI|Milano Junior",
  "nome": "Itália — Iservice Open, Lucio Visona, PGAI",
  "pais": "Itália",
  "esc": "U18"
 },
 {
  "chave": "gjgt",
  "regex": "GJGT|German Junior Golf",
  "nome": "German Junior Golf Tour (GJGT)",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "dgv18",
  "regex": "DM AK18|DGV|GVBB|GVNB|AK16/18|AK18|Hamburger",
  "nome": "DGV — DM e regionais AK16/18",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "fjt18",
  "regex": "[Ff]oot[Jj]oy|FJT",
  "nome": "FootJoy Finnish Junior Tour U18",
  "pais": "Finlândia",
  "esc": "U18"
 },
 {
  "chave": "ajgt18",
  "regex": "AJGT",
  "nome": "AJGT U16–U18 (Áustria)",
  "pais": "Áustria",
  "esc": "U18"
 },
 {
  "chave": "swiss18",
  "regex": "Swiss Golf",
  "nome": "Swiss Golf U18 (nacional e Junior Tour)",
  "pais": "Suíça",
  "esc": "U18"
 },
 {
  "chave": "scot_closed18",
  "regex": "Scottish Boys' Amateur|SGF|Loretto|West Coast",
  "nome": "Escócia — Boys Amateur (fechado), SGF, Loretto",
  "pais": "Escócia",
  "esc": "U18"
 },
 {
  "chave": "eng_county18",
  "regex": "SGU|Cheshire|Midlands Boys|BB&O|John Graham",
  "nome": "Inglaterra — provas de condado",
  "pais": "Inglaterra",
  "esc": "U18"
 },
 {
  "chave": "welsh18",
  "regex": "Welsh|Gareth Bale",
  "nome": "Welsh Boys Closed",
  "pais": "País de Gales",
  "esc": "U18"
 },
 {
  "chave": "lt_lv18",
  "regex": "Latvian|Lithuanian",
  "nome": "Latvian / Lithuanian Junior Open U18",
  "pais": "Letónia/Lituânia",
  "esc": "U18"
 },
 {
  "chave": "bjgt18",
  "regex": "BJGT",
  "nome": "BJGT (British Junior Golf Tour) U18",
  "pais": "vários",
  "esc": "U18"
 },
 {
  "chave": "irl_prov18",
  "regex": "(Connacht|Leinster|Munster|Ulster).*U18",
  "nome": "Irlanda — provinciais U18 (Connacht, Leinster, Munster, Ulster)",
  "pais": "Irlanda",
  "esc": "U18"
 },
 {
  "chave": "south_eng",
  "regex": "South of England Boys",
  "nome": "South of England Boys",
  "pais": "Inglaterra",
  "esc": "U18"
 },
 {
  "chave": "yorkshire",
  "regex": "Yorkshire Boys",
  "nome": "Yorkshire Boys' Championship",
  "pais": "Inglaterra",
  "esc": "U18"
 },
 {
  "chave": "dk18",
  "regex": "Danish Juniors|Marb.k",
  "nome": "Danish Juniors International (Marbæk)",
  "pais": "Dinamarca",
  "esc": "U18"
 },
 {
  "chave": "de_inv",
  "regex": "GolfData24",
  "nome": "GolfData24 Open (German Junior Golf Tour)",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "sco_masters",
  "regex": "Barrie Douglas",
  "nome": "Barrie Douglas Scottish Junior Masters",
  "pais": "Escócia",
  "esc": "U18"
 },
 {
  "chave": "it_asolo",
  "regex": "Asolo",
  "nome": "Trofeo Rocca d'Asolo",
  "pais": "Itália",
  "esc": "U18"
 },
 {
  "chave": "fr_u18",
  "regex": "Championnat U18",
  "nome": "França — Championnat U18 Garçons",
  "pais": "França",
  "esc": "U18"
 },
 {
  "chave": "cat",
  "regex": "Catalunya",
  "nome": "Campionat de Catalunya U16/U18",
  "pais": "Espanha",
  "esc": "U18"
 },
 {
  "chave": "planet",
  "regex": "Planet Golf",
  "nome": "Planet Golf Junior Invitational",
  "pais": "Alemanha",
  "esc": "U18"
 },
 {
  "chave": "wicklow",
  "regex": "Wicklow Boys",
  "nome": "Wicklow Boys",
  "pais": "Irlanda",
  "esc": "U18"
 },
 {
  "chave": "u18_outras",
  "regex": ".",
  "nome": "Outras provas U18",
  "pais": "vários",
  "esc": "U18"
 },
 {
  "chave": "faldo21",
  "regex": "Faldo",
  "nome": "Faldo Junior Tour / Faldo Series",
  "pais": "vários",
  "esc": "U21"
 },
 {
  "chave": "nl21",
  "regex": "Nationaal Strokeplay|Nationaal Matchplay",
  "nome": "NK Jongens U21 (Países Baixos)",
  "pais": "Países Baixos",
  "esc": "U21"
 },
 {
  "chave": "welsh21",
  "regex": "Welsh Open Youths",
  "nome": "Welsh Open Youths",
  "pais": "País de Gales",
  "esc": "U21"
 },
 {
  "chave": "malta21",
  "regex": "Malta",
  "nome": "Malta Junior Open",
  "pais": "Malta",
  "esc": "U21"
 },
 {
  "chave": "at21",
  "regex": "Austrian Boys",
  "nome": "Austrian Boys U16–U21 (campeonato)",
  "pais": "Áustria",
  "esc": "U21"
 },
 {
  "chave": "se_jt",
  "regex": "Swedish Junior (Elite )?Tour|Swedish Junior Elite|Stenson Sunesson|Vikingaskeppet",
  "nome": "Swedish Junior Tour Elite",
  "pais": "Suécia",
  "esc": "U21"
 },
 {
  "chave": "jmi",
  "regex": "JMI|Junior Masters Invitational|More is Better|54 Junior Tour|Huvudstadens|Ängsö|Täby|Jönköping",
  "nome": "JMI — Junior Masters Invitational",
  "pais": "Suécia",
  "esc": "U21"
 },
 {
  "chave": "dk21",
  "regex": "Dormy|Drenge|U22|Skanderborg|Viborg|Sydsjælland|Haderslev|Mølleåens|Ynglinge",
  "nome": "Dinamarca — Dormy Elite Tour e Opens U22",
  "pais": "Dinamarca",
  "esc": "U21"
 },
 {
  "chave": "fjt21",
  "regex": "[Ff]oot[Jj]oy|FJT|Junioreiden|Lauro Finnish",
  "nome": "FootJoy Finnish Junior Tour U21",
  "pais": "Finlândia",
  "esc": "U21"
 },
 {
  "chave": "sco_jt",
  "regex": "^Junior Tour |Loretto",
  "nome": "Scottish Golf Junior Tour",
  "pais": "Escócia",
  "esc": "U21"
 },
 {
  "chave": "triple_a",
  "regex": "Triple A",
  "nome": "Triple A Series",
  "pais": "Espanha",
  "esc": "U21"
 },
 {
  "chave": "rock21",
  "regex": "Robert Rock|World WAGR Series",
  "nome": "Rock Golf League — World WAGR Series",
  "pais": "Espanha/Escócia",
  "esc": "U21"
 },
 {
  "chave": "snowy",
  "regex": "Snowy|Santa Clara Masters|La Cañada|San Roque",
  "nome": "Snowy Golf Spanish Series",
  "pais": "Espanha",
  "esc": "U21"
 },
 {
  "chave": "jgm",
  "regex": "JGM|Junior Golf Master",
  "nome": "Junior Golf Master Tour (JGM)",
  "pais": "Alemanha/Países Baixos",
  "esc": "U21"
 },
 {
  "chave": "baltic21",
  "regex": "Lithuanian|Estonian|Latvian",
  "nome": "Lithuanian / Estonian Junior Open U21",
  "pais": "Lituânia/Estónia",
  "esc": "U21"
 },
 {
  "chave": "prodream",
  "regex": "[Pp]ro[Dd]ream",
  "nome": "ProDreamUSA Opens",
  "pais": "vários",
  "esc": "U21"
 },
 {
  "chave": "falk21",
  "regex": "Falkenstein",
  "nome": "Falkenstein International Junior Open",
  "pais": "Alemanha",
  "esc": "U21"
 },
 {
  "chave": "hanse",
  "regex": "Hanseatic",
  "nome": "Hanseatic International Youth Open",
  "pais": "Alemanha",
  "esc": "U21"
 },
 {
  "chave": "midland",
  "regex": "Midland Youths",
  "nome": "Midland Youths Open Amateur",
  "pais": "Inglaterra",
  "esc": "U21"
 },
 {
  "chave": "albatross",
  "regex": "Albatross",
  "nome": "Amundi Albatross International Trophy",
  "pais": "Chéquia",
  "esc": "U21"
 },
 {
  "chave": "dutch_jo",
  "regex": "Dutch Junior Open",
  "nome": "Dutch Junior Open",
  "pais": "Países Baixos",
  "esc": "U21"
 },
 {
  "chave": "dgv21",
  "regex": "DGV|BWGV|Bernhard Langer",
  "nome": "Alemanha — DGV e regionais",
  "pais": "Alemanha",
  "esc": "U21"
 },
 {
  "chave": "bjgt21",
  "regex": "BJGT",
  "nome": "BJGT (British Junior Golf Tour)",
  "pais": "vários",
  "esc": "U21"
 },
 {
  "chave": "u21_outras",
  "regex": ".",
  "nome": "Outras provas U21",
  "pais": "vários",
  "esc": "U21"
 },
 {
  "chave": "gjg_tour",
  "regex": "GJG|Global Junior|globaljuniorgolf",
  "nome": "Global Junior Golf — GJG Tour (todas as idades)",
  "pais": "vários",
  "esc": "U23"
 }
];

const ELEGIBILIDADE = {
 "reid": {
  "estado": "condicao",
  "texto": "Aberta a todas as nacionalidades; menos de 14 anos a 1 de Janeiro. HCP máx. 8,0. Até 144 jogadores, por sorteio/HCP; corte aos 36 buracos. £80.",
  "preco": "£80",
  "datas2027": "3–5 Ago",
  "hcp": 8.0,
  "choca": [
   "est",
   "est16"
  ]
 },
 "north_eng": {
  "estado": "sim",
  "texto": "Aberta a todas as nacionalidades; menos de 14 anos a 1 de Janeiro. HCP rapazes ≤ 15. 3 voltas. £45; inscrição por email, fecha 19 Jul.",
  "preco": "£45",
  "datas2027": "28–30 Jul, Chester-le-Street GC (inscrições abertas desde 1 Nov 2026)",
  "hcp": 15
 },
 "midlands": {
  "estado": "nao",
  "texto": "Prova de equipas de condado das Midlands (6 por condado), não individual aberta.",
  "datas2027": "29 Ago, Sandwell Park"
 },
 "douglas": {
  "estado": "condicao",
  "texto": "Sub-15, 36 buracos num dia, campo de 60. HCP máx. 9,4. O regulamento não fala em nacionalidade e já jogaram rapazes de Singapura e do Dubai. Inscrição no Golf Genius da BB&O, com autorização dos pais.",
  "datas2027": "por publicar (costuma ser no fim de Jul ou início de Ago)",
  "hcp": 9.4
 },
 "faldo14": {
  "estado": "sim",
  "texto": "Faldo Junior Tour 14 & Under: 10–14 anos, HCP ≤ 14, 36 buracos, £70; inscrição no GolfGenius da Faldo Series.",
  "preco": "£70",
  "datas2027": "Ago (Inglaterra), por publicar",
  "hcp": 14
 },
 "scot14": {
  "estado": "sim",
  "texto": "Misto, 36 buracos em 2 dias, ~144 jogadores. HCP máx. 34,4 (calendário EGA 2027). Idade-limite e preço não encontrados.",
  "preco": "£50 (2026)",
  "datas2027": "9–10 Ago",
  "hcp": 34.4
 },
 "sgf": {
  "estado": "confirmar",
  "texto": "Stephen Gallacher Foundation U15 (Escócia): regulamento actual não publicado (inscrição no GolfGenius). Nas condições antigas (2017 e 2019) era aberta a quem tivesse handicap CONGU, ou seja, handicap britânico. Todos os campeões de 2015 a 2026 são de clubes escoceses. A final (Race to the Machrie) é só por convite."
 },
 "welsh": {
  "estado": "nao",
  "texto": "«Closed»: campeonato só para galeses."
 },
 "rock": {
  "estado": "sim",
  "texto": "Rock Golf League (ex-Robert Rock): inscrição no GolfGenius, sem restrição de nacionalidade publicada; campos de 7 a 20, quase só britânicos. 54 buracos.",
  "datas2027": "por publicar (2026: Fev La Manga, Ago St Andrews, Nov)"
 },
 "irish14": {
  "estado": "sim",
  "texto": "Golf Ireland, aberta a estrangeiros (vencedores espanhóis em 2025–26). Em 2026 foram 3 voltas com corte depois da 1.ª (EGR). HCP e preço não encontrados.",
  "datas2027": "28–30 Jul",
  "choca": [
   "pl18"
  ]
 },
 "prov_irl": {
  "estado": "sim",
  "texto": "Leinster/Munster/Ulster/Connacht U14 Open: 1 volta; na prática aceitam estrangeiros. Rodam: 2025 Leinster e Munster, 2026 Ulster e Connacht.",
  "datas2027": "por publicar"
 },
 "belg_int": {
  "estado": "condicao",
  "texto": "Federações reconhecidas; nascidos em 2013 ou depois. HCP máx. rapazes 6,4 e 72 lugares pelo HCP mais baixo. 54 buracos sem corte.",
  "datas2027": "1–3 Jul",
  "hcp": 6.4,
  "choca": [
   "fin_int"
  ]
 },
 "belg_nat": {
  "estado": "nao",
  "texto": "National Juniors Championship: mesmas regras gerais (cartão federal belga). 4 voltas no U14.",
  "datas2027": "3–6 Ago, Naxhelet (provisório)"
 },
 "belg_jr": {
  "estado": "nao",
  "texto": "Só com cartão federal belga (RBGF), que em regra se tem sendo sócio de um clube belga. HCP rapazes ≤ 16,4; 18 ou 36 buracos; 25–40 € + green fee.",
  "datas2027": "3 Abr · 1–2 Mai · 26 Jun · 9 Jul · 20 Jul · Final 26 Set (provisório)"
 },
 "fr_int": {
  "estado": "condicao",
  "texto": "Aberta, por ordem de índex: HCP ≤ 7,4, nascidos em 2013 ou depois; ~56 rapazes; corte aos 36. Inscrição online na ffgolf.",
  "preco": "120 € para não licenciados em França (tabela ffgolf 2026)",
  "datas2027": "Abr, por publicar",
  "hcp": 7.4
 },
 "fr_champ": {
  "estado": "nao",
  "texto": "Championnat de France des Jeunes: só nacionalidade francesa, qualificados pelas ligas ou pelo Mérite National.",
  "datas2027": "Jul, por publicar"
 },
 "evian": {
  "estado": "selecao",
  "texto": "Evian Juniors Cup: só por selecção nacional (2 rapazes + 2 raparigas por país, escolhidos pela federação). O GP Majeur d'Evian (Ago) segue as regras dos Grand Prix Jeunes.",
  "datas2027": "Set (Juniors Cup), Ago (GP)"
 },
 "fr_gp": {
  "estado": "sim",
  "texto": "Grand Prix Jeunes Majeur U14: estrangeiros com licença de federação reconhecida, certificado de HCP e atestado médico. Campos muito fortes.",
  "preco": "120 € para não licenciados em França (tabela ffgolf 2026)",
  "datas2027": "Mar, Mai, Jun e Ago, por publicar"
 },
 "pt_int": {
  "estado": "condicao",
  "texto": "Em 2026: HI máx. 6,0, nascidos em 2012 ou depois, 42 rapazes por ordem de HCP + nomeações da FPG.",
  "preco": "240 € (2026; inclui volta de treino)",
  "datas2027": "3–5 Dez",
  "hcp": 6.0
 },
 "es_closed": {
  "estado": "nao",
  "texto": "«Closed»: só para federados espanhóis."
 },
 "gjg": {
  "estado": "sim",
  "texto": "Global Junior Golf: membro GJG e de um clube registado; classe 14 = máx. 14 anos no início; HCP U14 rapazes 14–17. Campos U14 pequenos.",
  "preco": "200–389 € por prova (2026)",
  "datas2027": "época 2026/27 (ver fichas GJG)"
 },
 "it_closed": {
  "estado": "nao",
  "texto": "Campionato Nazionale (Pulcini): só cidadania italiana (regulamento de 2020; o de 2026 não se encontrou).",
  "datas2027": "por publicar (2026: Folgaria, ~7–9 Jul)"
 },
 "dgv_dm": {
  "estado": "nao",
  "texto": "Só nacionalidade alemã (Vorausscheid e Deutsche Meisterschaft AK14); entra-se pelo ranking regional. 54 buracos.",
  "datas2027": "por publicar (2026: Vorausscheid 24–26 Jul, DM 4–6 Set)"
 },
 "falk": {
  "estado": "sim",
  "texto": "Aberta a estrangeiros (clube filiado na sua federação). HCPI rapazes ≤ 18,4; 54 buracos; máx. 100 jogadores; 219 €.",
  "preco": "219 €",
  "datas2027": "Ago, por publicar",
  "hcp": 18.4
 },
 "dgv_reg": {
  "estado": "nao",
  "texto": "Só para sócios de um clube da federação estadual alemã, declarado «Heimatclub» (Bayern, BWGV, Region Nord, Hessen; nas outras regiões não se viu o regulamento). HCP AK14 16–23; 36 buracos; 25–60 €.",
  "datas2027": "por publicar"
 },
 "ch_nat": {
  "estado": "nao",
  "texto": "National Events U14 e Final: só com Swiss Golf Card (sócios de clubes suíços). Campeonato Nacional U14-U12: só nacionalidade suíça.",
  "datas2027": "por publicar"
 },
 "at_champ": {
  "estado": "sim",
  "texto": "Austrian Girls & Boys (ÖGV): aceita sócios de clubes estrangeiros (até 96 estrangeiros, 30% das vagas); estrangeiros jogam a classificação internacional (o título é só para austríacos). U14 em 2026 = nascidos 2012–2013 (em 2027 deve ser 2013–2014); HCP 26,4; 40 vagas; 3 voltas com corte; 130 €; perfil MyGolf no golf.at.",
  "preco": "130 €",
  "datas2027": "por publicar (2026: 17–19 Jul, Zell am See; ficha 2027 diz 23–25 Jul)",
  "hcp": 26.4
 },
 "wien": {
  "estado": "nao",
  "texto": "Wiener Jugend-Meisterschaft: só sócios de clubes da federação austríaca (regulamento de 2024).",
  "datas2027": "não encontrado"
 },
 "ajgt": {
  "estado": "sim",
  "texto": "Austrian Juniors Golf Tour: aceita estrangeiros (alemães, eslovenos, belgas…); inscrição pelo golf.at. 2–3 voltas; HCP por etapa.",
  "preco": "90–110 € (2026; inclui volta de treino)",
  "datas2027": "3–4 Abr · 1–2 Mai · 22–23 Mai · 19–20 Jun · 11–13 Jul · 18–19 Set · Final Out"
 },
 "fin_int": {
  "estado": "sim",
  "texto": "Aberta a amadores de qualquer país; HCP ≤ 14; até 60 estrangeiros por ordem de inscrição (abriu 1 Abr em 2026). 54 buracos sem corte. 120 €.",
  "preco": "120 €",
  "datas2027": "última semana de Jun, por publicar",
  "hcp": 14,
  "choca": [
   "lt16",
   "belg_int"
  ]
 },
 "dormy": {
  "estado": "nao",
  "texto": "Final do circuito de desenvolvimento finlandês (agora Dormy Future Tour): só entra quem somou pontos nas provas finlandesas da época. HCP ≤ 45; nível baixo.",
  "datas2027": "Set, por publicar"
 },
 "dk": {
  "estado": "sim",
  "texto": "Danish Juniors International (GJG, Esbjerg): membro GJG; HCP U14 rapazes ≤ 19; 54 buracos; ≈ 220 €.",
  "preco": "≈ 220 €",
  "datas2027": "25–28 Mar"
 },
 "nl": {
  "estado": "nao",
  "texto": "NK Jongens t/m 15 (NGF): só nacionalidade neerlandesa ou residência registada nos Países Baixos.",
  "datas2027": "25–26 Set (calendário provisório NGF)"
 },
 "srixon": {
  "estado": "nao",
  "texto": "Srixon Tour: sócios de clubes noruegueses; estrangeiros só por convite da federação norueguesa e não contam para o ranking. O Future Camp é um programa de formação da federação. HCP U15 ≤ 12.",
  "datas2027": "por publicar"
 },
 "pl": {
  "estado": "sim",
  "texto": "5 Stars Junior Cup: inscrição no GolfBox, aberta a estrangeiros (alemães, belgas, checos, suecos já jogaram); quase só polacos. 54 buracos.",
  "datas2027": "Mai–Ago (4 etapas), por publicar"
 },
 "est": {
  "estado": "sim",
  "texto": "Aberta a estrangeiros; 54 buracos; 159 €.",
  "preco": "159 €",
  "datas2027": "3–5 Ago",
  "choca": [
   "reid"
  ]
 },
 "mcgregor": {
  "estado": "condicao",
  "texto": "Aberta a todas as nacionalidades; menos de 16 anos a 1 de Janeiro. HCP máx. 5,0 (calendário EGA 2027). 72 buracos, corte aos 36; 144 jogadores. Em 2026 todo o campo levou pontos.",
  "preco": "£80 (2026)",
  "datas2027": "13–15 Jul",
  "hcp": 5.0,
  "choca": [
   "cz18"
  ]
 },
 "it_int16": {
  "estado": "condicao",
  "texto": "Até 16 anos; HCP ≤ 4,4; 76 lugares para estrangeiros em 144; 60 € em 2024. Em 2026 todo o campo levou pontos (o último 226).",
  "preco": "60 € (2024)",
  "datas2027": "1–3 Set",
  "hcp": 4.4,
  "choca": [
   "es_int18"
  ]
 },
 "eym": {
  "estado": "selecao",
  "texto": "Só por selecção nacional (até 2 rapazes e 2 raparigas por país, escolhidos pela federação).",
  "preco": "paga a federação: €720 por equipa de 4 (2026)",
  "datas2027": "22–24 Jul"
 },
 "scot16": {
  "estado": "sim",
  "texto": "HCP máx. 9,4 (regulamento de 2026 e calendário EGA 2027). Menos de 16 a 1 de Janeiro. 144 lugares; se houver mais, saem os HCP mais altos (lista de reserva). 54 buracos, corte aos 36. £55 (2026; fecho um mês antes).",
  "preco": "£55 (2026)",
  "datas2027": "6–8 Jul, Deeside",
  "hcp": 9.4
 },
 "irish16": {
  "estado": "sim",
  "texto": "Mesma prova, campo e dias do Irish U14 (Golf Ireland): joga-se um dos quadros. Aberta a sócios de clube filiado na federação do seu país; menos de 16 a 1 de Janeiro. HCP máx. 14,0; 90 lugares pelo HCP mais baixo. 54 buracos (18 + 36 no último dia).",
  "datas2027": "28–30 Jul, Clonmel",
  "hcp": 14.0,
  "choca": [
   "pl18"
  ]
 },
 "fin16": {
  "estado": "sim",
  "texto": "Mesma prova e dias do Finnish International U14: quadro U16, HCP rapazes ≤ 14,0 (EGA 2027). Aberta a amadores de qualquer país (GolfBox). 54 buracos sem corte. Só o U16 conta para o WAGR.",
  "preco": "120 € (2026; inclui 1 volta de treino e trolley)",
  "datas2027": "30 Jun – 2 Jul, Espoo",
  "hcp": 14.0,
  "choca": [
   "belg_int",
   "lt16"
  ]
 },
 "est16": {
  "estado": "sim",
  "texto": "Mesma prova do quadro U14 (Estonian Junior Open): aberta a estrangeiros; 54 buracos; 159 €. Choca com o Reid Trophy.",
  "preco": "159 €",
  "datas2027": "3–5 Ago",
  "choca": [
   "reid"
  ]
 },
 "lv16": {
  "estado": "sim",
  "texto": "Aberta a estrangeiros (ficha Internacionais 2027).",
  "datas2027": "12–14 Jul"
 },
 "welsh16": {
  "estado": "nao",
  "texto": "«Closed»: só para galeses."
 },
 "fr_nat16": {
  "estado": "nao",
  "texto": "Championnat de France: só nacionalidade francesa, por qualificação."
 },
 "es_nat16": {
  "estado": "nao",
  "texto": "«Closed»: só federados espanhóis."
 },
 "it_nat16": {
  "estado": "nao",
  "texto": "Campeonato nacional fechado e Trofeo Giovanile Federale: provas da federação italiana para os seus federados."
 },
 "dgv16": {
  "estado": "nao",
  "texto": "Só nacionalidade alemã (DM) ou sócios de clubes da federação estadual (regionais), como no AK14."
 },
 "u16_outras": {
  "estado": "varia",
  "texto": "Provas regionais e de clube (Irlanda provincial, Dinamarca, Alemanha…) que em 2025–26 quase só deram pontos aos primeiros."
 },
 "ebtc": {
  "estado": "selecao",
  "texto": "Campeonato europeu de selecções nacionais."
 },
 "nl18": {
  "estado": "nao",
  "texto": "NK da NGF: só nacionalidade neerlandesa ou residência nos Países Baixos (como no U15)."
 },
 "be_nat18": {
  "estado": "nao",
  "texto": "Campeonatos nacionais belgas: só com cartão federal belga."
 },
 "it_closed18": {
  "estado": "nao",
  "texto": "Provas da federação italiana para os seus federados (fechadas)."
 },
 "dgv18": {
  "estado": "nao",
  "texto": "Só nacionalidade alemã (DM) ou sócios de clubes da federação estadual (regionais)."
 },
 "swiss18": {
  "estado": "nao",
  "texto": "Só com Swiss Golf Card (sócios de clubes suíços)."
 },
 "scot_closed18": {
  "estado": "nao",
  "texto": "Scottish Boys Amateur é «Closed» (só escoceses); SGF e Loretto são circuitos escoceses de formação."
 },
 "eng_county18": {
  "estado": "nao",
  "texto": "Campeonatos de condado ingleses: só para quem joga pelo condado."
 },
 "welsh18": {
  "estado": "nao",
  "texto": "«Closed»: só para galeses."
 },
 "cz18": {
  "estado": "condicao",
  "texto": "Quadro único de rapazes (nascidos 2008 ou depois). HCP ≤ 6,0; acima de 156 inscritos saem os HCP mais altos. 54 buracos, corte aos 36; 90 €.",
  "preco": "90 €",
  "datas2027": "15–17 Jul",
  "hcp": 6.0,
  "choca": [
   "mcgregor"
  ]
 },
 "bav18": {
  "estado": "condicao",
  "texto": "Rapazes HCPI ≤ 7,4, sócios de clube DGV ou de clube estrangeiro filiado. 54 buracos, corte aos 36.",
  "preco": "90 € (2025)",
  "datas2027": "3–5 Ago",
  "hcp": 7.4
 },
 "u18_outras": {
  "estado": "varia",
  "texto": "Provas regionais, de clube e de circuitos nacionais (só dão pontos aos primeiros)."
 },
 "rna": {
  "estado": "condicao",
  "texto": "Aberta a estrangeiros (sócio de clube de federação com WHS). HCP máx. 1,4 ou estar entre os 2000 primeiros do WAGR; 144 lugares (isentos, depois WAGR, depois HCP). £85 (2026). Em 2026 todo o campo levou pontos.",
  "preco": "£85 (2026)",
  "datas2027": "9–14 Ago, Prince's",
  "hcp": 1.4
 },
 "carris": {
  "estado": "condicao",
  "texto": "«Open», menos de 18 anos a 1 de Janeiro. HCP máx. 2,0; 144 lugares. £85 (2026). Em 2026 todo o campo levou pontos.",
  "preco": "£85 (2026)",
  "datas2027": "20–23 Jul, Moor Park",
  "hcp": 2.0
 },
 "scot_open18": {
  "estado": "condicao",
  "texto": "Aberta; menos de 18 a 1 de Janeiro. HCP máx. 4,4; 144 lugares, saem os HCP mais altos; há isentos escoceses. £65 (2026).",
  "preco": "£65 (2026)",
  "datas2027": "7–9 Abr, Elie",
  "hcp": 4.4
 },
 "irish18": {
  "estado": "condicao",
  "texto": "Aberta a sócios de clube filiado na federação do seu país; menos de 18 a 1 de Janeiro. HCP máx. 7,0; 120 lugares pelo HCP mais baixo — em 2026 encheu (o HCP do último aceite não se encontrou). Inscrições fecham 35 dias antes. A Golf Ireland pode exigir que o HCP assente em cartões de competição.",
  "datas2027": "14–16 Mai, Ballyneety",
  "hcp": 7.0
 },
 "fairhaven": {
  "estado": "condicao",
  "texto": "Aberta a rapazes e raparigas «de todo o mundo»; menos de 18 a 1 de Janeiro. HCP rapazes 2,4 (listagem de 2027 num site de terceiros); 144 lugares e mais de 200 inscritos — em 2022 o sorteio caiu em +1,4. Em 2026 todo o campo levou pontos (o último 177).",
  "datas2027": "30 Abr – 2 Mai",
  "hcp": 2.4
 },
 "fr_int18": {
  "estado": "condicao",
  "texto": "Estrangeiros licenciados numa federação reconhecida. HCP máx. 1,4 ou top 2500 WAGR (mantém-se em 2027, EGA); 120 lugares (107 por WAGR e índice, 13 wild cards). 120 €.",
  "preco": "120 €",
  "datas2027": "26–29 Mar, Fontainebleau",
  "hcp": 1.4
 },
 "de_int18": {
  "estado": "condicao",
  "texto": "Sócios de clube de uma federação nacional; U18. HCP máx. 0,0 (EGA 2026 e 2027); ~65 rapazes por isenções e pelo EGR U18. 130 € (2024).",
  "preco": "130 € (2024)",
  "datas2027": "26–28 Mai, Bad Saarow",
  "hcp": 0.0
 },
 "es_int18": {
  "estado": "condicao",
  "texto": "Aberta a estrangeiros (7 portugueses em 2026). U18; HCP máx. 4,4 (EGA 2026 e 2027); ~120 pelo handicap. 75 € (2022). Em 2026 só os primeiros levaram pontos.",
  "preco": "75 € (2022)",
  "datas2027": "1–4 Set, campo por confirmar",
  "hcp": 4.4,
  "choca": [
   "it_int16"
  ]
 },
 "pl18": {
  "estado": "condicao",
  "texto": "PZG: aberta a estrangeiros com HCP confirmado pela federação; HCP máx. 25,0; 66 rapazes por HCP + 6 wild cards; 330 zł. Categorias por ano de nascimento (2026: Junior 16–18, Junior Młodszy 13–15; os mais novos, «Youngster», não entravam).",
  "preco": "330 zł (≈ 78 €)",
  "datas2027": "29–31 Jul",
  "hcp": 25.0,
  "choca": [
   "irish14"
  ]
 },
 "lt16": {
  "estado": "sim",
  "texto": "Aberta a estrangeiros; basta handicap activo (EGA: 54). Pelo regulamento joga U14 pela idade, mas pode pedir o U16 (o que conta para o WAGR). Máx. 112 jogadores; inscrição confirmada com o pagamento; 120 €.",
  "preco": "120 €",
  "datas2027": "28–30 Jun, The Capitals GC, Vilnius",
  "hcp": 54.0,
  "choca": [
   "fin_int"
  ]
 },
 "gjgt": {
  "estado": "sim",
  "texto": "German Junior Golf Tour: aberta a sócios de qualquer clube nacional ou internacional; nascidos depois de 1/1/2009; sem HCP máximo indicado; por ordem de inscrição; 54 buracos, WAGR. ~129 €.",
  "preco": "≈ 129 €",
  "datas2027": "por publicar (2026: Lutzhorn II 16–18 Out)"
 },
 "ajgt18": {
  "estado": "nao",
  "texto": "A Final é «for Austrian players» com 3 provas AJGT. As provas normais são abertas a estrangeiros (3 por escalão, 110 €), mas no U16/U18 quase só pontuam os primeiros.",
  "datas2027": "3–4 Abr · 1–2 Mai · 22–23 Mai · 19–20 Jun · 11–13 Jul · 18–19 Set"
 },
 "fjt18": {
  "estado": "condicao",
  "texto": "FootJoy Finnish Junior Tour (regulamento de 2026): aberto a amadores dos 8 aos 21 anos, de qualquer nacionalidade. Entra-se por categorias: vencedores; wild cards (24 rapazes, da federação e internacionais, mais 3 do clube); todos os jogadores com WAGR e o ranking finlandês U18; top 16 da prova anterior; outros rankings; por fim o HCP. Quem não tem ranking entra por wild card ou pelo HCP, se houver lugar. HCP máximo e número de lugares publicados prova a prova; corte aos 36 buracos. A Finaali junta os 36 rapazes com mais pontos do ranking finlandês U18 na época, de qualquer nacionalidade.",
  "preco": "80–120 € por prova; Finaali 100 € (2026)",
  "datas2027": "por publicar"
 },
 "fjt16": {
  "estado": "confirmar",
  "texto": "Match play nacional finlandês U16: entra-se por uma prova de qualificação que segue as categorias do FootJoy Finnish Junior Tour U18. O regulamento do match play júnior não diz se admite estrangeiros; o match play absoluto de 2026 é só para cidadãos finlandeses.",
  "preco": "80–120 € por prova",
  "datas2027": "por publicar"
 },
 "it_open18": {
  "estado": "condicao",
  "texto": "Trofei Giovanili Federali WAGR da federação italiana (Lucio Visonà, PGAI Junior Trophy, Iservice Open; Normativa Tecnica 2026): abertos a estrangeiros com a licença da sua federação e atestado médico de aptidão desportiva para o golfe. Nascidos em 2008 ou depois (regra de 2026). HCP máx. 18,4; 100 rapazes, primeiro os da Ordem de Mérito italiana com mais de 3 pontos e depois pelo HCP; mais 2 wild cards do clube. Inscrição no site da federação italiana; fecha 5 dias úteis antes. O Milano Junior Trophy de 2025 era da AJGA; em 2026 passou a Trofeo Giovanile Federale U16 (HCP 24,4).",
  "datas2027": "por publicar (2026: Visonà 2–5 Jun Folgaria; Iservice 8–10 Out Olgiata)",
  "preco": "até 70 € (2026)",
  "hcp": 18.4
 },
 "it_jr16": {
  "estado": "condicao",
  "texto": "Trofei Giovanili Federali U16 da federação italiana (Junior Trophy, Menaggio Legacy U16 Trophy; Normativa Tecnica 2026): abertos a estrangeiros com a licença da sua federação e atestado médico de aptidão desportiva para o golfe. Nascidos em 2010 ou depois (regra de 2026). HCP máx. 24,4; 100 rapazes, primeiro os da Ordem de Mérito italiana com mais de 3 pontos e depois pelo HCP; mais 2 wild cards do clube. Inscrição no site da federação italiana; fecha 5 dias úteis antes.",
  "preco": "até 40 € (2026)",
  "hcp": 24.4
 },
 "be_open": {
  "estado": "nao",
  "texto": "Junior Opens belgas (WAGR, 54 buracos): são competições federais da federação belga, e o regulamento geral de 2026 (art. 1.1) só as abre a quem tem o cartão federal belga e a amadores belgas sócios de clubes estrangeiros. Pela regra, os estrangeiros que aparecem nos resultados (franceses, espanhóis, ingleses) só podem ter entrado com esse cartão. Inscrição 45 € (3 voltas) mais green fee.",
  "preco": "45 € (3 voltas) + green fee 30 € (2026)",
  "datas2027": "6 Abr Oudenaarde; 28 Abr Enghien; 5 Jul Rigenée; 27 Jul Sart Tilman; 18 Set Bois d'Arlon (provisório)"
 },
 "lt_lv18": {
  "estado": "sim",
  "texto": "Abertas a estrangeiros. No quadro U18 quase só pontuam os primeiros.",
  "preco": "120 € (Lituânia 2026) · 50–100 € (Letónia 2024)"
 },
 "bjgt18": {
  "estado": "sim",
  "texto": "British Junior Golf Tour: aberto por inscrição (pago; ex. European Open Italy £395). No U18 quase só pontuam os primeiros.",
  "preco": "varia por prova (European Open Italy £395)"
 },
 "faldo21": {
  "estado": "condicao",
  "texto": "Faldo Junior Tour (13–16 e 17–21): o regulamento 2026/27 não restringe a nacionalidade. HCP máx. 8,0; inscrição no GolfGenius; £130 (54 buracos). A Grand Final é só por convite (vencedores das provas do tour e de eventos parceiros); a de 2027 é no Elea GC, Chipre.",
  "preco": "£130",
  "datas2027": "por publicar (a época abre em Fev)",
  "hcp": 8.0
 },
 "nl21": {
  "estado": "nao",
  "texto": "NK da NGF (Trompbeker): só nacionalidade neerlandesa ou residência registada nos Países Baixos (regulamento 2026). HCP máx. 7,0; 72 rapazes.",
  "datas2027": "22–23 Mai, Noord-Nederlandse G&CC"
 },
 "welsh21": {
  "estado": "condicao",
  "texto": "Wales Golf: na prática aberta (já a ganhou um inglês; jogadores de 9 países). HCP máx. 6,0 (calendário EGA 2027). Inscrições no GolfGenius a partir de 1 Fev 2027.",
  "datas2027": "28–30 Mai, Neath",
  "hcp": 6.0
 },
 "malta21": {
  "estado": "condicao",
  "texto": "Aberta (2026: 99 jogadores de 23 países). HCP máx. no U21: 6,0 em 2027 (era 18 em 2026), pelo calendário EGA. Critério de selecção e preço não publicados.",
  "preco": "175 € (2026; inclui volta de treino)",
  "datas2027": "21–24 Mar, Royal Malta GC",
  "hcp": 6.0
 },
 "at21": {
  "estado": "sim",
  "texto": "Austrian Girls & Boys (ÖGV): aceita sócios de clubes estrangeiros, que jogam a classificação internacional (o título é só para austríacos). HCP máx. do U21 não confirmado.",
  "preco": "130 (2026; inclui volta de treino)"
 },
 "se_jt": {
  "estado": "condicao",
  "texto": "Swedish Junior Tour Elit, incluindo os JSM (manual de 2026): aceita sócios de clube sueco ou de clube de uma federação estrangeira; nascidos 2005–2013 (regra de 2026). HCP máx. 4,0 (a página web diz 3,0); 54 rapazes por prova, pela ordem: subidas de divisão, wild cards (federação, clube e distrito), ranking sueco e HCP. Inscrição no Min Golf. Stenson Sunesson Junior Challenge: condições de 2027 não publicadas. Vikingaskeppet: regulamento não encontrado.",
  "preco": "565–665 SEK por prova + 485 SEK de quota anual (2026)",
  "datas2027": "Stenson Sunesson Junior Challenge: 7–9 Jul, PGA National Sweden",
  "hcp": 4.0
 },
 "jmi": {
  "estado": "varia",
  "texto": "Junior Masters Invitational (Suécia), 13–21 anos. Torneios de qualificação: abertos a jogadores de outras federações europeias; havendo sorteio, o estrangeiro entra se o HCP for melhor do que o do último sueco admitido (90% dos lugares pelo ranking sueco). A Final é só por convite (vencedores dos qualificativos e convidados) e é gratuita.",
  "preco": "qualificativos: preço do clube · Final gratuita",
  "datas2027": "por publicar (Final de 2026: 18–20 Set, Örebro)"
 },
 "dk21": {
  "estado": "varia",
  "texto": "Dormy Elite Tour Drenge (DGU): só jogadores de clubes dinamarqueses; estrangeiros por wild card. HCP máx. 5,0; máx. 72. Opens U22 (Skanderborg HCP 10,9, Viborg 18, Sydsjælland 53,9, Haderslev 15): regras para estrangeiros não publicadas.",
  "preco": "825 DKK por prova no Dormy Elite Tour (2026)",
  "datas2027": "por publicar (2026: Mai–Ago)"
 },
 "fjt21": {
  "estado": "varia",
  "texto": "Provas U21 do FootJoy Finnish Junior Tour: as mesmas regras do U18 (qualquer nacionalidade; wild cards, WAGR, rankings finlandeses e depois HCP); a Finaali U21 junta os 72 rapazes com mais pontos na época. Lauro Finnish Open (Lauro Golf, Málaga; menos de 21 anos a 1 de Janeiro): 84 lugares (36 Finlândia, 36 Andaluzia), os estrangeiros só pelas 11 wild cards da comissão, pedidas com certificado de HCP. Campeonato nacional (SM) de stroke play: regulamento júnior não encontrado; os SM absolutos de 2026 são só para cidadãos finlandeses.",
  "preco": "80–120 € por prova; Finaali 120 €; Lauro 125 € (2026)"
 },
 "sco_jt": {
  "estado": "sim",
  "texto": "Junior Tour Scotland (independente da Scottish Golf): o regulamento 2027 não exige nacionalidade nem clube escocês, só Handicap Index WHS com histórico. 66 a 87 lugares, sorteio por HCP e idade — os do U21 (nascidos 2006–2008) são os primeiros a sair quando há excesso. £45; inscrição na app da Scottish Golf.",
  "preco": "£45",
  "datas2027": "3–4 Abr Tain/Royal Dornoch · 1–2 Mai Portpatrick · 15–16 Mai Inverness · 29–30 Mai Edzell · 26–27 Jun Forrester Park · 10–11 Jul Boat of Garten · 22–23 Jul Southerness · 31 Jul–1 Ago Arbroath · 5–6 Ago Murcar · 14–15 Ago Stirling · 4–5 Set Milngavie"
 },
 "triple_a": {
  "estado": "condicao",
  "texto": "Triple A Series (Jason Floyd Golf Academy, Sotogrande): aberta com licença da federação do país. HCP máx. 20; entra-se por HCP (lista de espera com prioridade ao WAGR). A World Final é só para o top 60 da Order of Merit.",
  "preco": "€250–€600 por prova",
  "datas2027": "27–29 Jan European Invitational (Sotogrande, €600) · 17–19 Fev European Open (San Roque, €250) · 10–12 Mar World Final (€550, só qualificados)",
  "hcp": 20.0
 },
 "rock21": {
  "estado": "sim",
  "texto": "Rock Golf League — World WAGR Series: inscrição no GolfGenius, sem restrição de nacionalidade publicada; limite de HCP não publicado (inscritos de +3,0 a 42,8).",
  "datas2027": "15 Fev La Manga · 6 Abr e 9 Ago Fairmont St Andrews"
 },
 "snowy": {
  "estado": "sim",
  "texto": "Snowy Golf Spanish Series: aberta a juniores de toda a Europa; sem limite de HCP na ficha GolfBox. €329.",
  "preco": "€329",
  "datas2027": "24–26 Mar La Cañada Challenge (inscrições 16 Jan–23 Mar)"
 },
 "jgm": {
  "estado": "condicao",
  "texto": "Junior Golf Masters: sócios de clube DGV ou de clube estrangeiro filiado na sua federação; até 23 anos; HCP máx. 36,0; máx. 140 por ordem de inscrição; €195.",
  "preco": "€195",
  "datas2027": "23–25 Mar Kiffe Youth Open · 31 Mar–2 Abr Titleist Youth Trophy · 7–9 Mai Framas",
  "hcp": 36.0
 },
 "baltic21": {
  "estado": "sim",
  "texto": "Estonian Junior Open: aberta a estrangeiros; HCP máx. 36,0; 144 lugares, prioridade ao WAGR e depois ao HCP; €159 (2026). Lithuanian Junior Open: aberta a estrangeiros; HCP do U21 não publicado.",
  "preco": "€159 (Estónia 2026)",
  "datas2027": "28–30 Jun Lituânia (The Capitals GC, Vilnius) · 3–5 Ago Estónia"
 },
 "prodream": {
  "estado": "varia",
  "texto": "Regras próprias de cada prova; nenhuma restringe a nacionalidade. Irish Open 2026 (Blackwood): menos de 21 anos a 1 de Janeiro; HCP máx. 8,4; 80 lugares (até 10 por convite, os outros pelo HCP mais baixo). UAE Open 2025 (The Els Club, Dubai): 20 anos ou menos; basta handicap WHS; até 90 lugares. A organização pode dar prioridade a clientes e antigos participantes.",
  "preco": "£80–£120 (Irish Open 2026) · £350 (UAE Open 2025)"
 },
 "falk21": {
  "estado": "sim",
  "texto": "Falkenstein International Junior Open: aberta a estrangeiros (clube filiado na sua federação); HCP máx. do U21 não confirmado.",
  "preco": "219 € (2026)"
 },
 "hanse": {
  "estado": "condicao",
  "texto": "Hanseatic International Youth Open: sócios de clube DGV ou de clube estrangeiro filiado; HCP máx. 10,0; 60 rapazes, saem os HCP mais altos; €219 (2026).",
  "preco": "€219 (2026)",
  "datas2027": "3–6 Ago, Gut Kaden",
  "hcp": 10.0
 },
 "midland": {
  "estado": "condicao",
  "texto": "Aberta a sócios de clube filiado numa federação estrangeira reconhecida: quem vem de fora inscreve-se através da sua federação (a FPG). Menos de 21 anos a 1 de Janeiro. HCP máx. 8,4; 120 lugares, com sorteio entre os HCP mais altos. 72 buracos com corte.",
  "datas2027": "30 Jun–2 Jul, Stoke Rochford (inscrições a partir de 1 Jan)",
  "preco": "£75 (2026)",
  "hcp": 8.4
 },
 "albatross": {
  "estado": "condicao",
  "texto": "Amundi Albatross International Trophy (Chéquia): aberta a estrangeiros (formulário próprio). HCP máx. 4,0; 45 rapazes, saem os HCP mais altos; até 10 convites; €180 (2026).",
  "preco": "€180 (2026)",
  "datas2027": "por publicar (2026: 20–22 Ago)",
  "hcp": 4.0
 },
 "dutch_jo": {
  "estado": "condicao",
  "texto": "Aberto a amadores de todas as nacionalidades, até 21 anos no último dia. HCP máx. 3,0; cerca de 80 rapazes, pela ordem: antigos vencedores, Monday Qualifier, convites, WAGR, EGR e HCP. Uma federação que inscreva 3 jogadores dentro do limite pode inscrever um 4.º sem limite de HCP.",
  "preco": "300 € (2027; inclui transfer, alojamento em famílias e refeições)",
  "datas2027": "14–17 Jul, Toxandria",
  "hcp": 3.0
 },
 "dgv21": {
  "estado": "nao",
  "texto": "Provas da federação alemã para sócios dos seus clubes."
 },
 "bjgt21": {
  "estado": "sim",
  "texto": "British Junior Golf Tour: aberto por inscrição (paga); quase só pontuam os primeiros.",
  "preco": "£30 (9 buracos) ou £40 (18 buracos) por prova (2027)"
 },
 "u21_outras": {
  "estado": "varia",
  "texto": "Provas nacionais, regionais e de clube (quase só pontuam os primeiros)."
 },
 "north_eng16": {
  "estado": "condicao",
  "texto": "Aberta a amadores de todas as nacionalidades; menos de 16 anos a 1 de Janeiro. HCP máx. 7,4. 72 buracos, corte aos 36. Em 2026 as inscrições fecharam um mês antes.",
  "datas2027": "por publicar (2026: 26–28 Ago, Heswall)",
  "hcp": 7.4
 },
 "midlands16": {
  "estado": "nao",
  "texto": "Só para jogadores de clubes filiados numa county union inglesa. Menos de 16 anos a 1 de Janeiro; HCP máx. 7,4; £80.",
  "datas2027": "1–2 Abr, Hawkstone Park"
 },
 "irl_prov16": {
  "estado": "condicao",
  "texto": "Golf Ireland: estrangeiros entram sendo membros da sua federação (sócios do clube por onde se inscrevem). Menos de 16 anos a 1 de Janeiro; HCP máx. 14,0; lugares pelo HCP mais baixo no fecho (Leinster 120, Munster 132, Ulster 120). Em 2026 o Irish U16 foi ganho por um estrangeiro.",
  "datas2027": "por publicar (2026: Munster 19 Jun, Ulster 6–7 Jul, Connacht 8–10 Jul)",
  "hcp": 14.0
 },
 "irl_prov18": {
  "estado": "condicao",
  "texto": "Golf Ireland: estrangeiros entram sendo membros da sua federação (sócios do clube por onde se inscrevem). Menos de 18 anos a 1 de Janeiro; HCP máx. 7,0; lugares pelo HCP mais baixo no fecho (Leinster 132, Munster 150, Ulster 90).",
  "datas2027": "por publicar",
  "hcp": 7.0
 },
 "wicklow": {
  "estado": "confirmar",
  "texto": "Scratch cup de 72 buracos (Greystones). Condições de entrada não publicadas, nem no clube nem na Golf Ireland; em 2026 jogaram 89 rapazes, todos irlandeses.",
  "datas2027": "por publicar (2026: 10–11 Ago)"
 },
 "es_rank16": {
  "estado": "nao",
  "texto": "Ranking nacional da RFEG: a entrada é pelo 3.º melhor handicap em voltas designadas pela RFEG e pelas federações autonómicas (mínimo 3 voltas), sem excepção para quem vive no estrangeiro. Na prática só para quem joga em Espanha.",
  "datas2027": "5–7 Fev Puntuable Juvenil (Real Guadalhorce) · Mar Ranking Cadete"
 },
 "dk16": {
  "estado": "confirmar",
  "texto": "Opens U16 dinamarqueses: as fichas GolfBox só põem idade, HCP e lugares, sem regra de nacionalidade, e a inscrição online faz-se no GolfBox dinamarquês. Dormy Elite Tour Drenge U16 (federação dinamarquesa, 2026): até 15 anos, HCP máx. 8,0, só 12 lugares, pelo HCP mais baixo. Kokkedal U16 Boys Open: até 15 anos, HCP até 14, cerca de 30 rapazes, todos dinamarqueses em 2026. DJGA Spring Open: HCP até 18; jogaram um alemão (2025) e um indiano (2026).",
  "datas2027": "DJGA Spring Open 3–4 Abr; Dormy Elite Tour 1 8–9 Mai; Kokkedal U16 2 Ago"
 },
 "it_vergnano": {
  "estado": "condicao",
  "texto": "Gara Nazionale 54/54 da federação italiana (Circolo Golf Torino – La Mandria, Junho; Normativa Tecnica 2026): sem limite de idade; aberta a estrangeiros com a licença da sua federação e atestado médico de aptidão desportiva para o golfe. HCP máx. 11,4; 98 jogadores, primeiro os da Ordem de Mérito italiana com mais de 3 pontos e depois pelo HCP. Inscrição no site da federação italiana.",
  "datas2027": "por publicar (2026: 3–5 Jun)",
  "preco": "65 € para menores de 18 (135 € adultos; 2026)",
  "hcp": 11.4
 },
 "it_asolo": {
  "estado": "condicao",
  "texto": "Trofeo Giovanile Federale U18 da federação italiana (Asolo, Outubro; Normativa Tecnica 2026): aberto a estrangeiros com a licença da sua federação e atestado médico de aptidão desportiva para o golfe. Nascidos em 2008 ou depois (regra de 2026). HCP máx. 18,4; 100 rapazes, primeiro os da Ordem de Mérito italiana com mais de 3 pontos e depois pelo HCP; mais 2 wild cards do clube. Inscrição no site da federação italiana.",
  "datas2027": "por publicar (2026: 24–25 Out)",
  "preco": "até 45 € (2026)",
  "hcp": 18.4
 },
 "south_eng": {
  "estado": "confirmar",
  "texto": "South of England Boys (U18; Dorset Golf, Yeovil; 72 buracos em 2 dias): condições não publicadas — a página das regras está vazia. Em 2026 jogaram 66 rapazes, todos de clubes ingleses salvo um de Jersey.",
  "datas2027": "por publicar (2026: 4–5 Ago, Sherborne e Yeovil)"
 },
 "yorkshire": {
  "estado": "nao",
  "texto": "Só para amadores sócios de clubes filiados na Yorkshire Union of Golf Clubs (regulamento de 2026). Menos de 18 anos a 1 de Janeiro; HCP máx. 11,4; 72 lugares, com sorteio entre os HCP mais altos. 36 buracos.",
  "datas2027": "3 Jun, Garforth",
  "preco": "£30 (2026)",
  "hcp": 11.4
 },
 "dk18": {
  "estado": "condicao",
  "texto": "Danish Junior International (Global Junior Golf): aberta a amadores sócios de um clube, com a assinatura GJG Core; 12–18 anos; HCP máx. rapazes 10; 84 lugares por ordem de chegada; DKK 1.645.",
  "preco": "DKK 1.645 (≈ 220 €)",
  "datas2027": "25–28 Mar, Esbjerg (fecha 25 Fev)",
  "hcp": 10.0
 },
 "de_inv": {
  "estado": "sim",
  "texto": "German Junior Golf Tour: amadores nascidos depois de 1/1/2007, sócios de um clube reconhecido no país ou no estrangeiro; por ordem de chegada; HCP máx. não indicado. 239 €.",
  "preco": "239 €",
  "datas2027": "31 Mar–3 Abr, Berliner GC Stolper Heide"
 },
 "planet": {
  "estado": "confirmar",
  "texto": "Planet Golf Junior Invitational (GC Hannover): condições não publicadas; pelo nome e por um campo só de alemães, parece ser por convite.",
  "datas2027": "por publicar (2026: 4–6 Ago)"
 },
 "sco_masters": {
  "estado": "sim",
  "texto": "Paul Lawrie Foundation: aceita estrangeiros (em 2026 jogaram alemães, um belga, um espanhol e um irlandês). HCP máx. de 2026 não publicado (2021: entre 6,4 e 9,4); havendo sorteio ficam os HCP mais baixos; até 18 wild cards; £60.",
  "preco": "£60 (2021)",
  "datas2027": "por publicar (2026: 5–7 Jun, Strathmore)"
 },
 "fr_u18": {
  "estado": "nao",
  "texto": "Championnat U18 Garçons: só nacionalidade francesa com licença ffgolf (regulamento de 2025).",
  "datas2027": "por publicar (2026: Mar e Out)"
 },
 "cat": {
  "estado": "nao",
  "texto": "Só com licença da RFEG filiada na federação catalã ou licença de Andorra.",
  "datas2027": "por publicar (2026: 2–4 Out, Fontanals)"
 },
 "gjg_tour": {
  "estado": "sim",
  "texto": "Global Junior Golf: provas abertas a amadores até aos 23 anos, de qualquer nacionalidade, sócios de um clube e com a assinatura GJG Core; por ordem de inscrição, com lista de espera. O limite de handicap é o de cada prova (ex.: rapazes 10 na Danish Junior International 2027). As provas em Portugal são em Fevereiro (Praia d'El Rey, Lisboa, Algarve) e em Novembro–Dezembro.",
  "preco": "200–389 € por prova (2026)",
  "datas2027": "ver o calendário GJG"
 }
};

/** Níveis do jogador: pancadas por volta acima do CR do campo. */
const NIVEIS = [0, 3, 6, 9, 12, 15];
/** Escalões do EGR (rapazes) e quantas provas contam no ranking. */
const ESCALOES = {
  U14: { nome: "U14", idades: "13–14 anos", contam: 8, egr: ["U14", "U15"] },
  U16: { nome: "U16", idades: "15–16 anos", contam: 9, egr: ["U16"] },
  U18: { nome: "U18", idades: "17–18 anos", contam: 9, egr: ["U18"] },
  U21: { nome: "U21", idades: "19–21 anos", contam: 9, egr: ["U21"] },
  // «U23» do EGR: provas abertas a todas as idades até aos 23 (quase todas da Global Junior Golf).
  // Não é um botão: aparecem em todos os escalões («Incluir Global Junior Golf»).
  U23: { nome: "Todas", idades: "até 23 anos", contam: 9, egr: ["U23"], todas: true },
};
const ANOS = [2025, 2026];

module.exports = { CIRCUITOS, ELEGIBILIDADE, NIVEIS, ESCALOES, ANOS };
