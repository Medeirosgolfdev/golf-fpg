/**
 * src/utils/flagUtils.ts
 *
 * Mapa centralizado de bandeiras por país.
 * Aceita código ISO-2, nome em inglês ou nome em português.
 *
 * Exporta:
 *   FLAG        — Record<código ISO-2, emoji>
 *   FL          — Record<nome EN ou PT, emoji>  (compatibilidade com páginas existentes)
 *   flag(p)     — converte qualquer formato para emoji (código, nome EN, nome PT)
 */
import { titleCase } from "./format";


export const FLAG: Record<string, string> = {
  PT:"🇵🇹",GB:"🇬🇧",IE:"🇮🇪",FR:"🇫🇷",ES:"🇪🇸",DE:"🇩🇪",IT:"🇮🇹",
  NL:"🇳🇱",SE:"🇸🇪",NO:"🇳🇴",DK:"🇩🇰",FI:"🇫🇮",US:"🇺🇸",CA:"🇨🇦",
  AU:"🇦🇺",ZA:"🇿🇦",MX:"🇲🇽",JP:"🇯🇵",KR:"🇰🇷",CH:"🇨🇭",CN:"🇨🇳",
  IN:"🇮🇳",BR:"🇧🇷",AR:"🇦🇷",BE:"🇧🇪",PL:"🇵🇱",SK:"🇸🇰",HU:"🇭🇺",
  RU:"🇷🇺",PH:"🇵🇭",SG:"🇸🇬",CZ:"🇨🇿",
  TH:"🇹🇭",RO:"🇷🇴",UA:"🇺🇦",SI:"🇸🇮",BG:"🇧🇬",LT:"🇱🇹",LV:"🇱🇻",
  EE:"🇪🇪",TR:"🇹🇷",MA:"🇲🇦",AE:"🇦🇪",KZ:"🇰🇿",VN:"🇻🇳",AT:"🇦🇹",
  PY:"🇵🇾",NG:"🇳🇬",OM:"🇴🇲",PR:"🇵🇷",CR:"🇨🇷",JE:"🇯🇪",CY:"🇨🇾",
  LB:"🇱🇧",ID:"🇮🇩",HK:"🇭🇰",TW:"🇹🇼",NZ:"🇳🇿",AM:"🇦🇲",CO:"🇨🇴",
  CL:"🇨🇱",BB:"🇧🇧",BS:"🇧🇸",BO:"🇧🇴",DO:"🇩🇴",DZ:"🇩🇿",EC:"🇪🇨",
  GT:"🇬🇹",HN:"🇭🇳",KE:"🇰🇪",KH:"🇰🇭",NI:"🇳🇮",PA:"🇵🇦",PE:"🇵🇪",
  SV:"🇸🇻",UG:"🇺🇬",UY:"🇺🇾",VE:"🇻🇪",GR:"🇬🇷",IL:"🇮🇱",HR:"🇭🇷",
  RS:"🇷🇸",LU:"🇱🇺",IS:"🇮🇸",MY:"🇲🇾",SC:"🏴󠁧󠁢󠁳󠁣󠁴󠁿","GB-SCT":"🏴󠁧󠁢󠁳󠁣󠁴󠁿","GB-ENG":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","GB-WLS":"🏴󠁧󠁢󠁷󠁬󠁳󠁿","GB-NIR":"🇬🇧","ENG":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","EN":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","WLS":"🏴󠁧󠁢󠁷󠁬󠁳󠁿","WL":"🏴󠁧󠁢󠁷󠁬󠁳󠁿","SQ":"🏴󠁧󠁢󠁳󠁣󠁴󠁿","NIR":"🇬🇧",
  // Aliases e variantes (dados USKids)
  UK:"🇬🇧",    // alias de GB
  // Países adicionais encontrados nos torneios completos
  AZ:"🇦🇿",BA:"🇧🇦",BM:"🇧🇲",CD:"🇨🇩",CU:"🇨🇺",
  JO:"🇯🇴",MC:"🇲🇨",MT:"🇲🇹",QA:"🇶🇦",RE:"🇷🇪",
  TN:"🇹🇳",ZM:"🇿🇲",ZW:"🇿🇼",GU:"🇬🇺",WS:"🇼🇸",NN:"🏳️",XX:"🏳️",
  BW:"🇧🇼",IM:"🇮🇲",  // Botswana, Ilha de Man (Champion of Champions)
  SA:"🇸🇦",  // Arábia Saudita
  KY:"🇰🇾",  // Ilhas Caimão
  AL:"🇦🇱", ME:"🇲🇪",   // Albânia, Montenegro
  // Países adicionais encontrados em federados.json (FPG)
  MZ:"🇲🇿",  // Moçambique
  SZ:"🇸🇿",  // Eswatini (Suazilândia)
  GD:"🇬🇩",  // Granada
  NP:"🇳🇵",  // Nepal
  BY:"🇧🇾",  // Bielorrússia
  AO:"🇦🇴",  // Angola
  DM:"🇩🇲",  // Dominica
  KG:"🇰🇬",  // Quirguistão
  MD:"🇲🇩",  // Moldávia
  MO:"🇲🇴",  // Macau
  MU:"🇲🇺",  // Maurícias
  TT:"🇹🇹",  // Trindade e Tobago
  BJ:"🇧🇯",  // Benim
  ET:"🇪🇹",  // Etiópia
  BT:"🇧🇹",  // Butão
  GE:"🇬🇪",  // Geórgia
  CV:"🇨🇻",  // Cabo Verde
  GW:"🇬🇼",  // Guiné-Bissau
  TL:"🇹🇱",  // Timor-Leste
  ST:"🇸🇹",  // São Tomé e Príncipe
  // Em falta até 10/11/2026 (juniores do Kids 2 sem bandeira)
  JM:"🇯🇲", CK:"🇨🇰", AX:"🇦🇽", CM:"🇨🇲", EG:"🇪🇬", BH:"🇧🇭", MP:"🇲🇵", GG:"🇬🇬", IR:"🇮🇷",
  // Prefixos internos FPG (apátridas/desconhecidos)
  "@1":"🏴","@2":"🏴","@3":"🏴","@4":"🏴",
};

