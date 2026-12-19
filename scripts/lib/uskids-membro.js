'use strict';

/**
 * Uma volta como a USKids a dá, com o gross certo (19/12/2026). Nas provas de 9 buracos
 * (Local Tour) a API marca os buracos não jogados com −1 e o `num_strokes` da volta é a
 * soma dos 18, com os −1: 38 pancadas em 9 buracos davam 29 (Chandler Weininger, Fairways
 * of Canton, 14/11/2026 — e o ±par saía −7 em vez de +2). Medido no histórico inteiro:
 * nas 3439 voltas assim o gross é sempre essa soma, e nas 2738 provas de uma volta a soma
 * só dos buracos jogados é o total oficial (`p_strokes`). Regra: buraco negativo = não
 * jogado (0, como no resto do histórico); gross igual à soma com os negativos → a soma dos
 * jogados. Volta sem nenhum buraco jogado (−18, falhou o cut) fica como vem.
 */
function voltaCorrigida(gross, strokes) {
  if (!Array.isArray(strokes) || !strokes.some((v) => v < 0) || !strokes.some((v) => v > 0)) {
    return { gross, strokes };
  }
  const comNegativos = strokes.reduce((a, v) => a + (Number(v) || 0), 0);
  const limpos = strokes.map((v) => (v > 0 ? v : 0));
  const jogados = limpos.reduce((a, v) => a + v, 0);
  return { gross: gross === comNegativos ? jogados : gross, strokes: limpos };
}

/**
 * Torneios de um membro USKids, no formato do histórico (data-archive/uskids-member-history-NNN.json),
 * a partir da resposta do GetMemberTournamentResults. Um só sítio: usam-no o
 * fetch-uskids-member-history.js e o uskids-aplicar-membros.js (ficheiro da consola).
 */
function torneiosDoHistorico(data) {
  const out = {};
  for (const [tid, t] of Object.entries(data || {})) {
    const rounds = {};
    for (const [rn, rd] of Object.entries(t.p_rounds || {})) {
      const v = voltaCorrigida(rd.num_strokes, rd.strokes);
      rounds[rn] = {
        strokes:   v.strokes,
        course:    rd.course_name,
        startHole: rd.start_hole,
        startTime: rd.start_time,
        group:     rd.group_number,
        gross:     v.gross,
        holes:     rd.num_holes,
      };
    }
    out[tid] = {
      name:        t.t_name,
      type:        t.t_type,
      startDate:   t.t_start_date,
      endDate:     t.t_end_date,
      totalRounds: t.t_rounds,
      holesPerRound: t.t_holes_per_round,
      par:         t.t_pars,
      yards:       t.t_yards,
      ageGroup:    t.p_age_group,
      status:      t.p_status,
      place:       t.p_place,
      totalStrokes: t.p_strokes,
      points:      t.p_points,
      rounds,
    };
  }
  return out;
}

module.exports = { torneiosDoHistorico, voltaCorrigida };
