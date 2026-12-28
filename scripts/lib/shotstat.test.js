import { describe, it, expect } from "vitest";
import S from "./shotstat.js";

const buracos = (scores) => scores.map((Score, i) => ({ HoleNumber: i + 1, Par: 4, Yardage: 400, Score }));
const headers = [{ RoundNumber: 1, RoundDate: "12/26/2026" }, { RoundNumber: 2, RoundDate: "12/27/2026" }];
const linha = { UserID: "7", Player: "Kang, Lucas", Position: "T1", m_CountryName: "USA", m_State: "NY", m_HSGradYear: 2033, m_Round1: 72 };

describe("shotstat — nomes, país e datas", () => {
  it("apelido primeiro, tudo em maiúsculas, sufixos e acentos", () => {
    expect(S.nome("Kang, Lucas")).toBe("Lucas Kang");
    expect(S.nome("LIN, AIDEN XINYU")).toBe("Aiden Xinyu Lin");
    expect(S.nome("Costello III, Albert")).toBe("Albert Costello III");
    expect(S.nome("Norrt&#228;lje, Neo")).toBe("Neo Norrtälje");
  });
  it("«USA» com o estado INT contradiz-se: fica sem país", () => {
    expect(S.pais({ m_CountryName: "USA", m_State: "FL" })).toBe("US");
    expect(S.pais({ m_CountryName: "USA", m_State: "INT" })).toBeNull();
    expect(S.pais({ m_CountryName: "Republic of Korea", m_State: "INT" })).toBe("KR");
    expect(S.pais({ m_CountryName: "Russia", m_State: "INT" })).toBe("RU");
  });
  it("datas americanas", () => {
    expect(S.data("12/26/2026")).toEqual({ iso: "2026-12-26", label: "Sat, December 26" });
  });
});

describe("shotstat — cartões", () => {
  it("volta completa e volta a decorrer (buraco por jogar = 0, sem total)", () => {
    const r1 = { RoundNumber: 1, StartHole: 1, Scores: buracos(Array(18).fill(4)) };
    const r2 = { RoundNumber: 2, StartHole: 1, Scores: buracos([5, 3, 5, ...Array(15).fill(0)]) };
    const um = S.jogador(linha, { Rounds: [r1] }, headers);
    expect([um.pos, um.total, um.toPar, um.roundGross, um.gradYear]).toEqual(["T1", 72, 0, [72], 2033]);
    expect(um.rounds[0].meters[0]).toBe(366);
    const dois = S.jogador(linha, { Rounds: [r1, r2] }, headers);
    expect([dois.total, dois.toPar, dois.roundGross]).toEqual([null, 1, [72]]);
    expect(dois.rounds[1].scores.slice(0, 4)).toEqual([5, 3, 5, 0]);
  });
  it("DNS: na lista, sem lugar nem voltas", () => {
    const j = S.jogador({ ...linha, Position: "DNS" }, { Rounds: [] }, headers);
    expect([j.pos, j.status, j.total, j.rounds]).toEqual(["", "DNS", null, []]);
  });
  it("avisa quando a soma do cartão não bate com a classificação", () => {
    const j = S.jogador(linha, { Rounds: [{ RoundNumber: 1, Scores: buracos(Array(18).fill(4)) }] }, headers);
    expect(S.diferencas(linha, j)).toEqual([]);
    expect(S.diferencas({ ...linha, m_Round1: 74 }, j)).toHaveLength(1);
  });
});

describe("shotstat — páginas", () => {
  it("SI por tee", () => {
    const si = [5, 13, 1, 3, 17, 11, 15, 7, 9, 12, 10, 2, 18, 14, 8, 16, 4, 6];
    const html = `<div class="courseteeheader">Girls 14-18/Boys 12-13 - Par 72 - 5733 Yards <span>(130/74.3)</span></div>
      <table class="teetable"><tr><th>Handicap</th>${si.map((x) => `<td>${x}</td>`).join("")}</tr></table>`;
    expect(S.siPorTee(html)).toEqual({ "Girls 14-18/Boys 12-13|5733": si });
  });
  it("horários: só os grupos do escalão", () => {
    const li = (n, d) => `<li class="playercard" data-profilelink="x"><span class="pairingparticipant"> ${n} </span>(+2)<span class="teetimeplayerdivision">${d} <span>Division</span></span></li>`;
    const html = `<div Class="pairingsroundheader">Round 2 Pairings (12/27/2026)</div>
      <div class="teetime">7:27 AM <span class="starthole"> Tee #1 </span></div><ul class="teetimepairingplayers">${li("Bell, Jack", "Boys 16-18")}</ul>
      <div class="teetime">12:33 PM <span class="starthole"> Tee #10 </span></div><ul class="teetimepairingplayers">${li("Kang, Lucas", "Boys 12-13")}</ul>`;
    const h = S.horarios(html);
    expect(h.round).toBe(2);
    expect(S.drawsDoEscalao([{ round: 2, date: "12/27/2026", grupos: h.grupos }], "Boys 12-13")).toEqual({
      2: { round: 2, label: "Round 2 (Sun, December 27)", date: "Sun, December 27", groups: [{ time: "12:33 PM", startHole: 10, players: [{ name: "Lucas Kang" }] }] },
    });
  });
});