/** Mapa nome → código ISO-2 (inglês e português) */
const COUNTRY_TO_CODE: Record<string, string> = {
  // English
  portugal:"pt",england:"gb",spain:"es",france:"fr",germany:"de",italy:"it",
  netherlands:"nl",sweden:"se",norway:"no",denmark:"dk",finland:"fi",
  "united states":"us","united states of america":"us",usa:"us",canada:"ca",australia:"au","south africa":"za",mexico:"mx",
  japan:"jp","south korea":"kr",switzerland:"ch",china:"cn",india:"in",
  brazil:"br",argentina:"ar",belgium:"be",poland:"pl",slovakia:"sk",hungary:"hu",
  "russian federation":"ru",russia:"ru",philippines:"ph",singapore:"sg",
  "czech republic":"cz",ireland:"ie","great britain":"gb","united kingdom":"gb",
  wales:"gb",scotland:"gb","northern ireland":"gb",colombia:"co",chile:"cl",
  thailand:"th",romania:"ro",ukraine:"ua",slovenia:"si",bulgaria:"bg",
  lithuania:"lt",latvia:"lv",estonia:"ee",turkey:"tr",morocco:"ma",
  "united arab emirates":"ae",kazakhstan:"kz","viet nam":"vn",vietnam:"vn",
  austria:"at",paraguay:"py",nigeria:"ng",oman:"om","puerto rico":"pr",
  "costa rica":"cr",jersey:"je",cyprus:"cy",lebanon:"lb",indonesia:"id",
  "hong kong":"hk",taiwan:"tw","chinese taipei":"tw","new zealand":"nz",armenia:"am",
  "republic of korea":"kr","korea, republic of":"kr",guam:"gu",samoa:"ws",
  barbados:"bb",bahamas:"bs",bolivia:"bo","dominican republic":"do",
  algeria:"dz",ecuador:"ec",guatemala:"gt",honduras:"hn",kenya:"ke",
  cambodia:"kh",nicaragua:"ni",panama:"pa",peru:"pe","el salvador":"sv",
  uganda:"ug",uruguay:"uy",venezuela:"ve",greece:"gr",israel:"il",
  croatia:"hr",serbia:"rs",luxembourg:"lu",iceland:"is",malaysia:"my",
  // Lookup reverso: nomes EN canónicos que ainda não tinham entrada
  tunisia:"tn",czechia:"cz","dr congo":"cd",bermuda:"bm","cayman islands":"ky",
  "bosnia & herzegovina":"ba","trinidad & tobago":"tt","cabo verde":"cv",
  "são tomé & príncipe":"st","guinea-bissau":"gw","timor-leste":"tl",
  uae:"ae",mozambique:"mz",macao:"mo",mauritius:"mu",belarus:"by",
  kyrgyzstan:"kg",eswatini:"sz",moldova:"md",ethiopia:"et",bhutan:"bt",
  jordan:"jo",monaco:"mc",georgia:"ge",azerbaijan:"az",albania:"al",
  montenegro:"me","saudi arabia":"sa",dominica:"dm",grenada:"gd",
  reunion:"re","réunion":"re",zambia:"zm",zimbabwe:"zw",qatar:"qa",
  malta:"mt",cuba:"cu","dominican rep.":"do",
  // Português
  espanha:"es",frança:"fr",alemanha:"de",itália:"it","países baixos":"nl",
  holanda:"nl",suécia:"se",noruega:"no",dinamarca:"dk",finlândia:"fi",
  "estados unidos":"us",canadá:"ca",austrália:"au","áfrica do sul":"za",
  méxico:"mx",japão:"jp","coreia do sul":"kr",suíça:"ch",índia:"in",
  brasil:"br",bélgica:"be",polónia:"pl",eslováquia:"sk",hungria:"hu",
  "federação russa":"ru",rússia:"ru",filipinas:"ph",singapura:"sg",
  "república checa":"cz",irlanda:"ie","reino unido":"gb",
  inglaterra:"gb",escócia:"gb","irlanda do norte":"gb",gales:"gb",
  colômbia:"co",tailândia:"th",roménia:"ro",ucrânia:"ua",
  eslovénia:"si",bulgária:"bg",lituânia:"lt",letónia:"lv",
  estónia:"ee",turquia:"tr",marrocos:"ma",
  "emirados árabes unidos":"ae",cazaquistão:"kz",vietname:"vn",
  // Variantes PT-BR (acentos diferentes do PT-PT)
  estônia:"ee",polônia:"pl",vietnã:"vn",letônia:"lv",
  // Variantes ASCII (sem acentos — dados antigos com diacríticos perdidos).
  // NOTA: bolivia, nicaragua, panama já existem em inglês acima — não duplicar aqui.
  franca:"fr",suecia:"se",finlandia:"fi",japao:"jp",suica:"ch",
  belgica:"be",polonia:"pl",eslovaquia:"sk","federacao russa":"ru",
  "republica checa":"cz",escocia:"gb",tailandia:"th",romenia:"ro",
  ucrania:"ua",eslovenia:"si",lituania:"lt",letonia:"lv",
  "emirados arabes unidos":"ae",cazaquistao:"kz",vietna:"vn",
  oma:"om",libano:"lb","nova zelandia":"nz","republica dominicana":"do",
  argelia:"dz",quenia:"ke",grecia:"gr",croacia:"hr",servia:"rs",
  islandia:"is",malasia:"my","africa do sul":"za",
  // Países adicionais (BlueGolf, FPG)
  azerbaijão:"az",azerbaijao:"az","arabia saudita":"sa","arábia saudita":"sa",
  jordânia:"jo",jordania:"jo",mónaco:"mc",
  áustria:"at",paraguai:"py",nigéria:"ng",omã:"om","porto rico":"pr",
  chipre:"cy",líbano:"lb",indonésia:"id","nova zelândia":"nz",arménia:"am",
  bolívia:"bo","república dominicana":"do",argélia:"dz",equador:"ec",
  quénia:"ke",camboja:"kh",nicarágua:"ni",panamá:"pa",uruguai:"uy",
  grécia:"gr",croácia:"hr",sérvia:"rs",luxemburgo:"lu",islândia:"is",malásia:"my",
};

