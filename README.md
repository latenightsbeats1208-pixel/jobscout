# JobScout — version étudiante (stage)

Une version de [JobScout](https://github.com/latenightsbeats1208-pixel/jobscout) adaptée aux **étudiants qui cherchent un stage** (BUT, licence, master, école d'ingénieur), avec des **projets** plutôt qu'un long parcours salarié.

JobScout trouve des offres, les trie avec un score calculé sur votre vrai profil et génère pour chacune un CV et une lettre de motivation d'une page, en PDF et en Word, **sans jamais inventer une compétence que vous n'avez pas**. Tout tourne sur votre ordinateur.

> **État : en cours de développement.** La base de travail (lot 0) est en place. Les fonctions propres aux étudiants arrivent lot par lot (voir la [feuille de route](#feuille-de-route)) : en attendant, l'application se comporte comme JobScout 3.4.18, dont elle est issue.

---

## Sommaire

- [Pourquoi une version étudiante ?](#pourquoi-une-version-étudiante-)
- [Ce que la version étudiante change](#ce-que-la-version-étudiante-change)
- [Feuille de route](#feuille-de-route)
- [Ce qui ne change pas](#ce-qui-ne-change-pas)
- [L'application en bref](#lapplication-en-bref)
- [Installation](#installation)
- [Développement et tests](#développement-et-tests)
- [Confidentialité](#confidentialité)
- [Licence et crédits](#licence-et-crédits)

---

## Pourquoi une version étudiante ?

JobScout a d'abord été pensé pour des jeunes diplômés et des cadres qui ont déjà un parcours salarié. Pour un étudiant en recherche de stage, plusieurs choses ne vont pas :

| Pour un étudiant | Dans la version d'origine |
|---|---|
| Ses **projets** (académiques, personnels, hackathons) sont sa meilleure preuve | Le profil n'a pas de projets ; le CV en affiche **un seul**, et c'est le premier supprimé quand la page déborde |
| La **formation** et les **projets** passent en premier | Ordre imposé : expérience, projet, formation |
| Le recruteur veut lire tout de suite **le stage recherché** (durée, date de début) | Aucune ligne « stage recherché », ni dans le CV ni dans la lettre |
| Un CV d'étudiant est court | La page reste **à moitié vide** (texte en 9 pt, mesuré : 49 % de la page remplie) |
| Les liens GitHub et portfolio comptent | Liens **non cliquables**, en PDF comme en Word |
| La lettre parle de la **période de stage** et de la **convention** | Rien sur le stage ; objet figé « Candidature au poste de… » |
| Il faut viser **les stages, près de chez soi** | Recherche par secteur et par pays ; les stages sont noyés parmi les CDI |
| Beaucoup d'offres viennent de la **plateforme de l'école**, d'un forum, d'un mail | Impossible d'ajouter une offre à la main |
| Une bonne part des stages se trouve en **candidature spontanée** | Une lettre suppose toujours une annonce |
| Il faut **relancer** et suivre les conventions | Statuts de suivi limités, pas de relance |

Les rendus « avant » de la version d'origine, sur un profil d'étudiant fictif, sont dans [`docs/audit/`](docs/audit/) ([CV en PDF](docs/audit/avant-cv.pdf), [CV en Word](docs/audit/avant-cv.docx), [lettre en PDF](docs/audit/avant-lettre.pdf), [lettre en Word](docs/audit/avant-lettre.docx)).

## Ce que la version étudiante change

Ce qui est prévu ; l'avancement est dans la [feuille de route](#feuille-de-route).

- **Profil étudiant** : des **projets** (contexte, rôle, technologies, liens, domaine), les certifications, des puces pour la formation, et un bloc **« recherche de stage »** : durée, date de début au plus tôt, établissement qui signe la convention, ville et rayon, domaines visés.
- **CV étudiant** : formation, puis 2 à 4 projets choisis selon l'offre, puis expérience ; ligne « stage recherché » écrite par le code (jamais par l'IA) ; compétences groupées (langages, frameworks, bases de données, outils).
- **Nouveau gabarit** : police intégrée, couleur d'accent, liens cliquables, page remplie entre 75 et 100 %, sans phrase coupée ni « … », PDF et Word identiques. L'ancien gabarit reste disponible.
- **Lettre étudiante** : elle cite les projets mis en avant par le CV, parle de la période de stage et de la convention, suit la mise en page française (destinataire et date à droite) et reprend l'en-tête du CV.
- **Recherche ciblée** : mots-clés par domaine (web, mobile, jeu vidéo, data…), ville et rayon, stages seulement ; **compatibilité du stage** affichée dans le score (durée, niveau demandé, date de début, gratification).
- **Ajout d'une offre à la main** (texte collé, adresse facultative) et **candidatures spontanées** (liste d'entreprises cibles, lettre sans annonce).
- **Suivi** : statuts d'étudiant (à envoyer, relancée, test technique, convention en cours…), date de relance, historique, contacts, source de chaque candidature, objectif hebdomadaire.

Le mode étudiant s'activera à partir du profil (contrat recherché : stage). Sans lui, JobScout gardera son comportement d'origine.

## Feuille de route

| Lot | Contenu | État |
|---|---|---|
| 0 | Référence « avant », 110 tests qui figent le comportement actuel, rendu de référence sans IA, nettoyage | Fait (vérifications réelles en cours) |
| 1 | Modèle de données : projets, certifications, bloc « recherche de stage », liens GitHub et vidéo | À venir |
| 2a | Éditeur de profil : sections Projets et Recherche de stage | À venir |
| 3 | Génération du CV en mode étudiant, anti-invention étendue aux projets | À venir |
| 4 | Nouveau gabarit CV, PDF et Word | À venir |
| 5 | Lettre étudiante | À venir |
| 7a | Ajout d'une offre à la main | À venir |
| 6 | Recherche ciblée et compatibilité du stage | À venir |
| 7b | Candidatures spontanées | À venir |
| 8 | Suivi et relances | À venir |
| 2b | Extraction des projets depuis un CV importé | À venir |

Les lots 0 à 5 et 7a forment la version utilisable pour postuler. Le détail de chaque lot (tâches, tests, critères d'acceptation, décisions) est suivi dans [`docs/PLAN-DE-TRAVAIL.md`](docs/PLAN-DE-TRAVAIL.md).

Déjà amélioré au lot 0, pour tous les utilisateurs : score local des offres environ 35 % plus rapide (résultats identiques), « Ouvrir le dossier » ouvre le dossier de l'offre, et le serveur ne s'arrête plus si l'explorateur de fichiers est absent. Pour France Travail sans identifiants d'API : chaque offre garde sa propre description (auparavant, celle d'une autre annonce), toutes les pages de résultats sont lues (et plus seulement les 20 premières offres), et la date de publication est enregistrée. Sans identifiants, la description se limite toutefois à l'extrait affiché dans les résultats, d'environ 200 caractères.

## Ce qui ne change pas

- **Zéro invention.** Les entreprises et compétences absentes du profil sont retirées du CV après génération, et les prompts interdisent d'ajouter un chiffre, un outil ou un résultat que le profil ne contient pas. La version étudiante étend ce contrôle aux projets ; elle ne l'affaiblit jamais.
- **Tout reste local** : base SQLite sur votre machine, serveur limité à `127.0.0.1`, aucune télémétrie.
- **PDF et Word** pour chaque document, toujours modifiés ensemble.
- **Respect des sites d'offres** : seule France Travail est cochée par défaut ; les autres sources interdisent l'extraction automatisée dans leurs conditions ([CGU](CGU.md), sections 5 et 6). **Pas de candidature automatique.**

## L'application en bref

Ce que fait JobScout aujourd'hui (version d'origine 3.4.18) :

- **Scan des offres** : France Travail (par défaut), et, si vous les activez vous-même, Welcome to the Jungle, HelloWork, Talent.com et LinkedIn.
- **Score local, gratuit et expliqué** : secteur, compétences (une compétence prouvée par une expérience compte davantage), pays, contrat, langue ; détail affiché pour chaque offre, sans appel à l'IA.
- **Filtre par distance** autour de votre ville, calculé sur votre machine.
- **Import du CV** (PDF, Word, image) et création du profil par l'IA, avec score de confiance.
- **Génération** d'un CV et d'une lettre d'une page, en français ou en anglais selon l'offre, avec relecture automatique (orthographe, typographie, affirmations non étayées).
- **Suivi des candidatures**, échéances, import et export Excel.
- **IA au choix** : Anthropic Claude (référence), OpenAI, Google Gemini, Mistral, DeepSeek, Groq, OpenRouter, ou un modèle local gratuit avec Ollama ou LM Studio. Avec Claude, le projet d'origine annonce environ 0,12 à 0,20 $ par dossier (CV + lettre).

Stack : Next.js 15, React 19, TypeScript, Tailwind, SQLite (`node:sqlite`), `@react-pdf/renderer` et `docx`, Vitest.

## Installation

Prérequis : **Node.js 22.13 ou plus récent** (Node 24 convient).

```bash
git clone https://github.com/Vozow/jobscout.git
cd jobscout
npm ci
npm run dev
```

L'application s'ouvre sur http://127.0.0.1:3000. Au premier lancement, l'onboarding lit votre CV avec l'IA choisie : configurez-la en suivant le [guide de l'IA](GUIDE-IA.md).

Guides détaillés du projet d'origine, valables ici : [installation pas à pas](INSTALL.md) (remplacez l'adresse du dépôt par celle ci-dessus), [installation sur Mac](INSTALL-MAC.md), [guide de l'IA](GUIDE-IA.md).

Les installeurs du projet d'origine (Windows, et [l'application Mac `JobScout-Mac.dmg`](https://github.com/latenightsbeats1208-pixel/jobscout/releases/latest/download/JobScout-Mac.dmg)) contiennent la **version d'origine**, pas la version étudiante : pour celle-ci, installez depuis le code source.

**Mettre à jour** : arrêtez JobScout (`Ctrl + C`), puis `git pull` et `npm ci`.

## Développement et tests

```bash
npm run typecheck   # vérification des types
npm test            # tous les tests automatiques
```

Aucun test n'utilise de clé ni n'appelle une vraie API : la génération est rejouée contre un faux serveur local. Les tests propres à la version étudiante sont dans [`tests/stage/`](tests/stage/) : profil d'étudiant **fictif**, tests de caractérisation (marqués `[Cx]` ou `[Wxx]` quand ils figent un défaut que la feuille de route corrige), outils de mesure des PDF.

Rendu de référence sans IA (CV et lettre du profil fictif, en PDF et Word, avec les mesures de page) :

```powershell
npx vitest run --config vitest.stage-render.config.mts
```

Les fichiers sont écrits dans `data/stage-renders/avant/` (dossier ignoré par git). Pour un autre nom de dossier : `$env:STAGE_RENDER_LABEL = "lot-4"` avant la commande.

Façon de travailler : un lot à la fois, une branche par lot (`stage/lot-N-…`), `npm run typecheck` et `npm test` verts avant chaque commit, et une passe de fin d'étape (optimiser, refactorer, tester, nettoyer, relire). Les corrections du projet d'origine se récupèrent avec `git fetch upstream && git merge upstream/main`, après avoir déclaré une fois le dépôt d'origine : `git remote add upstream https://github.com/latenightsbeats1208-pixel/jobscout.git`.

## Confidentialité

Vos données (profil, CV, offres, documents générés, clés d'IA) restent dans le dossier `data/`, ignoré par git, et ne sortent de votre machine que vers les sites d'offres pendant un scan et vers le fournisseur d'IA que vous avez choisi ([détail](CONFIDENTIALITE.md)).

Le dépôt ne contient **aucune information personnelle** : les tests et les exemples utilisent un profil inventé, et les notes de travail personnelles restent hors du dépôt.

## Licence et crédits

Licence MIT : voir [`LICENSE`](LICENSE).

Cette version est un fork de **[JobScout](https://github.com/latenightsbeats1208-pixel/jobscout)** (licence MIT), dont elle reprend le code, les guides et le travail de fond : anti-invention, couche IA multi-fournisseurs, relecture, score local, filtre par distance. Site et vidéos du projet d'origine : [latenightsbeats1208-pixel.github.io/jobscout](https://latenightsbeats1208-pixel.github.io/jobscout/).

Composants tiers et données embarquées (polices sous SIL OFL 1.1, données géographiques sous ODbL et CC BY 4.0) : voir [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt). Utilisation : [conditions générales d'utilisation](CGU.md). Données personnelles : [politique de confidentialité](CONFIDENTIALITE.md). Les marques des sites d'offres appartiennent à leurs propriétaires ; JobScout n'est affilié à aucun d'eux.
