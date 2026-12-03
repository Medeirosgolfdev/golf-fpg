import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import DrawTab from "../DrawTab";
import type { PlayersDB } from "../tournamentPrimitives";

/** Morgado PJT 2026 (03/12/2026): prova sem escalão único (U23 + U14), o draw do GolfBox dá a
 *  classe de cada jogador. O «Miguel Ferreira» do U14 não pode herdar, pelo nome, o federado de
 *  um adulto homónimo (25496, n. 1999). */
describe("DrawTab — homónimo mais velho do que o escalão do jogador", () => {
  const playersDB = { "25496": { name: "Miguel Ferreira", dob: "1999-01-11" } } as unknown as PlayersDB;
  const draw = (escalao: string | null) => ({ groups: [{ teeTime: "10:50", startHole: 1, tee: "Azuis",
    players: [{ nome: "Miguel Ferreira", clube: null, fed: null, escalao }] }] });
  const html = (esc: string | null) => renderToStaticMarkup(<MemoryRouter>
    <DrawTab draw={draw(esc) as never} roundNum={1} playersDB={playersDB} tournamentDate="2026-12-04" />
  </MemoryRouter>);
  it("no Sub 14 não fica com o federado do adulto", () => {
    expect(html("Sub 14")).not.toContain("25496");
  });
  it("com o escalão da prova («Sub 14-23») também não, mesmo sem o do jogador", () => {
    const out = renderToStaticMarkup(<MemoryRouter>
      <DrawTab draw={draw(null) as never} roundNum={1} playersDB={playersDB} tournamentDate="2026-12-04" tournamentEscalao="Sub 14-23" />
    </MemoryRouter>);
    expect(out).not.toContain("25496");
  });
  it("sem escalão do jogador nem da prova, o comportamento de antes (não há como excluir)", () => {
    expect(html(null)).toContain("25496");
  });
});