/** Aliases de código curto → ISO-2 canónico.
 *  Inclui códigos IOC/FPG de 3 letras (NOR, BRA, USA, …) usados em dados FPG. */
const CODE_ALIAS: Record<string, string> = {
  uk:"gb", phl:"ph", "gb-nir":"gb", "gb-wls":"gb", "gb-sct":"gb", "gb-eng":"gb",
  // IG / RI = codigos nao-padrao usados pelo GolfGenius para Republic of Ireland.
  // Confirmado via clubes (Tralee, Douglas, Ballinrobe).
  ri:"ie", ig:"ie",
  // IOC / 3-letter codes usados nos ficheiros FPG
  nor:"no", den:"dk", bel:"be", ukr:"ua", rus:"ru", usa:"us",
  can:"ca", mex:"mx", bra:"br", aus:"au", jap:"jp", chn:"cn",
  ind:"in", tha:"th", sgp:"sg", kor:"kr", twn:"tw", mys:"my",
  vie:"vn", arg:"ar", chl:"cl", pol:"pl", cze:"cz", aut:"at",
  por:"pt", esp:"es", fra:"fr", ale:"de", ita:"it", rum:"ro",
  hun:"hu", srb:"rs", bul:"bg", ltu:"lt", est:"ee", svk:"sk",
  svn:"si", hrv:"hr", mne:"me", bih:"ba", alb:"al", mac:"mo", // MAC = Macau (Marrocos é MAR)
  // Códigos do COI que faltavam (palmarés RFEG, eventos EGR)
  ger:"de", ned:"nl", sco:"gb-sct", wal:"gb-wls", rsa:"za", cro:"hr", slo:"si", gre:"gr",
  lat:"lv", tpe:"tw", phi:"ph", mas:"my", ina:"id", sin:"sg", chi:"cl", par:"py", crc:"cr",
  pur:"pr", zim:"zw", ksa:"sa", iri:"ir",
  tun:"tn", geo:"ge", arm:"am", aze:"az", tur:"tr", isl:"is",
  irl:"ie", fin:"fi", eng:"gb", sct:"gb", wls:"gb", nir:"gb",
  // ISO 3166-1 alpha-3 codes (FFG/FFGolf/FPG resultats usam estes em vez dos IOC).
  // Apenas adicionados os que não duplicam IOC acima (sui≠sgp, etc.).
  gbr:"gb", deu:"de", nld:"nl", nzl:"nz", prt:"pt", swe:"se", zaf:"za",
  che:"ch", dnk:"dk", jpn:"jp", lux:"lu", ncl:"nc", en1:"gb", cod:"cd",
  sui:"ch", rou:"ro", bgr:"bg", lva:"lv", mar:"ma", are:"ae", kaz:"kz",
  vnm:"vn", pry:"py", nga:"ng", omn:"om", pri:"pr", cri:"cr", jey:"je",
  cyp:"cy", lbn:"lb", idn:"id", hkg:"hk", col:"co", brb:"bb", bhs:"bs",
  bol:"bo", dom:"do", dza:"dz", ecu:"ec", grc:"gr", isr:"il", mlt:"mt",
  per:"pe", uru:"uy", ven:"ve", sau:"sa", egy:"eg",
};

