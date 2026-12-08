import "./env-guard";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { generateCV } from "@/lib/ai/generate-cv";
import { generateLM } from "@/lib/ai/generate-lm";
import { offres, studentCVBefore, studentLMBefore, studentProfile } from "./fixtures-student";
import { startFakeLlmServer, type FakeLlmServer } from "./fake-llm-server";

/**
 * Caractérisation (lot 0) de la chaîne de génération 3.4.18 sur le profil
 * étudiant, contre un faux serveur « compatible OpenAI » local : aucune clé,
 * aucun appel externe. Fige les limites de `enforceAtsLimits` (mode actuel,
 * qui deviendra le mode « experienced » au lot 3) et ce que reçoit le modèle.
 */

const bullets = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => `${prefix} ${i + 1}`);

/** Le « modèle » rend plus que les limites ne l'autorisent, pour les voir s'appliquer. */
let cvAnswer: unknown = null;

let llm: FakeLlmServer;
let seen: FakeLlmServer["seen"];

beforeAll(async () => {
  llm = await startFakeLlmServer((tool) => (tool === "build_cv" ? cvAnswer : tool === "build_lm" ? studentLMBefore : {}));
  seen = llm.seen;
});

afterAll(() => llm.close());

describe("generateCV — limites actuelles (enforceAtsLimits)", () => {
  it("[W07][W44][W45] 4 expériences × 4 puces, 3 formations × 2 puces, 1 seul projet × 3 puces, 25 compétences, résumé de 90 mots", async () => {
    const exp = studentCVBefore.sections.experiences[0];
    cvAnswer = {
      identity: studentCVBefore.identity,
      summary: Array.from({ length: 120 }, (_, i) => `mot${i}`).join(" "),
      sections: {
        experiences: Array.from({ length: 6 }, (_, k) => ({ ...exp, start_date: `0${k + 1}/2020`, end_date: `0${k + 2}/2020`, bullet_points: bullets(6, "Puce") })),
        educations: [
          ...studentCVBefore.sections.educations.map((e) => ({ ...e, bullet_points: bullets(4, "Module") })),
          { ...studentCVBefore.sections.educations[1], school: "Institut universitaire Exemple", start_date: "2018", end_date: "2019" },
          { ...studentCVBefore.sections.educations[1], school: "Institut universitaire Exemple", start_date: "2016", end_date: "2017" },
        ],
        projects: Array.from({ length: 3 }, (_, k) => ({ name: `Projet ${k + 1}`, role: null, start_date: "2025", end_date: "2026", bullet_points: bullets(5, "Tâche") })),
        // 30 compétences toutes connues du profil (répétées) : seule la limite de 25 s'applique.
        skills_flat: Array.from({ length: 30 }, (_, i) => studentProfile.skills[i % studentProfile.skills.length].name),
        languages: studentCVBefore.sections.languages,
      },
    };
    const cv = await generateCV(studentProfile, offres.web, "fr");
    expect(cv.sections.experiences).toHaveLength(4);
    expect(cv.sections.experiences.every((e) => e.bullet_points.length === 4)).toBe(true);
    expect(cv.sections.educations).toHaveLength(3);
    expect(cv.sections.educations.every((e) => e.bullet_points.length <= 2)).toBe(true);
    expect(cv.sections.projects).toHaveLength(1);
    expect(cv.sections.projects[0].bullet_points).toHaveLength(3);
    expect(cv.sections.skills_flat).toHaveLength(25);
    expect(cv.summary.split(/\s+/)).toHaveLength(90);
  });

  it("[C15] l'identité du CV est celle renvoyée par le modèle, même fausse", async () => {
    cvAnswer = { ...studentCVBefore, identity: { ...studentCVBefore.identity, email: "ines.garnier@exemple.org", phone: "06 99 99 99 99" } };
    const cv = await generateCV(studentProfile, offres.web, "fr");
    expect(cv.identity.email).toBe("ines.garnier@exemple.org");
    expect(cv.identity.phone).toBe("06 99 99 99 99");
  });

  it("[W01] le modèle reçoit le profil sans aucun projet", async () => {
    seen.length = 0;
    cvAnswer = studentCVBefore;
    await generateCV(studentProfile, offres.mobile, "fr");
    const call = seen.find((s) => s.tool === "build_cv")!;
    expect(call.system).toContain("Logistique Garonne");
    expect(call.system).not.toMatch(/"projects"/);
    expect(call.system).not.toContain("Covoit'Campus");
  });
});

describe("generateLM", () => {
  it("[W23] les faits du profil ne contiennent que expériences, formations, compétences et langues", async () => {
    seen.length = 0;
    await generateLM(studentProfile, offres.mobile, "fr");
    const call = seen.find((s) => s.tool === "build_lm")!;
    expect(call.user).toContain("Faits du profil");
    expect(call.user).toContain("Logistique Garonne");
    // Le mot « projets » n'y figure que via le résumé libre du profil : aucun projet nommé.
    for (const name of ["Covoit'Campus", "Dungeon Weaver", "Optimisation de tournées", "médiathèque"]) {
      expect(call.user).not.toContain(name);
    }
  });

  it("[W25][W28] la consigne ne parle ni de stage, ni de durée, ni de convention", async () => {
    seen.length = 0;
    await generateLM(studentProfile, offres.mobile, "fr");
    const call = seen.find((s) => s.tool === "build_lm")!;
    expect(call.system).not.toMatch(/convention|semaines/i);
    expect(call.system).toContain("Candidature au poste de");
  });
});
