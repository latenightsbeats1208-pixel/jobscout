import "server-only";
import type { Scraper, ScrapedOffre, ScrapeCriteria, ProgressEvent } from "./base";
import { htmlToText } from "./base";
import { detectVie } from "@/lib/vie";
import { snippetToHtml } from "@/lib/text/entities";
import {
  parseDocument,
  firstMatchHtml,
  extractJobPostingLd,
  BROWSER_HEADERS,
  sleep,
} from "./dom";

const SOURCE = "francetravail";

// Stratégie 1 : API officielle v2 (si FT_CLIENT_ID / FT_CLIENT_SECRET fournis)
// Stratégie 2 : scraping HTML de candidat.francetravail.fr (server-rendered). Depuis au
// moins le 08/12/2026, la page de détail ne contient plus la description : on garde
// alors l'extrait de la carte de recherche (environ 200 caractères), jamais un autre texte.
const API_BASE = "https://api.francetravail.io/partenaire/offresdemploi/v2";
const TOKEN_URL =
  "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=/partenaire";
const SEARCH_PAGE = "https://candidat.francetravail.fr/offres/recherche";

// Description de l'offre dans sa page de détail. Pas de « .media-body » ni d'« article » :
// sur cette page, ce sont les cartes d'AUTRES offres et des services (C23, 08/12/2026).
const DETAIL_SELECTORS = [
  '[itemprop="description"]',
  '[data-test="offre-detail"]',
  "#description-libelle",
  "section.description-offre",
];

// Zones de la page de détail qui parlent d'autres offres ou de services : jamais lues.
// `.modal-details` = bloc caché « D'autres offres peuvent vous intéresser ».
const DETAIL_NOISE = [".modal-details", "#panel-right", "li[data-id-offre]", "header", "footer", "nav", "aside"];

/**
 * Description propre à l'offre dans sa page de détail, ou null. Plus de repli
 * « plus grand bloc de texte » : sur cette page, il attrapait les offres similaires
 * ou un texte d'aide, et chaque offre recevait la description d'une autre (C23).
 */
function detailDescriptionHtml(doc: Document): string | null {
  const ld = extractJobPostingLd(doc);
  if (ld?.description_html) return ld.description_html;
  for (const el of Array.from(doc.querySelectorAll(DETAIL_NOISE.join(", ")))) el.remove();
  return firstMatchHtml(doc, DETAIL_SELECTORS, 200);
}

const SNIPPET_ONLY =
  "description courte : extrait de la liste des résultats (texte complet avec les identifiants de l'API France Travail)";

let cachedToken: { token: string; expires: number } | null = null;

async function getToken(): Promise<string | null> {
  const id = process.env.FT_CLIENT_ID;
  const secret = process.env.FT_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (cachedToken && cachedToken.expires > Date.now()) return cachedToken.token;
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: id,
        client_secret: secret,
        scope: "api_offresdemploiv2 o2dsoffre",
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    cachedToken = {
      token: data.access_token,
      expires: Date.now() + (data.expires_in ?? 1500) * 1000 - 60000,
    };
    return cachedToken.token;
  } catch {
    return null;
  }
}

type FtApiJob = {
  id?: string;
  intitule?: string;
  description?: string;
  entreprise?: { nom?: string };
  lieuTravail?: { libelle?: string };
  typeContratLibelle?: string;
  typeContrat?: string;
  salaire?: { libelle?: string };
  dateCreation?: string;
  dateActualisation?: string;
  origineOffre?: { urlOrigine?: string };
  competences?: { libelle?: string }[];
};