/** Normaliza país para código ISO-2 */
export function normCountry(raw: string): string {
  if (!raw) return "";
  const lower = raw.toLowerCase().trim();
  if (CODE_ALIAS[lower]) return CODE_ALIAS[lower];
  if (lower.length === 2) return lower;
  // Fallback subdivisions tipo "au-qld", "ca-on": tentar so o pais.
  const dash = lower.indexOf("-");
  if (dash > 0) {
    const country = lower.slice(0, dash);
    if (CODE_ALIAS[country]) return CODE_ALIAS[country];
    if (country.length === 2) return country;
    if (COUNTRY_TO_CODE[country]) return COUNTRY_TO_CODE[country];
  }
  return COUNTRY_TO_CODE[lower] || lower;
}

/** Mapa ISO-2 → nome canónico para display */
const CODE_TO_DISPLAY: Record<string, string> = {
  pt:"Portugal", gb:"United Kingdom", ie:"Ireland", fr:"France", es:"Spain",
  de:"Germany", it:"Italy", nl:"Netherlands", se:"Sweden", no:"Norway",
  dk:"Denmark", fi:"Finland", us:"USA", ca:"Canada", au:"Australia",
  za:"South Africa", mx:"Mexico", jp:"Japan", kr:"South Korea", ch:"Switzerland",
  cn:"China", in:"India", br:"Brazil", ar:"Argentina", be:"Belgium", pl:"Poland",
  sk:"Slovakia", hu:"Hungary", ru:"Russia", ph:"Philippines", sg:"Singapore",
  cz:"Czech Republic", th:"Thailand", ro:"Romania", ua:"Ukraine", si:"Slovenia",
  bg:"Bulgaria", lt:"Lithuania", lv:"Latvia", ee:"Estonia", tr:"Turkey",
  ma:"Morocco", ae:"UAE", kz:"Kazakhstan", vn:"Vietnam", at:"Austria",
  py:"Paraguay", ng:"Nigeria", om:"Oman", pr:"Puerto Rico", cr:"Costa Rica",
  je:"Jersey", gg:"Guernsey", cy:"Cyprus", lb:"Lebanon", id:"Indonesia", hk:"Hong Kong",
  tw:"Taiwan", nz:"New Zealand", am:"Armenia", co:"Colombia", cl:"Chile",
  bb:"Barbados", bs:"Bahamas", bo:"Bolivia", do:"Dominican Rep.",
  dz:"Algeria", ec:"Ecuador", gt:"Guatemala", hn:"Honduras", ke:"Kenya",
  kh:"Cambodia", ni:"Nicaragua", pa:"Panama", pe:"Peru", sv:"El Salvador",
  ug:"Uganda", uy:"Uruguay", ve:"Venezuela", gr:"Greece", il:"Israel",
  hr:"Croatia", rs:"Serbia", lu:"Luxembourg", is:"Iceland", my:"Malaysia",
  sc:"Scotland", sq:"Scotland", "gb-eng":"England", en:"England", "gb-wls":"Wales", wl:"Wales", "gb-sct":"Scotland", "gb-nir":"Northern Ireland", sa:"Saudi Arabia", ge:"Georgia", mc:"Monaco", jo:"Jordan",
  az:"Azerbaijan", al:"Albania", me:"Montenegro", ba:"Bosnia & Herzegovina",
  mz:"Mozambique", ao:"Angola", cv:"Cabo Verde", st:"São Tomé & Príncipe",
  gw:"Guinea-Bissau", tl:"Timor-Leste", tt:"Trinidad & Tobago",
  bj:"Benin", et:"Ethiopia", bt:"Bhutan", md:"Moldova", mo:"Macao",
  mu:"Mauritius", kg:"Kyrgyzstan", by:"Belarus", dm:"Dominica", gd:"Grenada",
  np:"Nepal", sz:"Eswatini", tn:"Tunisia", qa:"Qatar", mt:"Malta",
  bm:"Bermuda", cd:"DR Congo", cu:"Cuba", re:"Réunion", zm:"Zambia",
  zw:"Zimbabwe", bw:"Botswana", im:"Isle of Man",
};

