import { beforeAll, describe, expect, it } from "vitest";
import { fitCVToOnePage, fitLMToOnePage } from "@/lib/pdf/render";
import { renderCVDocx, renderLMDocx } from "@/lib/docx/render";
import type { GeneratedCV } from "@/lib/ai/generate-cv";
import type { GeneratedLM } from "@/lib/ai/generate-lm";
import { studentCVBefore, studentLMBefore, studentLMRenderArgsBefore as lmArgs } from "./fixtures-student";
import { docxHtml, docxText, dominantFontSize, fillRatio, inOrder, pdfLayout, squash, type PdfLayout } from "./pdf-helpers";

/**
 * Caractérisation (lot 0) du rendu PDF et DOCX de la 3.4.18 : page unique,
 * ordre des sections, troncatures, liens, polices. Les cas « [Wxx] » figent
 * un défaut connu (README-STAGE.md §3.3 et §3.5), à inverser aux lots 4 et 5.
 *
 * Chaque document de référence est rendu UNE fois (beforeAll) et mesuré aussitôt
 * (limite de pdf-parse, voir pdf-helpers.ts) ; les tests lisent ces mesures.
 */

const SECTIONS_AVANT = ["Profil", "Expérience professionnelle", "Projet personnel", "Formation", "Compétences et langues"];
const LM_ORDRE_AVANT = ["Inès Garnier", "Toulouse, le", "Applis du Sud Exemple", "France", "Objet", "Madame, Monsieur,"];

/** Puce d'environ 450 caractères (5 à 6 lignes) : force la réduction jusqu'au niveau 2. */
const longBullet = (i: number) =>
  `Réalisation numéro ${i} décrite très longuement pour remplir la page, avec un contexte, une méthode, des outils, un résultat et encore quelques précisions utiles. `.repeat(3).trim();

/** CV qui déborde nettement d'une page. */
const bigCV: GeneratedCV = {
  ...studentCVBefore,
  sections: {
    ...studentCVBefore.sections,
    experiences: Array.from({ length: 6 }, (_, k) => ({
      title: `Poste ${k + 1}`,
      company: `Entreprise ${k + 1}`,
      location: "Toulouse",
      start_date: `0${k + 1}/2020`,
      end_date: `0${k + 2}/2020`,
      bullet_points: Array.from({ length: 5 }, (_, i) => longBullet(i)),
    })),
    projects: Array.from({ length: 3 }, (_, k) => ({
      name: `Projet ${k + 1}`,
      role: null,
      start_date: "2025",
      end_date: "2026",
      bullet_points: [longBullet(1), longBullet(2), longBullet(3)],
    })),
  },
};

type Rendered = { pdf: Buffer; layout: PdfLayout };

const cv = {} as Rendered & { fitted: GeneratedCV; docxText: string; docxHtml: string };
const lm = {} as Rendered & { fitted: GeneratedLM; docxText: string };

beforeAll(async () => {
  const cvFit = await fitCVToOnePage(studentCVBefore, "fr");
  Object.assign(cv, { pdf: cvFit.pdf, fitted: cvFit.cv, layout: await pdfLayout(cvFit.pdf) });
  const cvDocx = await renderCVDocx(studentCVBefore, "fr");
  Object.assign(cv, { docxText: await docxText(cvDocx), docxHtml: await docxHtml(cvDocx) });

  const lmFit = await fitLMToOnePage({ ...lmArgs, lm: studentLMBefore });
  Object.assign(lm, { pdf: lmFit.pdf, fitted: lmFit.lm, layout: await pdfLayout(lmFit.pdf) });
  lm.docxText = await docxText(await renderLMDocx({ ...lmArgs, lm: studentLMBefore }));
});

