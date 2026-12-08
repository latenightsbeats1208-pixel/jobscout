/**
 * Profil d'étudiant ENTIÈREMENT FICTIF pour le mode « stage » du fork.
 * Nom, école, entreprises et projets sont inventés ; seuls les domaines visés
 * (web, mobile, jeu vidéo, data) reprennent ceux du cahier des charges
 * (README-STAGE.md §6.3), pour que les tests d'angle aient du sens.
 * Aucune donnée réelle ne doit entrer dans ce fichier.
 *
 * Lot 0 : le profil suit le format ACTUEL (3.4.18). Les projets et le bloc
 * « recherche » n'existent pas encore dans `ProfileFull` : ils sont exportés à
 * part (`studentProjects`, `studentSearch`) et seront branchés au lot 1.
 */
import type { ProfileFull } from "@/lib/cv/types";
import type { OffreFiltered } from "@/lib/db/offres";
import type { GeneratedCV } from "@/lib/ai/generate-cv";
import type { GeneratedLM } from "@/lib/ai/generate-lm";

/* ------------------------------------------------------------------ */
/* Profil au format actuel                                             */
/* ------------------------------------------------------------------ */

export const studentProfile = {
  id: 1,
  full_name: "Inès Garnier",
  email: "ines.garnier@example.org",
  phone: "06 00 00 00 00",
  location: "Toulouse, France",
  linkedin_url: "https://www.linkedin.com/in/ines-garnier-exemple",
  portfolio_url: "https://github.com/ines-garnier-exemple",
  summary:
    "Étudiante en 3e année de BUT Informatique, avec un stage de 10 semaines en développement web. Projets en développement mobile, jeu vidéo et analyse de données.",
  raw_cv_text: null,
  sectors: ["développement web", "développement mobile", "jeu vidéo", "data"],
  target_countries: ["France"],
  sources_enabled: ["francetravail"],
  preferred_contracts: ["stage"],
  extraction_confidence: 90,
  experiences: [
    {
      id: 11,
      title: "Stagiaire développeuse web",
      company: "Logistique Garonne",
      location: "Toulouse",
      start_date: "2026-04",
      end_date: "2026-06",
      description: "Stage de 2e année au sein de l'équipe qui maintient l'intranet de suivi des livraisons.",
      bullet_points: [
        "Développement d'un module de suivi des colis en PHP et MySQL",
        "Écriture de tests unitaires avec PHPUnit",
        "Refonte de deux écrans de l'intranet en JavaScript",
      ],
      skills_used: ["PHP", "MySQL", "JavaScript", "PHPUnit", "Git"],
    },
    {
      id: 12,
      title: "Équipière polyvalente",
      company: "Crêperie La Bolée",
      location: "Toulouse",
      start_date: "2025-07",
      end_date: "2025-08",
      description: "Emploi saisonnier.",
      bullet_points: ["Service en salle", "Tenue de la caisse en fin de service"],
      skills_used: [],
    },
  ],
  educations: [
    {
      id: 21,
      school: "Institut universitaire Exemple",
      degree: "BUT",
      field: "Informatique",
      location: "Toulouse",
      start_date: "2024",
      end_date: "2027",
      description: "Parcours développement d'applications. Modules : qualité de développement, bases de données, développement mobile.",
    },
    {
      id: 22,
      school: "Lycée Exemple",
      degree: "Baccalauréat général",
      field: "Mathématiques, NSI",
      location: "Toulouse",
      start_date: "2021",
      end_date: "2024",
      description: null,
    },
  ],
  skills: [
    // Ancrées dans le stage (indices de position, comme l'extraction de CV).
    { id: 31, name: "PHP", category: "technical", level: null, evidence_experience_ids: [0] },
    { id: 32, name: "MySQL", category: "technical", level: null, evidence_experience_ids: [0] },
    { id: 33, name: "JavaScript", category: "technical", level: null, evidence_experience_ids: [0] },
    { id: 34, name: "PHPUnit", category: "tool", level: null, evidence_experience_ids: [0] },
    { id: 35, name: "Git", category: "tool", level: null, evidence_experience_ids: [0] },
    // Prouvées seulement par des projets : aujourd'hui « déclarées » (W06).
    { id: 36, name: "Java", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 37, name: "Spring Boot", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 38, name: "Kotlin", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 39, name: "Jetpack Compose", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 40, name: "PostgreSQL", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 41, name: "C#", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 42, name: "Unity", category: "tool", level: null, evidence_experience_ids: [] },
    { id: 43, name: "Python", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 44, name: "pandas", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 45, name: "React", category: "technical", level: null, evidence_experience_ids: [] },
    { id: 46, name: "Docker", category: "tool", level: null, evidence_experience_ids: [] },
  ],
  languages: [
    { id: 51, name: "Français", level: "Natif" },
    { id: 52, name: "Anglais", level: "B2" },
  ],
} as unknown as ProfileFull;