/** Placeholders FPG/USKids para "sem nacionalidade conhecida" — devem ficar fora do dropdown. */
const COUNTRY_PLACEHOLDERS = new Set(["nn", "xx", "@1", "@2", "@3", "@4", "?", "-", "n/a"]);

/** Converte qualquer formato de país para nome canónico de display.
 *  "US" → "United States", "Russian Federation" → "Russia", "england" → "United Kingdom"
 *  "NN"/"XX" → "" (placeholders, não são países). */
export function normPaisDisplay(raw: string): string {
  if (!raw) return "";
  const lower = raw.trim().toLowerCase();
  if (!lower || COUNTRY_PLACEHOLDERS.has(lower)) return "";
  // Subdivisões do Reino Unido ("GB-ENG"/"GB-SCT"/"GB-NIR") têm nome próprio:
  // sem isto o normCountry reduzia-as a "gb" e a bandeira de Inglaterra saía
  // rotulada "United Kingdom" (duas entradas iguais no filtro de clubes).
  if (CODE_TO_DISPLAY[lower]) return CODE_TO_DISPLAY[lower];
  const code = normCountry(raw); // → "us", "ru", "gb", etc.
  if (code.length === 2) return CODE_TO_DISPLAY[code] ?? raw;
  // normCountry didn't resolve → devolve o original capitalizado
  return raw.trim();
}

