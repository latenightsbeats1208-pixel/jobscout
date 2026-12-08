import { describe, expect, it } from "vitest";
import { validateCVAgainstProfile, validateLMAgainstProfile } from "@/lib/ai/validate";
import { parseGeneratedCV } from "@/lib/ai/cv-shape";
import { AiContentError } from "@/lib/ai/errors";
import type { GeneratedCV } from "@/lib/ai/generate-cv";
import type { ProfileFull } from "@/lib/cv/types";
import { studentCVBefore, studentProfile } from "./fixtures-student";

/**
 * Tests de CARACTÉRISATION (lot 0) : ils figent le comportement de la 3.4.18
 * avant qu'on y touche. Les cas marqués « [Cx] » ou « [Wxx] » décrivent un
 * défaut connu (docs/PLAN-DE-TRAVAIL.md, README-STAGE.md) : quand un lot le
 * corrige, le test correspondant est inversé dans le même commit, jamais supprimé.
 */

function cvWith(sections: Partial<GeneratedCV["sections"]>): GeneratedCV {
  return { ...studentCVBefore, sections: { ...studentCVBefore.sections, ...sections } };
}

describe("validateCVAgainstProfile — expériences (F1)", () => {
  it("garde les expériences du profil, y compris avec une variante du nom d'entreprise", () => {
    const cv = cvWith({
      experiences: [
        { ...studentCVBefore.sections.experiences[0], company: "Logistique Garonne SAS" },
        studentCVBefore.sections.experiences[1],
      ],
    });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.sections.experiences.map((e) => e.company)).toEqual(["Logistique Garonne SAS", "Crêperie La Bolée"]);
    expect(report.stripped.experiences).toBe(0);
  });

  it("retire une expérience dont l'entreprise est absente du profil", () => {
    const cv = cvWith({
      experiences: [
        studentCVBefore.sections.experiences[0],
        { title: "Développeuse", company: "Entreprise Inventée", location: null, start_date: "2025", end_date: "2025", bullet_points: [] },
      ],
    });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.sections.experiences.map((e) => e.company)).toEqual(["Logistique Garonne"]);
    expect(report.stripped.experiences).toBe(1);
  });

  it("garde une expérience sans entreprise, avec un avertissement", () => {
    const cv = cvWith({
      experiences: [{ title: "Mission freelance", company: null, location: null, start_date: null, end_date: null, bullet_points: [] }],
    });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.sections.experiences).toHaveLength(1);
    expect(report.warnings.join(" ")).toMatch(/sans entreprise/);
  });

  it("[C2] comportement actuel : si toutes les expériences sont inventées, la première est remise de force", () => {
    const invented = { title: "Directrice technique", company: "Société Fantôme", location: null, start_date: "2020", end_date: "2024", bullet_points: ["Pilotage d'une équipe de 20 personnes"] };
    const cv = cvWith({ experiences: [invented] });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.sections.experiences).toEqual([invented]);
    expect(report.warnings.join(" ")).toMatch(/conservation forcée/);
  });
});

describe("validateCVAgainstProfile — compétences (F1)", () => {
  it("garde les compétences du profil et de skills_used, retire les inconnues", () => {
    const cv = cvWith({ skills_flat: ["Java", "PHPUnit", "Kubernetes", "Terraform"] });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.sections.skills_flat).toEqual(["Java", "PHPUnit"]);
    expect(report.stripped.skills).toBe(2);
  });

  it("reconnaît une reformulation dans un autre ordre (mêmes mots)", () => {
    const profile = { ...studentProfile, skills: [{ name: "Suite Office", category: "tool", level: null, evidence_experience_ids: [] }] } as unknown as ProfileFull;
    const { cv: out } = validateCVAgainstProfile(cvWith({ skills_flat: ["Office Suite"] }), profile);
    expect(out.sections.skills_flat).toEqual(["Office Suite"]);
  });

  it("[C3] comportement actuel : la comparaison par sous-chaîne laisse passer JavaScript, NoSQL et PostgreSQL à partir de Java et SQL", () => {
    const profile = {
      ...studentProfile,
      experiences: [],
      skills: [
        { name: "Java", category: "technical", level: null, evidence_experience_ids: [] },
        { name: "SQL", category: "technical", level: null, evidence_experience_ids: [] },
      ],
    } as unknown as ProfileFull;
    const cv = cvWith({ skills_flat: ["JavaScript", "NoSQL", "PostgreSQL", "Kubernetes"] });
    const { cv: out } = validateCVAgainstProfile(cv, profile);
    expect(out.sections.skills_flat).toEqual(["JavaScript", "NoSQL", "PostgreSQL"]);
  });

  it("CV en anglais sans vocabulaire traduit : compétence générique gardée, nom d'outil inconnu retiré", () => {
    const cv = cvWith({ skills_flat: ["Teamwork", "PowerBI"] });
    const { cv: out, report } = validateCVAgainstProfile(cv, studentProfile, "en");
    expect(out.sections.skills_flat).toEqual(["Teamwork"]);
    expect(report.warnings.join(" ")).toMatch(/sans ancre littérale/);
  });
});