function apiJobToScraped(job: FtApiJob): ScrapedOffre | null {
  const id = String(job.id ?? "");
  const title = (job.intitule ?? "").trim();
  const description = (job.description ?? "").trim();
  if (!id || !title || !description) return null;

  let city = job.lieuTravail?.libelle ?? "";
  if (city.includes(" - ")) city = city.split(" - ").slice(1).join(" - ").trim();

  const url =
    job.origineOffre?.urlOrigine ||
    `https://candidat.francetravail.fr/offres/recherche/detail/${id}`;

  const skills = (job.competences ?? [])
    .map((c) => c.libelle)
    .filter(Boolean)
    .join(", ");
  const fullText = skills ? `${description}\n\nCompétences : ${skills}` : description;

  return {
    source_id: id,
    url,
    title,
    company: job.entreprise?.nom?.trim() ?? "",
    country: "France",
    location: city || null,
    contract_type: job.typeContratLibelle ?? job.typeContrat ?? null,
    salary: job.salaire?.libelle ?? null,
    description_html: fullText
      .split(/\n\n+/)
      .map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`)
      .join(""),
    description_text: fullText,
    description_status: "ok",
    posted_at: (job.dateCreation ?? job.dateActualisation ?? "").slice(0, 10) || null,
    is_vie: detectVie({ source: SOURCE, title, description: fullText, url }),
    raw_payload: { id, typeContrat: job.typeContrat },
  };
}

async function fetchApi(keywords: string, start: number, size: number): Promise<FtApiJob[]> {
  const token = await getToken();
  if (!token) return [];
  const params = new URLSearchParams({
    motsCles: keywords,
    range: `${start}-${start + size - 1}`,
  });
  const res = await fetch(`${API_BASE}/offres/search?${params}`, {
    headers: { accept: "application/json", authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.resultats ?? []) as FtApiJob[];
}

export type HtmlCard = {
  id: string;
  title: string;
  company: string;
  city: string | null;
  contract: string | null;
  snippet: string;
  /** Date de publication (AAAA-MM-JJ) déduite de « Publié il y a N jours » ; absente ou null si inconnue. */
  postedAt?: string | null;
};

/**
 * Date de publication d'une carte de résultats : « Publié aujourd'hui », « hier »,
 * « il y a N jours ». « Plus de 30 jours » ou un texte inconnu donnent null : la date
 * n'est jamais inventée. Jour calculé en UTC, comme `datetime('now')` de SQLite.
 */
export function postedAtFromCardDate(text: string, now: Date = new Date()): string | null {
  const t = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘ʼ]/g, "'");
  if (/plus de/.test(t)) return null;
  let days: number | null = null;
  if (/aujourd'?hui/.test(t)) days = 0;
  else if (/\bhier\b/.test(t)) days = 1;
  else {
    const m = /il y a (\d{1,3}) jours?\b/.exec(t);
    if (m) days = Number(m[1]);
  }
  if (days === null) return null;
  return new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
}

/** Résultats par page sur candidat.francetravail.fr (paramètre `range=début-fin`). */
const PAGE_SIZE = 20;

export function parseHtmlSearch(html: string): HtmlCard[] {
  const doc = parseDocument(html);
  const out: HtmlCard[] = [];
  for (const li of Array.from(doc.querySelectorAll("li[data-id-offre]"))) {
    const id = li.getAttribute("data-id-offre") ?? "";
    if (!id) continue;
    const title = li.querySelector("h2, .t4")?.textContent?.trim() ?? "";
    if (!title) continue;

    let company = "";
    let city: string | null = null;
    // Normalise espaces insécables + retours à la ligne avant de découper "COMPANY - DEPT - CITY"
    const sub = (li.querySelector("p.subtext, .subtext")?.textContent ?? "")
      .replace(/ /g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (sub) {
      const parts = sub.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
      company = parts[0] ?? "";
      city = parts.length >= 3 ? parts[2] : parts[1] ?? null;
      // Si le "lieu" n'est qu'un code département (2-3 chiffres), on le garde comme ville seulement s'il n'y a rien de mieux
      if (city && /^\d{2,3}$/.test(city) && parts.length >= 3) city = parts[2];
    }

    const dd = li.querySelector("dd")?.textContent?.trim() ?? "";
    const contract = dd ? dd.split(" - ")[0].trim() : null;

    // L'extrait de l'offre est dans `p.description` ; les autres paragraphes de la carte
    // (contrat, « Publié il y a… ») ne décrivent pas le poste. Repli : l'ancien assemblage.
    const snippet =
      li.querySelector("p.description")?.textContent?.replace(/\s+/g, " ").trim() ||
      Array.from(li.querySelectorAll("p"))
        .filter((p) => !(p.getAttribute("class") ?? "").includes("subtext"))
        .map((p) => p.textContent?.trim() ?? "")
        .filter((t) => t.length > 20)
        .join(" ");

    const postedAt = postedAtFromCardDate(li.querySelector("p.date")?.textContent ?? "");

    out.push({ id, title, company, city, contract, snippet, postedAt });
  }
  return out;
}

async function fetchHtmlPage(keywords: string, page: number): Promise<HtmlCard[]> {
  // Le site pagine par `range=début-fin` ; il ignore `page` et renvoyait alors
  // toujours les 20 premières offres (C24, 08/12/2026).
  const start = (page - 1) * PAGE_SIZE;
  const params = new URLSearchParams({
    motsCles: keywords,
    offresPartenaires: "true",
    range: `${start}-${start + PAGE_SIZE - 1}`,
  });
  const res = await fetch(`${SEARCH_PAGE}?${params}`, { headers: BROWSER_HEADERS });
  if (!res.ok) throw new Error(`France Travail HTTP ${res.status}`);
  return parseHtmlSearch(await res.text());
}

export async function enrichCard(card: HtmlCard): Promise<ScrapedOffre> {
  const url = `https://candidat.francetravail.fr/offres/recherche/detail/${card.id}`;
  let descHtml: string | null = null;
  try {
    const res = await fetch(url, { headers: BROWSER_HEADERS });
    if (res.ok) descHtml = detailDescriptionHtml(parseDocument(await res.text()));
  } catch {
    // détail indisponible — on retombe sur le snippet
  }

  // Snippet = texte (textContent) : échappé avant d'être inséré dans du HTML.
  const description_html = descHtml ?? snippetToHtml(card.snippet);
  const description_text = descHtml ? htmlToText(descHtml) : card.snippet;
  const okStatus = description_text.length >= 100;
  return {
    source_id: card.id,
    url,
    title: card.title,
    company: card.company,
    country: "France",
    location: card.city,
    contract_type: card.contract,
    salary: null,
    description_html,
    description_text,
    description_status: okStatus ? "ok" : "failed",
    posted_at: card.postedAt ?? null,
    is_vie: detectVie({ source: SOURCE, title: card.title, description: description_text, url }),
    raw_payload: { id: card.id },
    scrape_errors: !okStatus ? "description introuvable" : descHtml ? undefined : SNIPPET_ONLY,
  };
}

export const francetravailScraper: Scraper = {
  name: SOURCE,
  async *scrape(criteria: ScrapeCriteria, onEvent: (e: ProgressEvent) => void) {
    onEvent({ kind: "start", source: SOURCE });

    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
    const wantsFrance =
      !criteria.countries.length || criteria.countries.some((c) => norm(c) === "france");
    if (!wantsFrance) {
      onEvent({ kind: "list", source: SOURCE, total: 0 });
      onEvent({ kind: "done", source: SOURCE, seen: 0, ok: 0, failed: 0 });
      return;
    }

    const max = criteria.maxOffres ?? 50;
    const queries = criteria.sectors.length ? criteria.sectors : [""];

    // Stratégie 1 : API officielle (descriptions complètes, aucun fetch détail nécessaire)
    const apiOffres = new Map<string, ScrapedOffre>();
    for (const q of queries) {
      let start = 0;
      while (apiOffres.size < max && start < 150) {
        const jobs = await fetchApi(q, start, 50);
        if (!jobs.length) break;
        for (const j of jobs) {
          const o = apiJobToScraped(j);
          if (o && !apiOffres.has(o.source_id)) apiOffres.set(o.source_id, o);
        }
        if (jobs.length < 50) break;
        start += 50;
        await sleep(400);
      }
      if (apiOffres.size >= max) break;
    }

    if (apiOffres.size > 0) {
      const list = Array.from(apiOffres.values()).slice(0, max);
      onEvent({ kind: "list", source: SOURCE, total: list.length });
      let ok = 0;
      for (let i = 0; i < list.length; i++) {
        yield list[i];
        ok++;
        onEvent({ kind: "offre", source: SOURCE, index: i + 1, total: list.length, status: "ok" });
      }
      onEvent({ kind: "done", source: SOURCE, seen: list.length, ok, failed: 0 });
      return;
    }

    // Stratégie 2 : HTML fallback
    const seen = new Map<string, HtmlCard>();
    for (const q of queries) {
      for (let page = 1; page <= 3 && seen.size < max; page++) {
        try {
          const cards = await fetchHtmlPage(q, page);
          if (!cards.length) break;
          for (const c of cards) if (!seen.has(c.id)) seen.set(c.id, c);
          if (cards.length < PAGE_SIZE) break; // page incomplète : c'était la dernière
          await sleep(1200);
        } catch {
          break;
        }
      }
      if (seen.size >= max) break;
    }

    const cards = Array.from(seen.values()).slice(0, max);
    onEvent({ kind: "list", source: SOURCE, total: cards.length });

    let ok = 0;
    let failed = 0;
    let consecutiveFails = 0;
    for (let i = 0; i < cards.length; i++) {
      try {
        const offre = await enrichCard(cards[i]);
        yield offre;
        if (offre.description_status === "ok") {
          ok++;
          consecutiveFails = 0;
        } else {
          failed++;
          consecutiveFails++;
        }
        onEvent({
          kind: "offre",
          source: SOURCE,
          index: i + 1,
          total: cards.length,
          status: offre.description_status === "ok" ? "ok" : "failed",
        });
        if (consecutiveFails >= 10) break;
        await sleep(900 + Math.random() * 600);
      } catch {
        failed++;
        consecutiveFails++;
        onEvent({ kind: "offre", source: SOURCE, index: i + 1, total: cards.length, status: "failed" });
        if (consecutiveFails >= 10) break;
      }
    }
    onEvent({ kind: "done", source: SOURCE, seen: cards.length, ok, failed });
  },
};
