/**
 * Pages France Travail SYNTHÉTIQUES, qui reproduisent la structure relevée le
 * 08/12/2026 sur candidat.francetravail.fr (C23). Textes, entreprises et
 * identifiants sont inventés : aucune page réelle n'est recopiée.
 *
 * Structure reproduite :
 * - carte de recherche : `li[data-id-offre]` > `.media-body` > `h2`, `p.subtext`
 *   (entreprise - département - ville), `p.description` (extrait propre à l'offre),
 *   `p.contrat`, `p.date` ;
 * - page de détail : titre, bouton « Postuler », services liés (`#panel-right`), et un
 *   bloc caché `.modal-details` « D'autres offres peuvent vous intéresser » rempli de
 *   cartes d'AUTRES offres (`.media-body`), plus un texte d'aide sur le classement.
 *   La page ne contient pas la description de l'offre elle-même.
 */

export const FT_CARD_SNIPPET =
  "Stage de 4 mois à partir de mars. Vous développerez des API REST en Java au sein de l'équipe produit, avec des revues de code et des tests automatisés...";

const card = (id: string, title: string, company: string, place: string, description: string, published = "Publié il y a 6 jours") => `
  <li data-id-offre="${id}" class="result">
    <a id="pagelink" class="media with-fav" role="button" href="/offres/recherche/detail/${id}">
      <div class="media-left media-middle"><span class="media-object"><img alt="Origine de l'offre : PARTENAIRE" src="/logo.png"></span></div>
      <div class="media-body">
        <h2 data-intitule-offre="${id}" class="t4 media-heading"><span class="media-heading-title">${title}</span></h2>
        <p translate="no" class="subtext"> ${company} - <span>${place}</span></p>
        <p class="description"> ${description}</p>
        <p class="contrat visible-xs">CDI - Non renseigné</p>
        <p class="date">${published}</p>
        <p class="contrat">CDI</p>
      </div>
    </a>
  </li>`;

/** Page de résultats : deux cartes. */
export const ftSearchPageHtml = `<!doctype html><html><body><main id="contents">
  <ul class="result-list list-unstyled" data-container-type="zone" id="page_0-19">
    ${card("9000001", "Stage - Développeur web Java (H/F)", "Entreprise Exemple", "31 - Toulouse", FT_CARD_SNIPPET)}
    ${card("9000002", "Stage - Développeur mobile (H/F)", "Applis Exemple", "33 - Bordeaux", "Stage de 14 semaines dès mars : écrans Kotlin et tests d'interface pour une application de réservation, au sein d'une petite équipe...", "Publié il y a plus de 30 jours")}
  </ul>
</main></body></html>`;

/**
 * Page de résultats d'une recherche de `total` offres, découpée comme le site :
 * `range=début-fin` (20 offres par page). Le site IGNORE un paramètre `page` et
 * renvoie alors les 20 premières offres (constaté le 08/12/2026, C24).
 */
export function ftSearchPageForUrl(url: string, total: number): string {
  const range = new URL(url).searchParams.get("range") ?? "0-19";
  const [start, end] = range.split("-").map(Number);
  const items: string[] = [];
  for (let i = start; i <= Math.min(end, total - 1); i++) {
    const id = String(9100000 + i);
    items.push(card(id, `Stage - Développeur n°${i} (H/F)`, `Entreprise ${i}`, "31 - Toulouse", `${FT_CARD_SNIPPET} Offre numéro ${i}.`));
  }
  return `<!doctype html><html><body><main id="contents"><ul id="page_${range}">${items.join("")}</ul></main></body></html>`;
}

const OTHER_OFFER =
  "La structure recrute un psychologue du développement pour accompagner les familles, conduire des bilans et animer des ateliers collectifs auprès des enfants et des équipes éducatives, en lien étroit avec les partenaires du territoire et les services sociaux du département.";

const RANKING_HELP =
  "La liste des offres d'emploi est restituée par ordre de pertinence. Cela veut dire que les offres d'emploi répondant le mieux aux critères de recherche sont affichées en premier. Les critères pris en compte sont les mots-clés saisis, le lieu, la date de publication et la qualité de l'annonce. Vous pouvez modifier le tri à tout moment.";

/** Page de détail d'une offre partenaire, telle que servie aujourd'hui : sans sa description. */
export function ftDetailPageHtml(id: string, extraMain = "", head = ""): string {
  return `<!doctype html><html><head>${head}</head><body class="candidat detail standalone">
  <main class="main" id="contents" role="main">
    <div class="container-fluid gabarit-full-page"><div class="panel-group row">
      <div class="panel-center col-md-8"><div class="panel-container">
        <div class="block-actions sticky-container"><div class="sticky-wrapper"><div class="column">
          <div class="sticky-title-container">
            <div class="title">Stage - Développeur web Java (H/F)</div>
            <p class="title-complementary">Stage - Développeur web Java (H/F) 31 - Toulouse</p>
          </div>
          <div class="action-primary btn-group"><a id="detail-apply" href="/offres/recherche/detail.detailstandalone.postuler.contact:chargercontact?t:ac=${id}">Postuler à l'offre</a></div>
        </div></div></div>
        ${extraMain}
        <div class="modal-details modal-details-offre">
          <p class="section-title">D'autres offres peuvent vous intéresser :</p>
          <ul class="list-unstyled">
            <li data-id-offre="9000099"><a class="media" href="/offres/recherche/detail/9000099"><div class="media-body">
              <h2 class="t4 media-heading">Psychologue du développement (H/F)</h2>
              <p class="subtext">Structure Exemple - 13 - Marseille</p>
              <p class="description">${OTHER_OFFER}</p>
            </div></a></li>
          </ul>
          <div class="help-text"><p>${RANKING_HELP}</p></div>
        </div>
      </div></div>
      <div id="panel-right" class="panel-right col-md-4"><div class="block-related-services">
        <h3 class="section-title">Découvrez d'autres services web</h3>
        <ul class="list-unstyled related-services">
          <li class="item"><a class="media" href="#"><div class="media-body"><p>Réussir son CV et sa lettre de motivation : suscitez l'intérêt du recruteur.</p></div></a></li>
        </ul>
      </div></div>
    </div></div>
  </main></body></html>`;
}

export const FT_FULL_DESCRIPTION =
  "Au sein de l'équipe produit, vous concevrez et développerez des API REST en Java avec Spring Boot. Vous écrirez des tests automatisés, participerez aux revues de code et à la mise en production. Profil : étudiant en informatique, à l'aise avec Git et les bases de données relationnelles.";

/** Variante : la description complète est présente dans la page, hors du bloc des offres similaires. */
export const ftDetailWithItempropHtml = (id: string) =>
  ftDetailPageHtml(id, `<div class="description" itemprop="description"><p>${FT_FULL_DESCRIPTION}</p></div>`);

/** Variante : description fournie en JSON-LD (schema.org JobPosting). */
export const ftDetailWithJsonLdHtml = (id: string) =>
  ftDetailPageHtml(
    id,
    "",
    `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title: "Stage - Développeur web Java", description: `<p>${FT_FULL_DESCRIPTION}</p>` })}</script>`
  );
