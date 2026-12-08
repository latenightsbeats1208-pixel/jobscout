import mammoth from "mammoth";
import pdfParse from "pdf-parse/lib/pdf-parse.js";

/**
 * Outils de mesure des PDF et DOCX pour les tests du fork (lot 0, réutilisés aux
 * lots 4 et 5) : texte, pages, tailles de police et hauteur remplie de la page.
 */

export type PdfTextItem = { str: string; x: number; y: number; size: number; page: number };

export type PdfLayout = {
  pages: number;
  text: string;
  items: PdfTextItem[];
  /** Hauteur de la première page, en points. */
  pageHeight: number;
};

type PdfJsItem = { str: string; transform: number[] };
type PdfJsPage = {
  pageIndex: number;
  getViewport: (scale: number) => { height: number };
  getTextContent: () => Promise<{ items: PdfJsItem[] }>;
};

export async function pdfLayout(buf: Buffer): Promise<PdfLayout> {
  const items: PdfTextItem[] = [];
  let pageHeight = 0;
  // ATTENTION : le pdf.js de pdf-parse (1.10, 2018) échoue (« bad XRef entry »)
  // quand on relit un PDF déjà analysé alors qu'un AUTRE document a été analysé
  // entre-temps (constaté au lot 0, même avec une copie du tampon). Mesurer
  // chaque PDF juste après l'avoir rendu.
  const r = await pdfParse(buf, {
    pagerender: async (raw: unknown) => {
      const page = raw as PdfJsPage;
      if (!pageHeight) pageHeight = page.getViewport(1).height;
      const content = await page.getTextContent();
      for (const it of content.items) {
        if (!it.str.trim()) continue;
        items.push({
          str: it.str,
          x: it.transform[4],
          y: it.transform[5],
          size: Math.round(Math.abs(it.transform[3]) * 10) / 10,
          page: page.pageIndex + 1,
        });
      }
      return content.items.map((i) => i.str).join("\n");
    },
  });
  return { pages: r.numpages, text: r.text, items, pageHeight };
}

/**
 * Part de la hauteur de la page 1 occupée par le texte (0 à 1) : du haut de la
 * page jusqu'à la ligne de base la plus basse. Les marges comptent : une page
 * pleine avec 30 pt de marge basse vaut environ 0,96.
 */
export function fillRatio(layout: PdfLayout): number {
  const ys = layout.items.filter((i) => i.page === 1).map((i) => i.y);
  if (!ys.length || !layout.pageHeight) return 0;
  return (layout.pageHeight - Math.min(...ys)) / layout.pageHeight;
}

/** Taille de police la plus fréquente (pondérée par le nombre de caractères). */
export function dominantFontSize(layout: PdfLayout): number {
  const weight = new Map<number, number>();
  for (const it of layout.items) weight.set(it.size, (weight.get(it.size) ?? 0) + it.str.length);
  return [...weight.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

/** Texte sans aucun blanc, en minuscules : l'interlettrage du PDF espace les capitales (« P RO F I L »). */
export function squash(text: string): string {
  return text.replace(/\s+/g, "").toLowerCase();
}

export async function docxText(buf: Buffer): Promise<string> {
  return (await mammoth.extractRawText({ buffer: buf })).value;
}

export async function docxHtml(buf: Buffer): Promise<string> {
  return (await mammoth.convertToHtml({ buffer: buf })).value;
}

/** Positions des libellés dans le texte compacté (voir `squash`) ; -1 si absent. */
function positions(text: string, labels: string[]): number[] {
  const t = squash(text);
  return labels.map((l) => t.indexOf(squash(l)));
}

/** Vrai si tous les libellés sont présents et dans cet ordre. */
export function inOrder(text: string, labels: string[]): boolean {
  const xs = positions(text, labels);
  return xs.every((x, i) => x >= 0 && (i === 0 || x > xs[i - 1]));
}
