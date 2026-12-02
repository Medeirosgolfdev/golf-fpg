import { describe, it, expect } from "vitest";
import { flag, nomePais, normPaisDisplay } from "../flagUtils";

describe("nomePais — a dica da bandeira, por extenso e em português (02/12/2026)", () => {
  it("códigos ISO-2, IOC/ISO-3 e nomes em inglês dão o nome em português", () => {
    expect(nomePais("EE")).toBe("Estónia");
    expect(nomePais("EST")).toBe("Estónia");
    expect(nomePais("Estonia")).toBe("Estónia");
    expect(nomePais("LV")).toBe("Letónia");
    expect(nomePais("Latvia")).toBe("Letónia");
    expect(nomePais("GB")).toBe("Reino Unido");
    expect(nomePais("UK")).toBe("Reino Unido");
    expect(nomePais("United Kingdom")).toBe("Reino Unido");
    expect(nomePais("IE")).toBe("Irlanda");
    expect(nomePais("USA")).toBe("Estados Unidos");
    expect(nomePais("DE")).toBe("Alemanha");
    expect(nomePais("Portugal")).toBe("Portugal");
  });
  it("as nações do Reino Unido e Hong Kong/Macau com o nome curto", () => {
    expect(nomePais("GB-ENG")).toBe("Inglaterra");
    expect(nomePais("England")).toBe("Inglaterra");
    expect(nomePais("GB-SCT")).toBe("Escócia");
    expect(nomePais("Wales")).toBe("País de Gales");
    expect(nomePais("GB-NIR")).toBe("Irlanda do Norte");
    expect(nomePais("HK")).toBe("Hong Kong");
    expect(nomePais("Hong Kong")).toBe("Hong Kong");
  });
  it("sem país → vazio; o que não se resolve fica como veio", () => {
    expect(nomePais("")).toBe("");
    expect(nomePais(null)).toBe("");
    expect(nomePais("NN")).toBe("");
    expect(nomePais("@1")).toBe("");
    expect(nomePais("Atlantis")).toBe("Atlantis");
  });
});

describe("flag — bandeira para nomes canónicos", () => {
  it("apanha bandeiras para nomes EN canónicos do CODE_TO_DISPLAY", () => {
    expect(flag("Tunisia")).not.toBe("🏳️");
    expect(flag("Czechia")).not.toBe("🏳️");
    expect(flag("DR Congo")).not.toBe("🏳️");
    expect(flag("Bermuda")).not.toBe("🏳️");
    expect(flag("Bosnia & Herzegovina")).not.toBe("🏳️");
    expect(flag("Cayman Islands")).not.toBe("🏳️");
    expect(flag("Cabo Verde")).not.toBe("🏳️");
    expect(flag("Saudi Arabia")).not.toBe("🏳️");
    expect(flag("Trinidad & Tobago")).not.toBe("🏳️");
    expect(flag("Dominican Rep.")).not.toBe("🏳️");
    expect(flag("UAE")).not.toBe("🏳️");
    expect(flag("Mozambique")).not.toBe("🏳️");
    expect(flag("Eswatini")).not.toBe("🏳️");
    expect(flag("Belarus")).not.toBe("🏳️");
    expect(flag("Réunion")).not.toBe("🏳️");
  });

  it("apanha bandeiras para nomes EN básicos", () => {
    expect(flag("Portugal")).toBe("🇵🇹");
    expect(flag("Russia")).toBe("🇷🇺");
    expect(flag("Vietnam")).toBe("🇻🇳");
    expect(flag("France")).toBe("🇫🇷");
    expect(flag("United Kingdom")).toBe("🇬🇧");
    expect(flag("Estonia")).toBe("🇪🇪");
  });

  it("apanha bandeiras para variantes/aliases", () => {
    expect(flag("Russian Federation")).toBe("🇷🇺");
    expect(flag("Viet Nam")).toBe("🇻🇳");
    expect(flag("Federação Russa")).toBe("🇷🇺");
    expect(flag("Franca")).toBe("🇫🇷");
    expect(flag("França")).toBe("🇫🇷");
    expect(flag("Estônia")).toBe("🇪🇪");
  });

  it("normPaisDisplay normaliza variantes para o nome canónico", () => {
    // Nomes que JÁ são canónicos
    expect(normPaisDisplay("Russia")).toBe("Russia");
    expect(normPaisDisplay("Vietnam")).toBe("Vietnam");
    expect(normPaisDisplay("Tunisia")).toBe("Tunisia");
    expect(normPaisDisplay("Cayman Islands")).toBe("Cayman Islands");
    // Nomes alternativos: "Czechia" e "Czech Republic" devem normalizar igual
    expect(normPaisDisplay("Czechia")).toBe(normPaisDisplay("Czech Republic"));
    expect(normPaisDisplay("Czech Republic")).toBe("Czech Republic");
  });

  it("normPaisDisplay devolve '' para placeholders FPG (NN/XX/@1-@4)", () => {
    expect(normPaisDisplay("NN")).toBe("");
    expect(normPaisDisplay("XX")).toBe("");
    expect(normPaisDisplay("nn")).toBe("");
    expect(normPaisDisplay("xx")).toBe("");
    expect(normPaisDisplay("@1")).toBe("");
    expect(normPaisDisplay("@2")).toBe("");
    expect(normPaisDisplay("?")).toBe("");
    expect(normPaisDisplay("-")).toBe("");
  });
});