/* ------------------------------------------------------------------ */
/* Données du futur modèle (lot 1)                                     */
/* ------------------------------------------------------------------ */

export type StudentDomain = "web" | "mobile" | "jeu" | "data";

export type StudentProjectFixture = {
  name: string;
  type: "academique" | "personnel" | "hackathon" | "stage";
  context: string;
  role: string | null;
  start_date: string | null;
  end_date: string | null;
  stack: string[];
  bullet_points: string[];
  links: { repo?: string; demo?: string; video?: string };
  domains: StudentDomain[];
};

/** 4 projets : un par domaine visé (le premier en couvre deux). */
export const studentProjects: StudentProjectFixture[] = [
  {
    name: "Covoit'Campus",
    type: "academique",
    context: "Projet de 3e année, équipe de 5",
    role: "Développeuse mobile et API",
    start_date: "2026-09",
    end_date: "present",
    stack: ["Kotlin", "Jetpack Compose", "Spring Boot", "PostgreSQL", "Git"],
    bullet_points: [
      "Conception de l'API REST de réservation de trajets en Spring Boot",
      "Développement des écrans de recherche et de réservation en Jetpack Compose",
      "Modélisation de la base PostgreSQL des trajets et des réservations",
    ],
    links: { repo: "https://github.com/ines-garnier-exemple/covoit-campus" },
    domains: ["mobile", "web"],
  },
  {
    name: "Gestion de médiathèque",
    type: "academique",
    context: "Projet de 2e année, équipe de 3",
    role: null,
    start_date: "2026-01",
    end_date: "2026-03",
    stack: ["Java", "Spring Boot", "React", "Docker"],
    bullet_points: [
      "Authentification par sessions et gestion des rôles lecteur et bibliothécaire",
      "Conteneurisation de l'application avec Docker Compose",
    ],
    links: {},
    domains: ["web"],
  },
  {
    name: "Dungeon Weaver",
    type: "personnel",
    context: "Projet personnel",
    role: null,
    start_date: "2025-10",
    end_date: "present",
    stack: ["Unity", "C#"],
    bullet_points: [
      "Génération procédurale de donjons par automate cellulaire",
      "Système de combat au tour par tour piloté par une machine à états",
    ],
    links: { video: "https://example.org/videos/dungeon-weaver" },
    domains: ["jeu"],
  },
  {
    name: "Optimisation de tournées",
    type: "academique",
    context: "Projet de 3e année, en binôme",
    role: null,
    start_date: "2026-10",
    end_date: "2026-11",
    stack: ["Python", "pandas"],
    bullet_points: [
      "Implémentation d'un recuit simulé pour le problème de tournées de véhicules",
      "Comparaison des résultats sur 12 instances de référence",
    ],
    links: {},
    domains: ["data"],
  },
];

/** Bloc « recherche de stage » (README-STAGE.md §6.1). */
export const studentSearch = {
  contract: "stage" as const,
  start_earliest: "2027-03-01",
  duration_weeks: { min: 14, max: 16 },
  school: "Institut universitaire Exemple — BUT Informatique, 3e année",
  city: "Toulouse",
  radius_km: 40,
  extra_areas: ["Montpellier", "Bordeaux"],
  domains: ["web", "mobile", "jeu", "data"] as StudentDomain[],
  weekly_goal: 8,
};

export const studentExtraIdentity = {
  github_url: "https://github.com/ines-garnier-exemple",
  video_url: "https://example.org/videos/cv-ines-garnier",
};