describe("CV PDF (fitCVToOnePage)", () => {
  it("un CV étudiant tient sur une page sans être modifié", () => {
    expect(cv.fitted).toBe(studentCVBefore);
    expect(cv.layout.pages).toBe(1);
  });

  it("[W09] ordre actuel : Profil → Expérience → Projet personnel → Formation → Compétences", () => {
    expect(inOrder(cv.layout.text, SECTIONS_AVANT)).toBe(true);
  });

  it("[W14] page à moitié vide pour un profil étudiant, texte courant en 9 pt", () => {
    expect(dominantFontSize(cv.layout)).toBe(9);
    expect(fillRatio(cv.layout)).toBeLessThan(0.75);
  });

  it("[W16] police Helvetica standard, non intégrée", () => {
    const raw = cv.pdf.toString("latin1");
    expect(raw).toMatch(/\/BaseFont\s*\/Helvetica/);
    expect(raw).not.toMatch(/\/FontFile2?\b/);
  });

  it("[W18] aucun lien cliquable (ni LinkedIn ni GitHub)", () => {
    expect(cv.layout.text).toContain("linkedin.com/in/ines-garnier-exemple");
    expect(cv.layout.text).toContain("github.com/ines-garnier-exemple");
    expect(cv.pdf.toString("latin1")).not.toMatch(/\/URI/);
  });

  it("[W17][W13] contacts et compétences séparés par des barres sur une coulée", () => {
    const flat = cv.layout.text.replace(/\s+/g, " ");
    expect(flat).toContain("06 00 00 00 00 | ines.garnier@example.org | Toulouse");
    expect(flat).toContain("Java | Spring Boot | PHP");
  });

  it("[W15][W07] un CV qui déborde est tronqué : puces coupées avec « … », un seul projet gardé", async () => {
    const { pdf, cv: fitted } = await fitCVToOnePage(bigCV, "fr");
    const layout = await pdfLayout(pdf);
    const bullets = fitted.sections.experiences.flatMap((e) => e.bullet_points);
    expect(bullets.some((b) => b.endsWith("…"))).toBe(true);
    expect(fitted.sections.projects.length).toBeLessThanOrEqual(1);
    expect(fitted.sections.experiences.length).toBeLessThan(bigCV.sections.experiences.length);
    expect(layout.pages).toBe(1);
    // L'extraction rend le glyphe « … » de Helvetica sous la forme « ... ».
    expect(layout.text).toMatch(/…|\.\.\./);
  });
});

describe("CV DOCX (renderCVDocx)", () => {
  it("[W09] même ordre de sections que le PDF", () => {
    expect(inOrder(cv.docxText, SECTIONS_AVANT)).toBe(true);
  });

  it("[W20] le nom est en capitales dans le PDF mais pas dans le DOCX", () => {
    expect(cv.layout.text.replace(/\s+/g, "")).toContain("INÈSGARNIER");
    expect(cv.docxText).toContain("Inès Garnier");
    expect(cv.docxText).not.toContain("INÈS GARNIER");
  });

  it("[W18] aucun lien hypertexte dans le DOCX", () => {
    expect(cv.docxHtml).toContain("linkedin.com/in/ines-garnier-exemple");
    expect(cv.docxHtml).not.toMatch(/<a\s/);
  });
});

describe("Lettre PDF (fitLMToOnePage)", () => {
  it("tient sur une page sans être modifiée", () => {
    expect(lm.fitted).toBe(studentLMBefore);
    expect(lm.layout.pages).toBe(1);
  });

  it("[W31][C7] disposition actuelle : expéditeur, date, puis destinataire (entreprise + pays), objet, « Madame, Monsieur, »", () => {
    expect(inOrder(lm.layout.text, LM_ORDRE_AVANT)).toBe(true);
  });

  it("[W31] tout est aligné à gauche : date et destinataire commencent à la marge", () => {
    const xOf = (s: string) => lm.layout.items.find((i) => i.str.includes(s))?.x ?? -1;
    const margin = xOf("Inès Garnier");
    expect(margin).toBeGreaterThan(0);
    expect(xOf("Toulouse, le")).toBeCloseTo(margin, 0);
    expect(xOf("Applis du Sud Exemple")).toBeCloseTo(margin, 0);
  });

  it("[W26] objet « au poste de Stage … » repris tel quel", () => {
    expect(squash(lm.layout.text)).toContain(squash("Candidature au poste de Stage développeur mobile Android"));
  });

  it("[W30] ni LinkedIn ni GitHub dans le bloc expéditeur", () => {
    expect(lm.layout.text).not.toMatch(/linkedin|github/i);
  });

  it("[W33] tiers inférieur de la page vide", () => {
    expect(fillRatio(lm.layout)).toBeLessThan(0.7);
  });

  it("[W29] une lettre trop longue est coupée au mot près (pas réécrite)", async () => {
    const long = (n: number) =>
      Array.from({ length: n }, (_, i) => `Phrase de développement numéro ${i} qui détaille un point de la candidature avec précision.`).join(" ");
    const bigLM: GeneratedLM = { object: "Candidature", body_paragraphs: [long(18), long(18), long(18), long(18)] };
    const { lm: fitted } = await fitLMToOnePage({ ...lmArgs, lm: bigLM });
    const cut = fitted.body_paragraphs.map((p, i) => ({ p, i })).filter(({ p, i }) => p !== bigLM.body_paragraphs[i]);
    expect(cut.length).toBeGreaterThan(0);
    for (const { p, i } of cut) {
      // Un préfixe de l'original (au point final ajouté près) : rien n'est reformulé.
      expect(bigLM.body_paragraphs[i].startsWith(p.replace(/\.$/, ""))).toBe(true);
      expect(p.length).toBeLessThan(bigLM.body_paragraphs[i].length);
    }
  });
});

describe("Lettre DOCX (renderLMDocx)", () => {
  it("même disposition que le PDF", () => {
    expect(inOrder(lm.docxText, LM_ORDRE_AVANT)).toBe(true);
  });
});
