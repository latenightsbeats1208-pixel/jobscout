# Plan de travail — fork JobScout « stage »

> Suivi d'exécution de `README-STAGE.md`, le cahier des charges détaillé. Il contient des
> informations personnelles : il reste sur le poste de travail et n'est **jamais** dans le dépôt
> (`.gitignore`, D13). La présentation publique de la version étudiante est dans [README.md](../README.md).
> Ce fichier dit **où on en est**, **ce que je fais ensuite** et **où j'ai besoin de toi**.
> Il est mis à jour à chaque étape. Dernière mise à jour : 08/12/2026 (lot 0 : 0.8 faite, C23 et C24 corrigés ; 0.7 à faire après un nouveau scan).

---

## 0. Comment me superviser

| Repère | Sens |
|---|---|
| ☐ / ◐ / ☑ | à faire / en cours / fait |
| ❓ | **décision à prendre par toi** avant que je continue |
| 🔍 | **vérification par toi** (regarder un PDF, tester dans l'appli, saisir une vraie donnée) |
| ⛔ | je m'arrête et j'attends ton feu vert |

Règles que je m'impose :

1. **Un lot = une branche** `stage/lot-N-…`, des commits petits et lisibles.
2. Avant chaque commit : `npm run typecheck && npm test`, tout vert. Aucun test n'appelle une vraie API.
   Avant de clore chaque étape : **passe de fin d'étape** (optimiser, refactorer, tester, nettoyer, relire ; CLAUDE.md global), notée dans la liste de l'étape.
3. **Je ne commite, ne fusionne et ne pousse qu'avec ton accord.** Aucune information personnelle dans le dépôt (D13).
4. Fin de lot ⛔ : compte rendu (fichiers touchés, tests ajoutés, rendus avant/après, ce qui reste), tu valides, puis fusion dans `main`.
5. Garde-fous permanents : anti-invention F1-F3 jamais affaiblie (on ne fait que la **renforcer**) ; PDF **et** DOCX modifiés ensemble ; nouveaux fichiers plutôt que réécritures ; README.md de l'amont intouché.

---

## 1. État des lieux (analyse du 08/12/2026)

### 1.1 Base de départ

| Élément | Constat |
|---|---|
| Version | 3.4.18, commit `25b4494`, branche `main` |
| Dépôt | `Vozow/jobscout`, **fork public** de `latenightsbeats1208-pixel/jobscout` ; remote `upstream` pas encore ajouté |
| Non suivis | `CLAUDE.md`, `README-STAGE.md`, `docs/audit/` |
| Poste | Node 24.14.1, npm 11.11.0 ; C: 10,8 Go libres, D: 1,1 To |
| Code | ~40 000 lignes : `lib/` 68 fichiers, `app/` 52, `components/` 22, `installer/` 39, `tests/` 34 |
| `npm ci` | ☑ OK (328 paquets, 2 min, `xlsx` récupéré depuis cdn.sheetjs.com sans souci) |
| `npm run typecheck` | ☑ OK, aucune erreur |
| `npm test` | ☑ 637 réussis, 6 ignorés (tests réels), **1 échec instable** : `tests/geo.test.ts` « suggestCommunes < 5 ms » (6,2 ms mesurés quand tous les fichiers tournent en parallèle ; vert 3 fois sur 3 lancé seul). Test de performance sensible à la charge, pas un bug. |

### 1.2 L'audit de README-STAGE.md est-il juste ?

Oui. J'ai relu chaque fichier cité : les constats W01 à W45 et leurs numéros de ligne sont exacts
(`generate-cv.ts` l.108 et l.233, `render.ts` l.56, l.66 et l.107-118, `candidatures.ts` l.31,
`prompts/generate-lm.md` l.6 et l.17, `orchestrator.ts` l.73…). Les captures de l'audit correspondent au code
(elles restent sur le poste ; le dépôt contient à la place les rendus du profil fictif, `docs/audit/avant-*.pdf|docx`).

### 1.3 Constats supplémentaires (absents de l'audit)

| ID | Constat | Où | Impact | Traité au lot |
|---|---|---|---|---|
| C1 | **Un CV sans expérience est refusé** : `parseGeneratedCV` lève une erreur si `experiences` est vide. Un profil « formation + projets » ne peut pas générer de CV. | `lib/ai/cv-shape.ts` l.98 | Bloquant pour un étudiant sans stage | 3 |
| C2 | **Trou dans l'anti-invention** : si toutes les expériences sont rejetées comme inventées, la première est **remise de force** sur le CV. | `lib/ai/validate.ts` l.113-121 | Une expérience inventée peut passer | 3 |
| C3 | **Rapprochement des compétences trop laxiste** (sous-chaîne) : « Java » dans le profil laisse passer « JavaScript », « SQL » laisse passer « NoSQL », « MySQL », « PostgreSQL ». | `lib/ai/validate.ts` l.144-147 | Compétences non maîtrisées sur le CV d'un dev | 3 |
| C4 | **Le filet de tests est mince là où on va travailler** : aucun test unitaire de `validate.ts`, `render.ts` (page unique, troncature), `docx/render.ts`, `scoring/local.ts`, `contracts.ts`, `candidatures.ts`, ni des migrations. Les 637 tests couvrent surtout installeurs, offres, géo, couche IA. | `tests/` | Risque de régression silencieuse | 0 |
| C5 | **Classification de contrat fautive** : « alternance » est testée avant « stage » et avant le champ `contract_type`. Un CDI qui dit « une expérience en alternance est un plus » devient « alternance » ; « Stage ou alternance » devient « alternance ». | `lib/contracts.ts` l.45-54 | Faux positifs/négatifs dès qu'on filtre sur « stage » | 6 |
| C6 | **France Travail n'utilise que les mots-clés** (ni commune, ni distance, ni type de contrat), en API comme en HTML. Et c'est la seule source active par défaut, alors que les stages y sont probablement rares. **À mesurer.** | `lib/scrapers/francetravail.ts` l.118-131, l.180-190 | La saisie manuelle (7a) pèse plus lourd que prévu | 0 (mesure), 6, 7a |
| C7 | **Le destinataire de la lettre reçoit le pays, pas la ville** (« Appli Sud / France »). | `app/api/generate/all/route.ts` l.71, `lm/route.ts` l.39 | Lettre peu soignée | 5 |
| C8 | **L'objet « identité » est recopié à 3 endroits** ; aucun champ `github_url`. Ajouter GitHub = toucher chaque copie. | `app/api/generate/all/route.ts` l.28, `lm/route.ts` l.27, `lib/ai/generate-cv.ts` (`stripIds`) | Duplication | 1 |
| C15 | **L'en-tête du CV (nom, mail, téléphone, liens) est recopié par l'IA**, pas par le code, et aucun contrôle ne le vérifie : une faute de frappe dans l'adresse mail est possible. | `lib/ai/generate-cv.ts` (champ `identity` de l'outil) | Mail ou téléphone faux sur un CV envoyé | 3 |
| C9 | **`saveProfile` efface puis réinsère tout le profil.** Toute nouvelle table (projets, certifications) doit être écrite là, et portée par les instantanés, la fusion de CV (`merge.ts`), le nettoyage et l'onboarding — sinon **perte silencieuse** des projets au premier « Enregistrer ». | `lib/db/queries.ts` l.64, `lib/cv/merge.ts`, `/api/profile/snapshots` | Perte de données | 1 |
| C10 | ~~README-STAGE.md et les captures d'audit contiennent des informations personnelles~~ **Réglé le 08/12/2026** : ils sont ignorés par git (D13). | — | — | ☑ |
| C11 | **Les projets sont invisibles dans l'éditeur** : le lot 1 ajoute le stockage, mais rien ne permet de les saisir avant le lot 2. Or la « version minimale » du README-STAGE saute le lot 2. | plan §7 du README-STAGE | Le lot 3 n'aurait aucun projet à afficher | ordre (D2) |
| C12 | Modèles Claude par défaut : `claude-opus-4-8` (rédaction) et `claude-sonnet-5` (relecture). **Vérifié au lot 0 : toujours servis.** Plus récents : `claude-opus-5-5` (moins cher qu'Opus 4.8) et `claude-sonnet-5-5`. L'appli gère déjà leur refus de l'« outil forcé » (repli automatique en mode « auto », `lib/ai/llm.ts` l.137-192). Mais leur réflexion est toujours active et ses jetons comptent dans `max_tokens` (4 000 pour le CV, 2 000 pour la lettre) : risque de réponse tronquée, **à tester avant d'en changer**. | `lib/ai/providers.ts` l.74, `lib/ai/llm.ts` | Erreur ou surcoût possible | 0 (garder les défauts), essai au lot 3 ❓ |
| C13 | Le tag d'ancrage `evidence_experience_ids` n'est calculé qu'à l'extraction : une compétence ajoutée à la main n'est jamais « ancrée », même si une expérience la cite. | `lib/cv/validate.ts`, éditeur | Score un peu sous-évalué | 1 |
| C14 | La césure est coupée pour **tout** le PDF (CV compris), pas seulement la lettre. | `lib/pdf/cv-template.tsx` l.18 | Justification irrégulière | 4-5 |
| C16 | **Le contrôle des entreprises citées dans la lettre ne voit pas « Chez X, »** en début de phrase (la forme que le prompt impose), ni « à X » : l'expression régulière est sensible à la casse et `\b` ne fonctionne pas devant « à ». Il ne fait que journaliser, mais il est aveugle sur le cas principal. | `lib/ai/validate.ts` l.197-198 | Anti-invention de la lettre inopérante | 5 |
| C17 | **`pdfPageCount` renvoie « 1 page » quand l'analyse du PDF échoue**, et le pdf.js de `pdf-parse` (version de 2018) a un défaut reproductible : relire un PDF déjà analysé après un autre document échoue (« bad XRef entry »). Non constaté en production, mais un CV de 2 pages pourrait alors passer pour 1. | `lib/pdf/render.ts` l.11-21 | Faible, à surveiller | 4 (mesure avec `pdfjs-dist`) |
| C18 | `tests/setup.ts` neutralise les clés d'API mais pas `JOBSCOUT_DB_PATH` / `JOBSCOUT_DOCS_PATH` : si l'une est définie dans ton environnement, les tests de l'amont écriraient dans ta vraie base. Non définies sur ton poste aujourd'hui ; les tests du fork s'en protègent eux-mêmes (`tests/stage/env-guard.ts`). | `tests/setup.ts` | Faible | à décider ❓ |
| C19 | **Une entreprise du profil réduite à des espaces fait tout accepter** : elle devient une chaîne vide après normalisation, et « contient la chaîne vide » est toujours vrai, donc n'importe quelle entreprise inventée passe le contrôle. Même défaut pour la lettre. | `lib/ai/validate.ts` (liste des entreprises connues) | Trou d'anti-invention (cas rare) | 3 (renforcement, à valider) |
| C20 | ~~Code mort : paramètre `icon` jamais affiché (`DocRow`), import `Skill` inutilisé (`profile-editor.tsx`), corps de requête lu puis ignoré (`open-folder`)~~ **Corrigé le 08/12/2026** (0.10). | — | — | ☑ |
| C21 | ~~« Ouvrir le dossier » ouvre toujours la racine des documents, jamais le dossier de l'offre~~ **Corrigé le 08/12/2026** (0.11) : le client envoie l'identifiant de l'offre, le serveur recalcule son dossier. | — | — | ☑ |
| C22 | ~~Plantage possible du serveur sous Linux sans `xdg-open` ; erreur réseau non attrapée dans Réglages~~ **Corrigé le 08/12/2026** (0.11). | — | — | ☑ |
| C23 | **France Travail sans identifiants d'API enregistre la mauvaise description** pour chaque offre : constaté sur **20 offres sur 20** le 08/12/2026. La page de détail ne contient plus ce que cherchent les sélecteurs, et le repli « plus grand bloc de texte » prend une liste de résultats ou une autre annonce (« Psychologue du développement », « Directeur de projets »…). Conséquences : score faux (60 partout), et CV et lettre rédigés d'après une autre offre. C'est la source par défaut de tous les utilisateurs sans identifiants. Avec identifiants, l'API renvoie la vraie description, mais en cas d'échec elle retombe **sans prévenir** sur ce même chemin. | `lib/scrapers/francetravail.ts` (`enrichCard`, `DETAIL_SELECTORS`) | **Bloquant** | ☑ **corrigé le 08/12/2026** (0.12) |

**Diagnostic C23 (08/12/2026, pages réelles examinées)** :
- Aucun des `DETAIL_SELECTORS` n'existe plus sur la page de détail, et il n'y a pas de JSON-LD.
- Chaque page de détail contient un bloc caché `.modal-details` (« D'autres offres peuvent vous intéresser », environ 3 400 caractères) : c'est lui que `largestTextBlockHtml` attrape. D'où les descriptions d'autres annonces.
- **Offres partenaires** (identifiants numériques, ex. 9419761) : la page ne contient aucune description, seulement le titre, le lieu et « Postuler à l'offre » (vers le site partenaire).
- **Offres natives** (identifiants alphanumériques, ex. 217HKGY) : un bloc `.description` existe (environ 200 caractères sur l'exemple vu) ; reste à vérifier s'il contient tout le texte.
- **Carte de la page de recherche** : `p.description` (extrait d'environ 180 caractères, propre à l'offre), `p.subtext` (entreprise, département, ville), `p.date` (« Publié il y a N jours »).
- Vérification complémentaire : le `.description` vu sur l'offre native était lui aussi une carte d'offre similaire. **Aucune page de détail ne contient aujourd'hui sa propre description**, ni native ni partenaire. Le vrai coupable était le sélecteur `.media-body`, qui attrape ces cartes ; le repli « plus grand bloc », lui, prenait le texte d'aide sur le classement.
- Une sonde de l'appel interne qui charge le détail dans la page de recherche (`voletdetail:chargerdetail`) a été **refusée par le filtre de permissions** (accès non autorisé) : abandonnée. Seules les pages publiques et l'API officielle sont utilisées.
- **Correction (0.12)** : `.media-body` et `article` retirés des sélecteurs ; zones des autres offres et des services retirées avant lecture (`.modal-details`, `#panel-right`, cartes `li[data-id-offre]`…) ; plus de repli « plus grand bloc » ; extrait de la carte lu dans `p.description` seul (sans « Publié il y a… »). L'offre est signalée « description courte » dans `scrape_errors`. Test d'abord, sur des pages **synthétiques** qui reproduisent la structure relevée.
| C24 | ~~France Travail sans identifiants : 20 offres au plus (`page=2` ignoré par le site, qui attend `range=20-39`) et aucune date de publication~~ **Corrigé le 08/12/2026** (0.13). | — | — | ☑ |
| C28 | Optimisation possible : la page de détail n'apporte plus rien (C23), mais elle est toujours demandée pour chaque offre, avec 0,9 à 1,5 s d'attente : environ 25 s de scan inutiles pour 20 offres, et autant de requêtes vers France Travail. La supprimer change le comportement si le site remet un jour les descriptions. | `lib/scrapers/francetravail.ts` (`enrichCard`) | Léger | à valider ❓ |
| C29 | HelloWork et Talent.com utilisent le même repli « plus grand bloc de texte » que celui qui a causé C23 : même risque, non vérifié (sources à activer soi-même). | `lib/scrapers/hellowork.ts`, `lib/scrapers/talent.ts` | À vérifier | 6 |
| C30 | Une description réduite à l'extrait n'est pas signalée dans l'interface (seul « en échec » l'est) : l'utilisateur ne sait pas que le CV et la lettre partiront d'environ 200 caractères. | `app/(app)/offres/list.tsx`, page d'une offre | Important | à valider ❓ |
| C25 | **Sur un vrai CV d'étudiant**, l'extraction range les **4 projets dans les expériences** (W01 confirmé), et ne garde ni le permis ni les centres d'intérêt (aucun champ prévu). | `prompts/extract-cv.md`, `lib/cv/types.ts` | Bloquant (étudiant) | 1, 2b |
| C26 | **Mois inventés** : une date donnée en année seule devient « janvier » à l'extraction (règle 2 de `prompts/extract-cv.md` : « 2023 » → « 2023-01 »), puis s'affiche « 01/2024 » sur le CV. Trou dans l'anti-invention. | `prompts/extract-cv.md`, `lib/text/typography.ts` (`expDate`) | Important | 2b, 3 |
| C27 | Une langue absente du CV n'existe pas pour le score : un CV sans « Français » perd jusqu'à 8 points de bonus de langue sur toutes les offres en français. Réglable à la main dans le profil. | `lib/scoring/local.ts` (`scoreLanguage`) | Léger | conseil |

---

## 2. Décisions à prendre avant de commencer ❓

| ID | Question | Options | Ma recommandation |
|---|---|---|---|
| D1 | Que faire de `README-STAGE.md` (infos perso) sur un dépôt **public** ? | a) passer le fork en privé · b) le garder hors git (`.git/info/exclude`) · c) le commiter tel quel | **a** si tu n'as pas besoin qu'il soit public ; sinon **b** |
| D2 | Ordre des lots | README-STAGE : 0→1→3→4→5→7a, puis le reste | **0 → 1 → 2a → 3 → 4 → 5 → 7a** (version utile), puis 6 → 7b → 8 → 2b. Le 2a (éditeur Projets + Recherche) est indispensable pour saisir tes projets (C11). |
| D3 | Où commiter `CLAUDE.md`, ce plan et `docs/audit/` ? | sur `main` maintenant · sur la branche du lot 0 | **branche `stage/lot-0-reference`**, fusionnée à la fin du lot 0 |
| D4 | Section 9 du README-STAGE (photo, langue, 1 page, intérêts, CV vidéo, angles) | valider ou changer | Valider les recommandations telles quelles |
| D5 | Durée maximale par lot (le stage commence au printemps : il faut postuler tôt) | à fixer | Lots 0, 1, 2a, 7a : courts · lots 3, 4, 5 : les plus longs. On livre ce qui marche à la limite et tu postules. |
| D6 | Mode « stage » : comment l'activer ? | `profile.search.contract = "stage"` · réglage séparé | Déduit du bloc « recherche » du profil (aucun réglage de plus) |