/* ------------------------------------------------------------------ */
/* Offres de stage fictives (une par angle + cas pièges)               */
/* ------------------------------------------------------------------ */

let nextId = 900;
function offre(p: Partial<OffreFiltered> & Pick<OffreFiltered, "title" | "company" | "description_text">): OffreFiltered {
  const id = p.id ?? nextId++;
  return {
    id,
    source: "francetravail",
    source_id: `stage-test-${id}`,
    url: `https://example.org/offres/${id}`,
    country: "France",
    location: "Toulouse",
    contract_type: null,
    salary: null,
    description_html: "",
    description_status: "ok",
    posted_at: "2026-12-01",
    scraped_at: "2026-12-02",
    score: 0,
    score_breakdown: null,
    is_vie: 0,
    raw_payload: null,
    scrape_errors: null,
    has_cv: false,
    has_lm: false,
    has_msg: false,
    contract_category: "stage",
    ...p,
  } as OffreFiltered;
}

export const offres = {
  web: offre({
    title: "Stage développeur web Java / Spring Boot (H/F)",
    company: "Atelier Numérique Exemple",
    contract_type: "Stage",
    description_text:
      "Dans le cadre de la refonte de notre portail client, nous recherchons un stagiaire développeur web pour 4 mois à partir de mars. Vous développerez des API REST en Java avec Spring Boot et participerez aux revues de code. Environnement : Java, Spring Boot, PostgreSQL, Docker, Git. Stage gratifié.",
  }),
  mobile: offre({
    title: "Stage développeur mobile Android",
    company: "Applis du Sud Exemple",
    contract_type: "Stage",
    description_text:
      "Rejoignez notre équipe mobile pour un stage de 14 à 16 semaines dès mars 2027. Vous développerez de nouveaux écrans en Kotlin et Jetpack Compose et consommerez nos API REST. Gratification légale.",
  }),
  jeu: offre({
    title: "Stage gameplay programmer Unity",
    company: "Studio Pixel Exemple",
    contract_type: "Stage",
    description_text:
      "Notre studio recherche un stagiaire programmeur gameplay. Missions : prototypage de mécaniques de combat en C# sous Unity, machines à états des ennemis, outils pour les game designers. Durée : 4 mois.",
  }),
  data: offre({
    title: "Stage data analyst Python",
    company: "Données Claires Exemple",
    contract_type: "Stage",
    description_text:
      "Stage de 3 mois : analyse de données de transport avec Python et pandas, visualisation et optimisation de tournées. Gratification selon la loi.",
  }),
  /** Piège « compatibilité » (lot 6) : 6 mois, Bac+5, fin d'études. */
  finEtudes: offre({
    title: "Stage de fin d'études — développeur full stack",
    company: "Grand Groupe Exemple",
    contract_type: "Stage",
    description_text:
      "Stage de fin d'études de 6 mois pour un étudiant en Bac+5 (école d'ingénieur ou M2). Démarrage en septembre. Stack : React, Node.js, PostgreSQL.",
  }),
  /** Piège C5 : un CDI dont le texte cite l'alternance. */
  cdiCiteAlternance: offre({
    title: "Développeur PHP confirmé",
    company: "Éditeur Logiciel Exemple",
    contract_type: "CDI",
    contract_category: "cdi",
    description_text:
      "CDI temps plein. Vous maintiendrez notre application PHP et MySQL. Une première expérience en alternance ou en stage sur un projet web est un plus.",
  }),
  /** Piège C5 : une offre « stage ou alternance ». */
  stageOuAlternance: offre({
    title: "Stage ou alternance — développeur web",
    company: "Agence Web Exemple",
    contract_type: null,
    description_text: "Poste ouvert en stage ou en alternance. Développement de sites en JavaScript et PHP.",
  }),
};

/* ------------------------------------------------------------------ */
/* Sorties « avant » : ce que la 3.4.18 produit pour ce profil          */
/* ------------------------------------------------------------------ */

/**
 * CV tel que la génération actuelle le livre (limites de la 3.4.18) : un seul
 * « projet personnel », expériences d'abord, compétences à plat. Sert au rendu
 * de référence sans IA (`tests/stage/render-avant.render.ts`).
 */
