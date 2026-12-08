import { describe, expect, it } from "vitest";
import {
  NBSP,
  cleanJobTitle,
  displayUrl,
  eduYearRange,
  englishTypography,
  expDateRange,
  formatLanguage,
  frenchTypography,
} from "@/lib/text/typography";
import { LABELS, detectDocLanguage, letterDateLine, looksFrench } from "@/lib/text/lang";
import { compareRecentFirst, dateSortKey } from "@/lib/ai/cv-shape";
import { profileFacts } from "@/lib/ai/profile-facts";
import { studentProfile } from "./fixtures-student";

/**
 * Caractérisation (lot 0) des fonctions de texte partagées par les gabarits PDF
 * et DOCX : aucune n'avait de test dans l'amont, et les lots 4 et 5 les modifient.
 */

describe("frenchTypography", () => {
  it("insère une espace insécable avant : ; ! ? et dans les guillemets", () => {
    expect(frenchTypography("Langues : anglais ; espagnol ! Pourquoi ? « oui »")).toBe(
      `Langues${NBSP}: anglais${NBSP}; espagnol${NBSP}! Pourquoi${NBSP}? «${NBSP}oui${NBSP}»`
    );
  });

  it("épargne les URL et les heures", () => {
    expect(frenchTypography("Voir https://example.org à 18:30")).toBe("Voir https://example.org à 18:30");
  });

  it("nettoie espaces multiples, espaces avant virgule et dans les parenthèses", () => {
    expect(frenchTypography("  Java ,  Spring ( Boot )  ")).toBe("Java, Spring (Boot)");
  });

  it("[W22] comportement actuel : l'apostrophe droite est laissée telle quelle", () => {
    expect(frenchTypography("l'API de l'intranet")).toBe("l'API de l'intranet");
  });

  it("texte vide ou absent : chaîne vide", () => {
    expect(frenchTypography(null)).toBe("");
    expect(frenchTypography("")).toBe("");
  });
});

describe("englishTypography", () => {
  it("retire l'espace avant la ponctuation et remplace les chevrons", () => {
    expect(englishTypography("Skills : teamwork ; « agile »")).toBe("Skills: teamwork; “agile”");
  });
});

describe("cleanJobTitle", () => {
  it.each([
    ["Développeur web (H/F)", "Développeur web"],
    ["Chef de projet F/H", "Chef de projet"],
    ["Développeur - H/F/X", "Développeur"],
    ["Software Engineer (m/f/d)", "Software Engineer"],
    ["Stage développeur Flutter", "Stage développeur Flutter"],
  ])("%s → %s", (input, expected) => {
    expect(cleanJobTitle(input)).toBe(expected);
  });

  it("titre absent : chaîne vide", () => {
    expect(cleanJobTitle(null)).toBe("");
  });
});

describe("formatLanguage et displayUrl", () => {
  it("une seule paire de parenthèses pour le niveau", () => {
    expect(formatLanguage("Anglais", "B2 (TOEIC 850)")).toBe("Anglais (B2, TOEIC 850)");
    expect(formatLanguage("Français", null)).toBe("Français");
  });

  it("URL lisible : sans protocole, « www. » ni « / » final", () => {
    expect(displayUrl("https://www.linkedin.com/in/ines-garnier-exemple/")).toBe("linkedin.com/in/ines-garnier-exemple");
    expect(displayUrl(null)).toBe("");
  });
});

describe("dates des sections", () => {
  it("formations : années seules, poste en cours selon la langue", () => {
    expect(eduYearRange("2024-09", "2027-06")).toBe("2024 - 2027");
    expect(eduYearRange("2025", "2025")).toBe("2025");
    expect(eduYearRange("2024", "present", "fr")).toBe("2024 - Aujourd'hui");
    expect(eduYearRange("2024", "present", "en")).toBe("2024 - Present");
  });

  it("expériences : AAAA-MM devient MM/AAAA", () => {
    expect(expDateRange("2026-04", "2026-06")).toBe("04/2026 - 06/2026");
    expect(expDateRange("2025-10", "present")).toBe("10/2025 - Aujourd'hui");
    expect(expDateRange(null, "2026-06")).toBe("06/2026");
  });

  it("clé de tri : MM/AAAA, ISO, année seule et « Aujourd'hui »", () => {
    expect(dateSortKey("11/2015")).toBe("2015-11");
    expect(dateSortKey("2024-3")).toBe("2024-03");
    expect(dateSortKey("2020")).toBe("2020-12");
    expect(dateSortKey("Aujourd’hui")).toBe("9999-12");
    expect(dateSortKey("n'importe quoi")).toBe("0000-00");
  });

  it("tri du plus récent au plus ancien (régression : « 11/2015 » passait après « 02/2017 »)", () => {
    const entries = [
      { start_date: "01/2014", end_date: "11/2015" },
      { start_date: "03/2018", end_date: "Aujourd'hui" },
      { start_date: "01/2016", end_date: "02/2017" },
    ];
    expect([...entries].sort(compareRecentFirst).map((e) => e.end_date)).toEqual(["Aujourd'hui", "02/2017", "11/2015"]);
  });
});

describe("langue des documents", () => {
  it("une offre française reste en français", () => {
    expect(detectDocLanguage("Stage développeur web", "Vous rejoindrez notre équipe pour développer des API avec Java.")).toBe("fr");
  });

  it("une offre nettement anglaise donne un document anglais", () => {
    const en =
      "We are looking for an intern to join our team. You will work with the engineering team on the game and its tools. " +
      "Responsibilities include prototyping gameplay features and fixing bugs. Requirements: experience with Unity and C#, " +
      "good communication skills, and the ability to work in a team. The role is based in our studio and the candidate will report to the lead programmer.";
    expect(detectDocLanguage("Gameplay programmer intern", en)).toBe("en");
  });

  it("ligne de date de la lettre (« 1er » pour le premier du mois)", () => {
    expect(letterDateLine("Toulouse", "fr", new Date(2026, 9, 1))).toBe("Toulouse, le 1er octobre 2026");
    expect(letterDateLine(null, "en", new Date(2027, 2, 15))).toBe("March 15, 2027");
  });

  it("looksFrench repère un texte resté en français", () => {
    expect(looksFrench("Développement d'un module pour le suivi des colis")).toBe(true);
    expect(looksFrench("Development of a parcel tracking module")).toBe(false);
  });

  it("[W10] libellés actuels : « Projet personnel » et « Expérience professionnelle »", () => {
    expect(LABELS.fr.project).toBe("Projet personnel");
    expect(LABELS.fr.experience).toBe("Expérience professionnelle");
  });
});

describe("profileFacts (F3)", () => {
  it("donne chaque expérience avec ses dates, ses puces et SES outils", () => {
    const facts = profileFacts(studentProfile);
    expect(facts).toContain("Stagiaire développeuse web — Logistique Garonne (2026-04 → 2026-06)");
    expect(facts).toContain("  • Écriture de tests unitaires avec PHPUnit");
    expect(facts).toContain("Outils/plateformes de CETTE expérience : PHP, MySQL, JavaScript, PHPUnit, Git");
    expect(facts).toContain("Langues : Français Natif, Anglais B2");
  });

  it("une expérience sans outil n'a pas de ligne d'outils", () => {
    const facts = profileFacts(studentProfile);
    const creperie = facts.split("\n").findIndex((l) => l.includes("Crêperie La Bolée"));
    expect(facts.split("\n").slice(creperie + 1, creperie + 5).join("\n")).not.toContain("Outils/plateformes");
  });
});
