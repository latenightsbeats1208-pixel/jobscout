import { afterEach, describe, expect, it, vi } from "vitest";

// Aucune attente réelle entre deux pages ou deux offres pendant le test.
vi.mock("@/lib/scrapers/dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/scrapers/dom")>()),
  sleep: () => Promise.resolve(),
}));

import { francetravailScraper, parseHtmlSearch, postedAtFromCardDate } from "@/lib/scrapers/francetravail";
import type { ScrapedOffre } from "@/lib/scrapers/base";
import { ftDetailPageHtml, ftSearchPageForUrl, ftSearchPageHtml } from "./fixtures-francetravail";

/**
 * C24 : sans identifiants d'API, la recherche France Travail se pagine par
 * `range=début-fin` ; le paramètre `page` est ignoré par le site, qui renvoie
 * alors toujours les 20 premières offres. Et chaque carte affiche sa date de
 * publication (« Publié il y a N jours »), jusqu'ici jamais enregistrée.
 * Aucun appel réseau : `fetch` est simulé.
 */

afterEach(() => vi.unstubAllGlobals());

async function scrapeAll(total: number, maxOffres = 50) {
  const searchUrls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("/offres/recherche?")) {
        searchUrls.push(url);
        return new Response(ftSearchPageForUrl(url, total), { status: 200 });
      }
      return new Response(ftDetailPageHtml("détail"), { status: 200 });
    })
  );
  const offres: ScrapedOffre[] = [];
  for await (const o of francetravailScraper.scrape({ sectors: ["Stage Développeur"], countries: ["France"], maxOffres }, () => undefined)) {
    offres.push(o);
  }
  return { offres, searchUrls };
}

describe("pagination de la recherche (C24)", () => {
  it("37 offres annoncées : les 37 sont lues, en deux pages range=0-19 puis range=20-39", async () => {
    const { offres, searchUrls } = await scrapeAll(37);
    expect(new Set(offres.map((o) => o.source_id)).size).toBe(37);
    expect(searchUrls.map((u) => new URL(u).searchParams.get("range"))).toEqual(["0-19", "20-39"]);
  });

  it("le plafond d'offres est respecté", async () => {
    const { offres } = await scrapeAll(60, 25);
    expect(offres).toHaveLength(25);
  });

  it("page de résultats vide : arrêt sans offre", async () => {
    const { offres, searchUrls } = await scrapeAll(0);
    expect(offres).toEqual([]);
    expect(searchUrls).toHaveLength(1);
  });
});

describe("date de publication des cartes (C24)", () => {
  const now = new Date("2026-12-08T10:00:00Z");

  it.each([
    ["Publié il y a 6 jours", "2026-12-02"],
    ["Publié il y a 1 jour", "2026-12-07"],
    ["Publié hier", "2026-12-07"],
    ["Publié aujourd'hui", "2026-12-08"],
    ["Publié aujourd’hui", "2026-12-08"],
  ])("« %s » → %s", (text, expected) => {
    expect(postedAtFromCardDate(text, now)).toBe(expected);
  });

  it.each(["Publié il y a plus de 30 jours", "", "Actualisé récemment"])("« %s » → date inconnue (jamais inventée)", (text) => {
    expect(postedAtFromCardDate(text, now)).toBeNull();
  });

  it("la date de la carte arrive jusqu'à l'offre enregistrée", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ftDetailPageHtml("9000001"), { status: 200 })));
    const cards = parseHtmlSearch(ftSearchPageHtml);
    expect(cards[0].postedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(cards[1].postedAt).toBeNull(); // « plus de 30 jours »
    const { offres } = await scrapeAll(1);
    expect(offres[0].posted_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