**Décisions prises le 08/12/2026**

| ID | Décision |
|---|---|
| D1 | ~~Tu passes le fork en privé~~ Remplacée par D13 : les informations personnelles restent hors du dépôt. Je ne pousse toujours rien sans ton accord. |
| D2, D3, D4, D6 | Recommandations acceptées. |
| D5 | Durées maximales par lot : **encore à fixer** ❓ |
| D7 | Fixture de test **entièrement inventée** (Inès Garnier, Institut universitaire Exemple, projets fictifs). |
| D8 | ~~Test `geo` instable laissé tel quel~~ Remplacée par D15. |
| D9 | Fichiers de test du fork dans **`tests/stage/`**. |
| D10 | Une ligne ajoutée à `vitest.config.mts` (transformation du JSX) pour que `npm test` et la CI lancent les tests de rendu PDF/DOCX. |
| D11 | **Passe de fin d'étape obligatoire** (optimiser, refactorer, tester, nettoyer, relire), écrite dans ton CLAUDE.md global, sur **tout le code croisé pendant l'étape**, y compris celui de l'amont. |
| D12 | Tu as retiré du CLAUDE.md du projet la ligne « Ne modifie pas README.md de l'amont. Préfère de nouveaux fichiers… » : plus de contradiction avec D11. |
| D13 | **Aucune information personnelle dans le dépôt** : `README-STAGE.md` et les captures d'audit `docs/audit/*.png` sont ignorés par git ; le dépôt contient à la place les rendus du profil fictif (`docs/audit/avant-*.pdf|docx`). Ce plan reste versionné, sans détail personnel. La fixture de test garde son cadre (ville, diplôme, durée de stage), qui n'identifie personne. |
| D14 | **Nouveau `README.md`** (remplace celui de l'amont) : centré sur la version étudiante, l'application d'origine résumée avec des liens vers ses guides (`INSTALL.md`, `GUIDE-IA.md`…). |
| D15 | **Test `geo` de vitesse rendu fiable** (option 1, après mesures) : seuil de 50 ms sur le meilleur de 10 essais, plus un contrôle exact (`geoGeneration()` inchangé : la base n'a pas été rechargée). Mesures : requête normale ≤ 2 ms seule et ≤ 4,6 ms sous charge ; base rechargée à chaque appel 200 à 750 ms ; un parcours complet des 35 014 communes coûte autant qu'une requête indexée, donc aucun seuil de temps ne peut le distinguer. Régression simulée : détectée par les deux contrôles. 5 suites complètes vertes de suite. |

---

## 3. Feuille de route

```
Lot 0  Référence + filet de tests     ──┐
Lot 1  Modèle de données                │
Lot 2a Éditeur : Projets + Recherche    │  version utile : tu postules
Lot 3  CV mode étudiant                 │  avec ces documents
Lot 4  Gabarit CV PDF + DOCX            │
Lot 5  Lettre                           │
Lot 7a Saisie manuelle d'offre        ──┘
Lot 6  Recherche ciblée + compatibilité stage
Lot 7b Candidatures spontanées
Lot 8  Suivi et relances
Lot 2b Extraction IA des projets depuis un CV
```

**En attendant la fin du lot 5, postule avec l'outil actuel** (relu à la main) : les entreprises recrutent leurs stagiaires de mars dès décembre-janvier.

---

## 4. Lots détaillés

### Lot 0 — Mise en place, référence « avant », filet de tests
Branche `stage/lot-0-reference` · taille : S-M

- [x] 0.1 `npm ci`, `typecheck`, `test` (voir §1.1)
- [x] 0.2 Remote `upstream` ajouté et récupéré (identique à `main`) ; **envoi vers `upstream` désactivé** (`git remote set-url --push upstream DISABLED`) pour qu'aucun push n'y parte par erreur
- [x] 0.3 Fixture fictive `tests/stage/fixtures-student.ts` : profil au format actuel (1 stage, 1 job étudiant, 2 formations, 16 compétences), 4 projets et bloc « recherche » au format du lot 1, 7 offres (une par angle + 3 pièges : fin d'études 6 mois Bac+5, CDI qui cite l'alternance, « stage ou alternance »), CV et lettre « avant »
- [x] 0.4 **59 tests de caractérisation** dans `tests/stage/` (marqués `[Cx]` / `[Wxx]` quand ils figent un défaut ; le lot qui corrige le défaut inverse le test dans le même commit) :
  - `caracterisation-validate` (15) : anti-invention du CV et de la lettre, C1, C2, C3, C15, C16, W08
  - `caracterisation-contrats-score` (10) : classification (C5), score (W06, W36, W37)
  - `caracterisation-rendu` (18) : page unique, ordre des sections, 9 pt et page remplie à 49 %, Helvetica, aucun lien, troncature « … », lettre alignée à gauche (W07, W09, W13-W18, W20, W26, W29-W31, W33)
  - `caracterisation-db` (9) et `caracterisation-db-migration` (2) : aller-retour du profil, remplacement complet (C9), base 3.4.18 relue sans perte (schéma figé dans `schema-3.4.18.sql`), candidatures (W40, W41)
  - `caracterisation-generation` (5) : limites actuelles du CV sur faux serveur (W07, W44, W45), identité recopiée par l'IA (C15), projets absents de ce que reçoit le modèle (W01, W23, W25)
  - outils de mesure réutilisables aux lots 4-5 : `tests/stage/pdf-helpers.ts` (texte, tailles de police, part de page remplie, ordre des blocs, texte du DOCX)
- [x] 0.5 Rendu de référence sans IA : `npx vitest run --config vitest.stage-render.config.mts` écrit `cv.pdf`, `cv.docx`, `lettre.pdf`, `lettre.docx` et `mesures.json` dans `data/stage-renders/avant/` (ignoré par git). Étiquette au choix : `$env:STAGE_RENDER_LABEL = "lot-4"` avant la commande. **Mesures « avant » : CV 1 page, rempli à 49 %, texte en 9 pt ; lettre 1 page, remplie à 54 %, 10,5 pt.**
- [x] 0.6 Test `geo` instable : d'abord laissé tel quel (D8), puis rendu fiable après mesures (D15)
- [ ] 0.7 🔍 **Toi** : 3 dossiers générés avec ta clé sur 3 vraies offres (web, mobile, jeu), avec les modèles par défaut (C12). Je ne saisis jamais ta clé. Les PDF restent dans `data/` (ignoré par git). C23 corrigé (0.12) : relance d'abord un scan, pour remplacer les descriptions fausses déjà enregistrées. Sans identifiants d'API, chaque offre n'a qu'un extrait d'environ 200 caractères : la référence sera faite sur des descriptions courtes.
- [x] 0.12 **C23 corrigé** : un test reproduisant le défaut d'abord (`tests/stage/francetravail-detail.test.ts`, 7 cas, pages synthétiques `tests/stage/fixtures-francetravail.ts`), puis la correction. Vérifiée hors ligne sur les vraies pages téléchargées : 4 offres sur 4 reçoivent leur propre extrait (184 à 202 caractères) au lieu du texte d'une autre annonce. Passe de fin : aucun symbole inutilisé, typecheck, **755 tests verts**. Laissé, avec la raison : C24, C28 et C30 changent le comportement (à valider) ; C29 n'est pas vérifié.
- [x] 0.13 **C24 corrigé** (validé par toi) : pagination par `range=0-19`, `20-39`, `40-59`, et arrêt dès qu'une page est incomplète ; date de publication tirée de « Publié il y a N jours », « hier », « aujourd'hui » (« plus de 30 jours » ou texte inconnu : pas de date, jamais inventée). Le type de contrat de la carte n'est **volontairement pas** lu : pour les offres partenaires, la carte affiche « CDI » même sur un stage. Tests d'abord (`tests/stage/francetravail-pagination.test.ts`, 12 cas, `fetch` simulé, sans attente). Vérifié hors ligne sur les vraies pages : **37 offres distinctes au lieu de 20, dont 35 datées**. Passe de fin : aucun symbole inutilisé, typecheck, **767 tests verts**. Laissé, avec la raison : C28 et C30 changent le comportement (à valider) ; C29 n'est pas vérifié.
- [x] 0.8 Scan France Travail, sans identifiants d'API (mot-clé « Stage Développeur », France, 08/12/2026), lu dans la base locale **en lecture seule** :
  - **20 offres** vues et enregistrées (plafond prévu : 50), **toutes des stages** (classées par leur titre) ;
  - **4 sur 20 à moins de 20 km** de la ville du profil, 6 à moins de 200 km : la recherche ne cible aucun lieu (C6 confirmé) ;
  - domaines : web 7, data 6, **mobile 0, jeu vidéo 0** ;
  - aucune date de publication, aucun type de contrat enregistré ;
  - **les 20 descriptions sont fausses** (C23) : tous les scores valent 60, et générer sur ces offres ferait écrire le CV et la lettre d'après une autre annonce.
- [x] 0.9 **Passe de fin d'étape** (méthodologie du CLAUDE.md global, décidée le 08/12/2026) :
  - *Optimiser* : score local **≈ 35 % plus rapide** (109 → 70 µs par offre sur 2 000 offres) : expressions des compétences compilées une fois, texte de l'offre normalisé une seule fois, calcul « secteur dans le titre » fait pendant la boucle au lieu d'être refait. Validation anti-invention : listes connues figées une fois. Tests de rendu : chaque document de référence rendu une fois au lieu de 7.
  - *Refactorer* : `lib/pdf/render.ts` (rendu CV et lettre écrit une seule fois, `as any` remplacé par le type attendu) ; `tests/stage/fake-llm-server.ts` (faux serveur IA réutilisable aux lots 3, 5, 7a) ; `tests/stage/env-guard.ts` (garde commune) ; arguments de la lettre « avant » partagés dans la fixture ; config de rendu qui hérite de `vitest.config.mts`.
  - *Tester* : +37 tests (`caracterisation-texte` 25 : typographie, titres, langues, dates et tri, langue du document, faits du profil ; `outils` 10 : garde, mesures PDF, cohérence de la fixture, **aucune donnée réelle** ; score : stabilité du cache, mots entiers).
  - *Nettoyer* : code mort retiré (`looselyEquals`, `looselyContains`, `renderCVPdf`, `renderLMPdf`, branche inutile du faux serveur, export inutile `positions`) ; commentaires faux corrigés (`enforceAtsLimits` : W44 ; détecteur de la lettre : C16).
  - *Relire* : diff relu (un commentaire mal placé corrigé), typecheck, **734 tests verts**, `npm run build` OK.
  - *Laissé, avec la raison* : C19 (changerait le comportement : renforcement à valider au lot 3) ; C20 (fichiers pas encore croisés, traité en 0.10).
- [x] 0.10 **Suite de la passe**, après la mise à jour du CLAUDE.md du projet (D12) :
  - *Nettoyer* (C20) : paramètre `icon` jamais affiché retiré de `DocRow` et de ses 2 appels (avec les icônes `FileText` et `Mail` devenues inutiles) ; import `Skill` retiré de l'éditeur de profil ; la route `open-folder` ne lit plus un corps qu'elle ignorait, et ses deux appelants n'envoient plus un chemin qu'elle ignorait. **Plus aucun symbole inutilisé dans tout le projet** (`tsc --noUnusedLocals --noUnusedParameters` vide).
  - *Tester* : `tests/stage/open-folder.test.ts` (3) : la route n'ouvre que le dossier configuré ou celui par défaut, le crée au besoin, n'accepte aucun argument ; l'explorateur de fichiers est simulé.
  - *Relire* : diff relu, fins de ligne vérifiées (CRLF comme le reste) ; typecheck, **736 tests verts** + le test `geo` instable (vert 3 fois sur 3 seul, D8), build OK.
  - *Laissé, avec la raison* : C21 et C22 (changent le comportement : à valider ; validés et faits en 0.11).
- [x] 0.11 **C21 et C22 corrigés** (validés par toi) :
  - **C21** : « Ouvrir le dossier » (page d'une offre, et ouverture automatique après une génération) ouvre maintenant **le dossier de l'offre**. Le client n'envoie que `{ offreId }` ; le serveur retrouve l'offre et recalcule son dossier avec la même règle que l'enregistrement (`offreFolderPath`). Identifiant invalide, offre inconnue ou dossier pas encore créé : la racine des documents. Aucun chemin venu du client n'est jamais utilisé. La racine vient désormais de `documentsRoot()`, la fonction qui sert aussi à enregistrer les documents (un réglage fait d'espaces n'est plus pris pour un dossier).
  - **C22** : la route attend que l'explorateur soit lancé (`spawn`) ou en échec (`error`) : une commande absente donne une réponse 500 en français avec le chemin du dossier, au lieu d'arrêter le serveur ; une erreur tardive est absorbée. La page Réglages affiche l'erreur au lieu de l'ignorer.
  - *Tester* : `tests/stage/open-folder.test.ts` passe de 3 à 14 cas (dossier de l'offre, 6 identifiants ou corps invalides, chemin du client ignoré, explorateur absent, erreur tardive).
  - *Passe de fin* : aucun symbole inutilisé, diff relu ; typecheck, **748 tests verts** (110 du fork), build OK.
- ⛔ **Critère** : tests verts (anciens + caractérisation) ✅, référence « avant » disponible ✅ ; en attente : 0.7 et 0.8.

### Lot 1 — Modèle de données (S01-S04)
Branche `stage/lot-1-donnees` · taille : M

- [ ] 1.1 `schema.sql` : tables `projects` et `certifications` (`CREATE TABLE IF NOT EXISTS`)
- [ ] 1.2 Migrations additives dans un **nouveau fichier** `lib/db/migrations-stage.ts` (appelé en une ligne depuis `getDb`) : `profile.github_url`, `profile.video_url`, `profile.search` (JSON), `educations.bullet_points`, `skills.evidence_project_ids` — vérification par `PRAGMA table_info` plutôt qu'un `try/catch` muet
- [ ] 1.3 `lib/cv/types.ts` : `ProjectSchema`, `CertificationSchema`, `SearchSchema`, tous avec valeurs par défaut (les anciens instantanés restent lisibles)
- [ ] 1.4 `lib/db/queries.ts` : lecture/écriture des nouvelles tables dans `getProfile`/`saveProfile` (C9)
- [ ] 1.5 Faire suivre les projets partout où passe un profil : instantanés, `merge.ts` (fusion, nettoyage), onboarding (C9)
- [ ] 1.6 Helper unique `identityFromProfile()` utilisé par les 3 routes, avec `github_url` (C8)
- [ ] 1.7 Ancrage des compétences par expérience **ou** projet, recalculé à l'enregistrement (W06, C13)
- **Tests** : base 3.4.18 → nouvelle version sans perte ; aller-retour enregistrer/relire avec projets ; instantané et fusion gardent les projets.
- ⛔ **Critère** : une base existante se met à jour sans perte ; `getProfile()` renvoie les projets.

### Lot 2a — Éditeur de profil : Projets et Recherche de stage
Branche `stage/lot-2a-editeur` · taille : M

- [ ] 2a.1 Section **Projets** (nouveau composant, branché dans `profile-editor.tsx`) : nom, type, contexte, rôle, dates, stack, puces, liens, tags de domaine
- [ ] 2a.2 Section **Recherche de stage** : contrat, date de début, durée min/max, établissement, ville + rayon, zones en plus, domaines, objectif hebdo ; identité : GitHub, CV vidéo
- [ ] 2a.3 Onboarding : plus de CDI/CDD imposé (W05, `preferences/form.tsx` l.31)
- [ ] 2a.4 🔍 **Toi** : saisir tes vrais projets (tableau 6.2 du README-STAGE). Je n'invente aucun détail.
- ⛔ **Critère** : un projet saisi, enregistré, rechargé, puis relu par la génération.

### Lot 3 — Génération du CV en mode étudiant (S05-S09)
Branche `stage/lot-3-cv` · taille : L

- [ ] 3.1 Configuration unique des limites par mode (`experienced` / `student`), lue par le prompt, le schéma d'outil, `enforceAtsLimits` et la mise en page (S05, W44, W45)
- [ ] 3.2 Nouveau prompt `prompts/generate-cv-student.md` : Formation → Projets → Expérience, accroche courte, compétences groupées. **Règles « zéro invention » recopiées mot pour mot** (F2)
- [ ] 3.3 Angle de l'offre (web / mobile / jeu / data) par mots-clés, et présélection déterministe des projets (tags + recouvrement de stack)
- [ ] 3.4 Ligne « recherche » et en-tête d'identité produits par le code, jamais par l'IA (C15)
- [ ] 3.5 **Renforcer** `validate.ts` : projets vérifiés (nom connu, stack incluse dans celle du projet) (S07) ; comparaison par mots entiers (C3) ; plus de réintégration forcée d'une expérience inventée (C2) ; CV sans expérience accepté s'il a des projets (C1)
- [ ] 3.6 ❓ Si tu le souhaites : essai de `claude-opus-5-5` / `claude-sonnet-5-5` (C12) avec `max_tokens` relevés, comparé aux modèles par défaut sur les mêmes offres
- **Tests** : sur la fixture, 2 à 4 projets pertinents, formation en premier, aucune entité absente du profil, aucun « … », « JavaScript » rejeté si seul « Java » est connu ; génération de bout en bout sur faux serveur en mode étudiant.
- 🔍 **Toi** : relire un CV généré avec ta clé.
- ⛔ **Critère** du README-STAGE (lot 3).

### Lot 4 — Nouveau gabarit CV, PDF et DOCX (S10-S14)
Branche `stage/lot-4-gabarit` · taille : L

- [ ] 4.1 Modèle de mise en page commun `lib/layout/` + 2 adaptateurs (react-pdf, docx)
- [ ] 4.2 Police Carlito (OFL) intégrée au PDF, Calibri déclarée dans le DOCX ; licence ajoutée à `THIRD_PARTY_NOTICES.txt` ; vérifier que l'installeur embarque la police
- [ ] 4.3 Accent, filets, nom 20-24 pt, ligne recherche, contacts aérés, **liens cliquables** (`Link` / `ExternalHyperlink`), une ligne par groupe de compétences, apostrophe typographique
- [ ] 4.4 Mise à la page en 3 temps : budget → réglages fins → réécriture courte par l'IA ; agrandissement si la page est remplie à moins de 75 % (mesure de hauteur via `pdfjs-dist`, déjà installé)
- [ ] 4.5 Ancien gabarit gardé en option « sobre »
- **Tests** : remplissage 75-100 % sur la fixture ; mêmes blocs dans le même ordre en PDF et DOCX ; liens présents dans les deux ; aucun « … ».
- **Limite connue** : la pagination du DOCX ne peut pas être mesurée par le code ; on compte sur la parité Carlito/Calibri.
- 🔍 **Toi** : comparaison visuelle avant/après (PDF et DOCX ouverts).

### Lot 5 — Lettre (S15-S18)
Branche `stage/lot-5-lettre` · taille : L

- [ ] 5.1 Projets ajoutés aux « faits du profil » (F3 étendu, pas affaibli)
- [ ] 5.2 `generate/all` : CV d'abord, puis lettre avec les éléments retenus par le CV (S17)
- [ ] 5.3 Prompt lettre étudiante : stage, durée, date, convention par l'établissement ; objet selon le contrat ; datation « au plus une fois »
- [ ] 5.4 Mise en page française : en-tête identique au CV, destinataire **avec la ville** (C7) et date à droite, formule d'appel avec le contact s'il est connu
- [ ] 5.5 Césure française ou alignement à gauche ❓ (C14)
- [ ] 5.6 Réduction par réécriture, plus aucune coupe au mot près (W29)
- ⛔ **Critère** : la lettre cite au moins un projet présent sur le CV ; aucune phrase tronquée ; même en-tête que le CV.

### Lot 7a — Ajouter une offre à la main
Branche `stage/lot-7a-saisie` · taille : M

- [ ] 7a.1 Nouvelle route (fichier séparé) : texte collé + URL facultative → extraction structurée par le modèle de relecture → offre `source = "manuelle"` → score
- [ ] 7a.2 Bouton « Ajouter une offre » sur la page Offres
- ⛔ **Critère** : une offre collée depuis la plateforme de l'université passe par tout le circuit (score, CV, lettre, suivi).

### Lot 6 — Recherche ciblée et compatibilité du stage (S20-S21)
Branche `stage/lot-6-recherche` · taille : L

- [ ] 6.1 Critères de scan complets (mots-clés par angle, ville + rayon, contrat, fraîcheur) ; paramètres de l'API France Travail **vérifiés dans sa documentation** avant d'être codés
- [ ] 6.2 Correction de `classifyContract` (C5), le champ contrat de la source d'abord
- [ ] 6.3 Compatibilité : durée (« 6 mois », « 4 à 6 mois », « 14 semaines »), niveau (Bac+5, M2, fin d'études), date de début, gratification, alternance déguisée
- [ ] 6.4 En mode stage : contrat = filtre strict, offres de plus de 45 jours masquées
- ⛔ **Critère** du README-STAGE (lot 6).

### Lot 7b — Candidatures spontanées
- API Recherche d'entreprises (codes NAF du README-STAGE) appelée **par l'appli seulement**, jamais par les tests ; liste « Entreprises cibles » ; prompt de lettre sans annonce ; génération sans `offreId`.

### Lot 8 — Suivi et relances (S23)
- Nouveaux statuts **avec conversion des anciens** (`en_cours`, `acceptee`) ; date de relance J+7/J+10 ; table d'historique ; table `contacts` ; champ `source` ; objectif hebdo ; export Excel enrichi **et import toujours compatible**.

### Lot 2b — Extraction des projets depuis un CV
- `prompts/extract-cv.md`, `extract-semantic.ts`, `lib/cv/validate.ts`, `merge.ts` : projets et certifications extraits et fusionnés.

---

## 5. Fichiers de l'amont qu'on devra quand même toucher

Pour garder les fusions avec l'amont simples, ces modifications resteront courtes et localisées :
`lib/db/schema.sql`, `lib/db/index.ts` (1 ligne), `lib/db/queries.ts`, `lib/cv/types.ts`, `lib/cv/merge.ts`,
`lib/ai/generate-cv.ts`, `lib/ai/generate-lm.ts`, `lib/ai/validate.ts`, `lib/ai/cv-shape.ts`, `lib/ai/profile-facts.ts`,
`lib/pdf/render.ts`, `lib/pdf/cv-template.tsx`, `lib/docx/render.ts`, `lib/text/typography.ts`, `lib/contracts.ts`,
`lib/scoring/local.ts`, `lib/db/candidatures.ts`, `lib/excel/io.ts`, `app/api/generate/*`, `app/(app)/profile/profile-editor.tsx`,
`app/(onboarding)/onboarding/preferences/form.tsx`, `THIRD_PARTY_NOTICES.txt`.

---

## 6. Journal

| Date | Lot | Fait | Résultat | Validé par toi |
|---|---|---|---|---|
| 08/12/2026 | — | Analyse complète du code et des documents, `npm ci`, typecheck, tests | Typecheck OK ; 637 tests OK, 1 test de performance instable ; 15 constats en plus de l'audit | ☑ (lot 0 lancé) |
| 08/12/2026 | 0 | Branche `stage/lot-0-reference`, remote `upstream`, fixture fictive, 59 tests de caractérisation, rendu de référence, 1 ligne dans `vitest.config.mts` | Typecheck OK ; **697 tests OK**, 6 ignorés ; 3 constats en plus (C16-C18) ; rien de commité | ☐ |
| 08/12/2026 | 0 | Méthodologie de fin d'étape ajoutée au CLAUDE.md global ; passe appliquée au lot 0 (0.9) | Score local ≈ 35 % plus rapide ; 4 fonctions mortes retirées ; **734 tests OK** (96 du fork) ; build OK ; C19, C20 notés ; rien de commité | ☑ |
| 08/12/2026 | 0 | CLAUDE.md du projet mis à jour par toi ; code mort C20 retiré (0.10) | Plus aucun symbole inutilisé ; **736 tests OK** (99 du fork) + `geo` instable ; build OK ; C21, C22 proposés ; rien de commité | ☑ |
| 08/12/2026 | 0 | C21 et C22 corrigés (0.11) | « Ouvrir le dossier » ouvre le dossier de l'offre ; plus de plantage possible ; **748 tests OK** (110 du fork) ; build OK | ☑ |
| 08/12/2026 | 0 | Commit `e6aaef7` sur `stage/lot-0-reference` (31 fichiers), à ta demande | Typecheck et 748 tests verts juste avant ; rien de poussé | ☑ |
| 08/12/2026 | 0 | Commit `e6aaef7` **retiré** à ta demande (travail gardé) ; informations personnelles exclues du dépôt (D13) ; captures remplacées par les rendus fictifs ; nouveau `README.md` (D14), qui garde le lien de l'application Mac exigé par `tests/installer-mac-config.test.ts` ; date d'un test changée (« 1er octobre 2026 ») pour ne plus coïncider avec la tienne | Typecheck OK ; **747 tests OK** + `geo` instable (vert 3 fois sur 3 seul, D8) ; aucune trace personnelle dans les fichiers à commiter ; rien de poussé ni recommité | ☑ |
| 08/12/2026 | 0 | Test `geo` de vitesse rendu fiable (D15), après mesures | Typecheck OK ; **748 tests verts, 5 suites complètes de suite** ; commité dans `5d9c758` | ☑ |
| 08/12/2026 | 0 | 0.8 : scan lu dans ta base locale en lecture seule ; ton CV comparé au profil extrait (copies temporaires supprimées ensuite) | 20 stages, 4 près de ta ville ; **C23 bloquant** (descriptions fausses) ; C24 à C27 notés ; 0.7 bloquée | ☑ |
| 08/12/2026 | 0 | C23 corrigé (0.12), après examen de vraies pages ; sonde d'un appel interne refusée et abandonnée | Chaque offre garde son propre extrait ; **755 tests verts** ; C24 (cause confirmée), C28 à C30 proposés | ☑ |
| 08/12/2026 | 0 | C24 corrigé (0.13) : pagination `range` et dates de publication | 37 offres au lieu de 20 sur la même recherche, 35 datées ; **767 tests verts** ; rien de commité | ☐ |
