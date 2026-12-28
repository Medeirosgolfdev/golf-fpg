/**
 * scripts/aggregator/sources/hjgt.js
 *
 * Adapter — Hurricane Junior Golf Tour (EUA, plataforma ShotStat). Lê
 * hjgt{n}_YYYY.json (JobFile do scrape-shotstat.js; provas em
 * scripts/shotstat-scope.json).
 *
 * Fonte fraca (nome + país): o ano de fim do liceu dá um dobRange de 2 anos,
 * como no Optimist.
 */
const { buildJobfileSource, parseSexAge } = require("../util/jobfile");

module.exports = buildJobfileSource({
  sourceId: "hjgt",
  sourceLabel: "Hurricane Junior Golf Tour",
  pattern: /^hjgt\d+_\d{4}\.json$/,
  seriesId: "hjgt",
  seriesLabel: "Hurricane Junior Golf Tour",
  parseDiv: parseSexAge,
  dobRangeFromGrad: true,
  linkSite: "HJGT",
});