export const studentCVBefore: GeneratedCV = {
  identity: {
    full_name: "Inès Garnier",
    email: "ines.garnier@example.org",
    phone: "06 00 00 00 00",
    location: "Toulouse",
    linkedin_url: "https://www.linkedin.com/in/ines-garnier-exemple",
    portfolio_url: "https://github.com/ines-garnier-exemple",
  },
  summary:
    "Étudiante en 3e année de BUT Informatique, avec un stage de 10 semaines en développement web chez un logisticien. Pratique de Java, Spring Boot, Kotlin et des bases de données SQL. Recherche un stage de développement pour contribuer à une équipe produit.",
  sections: {
    experiences: [
      {
        title: "Stagiaire développeuse web",
        company: "Logistique Garonne",
        location: "Toulouse",
        start_date: "04/2026",
        end_date: "06/2026",
        bullet_points: [
          "Développement d'un module de suivi des colis en PHP et MySQL",
          "Écriture de tests unitaires avec PHPUnit",
          "Refonte de deux écrans de l'intranet en JavaScript",
        ],
      },
      {
        title: "Équipière polyvalente",
        company: "Crêperie La Bolée",
        location: "Toulouse",
        start_date: "07/2025",
        end_date: "08/2025",
        bullet_points: ["Service en salle", "Tenue de la caisse en fin de service"],
      },
    ],
    projects: [
      {
        name: "Covoit'Campus",
        role: "Développeuse mobile et API",
        start_date: "09/2026",
        end_date: "Aujourd'hui",
        bullet_points: [
          "Conception de l'API REST de réservation de trajets en Spring Boot",
          "Développement des écrans de recherche et de réservation en Jetpack Compose",
        ],
      },
    ],
    educations: [
      {
        school: "Institut universitaire Exemple",
        degree: "BUT",
        field: "Informatique",
        start_date: "2024",
        end_date: "2027",
        bullet_points: ["Modules : qualité de développement, bases de données, développement mobile"],
      },
      {
        school: "Lycée Exemple",
        degree: "Baccalauréat général",
        field: "Mathématiques, NSI",
        start_date: "2021",
        end_date: "2024",
        bullet_points: [],
      },
    ],
    skills_flat: [
      "Java",
      "Spring Boot",
      "PHP",
      "JavaScript",
      "Kotlin",
      "Jetpack Compose",
      "MySQL",
      "PostgreSQL",
      "Python",
      "C#",
      "Unity",
      "Git",
      "Docker",
      "PHPUnit",
    ],
    languages: [
      { name: "Français", level: "Natif" },
      { name: "Anglais", level: "B2" },
    ],
  },
};

/**
 * Arguments de rendu de la lettre « avant » (sans `lm`) : ce que les routes de la
 * 3.4.18 passent, dont le PAYS de l'offre comme lieu du destinataire (C7).
 */
export const studentLMRenderArgsBefore = {
  identity: studentCVBefore.identity,
  company: "Applis du Sud Exemple",
  companyLocation: "France",
  language: "fr" as const,
};

/** Lettre telle que la 3.4.18 la structure (4 paragraphes, objet figé). */
export const studentLMBefore: GeneratedLM = {
  object: "Candidature au poste de Stage développeur mobile Android",
  body_paragraphs: [
    "Étudiante en 3e année de BUT Informatique, je vous adresse ma candidature pour le stage de développeuse mobile Android au sein d'Applis du Sud Exemple. Votre annonce mentionne de nouveaux écrans en Kotlin et Jetpack Compose, deux technologies que je pratique.",
    "Chez Logistique Garonne (2026), en tant que stagiaire développeuse web, j'ai développé un module de suivi des colis en PHP et MySQL et écrit des tests unitaires avec PHPUnit. En parallèle depuis 2026, je développe Covoit'Campus, dont j'ai conçu l'API REST et les écrans de réservation.",
    "Votre équipe mobile consomme des API REST, ce qui rejoint le travail mené sur Covoit'Campus. J'apporterai ma pratique de Kotlin et des bases de données, ainsi qu'un niveau d'anglais B2 pour lire la documentation technique.",
    "Je suis disponible pour un entretien à votre convenance, en présentiel à Toulouse ou en visioconférence. Je vous remercie de l'attention portée à ma candidature.",
  ],
};
