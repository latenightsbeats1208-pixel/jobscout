import { afterEach, describe, expect, it, vi } from "vitest";
import { enrichCard, parseHtmlSearch, type HtmlCard } from "@/lib/scrapers/francetravail";
import {
  FT_CARD_SNIPPET,
  FT_FULL_DESCRIPTION,
  ftDetailPageHtml,
  ftDetailWithItempropHtml,
  ftDetailWithJsonLdHtml,
  ftSearchPageHtml,
} from "./fixtures-francetravail";

/**
 * C23 : sans identifiants d'API, France Travail est lu dans ses pages publiques.
 * La page de détail ne contient plus la description de l'offre, mais un bloc caché
 * d'offres similaires : l'ancien code en tirait la description d'une AUTRE annonce.
 * Aucun appel réseau : `fetch` est simulé avec des pages synthétiques.
 */

const servePage = (html: string, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(html, { status, headers: { "content-type": "text/html" } })));

afterEach(() => vi.unstubAllGlobals());

const card = (): HtmlCard => parseHtmlSearch(ftSearchPageHtml)[0];

describe("parseHtmlSearch", () => {
  it("lit chaque carte : identifiant, titre, entreprise, ville", () => {
    const cards = parseHtmlSearch(ftSearchPageHtml);
    expect(cards.map((c) => c.id)).toEqual(["9000001", "9000002"]);
    expect(cards[0]).toMatchObject({ title: "Stage - Développeur web Java (H/F)", company: "Entreprise Exemple", city: "Toulouse" });
  });

  it("l'extrait est la description de la carte, sans la date ni le contrat", () => {
    expect(card().snippet).toBe(FT_CARD_SNIPPET);
  });
});

describe("enrichCard — description de l'offre (C23)", () => {
  it("page sans description : garde l'extrait de la carte, jamais le texte d'une autre offre", async () => {
    servePage(ftDetailPageHtml("9000001"));
    const o = await enrichCard(card());
    expect(o.description_text).toBe(FT_CARD_SNIPPET);
    expect(o.description_text).not.toMatch(/psychologue|ordre de pertinence|Réussir son CV/i);
    expect(o.description_status).toBe("ok");
    expect(o.scrape_errors).toMatch(/extrait/);
  });

  it("description présente dans la page (hors offres similaires) : elle est retenue", async () => {
    servePage(ftDetailWithItempropHtml("9000001"));
    const o = await enrichCard(card());
    expect(o.description_text).toContain(FT_FULL_DESCRIPTION);
    expect(o.description_text).not.toMatch(/psychologue/i);
    expect(o.scrape_errors).toBeUndefined();
  });

  it("description en JSON-LD : elle est retenue", async () => {
    servePage(ftDetailWithJsonLdHtml("9000001"));
    const o = await enrichCard(card());
    expect(o.description_text).toContain(FT_FULL_DESCRIPTION);
  });

  it("page en erreur ou réseau coupé : l'extrait de la carte", async () => {
    servePage("introuvable", 404);
    expect((await enrichCard(card())).description_text).toBe(FT_CARD_SNIPPET);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("réseau coupé"); }));
    expect((await enrichCard(card())).description_text).toBe(FT_CARD_SNIPPET);
  });

  it("extrait trop court et aucune description : offre marquée en échec", async () => {
    servePage(ftDetailPageHtml("9000001"));
    const o = await enrichCard({ ...card(), snippet: "Stage." });
    expect(o.description_status).toBe("failed");
  });
});
