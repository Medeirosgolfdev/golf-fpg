'use strict';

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
      rounds[rn] = {
        strokes:   rd.strokes,
        course:    rd.course_name,
        startHole: rd.start_hole,
        startTime: rd.start_time,
        group:     rd.group_number,
        gross:     rd.num_strokes,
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

module.exports = { torneiosDoHistorico };