/** Nomes que o `Intl` não dá, ou dá compridos demais para uma dica: as nações do
 *  Reino Unido (no golfe jogam como países — os códigos são os do `FLAG`) e Hong
 *  Kong/Macau (o `Intl` diz «Hong Kong, RAE da China»). */
const NOME_PT_FIXO: Record<string, string> = {
  "gb-eng": "Inglaterra", eng: "Inglaterra", en: "Inglaterra", england: "Inglaterra", inglaterra: "Inglaterra",
  "gb-sct": "Escócia", sct: "Escócia", sco: "Escócia", sc: "Escócia", sq: "Escócia", scotland: "Escócia", escócia: "Escócia", escocia: "Escócia",
  "gb-wls": "País de Gales", wls: "País de Gales", wal: "País de Gales", wl: "País de Gales", wales: "País de Gales", gales: "País de Gales", "país de gales": "País de Gales",
  "gb-nir": "Irlanda do Norte", nir: "Irlanda do Norte", "northern ireland": "Irlanda do Norte", "irlanda do norte": "Irlanda do Norte",
  hk: "Hong Kong", mo: "Macau",
};

let nomesRegiaoPt: Intl.DisplayNames | null | undefined;

/** O país por extenso, em português de Portugal — «EE», «EST» ou «Estonia» → «Estónia»,
 *  «GB-ENG» → «Inglaterra», «UK» → «Reino Unido». É a dica (`title`) das bandeiras, que
 *  mostrava o código (Mariana, 02/12/2026: «quando passo o rato por cima da bandeira, diz
 *  EE — deveria dizer a nacionalidade por extenso»). Sem país (NN/XX/@1…) → "";
 *  o que não se resolve fica como veio. */
export function nomePais(raw: string | null | undefined): string {
  if (!raw) return "";
  const lower = raw.trim().toLowerCase();
  if (!lower || COUNTRY_PLACEHOLDERS.has(lower)) return "";
  if (NOME_PT_FIXO[lower]) return NOME_PT_FIXO[lower];
  const code = normCountry(lower);
  if (NOME_PT_FIXO[code]) return NOME_PT_FIXO[code];
  if (/^[a-z]{2}$/.test(code)) {
    if (nomesRegiaoPt === undefined) {
      try { nomesRegiaoPt = new Intl.DisplayNames(["pt-PT"], { type: "region" }); } catch { nomesRegiaoPt = null; }
    }
    try {
      const nome = nomesRegiaoPt?.of(code.toUpperCase());
      if (nome && nome.toUpperCase() !== code.toUpperCase()) return nome;
    } catch { /* código que o Intl não conhece */ }
  }
  return raw.trim();
}