describe("validateCVAgainstProfile — ce qui n'est pas vérifié aujourd'hui", () => {
  it("[W08] comportement actuel : un projet inventé n'est pas retiré", () => {
    const invented = { name: "Projet Fantôme", role: "Cheffe de projet", start_date: "2025", end_date: "2025", bullet_points: ["Levée de fonds de 1 M€"] };
    const { cv: out } = validateCVAgainstProfile(cvWith({ projects: [invented] }), studentProfile);
    expect(out.sections.projects).toEqual([invented]);
  });

  it("[C15] comportement actuel : l'identité renvoyée par l'IA n'est pas comparée au profil", () => {
    const cv = { ...studentCVBefore, identity: { ...studentCVBefore.identity, email: "ines.garnier@exemple.org" } };
    const { cv: out } = validateCVAgainstProfile(cv, studentProfile);
    expect(out.identity.email).toBe("ines.garnier@exemple.org");
    expect(out.identity.email).not.toBe(studentProfile.email);
  });

  it("les formations ne sont pas filtrées", () => {
    const edu = { school: "École Inventée", degree: "Master", field: null, start_date: "2020", end_date: "2022", bullet_points: [] };
    const { cv: out } = validateCVAgainstProfile(cvWith({ educations: [edu] }), studentProfile);
    expect(out.sections.educations).toEqual([edu]);
  });
});

describe("parseGeneratedCV", () => {
  it("[C1] comportement actuel : un CV sans expérience est refusé, même avec des projets", () => {
    const raw = {
      identity: studentCVBefore.identity,
      summary: "",
      sections: { experiences: [], educations: [], skills_flat: [], languages: [], projects: studentCVBefore.sections.projects },
    };
    expect(() => parseGeneratedCV(raw)).toThrow(AiContentError);
    expect(() => parseGeneratedCV(raw)).toThrow(/aucune expérience/);
  });

  it("répare des sections renvoyées en chaîne JSON", () => {
    const raw = { identity: studentCVBefore.identity, summary: "x", sections: JSON.stringify(studentCVBefore.sections) };
    expect(parseGeneratedCV(raw).sections.experiences).toHaveLength(2);
  });
});

describe("validateLMAgainstProfile", () => {
  it("signale une entreprise citée après « chez » absente du profil, pas celles du profil", () => {
    const { warnings } = validateLMAgainstProfile(
      {
        object: "x",
        body_paragraphs: [
          "J'ai effectué mon stage chez Logistique Garonne, puis un projet.",
          "J'ai aussi travaillé chez Banque Imaginaire, puis ailleurs.",
        ],
      },
      studentProfile
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/Banque Imaginaire/);
  });

  it("[C16] comportement actuel : « Chez X, » en début de phrase (la forme imposée par le prompt) et « à X » ne sont pas détectés", () => {
    const { warnings } = validateLMAgainstProfile(
      {
        object: "x",
        body_paragraphs: ["Chez Banque Imaginaire, j'ai dirigé une équipe.", "J'ai travaillé à Banque Imaginaire, puis ailleurs."],
      },
      studentProfile
    );
    expect(warnings).toEqual([]);
  });
});
