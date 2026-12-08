import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { fitCVToOnePage, fitLMToOnePage } from "@/lib/pdf/render";
import { renderCVDocx, renderLMDocx } from "@/lib/docx/render";
import { studentCVBefore, studentLMBefore, studentLMRenderArgsBefore as lmArgs } from "./fixtures-student";
import { dominantFontSize, fillRatio, pdfLayout } from "./pdf-helpers";

/**
 * Rendu de référence SANS IA : la fixture fictive passe dans les gabarits
 * actuels et les fichiers sont écrits dans `data/stage-renders/<étiquette>/`
 * (dossier ignoré par git). Sert à comparer l'avant et l'après à chaque lot.
 *
 * Lancement (PowerShell) :
 *   npx vitest run --config vitest.stage-render.config.mts
 *   $env:STAGE_RENDER_LABEL = "lot-4"; npx vitest run --config vitest.stage-render.config.mts
 *
 * Ce fichier ne finit pas par « .test.ts » : `npm test` ne l'exécute pas.
 */

const label = (process.env.STAGE_RENDER_LABEL ?? "avant").replace(/[^\w.-]+/g, "-");
const outDir = path.join(process.cwd(), "data", "stage-renders", label);

it(`rendu de référence « ${label} »`, async () => {
  fs.mkdirSync(outDir, { recursive: true });

  // Chaque PDF est mesuré juste après son rendu (limite de pdf-parse, voir pdf-helpers.ts).
  const { pdf: cvPdf, cv } = await fitCVToOnePage(studentCVBefore, "fr");
  const cvLayout = await pdfLayout(cvPdf);
  fs.writeFileSync(path.join(outDir, "cv.pdf"), cvPdf);
  fs.writeFileSync(path.join(outDir, "cv.docx"), await renderCVDocx(cv, "fr"));

  const { pdf: lmPdf, lm } = await fitLMToOnePage({ ...lmArgs, lm: studentLMBefore });
  const lmLayout = await pdfLayout(lmPdf);
  fs.writeFileSync(path.join(outDir, "lettre.pdf"), lmPdf);
  fs.writeFileSync(path.join(outDir, "lettre.docx"), await renderLMDocx({ ...lmArgs, lm }));

  const mesures = {
    etiquette: label,
    date: new Date().toISOString(),
    cv: { pages: cvLayout.pages, remplissage: Math.round(fillRatio(cvLayout) * 100) / 100, taille_texte_pt: dominantFontSize(cvLayout) },
    lettre: { pages: lmLayout.pages, remplissage: Math.round(fillRatio(lmLayout) * 100) / 100, taille_texte_pt: dominantFontSize(lmLayout) },
  };
  fs.writeFileSync(path.join(outDir, "mesures.json"), JSON.stringify(mesures, null, 2));
  console.log(`[rendu] ${outDir}\n${JSON.stringify(mesures, null, 2)}`);
});