/** Converte qualquer formato de país para emoji de bandeira.
 *  Aceita código ISO-2 ("PT"), nome EN ("Portugal"), nome PT ("Portugal") */
export function flag(p: string): string {
  if (!p) return "🏳️";
  const upper = p.trim().toUpperCase();
  if (FLAG[upper]) return FLAG[upper];
  const code = normCountry(p).toUpperCase();
  if (FLAG[code]) return FLAG[code];
  // Fallback subdivisions tipo "AU-QLD", "CA-ON", "US-CA": tentar apenas o pais.
  const dash = upper.indexOf("-");
  if (dash > 0) {
    const country = upper.slice(0, dash);
    if (FLAG[country]) return FLAG[country];
    const code2 = normCountry(country).toUpperCase();
    if (FLAG[code2]) return FLAG[code2];
  }
  return "🏳️";
}

/** Mapa nome completo EN/PT → emoji (compatibilidade com páginas que usam FL[p.country]) */
export const FL: Record<string, string> = Object.fromEntries(
  Object.entries({ ...COUNTRY_TO_CODE }).flatMap(([name, code]) => {
    const emoji = FLAG[code.toUpperCase()] ?? "🏳️";
    const titleKey = titleCase(name);
    const firstCapKey = name.charAt(0).toUpperCase() + name.slice(1);
    // Siglas em CAIXA ALTA ("USA", "UAE") — o titleCase transformava-as em
    // "Usa"/"Uae" e o lookup falhava justamente para o país mais comum nos
    // fields americanos. A chave crua em maiúsculas cobre esse caso.
    const upperKey = name.toUpperCase();
    const keys = new Set([titleKey, firstCapKey, upperKey]);
    return [...keys].map(k => [k, emoji] as [string, string]);
  })
);

/** Shorthand: obtém emoji de bandeira a partir de nome de país (EN ou PT) */
export function gf(country: string): string {
  return FL[country] ?? flag(country);
}

/** Bandeira do país, ou nada quando não há país (sem 🏳️). */
export function flagOrEmpty(country: string | null | undefined): string {
  return country ? gf(country) : "";
}

/** Prefixo de país do cadastro FPG (country_prefix): estrangeiro quando é um
 *  código de país que não PT ("@…" são códigos internos, não países). */
export function isForeignPrefix(cp: string | null | undefined): cp is string {
  return !!cp && cp !== "PT" && !cp.startsWith("@");
}

/** Bandeira do prefixo de país do cadastro FPG; 🏴 para os códigos internos ("@…"). */
export function prefixFlag(cp: string | null | undefined): string {
  return cp && !cp.startsWith("@") ? gf(cp) : "🏴";
}

/** Só a bandeira de um rótulo de clube com emoji ("🇿🇼 Zimbabwe" → "🇿🇼 "), para
 *  colunas estreitas. Rótulos sem emoji não dão nada. */
export function clubFlagPrefix(club?: string | null): string {
  const first = (club || "").trim().split(/\s+/)[0] || "";
  return /^[\u{1F1E6}-\u{1F1FF}\u{1F3F4}]/u.test(first) ? first + " " : "";
}

/** Conterrâneo? Aceita nome ("Portugal") ou código ISO ("PT"/"PRT"/"POR") —
 *  espelha o `isPtCountry` do build-major-catalog.js. Para o destaque
 *  `.row-portuguese` obrigatório em todas as tabelas internacionais. */
export function isPtCountry(c: string | null | undefined): boolean {
  const s = String(c || "").trim();
  return /portugal/i.test(s) || /^(pt|prt|por)$/i.test(s);
}
