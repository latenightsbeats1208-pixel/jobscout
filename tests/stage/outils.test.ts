import { describe, expect, it, vi } from "vitest";
import { dominantFontSize, fillRatio, inOrder, squash, type PdfLayout } from "./pdf-helpers";
import {
  offres,
  studentCVBefore,
  studentExtraIdentity,
  studentProfile,
  studentProjects,
  studentSearch,
  type StudentDomain,
} from "./fixtures-student";

/**
 * Tests des outils de test du fork (lot 0) : la garde d'environnement, les
 * mesures de PDF et la cohérence de la fixture. Les lots 1 à 5 s'appuient
 * dessus ; une fixture incohérente fausserait les tests d'anti-invention.
 */

describe("env-guard", () => {
  it("retire les chemins de base et de documents de l'environnement", async () => {
    process.env.JOBSCOUT_DB_PATH = "C:/vraie/base.db";
    process.env.JOBSCOUT_DOCS_PATH = "C:/vrais/documents";
    vi.resetModules();
    await import("./env-guard");
    expect(process.env.JOBSCOUT_DB_PATH).toBeUndefined();
    expect(process.env.JOBSCOUT_DOCS_PATH).toBeUndefined();
  });
});

describe("pdf-helpers", () => {
  const layout = (items: PdfLayout["items"], pageHeight = 800): PdfLayout => ({ pages: 1, text: "", items, pageHeight });

  it("part de page remplie : du haut jusqu'à la ligne la plus basse de la page 1", () => {
    const l = layout([
      { str: "Titre", x: 40, y: 760, size: 20, page: 1 },
      { str: "Bas", x: 40, y: 400, size: 9, page: 1 },
      { str: "Page 2", x: 40, y: 10, size: 9, page: 2 },
    ]);
    expect(fillRatio(l)).toBeCloseTo(0.5);
    expect(fillRatio(layout([]))).toBe(0);
  });

  it("taille dominante pondérée par le nombre de caractères", () => {
    const l = layout([
      { str: "NOM", x: 0, y: 0, size: 20, page: 1 },
      { str: "un long paragraphe de texte courant", x: 0, y: 0, size: 9, page: 1 },
    ]);
    expect(dominantFontSize(l)).toBe(9);
    expect(dominantFontSize(layout([]))).toBe(0);
  });

  it("ordre des libellés, insensible à la casse et aux espaces de l'interlettrage", () => {
    const text = "P RO F I L\nblabla\nF O R M AT I O N";
    expect(squash("P RO F I L")).toBe("profil");
    expect(inOrder(text, ["Profil", "Formation"])).toBe(true);
    expect(inOrder(text, ["Formation", "Profil"])).toBe(false);
    expect(inOrder(text, ["Profil", "Projets"])).toBe(false);
  });
});

describe("fixture étudiante", () => {
  const known = new Set(studentProfile.skills.map((s) => s.name));

  it("chaque technologie d'un projet est une compétence déclarée du profil", () => {
    for (const p of studentProjects) {
      for (const tech of p.stack) expect(known.has(tech), `${p.name} : ${tech}`).toBe(true);
    }
  });

  it("chaque outil d'une expérience est une compétence déclarée du profil", () => {
    for (const e of studentProfile.experiences) {
      for (const tech of e.skills_used) expect(known.has(tech), `${e.company} : ${tech}`).toBe(true);
    }
  });

  it("les 4 domaines visés sont couverts par au moins un projet et une offre", () => {
    const domains: StudentDomain[] = ["web", "mobile", "jeu", "data"];
    for (const d of domains) {
      expect(studentProjects.some((p) => p.domains.includes(d)), d).toBe(true);
      expect(studentSearch.domains).toContain(d);
    }
    expect(Object.keys(offres)).toEqual(expect.arrayContaining(domains));
  });

  it("dates au format de l'extraction (AAAA-MM ou « present ») et cohérentes", () => {
    const dated = [...studentProfile.experiences, ...studentProjects];
    for (const x of dated) {
      expect(x.start_date).toMatch(/^\d{4}-\d{2}$/);
      expect(x.end_date).toMatch(/^(\d{4}-\d{2}|present)$/);
      if (x.end_date !== "present") expect(x.end_date! >= x.start_date!).toBe(true);
    }
    expect(studentSearch.duration_weeks.min).toBeLessThanOrEqual(studentSearch.duration_weeks.max);
  });

  it("le CV « avant » ne cite que des entreprises et des projets de la fixture", () => {
    const companies = new Set(studentProfile.experiences.map((e) => e.company));
    for (const e of studentCVBefore.sections.experiences) expect(companies.has(e.company)).toBe(true);
    const projects = new Set(studentProjects.map((p) => p.name));
    for (const p of studentCVBefore.sections.projects) expect(projects.has(p.name)).toBe(true);
  });

  it("aucune donnée réelle : adresses en example.org, liens marqués « exemple »", () => {
    expect(studentProfile.email).toMatch(/@example\.org$/);
    const urls = [
      studentProfile.linkedin_url,
      studentProfile.portfolio_url,
      studentExtraIdentity.github_url,
      studentExtraIdentity.video_url,
      ...studentProjects.flatMap((p) => Object.values(p.links)),
      ...Object.values(offres).map((o) => o.url),
    ];
    for (const u of urls) expect(u, String(u)).toMatch(/example\.org|exemple/);
  });
});
