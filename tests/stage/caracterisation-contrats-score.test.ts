import { describe, expect, it } from "vitest";
import { classifyContract } from "@/lib/contracts";
import { scoreOffreLocal, type ScoringInput } from "@/lib/scoring/local";
import type { ProfileFull } from "@/lib/cv/types";
import type { OffreFiltered } from "@/lib/db/offres";
import { offres, studentProfile } from "./fixtures-student";

/**
 * Caractérisation (lot 0) de la classification des contrats et du score local.
 * Les cas « [Cx] » / « [Wxx] » figent un défaut connu, à inverser au lot qui le corrige.
 */

const classify = (o: OffreFiltered) =>
  classifyContract({ contract_type: o.contract_type, title: o.title, description_text: o.description_text });

const asInput = (o: OffreFiltered): ScoringInput => ({
  title: o.title,
  company: o.company,
  country: o.country,
  description_text: o.description_text,
  contract_type: o.contract_type,
});

describe("classifyContract", () => {
  it("reconnaît les stages des quatre angles", () => {
    for (const o of [offres.web, offres.mobile, offres.jeu, offres.data, offres.finEtudes]) {
      expect(classify(o), o.title).toBe("stage");
    }
  });

  it("reconnaît CDI, CDD et le champ « employmentType » des sources", () => {
    expect(classifyContract({ contract_type: "CDI", title: "Développeur", description_text: "" })).toBe("cdi");
    expect(classifyContract({ contract_type: "CDD", title: "Développeur", description_text: "" })).toBe("cdd");
    expect(classifyContract({ contract_type: "INTERN", title: "Développeur", description_text: "" })).toBe("stage");
    expect(classifyContract({ contract_type: "FULL_TIME", title: "Développeur", description_text: "" })).toBe("cdi");
    expect(classifyContract({ contract_type: null, title: "Développeur", description_text: "" })).toBe("autre");
  });

  it("[C5] comportement actuel : un CDI dont le texte cite l'alternance est classé « alternance »", () => {
    expect(offres.cdiCiteAlternance.contract_type).toBe("CDI");
    expect(classify(offres.cdiCiteAlternance)).toBe("alternance");
  });

  it("[C5] comportement actuel : « stage ou alternance » est classé « alternance »", () => {
    expect(classify(offres.stageOuAlternance)).toBe("alternance");
  });

  it("ne lit que les 1 500 premiers caractères de la description", () => {
    const description_text = `${"x ".repeat(800)} stage`;
    expect(classifyContract({ contract_type: null, title: "Développeur", description_text })).toBe("autre");
  });
});

describe("scoreOffreLocal — profil étudiant (contrat recherché : stage)", () => {
  it("donne le bonus de contrat à un stage et le malus à un CDI", () => {
    const stage = scoreOffreLocal(studentProfile, asInput(offres.web));
    expect(stage.breakdown.contract).toBe(100);
    expect(stage.reason).toMatch(/STAGE recherché/);

    const cdi = scoreOffreLocal(studentProfile, {
      title: "Développeur Java",
      company: "Exemple",
      country: "France",
      description_text: "CDI. Java et Spring Boot.",
      contract_type: "CDI",
    });
    expect(cdi.breakdown.contract).toBe(20);
    expect(cdi.reason).toMatch(/cdi \(non ciblé\)/);
  });

  it("[W36] comportement actuel : un CDI qui correspond bien aux compétences passe devant un stage qui y correspond peu", () => {
    const cdi = scoreOffreLocal(studentProfile, {
      title: "Développeur web",
      company: "Exemple",
      country: "France",
      description_text:
        "CDI. Stack : Java, Spring Boot, PHP, MySQL, JavaScript, PostgreSQL, Docker, Git, React, Kotlin, Python.",
      contract_type: "CDI",
    });
    const stage = scoreOffreLocal(studentProfile, {
      title: "Stage assistant administratif",
      company: "Exemple",
      country: "France",
      description_text: "Stage. Classement de dossiers et accueil téléphonique.",
      contract_type: "Stage",
    });
    expect(cdi.score).toBeGreaterThan(stage.score);
  });

  it("[W37] comportement actuel : la durée n'est évaluée que pour le V.I.E (un stage de 6 mois n'est pas signalé)", () => {
    const r = scoreOffreLocal(studentProfile, asInput(offres.finEtudes));
    expect(r.breakdown.duration).toBe(0);
    expect(r.reason).not.toMatch(/mois/);
  });

  it("[W06] comportement actuel : une compétence prouvée seulement par un projet compte comme simplement déclarée", () => {
    // Même offre, même compétence citée ; seule change l'ancre (expérience ou rien).
    const input: ScoringInput = { title: "Stage Kotlin", company: "Exemple", country: "France", description_text: "Kotlin", contract_type: "Stage" };
    const withAnchor = {
      ...studentProfile,
      skills: studentProfile.skills.map((s) => (s.name === "Kotlin" ? { ...s, evidence_experience_ids: [0] } : s)),
    } as ProfileFull;
    expect(scoreOffreLocal(withAnchor, input).breakdown.skills).toBeGreaterThan(
      scoreOffreLocal(studentProfile, input).breakdown.skills
    );
  });

  it("résultat identique d'un appel à l'autre, quel que soit l'ordre des offres (expressions mises en cache sans état)", () => {
    const all = Object.values(offres).map(asInput);
    const first = all.map((o) => scoreOffreLocal(studentProfile, o));
    const again = [...all].reverse().map((o) => scoreOffreLocal(studentProfile, o)).reverse();
    expect(again).toEqual(first);
  });

  it("compétences et secteurs reconnus en mot entier, sans tenir compte des accents ni de la casse", () => {
    const profile = { ...studentProfile, sectors: ["Développement mobile"] } as ProfileFull;
    const r = scoreOffreLocal(profile, {
      title: "Stage DEVELOPPEMENT MOBILE",
      company: "Exemple",
      country: "France",
      description_text: "Kotlin et C#. Pas de Javanais.",
      contract_type: "Stage",
    });
    expect(r.reason).toMatch(/secteur Développement mobile/);
    // Ordre du profil : Java viendrait avant Kotlin s'il était (à tort) reconnu dans « Javanais ».
    expect(r.reason).toContain("skills : Kotlin, C#");
  });

  it("préférences de contrat vides : retombe sur CDI et CDD", () => {
    const noPrefs = { ...studentProfile, preferred_contracts: [] } as unknown as ProfileFull;
    expect(scoreOffreLocal(noPrefs, asInput(offres.web)).breakdown.contract).toBe(20);
  });
});
