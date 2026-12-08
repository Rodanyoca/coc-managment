# Note de prise en main — Système de gestion du Comité Olympique Congolais (COC)

- **Date :** 29 novembre 2026
- **Mode d’intervention :** Analyse statique et documentation uniquement (aucune modification applicative, aucun build, aucun serveur, aucune suite de tests, aucun appel Google Sheets/Drive, aucun commit/push/déploiement).
- **Auteur :** Prise en main initiale SNDS / COC (Antigravity).

---

## 1. Identité technique du dépôt

| Propriété | Constat vérifié |
| --- | --- |
| **Chemin réel vérifié** | `C:\Projets\SNDS-RDC\data\multisport\coc-managment` |
| **Branche active** | `design/coc-febaco-visual-20261019` |
| **SHA HEAD** | `710528f9bb2914110ccef68addc26c797f52d292` (aligné avec `origin/main` et `origin/HEAD`) |
| **Autres branches locales** | `main` (`748f6fe`, en retard de 16 commits sur `origin/main`) ; `design/harmonisation-febaco` (`4dd9731`) |
| **Worktrees / Stash** | Un seul worktree actif ; `git stash list` vide |
| **Stack technique** | Next.js `^16.3.4` (App Router, `proxy.ts`), React `19.2.4`, TypeScript `5.7.3`, Tailwind CSS `^4.2.0`, Radix UI / shadcn, `googleapis ^174.0.1`, Playwright `^1.62.1` |
| **Stockage V1** | Google Sheets (10 classeurs dédiés : `00_REFERENTIELS` à `10_SITE_WEB_CONTENUS`) + Google Drive (dossiers privés médias/documents) |
| **AGENTS.md applicable** | Un seul fichier `AGENTS.md` à la racine du dépôt COC (contient uniquement le bloc Next.js auto-généré ; aucun `AGENTS.md` dans `C:\Projets\SNDS-RDC`, `data/` ou `data/multisport/`). |

### Base étudiée et modifications locales en cours

La base étudiée correspond à l’état réel du répertoire de travail (HEAD `710528f` + modifications locales non commitées). **Aucune modification locale n’a été réinitialisée, modifiée ou écrasée.**

- **Travail en cours d’un autre agent / session (29/11/2026, ~13h15–15h24) — lot d’harmonisation de la connexion :**
  - Suivis modifiés : `app/api/auth/login/route.ts`, `app/login/login.module.css`, `app/login/page.tsx`, `lib/auth/login-error.ts`, `tests/e2e/login.spec.ts`, `tests/unit/login-config.test.ts`, `tests/unit/login-navigation.test.ts`.
  - Non suivis liés au lot : `lib/auth/login-form.ts`, `playwright.login.config.ts`, `tests/helpers/coc-login.cjs`, `tests/unit/login-messages.test.ts`, `docs/interfaces/connexion-harmonisation-2026-11-29.md`, `docs/interfaces/connexion-preuves-2026-11-29/`.
- **Artefacts et preuves locales antérieurs non suivis ou modifiés (préservés intacts) :**
  - Suivis générés : `next-env.d.ts`, `tsconfig.tsbuildinfo`.
  - Non suivis : `.next-ui-verify/`, `docs/implementation/audit-livraison-f1-a1-2026-10-23/selected-source.zip`, `docs/implementation/communiques-sans-image-2026-10-28/preview-server.log`, `docs/implementation/publication-saas-2026-10-28/post-publication.json`, `docs/implementation/publication-saas-2026-10-28/runtime-errors.jsonl`, `docs/implementation/publication-site-web-2026-10-25/`.

### Variables d’environnement (noms uniquement, aucune valeur divulguée)

Comparaison entre `.env.example` et la présence des noms dans `.env.local` :

- **Présentes et non vides dans `.env.local` (26 variables) :** `AUTH_SECRET`, `AUTH_TELEMETRY_HMAC_KEY`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEETS_USERS_SPREADSHEET_ID`, `GOOGLE_SHEETS_REFERENTIEL_SPREADSHEET_ID`, `GOOGLE_SHEETS_STRUCTURE_TERRITORIALE_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTEURS_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTEURS_AFFILIATIONS_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTIVITES_SPREADSHEET_ID`, `GOOGLE_SHEETS_DOCUMENTS_SPREADSHEET_ID`, `GOOGLE_SHEETS_COMPETITIONS_SPREADSHEET_ID`, `GOOGLE_SHEETS_EQUIPES_NATIONALES_SPREADSHEET_ID`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`, `GOOGLE_DRIVE_ACTEURS_AVATARS_FOLDER_ID`, `GOOGLE_DRIVE_ACTEURS_PASSEPORTS_FOLDER_ID`, `GOOGLE_DRIVE_DOCUMENTS_FOLDER_ID`, `GOOGLE_DRIVE_FEDERATION_LOGOS_FOLDER_ID`, `GOOGLE_DRIVE_SITE_WEB_SLIDERS_FOLDER_ID`, `GOOGLE_SHEETS_TIMEOUT_MS`, `GOOGLE_SHEETS_CACHE_TTL_MS`, `GOOGLE_API_TIMEOUT_MS`, `GOOGLE_API_RETRY_ATTEMPTS`.
- **Absentes de `.env.local` (déclarées dans `.env.example`) :** `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` (obligatoire côté serveur dans `lib/site-web/media.ts` pour l’envoi de PDF publics Site Web), `GOOGLE_DRIVE_SITE_WEB_IMAGES_FOLDER_ID` (facultative), `SITE_WEB_MEDIA_BASE_URL` (facultative, défaut `https://database.coc-rdc.net`). *Limite : les variables configurées en production sur Vercel n’ont pas été inspectées.*

---

## 2. Compréhension du système

### Finalité et profil multisport

`coc-managment` est la V1 du système de gestion interne (SaaS) du **Comité Olympique Congolais (COC)**, inscrite dans le **SNDS (Standard National de Données Sportives)**. Elle centralise les données institutionnelles et sportives multisports (fédérations, structures territoriales, acteurs, équipes nationales, compétitions, activités, documents, administration des contenus du site public et gestion des accès), tout en maintenant l’indépendance de la base COC (pas de synchronisation automatique inter-organisations).

Spécificités multisports vérifiées dans le modèle et le code :

- **Fédérations et multi-disciplines :** les fédérations sont des entités sportives structurées avec reconnaissance ministérielle, affiliation COC, rattachements continental/international, logos et hiérarchie territoriale propre.
- **Séparation temporelle stricte (ADR 0003 & `lib/competitions/v1-model.ts`) :**
  - `EQUIPES_NATIONALES` (unité permanente rattachée à une fédération, un sport et une saison) ≠ `CAMPAGNES_EQUIPES_NATIONALES` (mobilisation datée) ≠ `ENGAGEMENTS_CAMPAGNES_PROGRAMMES` (engagement d’une campagne dans un programme d’édition de compétition).
  - `SELECTIONS_ATHLETES` (décision de sélection) ≠ `PARTICIPATIONS_ACTEURS_COMPETITION` (présence effective : `INSCRIT`, `PARTICIPANT`, `ABSENT`, `FORFAIT`, `REMPLACE`).
  - `UNITES_PARTICIPANTES` (`INDIVIDUEL` ou `EQUIPE`) + `MEMBRES_UNITES_PARTICIPANTES` modélisent l’unité réellement alignée ; `RESULTATS` est rattaché à `(id_programme_competition, id_engagement_campagne, id_unite_participante)` et versionné (`numero_version`, `id_resultat_precedent`, `est_version_courante`, `motif_correction`) sans duplication dans le classeur Équipes nationales.
  - **Aucun moteur de ranking automatique** (`components/dashboard/competition-results.tsx` rappelle explicitement « Aucun classement n’est calculé »).
- **Licences fédérales non imposées au COC :** aucune logique, route ou table de licence n’existe dans le code COC (`git grep -i licenc` sur `app/`, `components/`, `lib/` retourne 0 résultat). Les affiliations dans `03_ACTEURS_AFFILIATIONS` concernent les officiels (`OFFICIELS_AFFILIATIONS`).

### Utilisateurs, droits et principaux parcours

- **Distinction fondamentale (`CONTEXT.md`) :** un *Utilisateur* (`09_USERS`) est un compte applicatif distinct d’un *Acteur* sportif (`02_ACTEURS`).
- **Modèle d’habilitation (`lib/auth/authorization.ts`, `lib/auth/route-policy.ts`, `proxy.ts`) :**
  - Types : `ADMIN` (lecture/écriture sur ses blocs) ou `VIEWER` (lecture seule stricte, même si le marqueur `est_super_admin` est incohérent).
  - Super-administrateur (`est_super_admin = true` et `type_user != VIEWER`) : accès complet aux trois blocs métier + administration réservée (`/dashboard/utilisateurs`, `/dashboard/parametres`).
  - Blocs explicites, datés (date civile `Africa/Kinshasa`, bornes inclusives) et révocables dans `USER_AUTORISATIONS` : `AUT-SPT` (fédérations, acteurs, compétitions, équipes nationales), `AUT-ADM` (activités, documents), `AUT-COM` (site web). Refus fermé (fail-closed) en cas d’absence d’attribution ou de panne source.
- **Principaux parcours :**
  1. Connexion (`/login` → `POST /api/auth/login`) → activation obligatoire si accès temporaire (`/activation`) → tableau de bord (`/dashboard`) ou espace autorisé.
  2. Administration des accès et paramètres (`/dashboard/utilisateurs`, `/dashboard/parametres` pour les saisons) par super-administrateur.
  3. Pilotage sportif (`AUT-SPT`) : fédérations et structures territoriales → acteurs (6 catégories) → équipes nationales et campagnes/sélections/staff → compétitions, programmes, engagements, participations effectives, unités, résultats versionnés et médailles.
  4. Administration métier (`AUT-ADM`) : activités (entités, participants) et documents privés (PDF ≤ 25 Mo, prévisualisation/téléchargement contrôlés).
  5. Communication (`AUT-COM`) : administration unifiée du classeur `10_SITE_WEB_CONTENUS` (8 rubriques actives + 4 rubriques « À configurer » en attente).

---

## 3. Carte des blocs

> **Convention de statut appliquée strictement :**
> - `publié` uniquement lorsqu’une preuve de déploiement Vercel `READY` existe dans la documentation (dernier `READY` explicitement prouvé dans le dépôt : `60ca688` du 28/10/2026, `dpl_Cp6vuzHF5e6YJ9Pqx9pJUaasXDgN` ; les commits ultérieurs sur `origin/main` jusqu’à `710528f` — pagination acteurs, CPU compétitions, navigation indisponible, CPU activités/documents — n’ont pas de preuve `READY` locale vérifiée).
> - Aucun bloc n’est qualifié `éprouvé en usage réel` : les rapports de publication mentionnent systématiquement l’absence de recette authentifiée sur comptes de production et l’absence de télémétrie d’usage réel.

| Bloc / Périmètre | Routes & Pages principales | Services / API & Sources | Règles métier & Droits | Tests existants & Docs associées | Statut connu & Qualification | Dépendances & Inconnues |
| --- | --- | --- | --- | --- | --- | --- |
| **Tableau de bord (KPI)** | `/dashboard`, `POST /api/dashboard/refresh` | `lib/{federations,acteurs,activites,competitions,equipes-nationales,documents}/dashboard.ts`, `lib/dashboard/fresh-load.ts` | `ANY_BUSINESS` en lecture ; refresh `POST` exige `WRITE` (`route-policy.ts:33`, bouton masqué aux `VIEWER`). Dégradation par section (`Promise.allSettled`). | `tests/cpu/dashboard.test.mjs`, `tests/unit/dashboard-*.test.ts` ; `audit-dashboard-2026-10-23.md` | **Publié** (vague F1/A1 + 9e KPI Médailles dans `cd9f29f`/`60ca688`) | Dépend de tous les classeurs autorisés ; 6 appels d’auth frais possibles entre proxy/layout/page (non mesuré en prod). |
| **Fédérations & Structures territoriales** | `/dashboard/federations`, `/[id]`, `/[id]/parametres` | `/api/federations/**`, `lib/federations/**` ; `00_REFERENTIELS` (`ENTITES`, `FEDERATIONS`, `SPORTS`…), `01_STRUCTURE_TERRITORIALE` (`HIERARCHIE`, `LIGUES`, `ENTENTES`, `CERCLES`, `CLUBS`, `EQUIPES`, `PERSONNES_CONTACT_ENTITES`), Drive logos | `AUT-SPT` (`READ` / `WRITE`, `/parametres` exige `WRITE`). Un seul contact principal actif par entité ; athlètes exclus des contacts. | `tests/unit/federation*.test.ts`, `territorial-dashboard-circles.test.ts`, `entity-contacts.test.ts` ; `docs/interfaces/federations.md`, `creation-federation.md` | **Publié** (socle antérieur à `60ca688`, évolutions récentes à confirmer) | Échec préexistant dans la suite générale sur un test de tableau fédérations (`comparison.json`). |
| **Acteurs (6 familles) & Affiliations** | `/dashboard/acteurs`, `/athletes`, `/entraineurs`, `/arbitres`, `/officiels`, `/medecins`, `/autres` (+ `[id]`, `/autres/nouveau`, `/autres/[id]/modifier`) | `/api/{athletes,coachs,arbitres,officiels,medecins,autres}`, `/api/officiels/affiliations`, `/api/athletes/[id]/sport-history`, `/api/upload-media` ; `02_ACTEURS`, `03_ACTEURS_AFFILIATIONS`, Drive avatars/passeports | `AUT-SPT` (`READ`/`WRITE`). Pagination harmonisée (`e6dbe71`). Affiliations historisées pour les officiels (`OFFICIELS_AFFILIATIONS`). | `tests/unit/actor*.test.ts`, `athlete*.test.ts`, `official*.test.ts`, `other-actors.test.ts` ; `docs/interfaces/acteurs.md`, `harmonisation-*-2026-10-19.md` | **Publié** pour le socle ; **développé** (statut prod non prouvé) pour la pagination `e6dbe71` | **Écart vérifié** : colonnes `id_international` / `date_expiration_passeport` désalignées sur la fiche Athlète ; historique sportif chargé au montage avant consultation d’onglet. |
| **Licences** | *Aucune* | *Aucune* | *Non applicable au profil multisport COC.* | Aucun code ni test (`git grep -i licenc` = 0). | **Non applicable / absent** | Contradiction dans `C:\Projets\SNDS-RDC\docs\rapport-etude-snds.md` qui mentionnait à tort un bloc licences pour COC. |
| **Équipes nationales** | `/dashboard/equipes-nationales`, `/nouveau`, `/[id]` | `/api/equipes-nationales/**`, `lib/equipes-nationales/**` ; `08_EQUIPES_NATIONALES` (`EQUIPES_NATIONALES`, `CAMPAGNES_EQUIPES_NATIONALES`, `SELECTIONS_ATHLETES`, `AFFECTATIONS_STAFF`) + `00_REFERENTIELS` (`SAISONS`) | `AUT-SPT`. Équipe permanente ≠ campagne ≠ sélection ≠ participation. Présélection de la saison courante (`Africa/Kinshasa`). | `tests/unit/national-team-*.test.ts` ; `cahier-des-charges-bloc-equipes-nationales.md`, `parametres-saisons-2026-10-23.md` | **Publié** (socle + présélection saison dans `21822f5`/`60ca688`) | La fiche détail appelle 5 chargeurs en `fresh: true` au rendu serveur ; complétude des référentiels réels à confirmer en recette connectée. |
| **Compétitions, Participations, Résultats & Médailles** | `/dashboard/competitions`, `/nouveau`, `/[id]` | `/api/competitions/**`, `lib/competitions/**` ; `07_COMPETITIONS` (`COMPETITIONS`, `PROGRAMMES_COMPETITION`, `ENGAGEMENTS_CAMPAGNES_PROGRAMMES`, `PARTICIPATIONS_ACTEURS_COMPETITION`, `UNITES_PARTICIPANTES`, `MEMBRES_UNITES_PARTICIPANTES`, `RESULTATS`, `MEDAILLES`) | `AUT-SPT`. Résultats versionnés rattachés au programme + engagement + unité. Pas de segments/performances individuelles ni de moteur de ranking dans le code actuel. | `tests/unit/competition*.test.ts`, `tests/integration/competitions-reception.test.ts`, `tests/cpu/competitions.test.mjs`, `tests/e2e/competitions-reception.spec.ts` ; `adr/0003`, `competitions-adaptation-finale.md`, `audit-cpu-competitions-2026-10-30.md` | **Publié** (modèle V1) ; lot CPU `CP1/CP2/CP3` (`01733bd`) **vérifié** localement, présent sur `origin/main` (preuve `READY` absente) | Orientation SNDS d’un référentiel commun Résultats au-delà de `RESULTATS` V1 : **non implémentée** (uniquement noyau V1 versionné sans duplication). 3+ tests anciens en échec dans la suite générale (`comparison.json`). |
| **Activités** | `/dashboard/activites`, `/[id]` | `/api/activites/**`, `lib/activites/**` ; `05_ACTIVITES` (`ACTIVITES`, `ACTIVITES_ENTITES`, `ACTIVITES_PARTICIPANTS`, `ACTIVITES_QUALIFICATIONS`) | `AUT-ADM`. Distinction organisateur / entités participantes / participants individuels. | `tests/unit/activities-entities-participants.test.ts`, `tests/cpu/activities-documents.test.mjs` ; `audit-cpu-activites-documents-2026-10-30.md` | **Publié** (socle + A1 dashboard) ; lot CPU `e8bae68` **vérifié** localement, présent sur `origin/main` (preuve `READY` absente) | La fiche Activité charge encore les 6 familles d’acteurs pour la résolution de labels. `ACTIVITES_QUALIFICATIONS` présent dans le classeur, usage UI non vérifié. |
| **Documents (internes privés)** | `/dashboard/documents`, `/nouveau`, `/[id]` | `/api/documents/**` (`preview`, `download`, `file`), `lib/documents/**` ; `06_DOCUMENTS`, Drive privé (`GOOGLE_DRIVE_DOCUMENTS_FOLDER_ID`) | `AUT-ADM`. PDF ≤ 25 Mo, réponses `private, no-store`, aperçu différé sur clic (`e8bae68`), remplacement supprime l’ancien fichier (pas d’historique de versions). | `tests/unit/document*.test.ts`, `tests/cpu/{documents,private-documents,document-drive-size,activities-documents}.test.mjs` ; `audit-cpu-activites-documents-2026-10-30.md` | **Publié** (socle + D1) ; aperçu PDF différé `e8bae68` **vérifié** localement, présent sur `origin/main` (preuve `READY` absente) | Pas de suppression de fiche documentaire ni d’archivage multi-versions. |
| **Communication / Site Web** | `/dashboard/site-web`, `/sliders`, `/[resource]` | `/api/site-web/**` (`[resource]`, `sliders`, `uploads`, `media/[resource]/[id]/[field]`), `lib/site-web/**` ; `10_SITE_WEB_CONTENUS` (ID statique dans `lib/site-web/config.ts`) + Drive dédié | `AUT-COM` (`READ`/`WRITE`), sauf `GET/HEAD /api/site-web/media/...` public contrôlé. **8 rubriques implémentées** (Sliders, Événements, Communiqués sans image, Actualités, Athlètes publics, Galeries/photos, Documents publics, Catégories). **4 rubriques « Le Comité »** (`historique`, `gouvernance`, `jeux`, `entites`) marquées « À configurer » en accueil mais renvoyant `notFound()` (`404`) dans `content-page.tsx:8`. | `tests/site-web/*.test.mjs`, `tests/unit/site-web-administration.test.ts` ; `cahier-des-charges-section-site-web.md`, `administration-site-web.md`, `publication-saas-2026-10-28.md` | **Publié** (`60ca688`, `READY` le 28/10/2026) pour les 8 rubriques ; 4 rubriques « Le Comité » : **préparé** en navigation (liens menant à 404) | `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` absent de `.env.local` (état Vercel à confirmer) ; colonne physique `image_url` de `COMMUNIQUES_SITE` non supprimée ; inspection formules du classeur Site Web précédemment bloquée en 404. |
| **Utilisateurs, Auth, Permissions & Audit** | `/login`, `/activation`, `/mon-compte`, `/dashboard/utilisateurs/**`, `/service-indisponible` | `/api/auth/**`, `/api/users/**`, `proxy.ts`, `lib/auth/**`, `lib/users/**`, `lib/audit/**`, `lib/navigation/snapshot.ts` ; `09_USERS` (`USERS`, `USER_AUTORISATIONS`, `AUTH_TENTATIVES`, `JOURNAL_OPERATIONS`) | `scrypt`, cookies HMAC, `session_version`, 10 échecs / 30 min + délai progressif, lectures sécurité fraîches (F1), `SUPER_ADMIN` pour `/utilisateurs`, cookie d’affichage `coc_navigation` sur `/service-indisponible` (`3c21ca9`). | `tests/unit/{authorization*,session*,password,login*,navigation-snapshot,users*}.test.ts`, `tests/integration/{account-workflows,audit,user-administration}.test.ts`, `tests/cpu/{freshness-invalidation,navigation-access,unavailable-navigation}.test.mjs`, `tests/e2e/{login,users-admin}.spec.ts` | **Publié** (LOT 2, S1/F1, Utilisateurs) ; navigation indisponible `3c21ca9` **vérifié** sur `origin/main` (preuve `READY` absente) ; harmonisation login 29/11 : **vérifié localement (non commité, non publié)** | Pas de garantie de révocation/verrou distribuée multi-instances hors relecture fraîche ; purge périodique de `AUTH_TENTATIVES` (`npm run auth:purge-attempts`) à confirmer en exploitation. |
| **Paramètres système & Référentiels** | `/dashboard/parametres` (Saisons) | `/api/parametres/saisons`, `lib/settings/**` ; `00_REFERENTIELS` (`SAISONS`) | `SUPER_ADMIN` uniquement. Dates inclusives, saison courante unique `ACTIF` en `Africa/Kinshasa`. Pas d’écran général de gestion des autres onglets de `00_REFERENTIELS` (routes `/dashboard/referentiels` réservées dans `route-policy.ts` mais sans page). | `tests/settings/seasons.test.mjs` ; `parametres-saisons-2026-10-23.md` | **Publié** (`21822f5`/`60ca688`) pour Saisons ; autres référentiels : **absent** en interface dédiée | Doublon historique documenté sur deux colonnes `observations` dans `TYPES_STRUCTURE` (`google-sheets-workbooks.md:138`). |

---

## 4. Documentation utile

### Registre court des documents de référence

| Document | Objet | Date | Fiabilité / Limites |
| --- | --- | --- | --- |
| `CONTEXT.md` | Vocabulaire métier partagé COC (accès, états de compte, compétitions, équipes nationales) | 2026-09-23 | Référence terminologique solide ; mentionne encore « segments et performances individuelles » (ligne 95) alors que le modèle V1 final ne les implémente pas. |
| `docs/contexte-projet.md` | Hiérarchie normative (`lois > SNDS > CDC COC > annexes > code`), frontières V1 Google Sheets/Drive | 2026-09-23 | À jour sur les principes ; liste des domaines antérieure à Site Web et Paramètres Saisons. |
| `docs/adr/0001` à `0003` | Décisions d’architecture (auth locale Sheets, autorisations explicites/version de session, modèle V1 compétitions/campagnes) | 2026-09-23 | Normatifs et conformes au code actuel (F1 a renforcé la fraîcheur d’ADR 0002). |
| `docs/mappings/google-sheets-workbooks.md` & `google-sheets-schema-snapshot.json` | Inventaire physique des 10 classeurs et en-têtes | 2026-09-24 (MAJ 2026-10-23) | Très utile, mais contient une **contradiction interne** (`AUT-COM` annoncé sans source en ligne 9 alors que `10_SITE_WEB_CONTENUS` est documenté lignes 143–158). Snapshot des 9 premiers classeurs daté du 24/09/2026. |
| `docs/interfaces/administration-site-web.md` & `docs/cahier-des-charges-section-site-web.md` | Contrat complet, sécurité médias, insertion atomique et retrait d’image des communiqués | 2026-10-28 / 2026-11-09 | À jour et précis sur le comportement actuel du bloc Site Web. |
| `docs/implementation/competitions-adaptation-finale.md` | Modèle réellement appliqué après T08–T14 (unités participantes, saisons sur équipes nationales, adversaire léger) | 2026-09-03 | Indispensable : **rend caduques** les descriptions antérieures de `t08`, `t09`, `t10` sur certains champs/tables. |
| `docs/implementation/audit-cpu-cloture-2026-10-22.md`, `audit-publication-f1-a1-2026-10-23.md`, `publication-saas-2026-10-28.md` | Preuves de publication `READY` (D1/C1/S1, F1/A1, Site Web, Communiqués) et décisions C2 différé | 2026-10-22 à 2026-10-28 | Rigoureux ; rappellent l’absence de métriques CPU Vercel et de recette authentifiée prod. |
| `docs/implementation/audit-cpu-competitions-2026-10-30.md`, `audit-cpu-activites-documents-2026-10-30.md`, `service-indisponible-navigation-2026-10-30.md` | Travaux CPU récents (CP1–CP3, Activités/Documents, navigation pendant panne) | 2026-10-30 (MAJ 2026-11-09) | Décrivent les lots fusionnés dans `710528f` ; mesures locales synthétiques uniquement (pas de gain Vercel revendiqué). |
| `docs/interfaces/connexion-harmonisation-2026-11-29.md` | Rapport du lot login non commité réalisé le 29/11/2026 + captures locales | 2026-11-29 | Décrit fidèlement les modifications locales en cours ; ne couvre pas de recette authentifiée réelle ni la rédaction juridique. |
| `docs/lot-2-matrice-routes-t05.md` | Matrice serveur historique des routes LOT 2 | 2026-09-23 | **Historique / partiellement obsolète** : diverge de `lib/auth/route-policy.ts` sur plusieurs routes et droits (voir contradictions ci-dessous). |
| `docs/sommaire-mode-emploi-processus-metier.md` | Sommaire préparatoire du manuel utilisateur | 2026-10-20 | Revue statique antérieure au Site Web unifié et aux paramètres saisons ; avertit correctement de ne pas promettre ce qui n’est pas vérifié. |
| `C:\Projets\SNDS-RDC\docs\rapport-etude-snds.md` (+ complément) | Étude transversale workspace (FEBACO / FEVOCO / COC) | 2026-11-22 | **Erreur factuelle sur COC** : attribue à tort un bloc « Licences » à COC. |

### Contradictions majeures vérifiées

1. **Matrice de routes `docs/lot-2-matrice-routes-t05.md` vs `lib/auth/route-policy.ts` :**
   - La doc classe `POST /api/dashboard/refresh` en `READ` ; le code (`lib/auth/route-policy.ts:33`) exige `WRITE` (durcissement S1 : un `VIEWER` ne peut plus purger le cache Sheets global, et le bouton `DashboardRefreshButton` lui est masqué).
   - La doc mentionne `POST /api/auth/login` comme « indisponible jusqu’à T06 » et omet `/dashboard/site-web/**`, `/dashboard/utilisateurs/**`, `/dashboard/parametres/**`, `/api/autres/**`.
2. **Workspace `docs/rapport-etude-snds.md` vs code COC sur les Licences :** le rapport transversal place « Licences » dans COC, alors qu’aucune route, table ni référence `licenc*` n’existe dans `coc-managment`.
3. **Documentation historique Compétitions (`CONTEXT.md:95`, `t09`, `t10`) vs code actuel (`lib/competitions/v1-model.ts`, `competitions-adaptation-finale.md`) :** les segments et performances individuelles détaillées ne sont pas implémentés dans la V1 finale ; le modèle appliqué repose sur `UNITES_PARTICIPANTES` + `RESULTATS` versionnés + `MEDAILLES`.
4. **Contradiction interne dans `docs/mappings/google-sheets-workbooks.md` :** la ligne 9 indique qu’aucune source Google Sheets n’est configurée pour `AUT-COM`, tandis que les lignes 143–158 documentent le classeur actif `10_SITE_WEB_CONTENUS`.

---

## 5. Points de vigilance (classés par impact et solidité des preuves)

### 1. Désalignement de noms de colonnes sur la fiche Athlète (`id_international` et `date_expiration_passeport`) — Impact élevé, preuve code + snapshot schéma
- **Fichiers / documents :** `app/dashboard/acteurs/athletes/[id]/page.tsx` (lignes 34, 53), `app/dashboard/acteurs/athletes/[id]/athlete-detail-client.tsx` (lignes 60, 71, 101, 112), `app/api/athletes/route.ts` (lignes 66–73, 124–136), `lib/google/sheets.ts` (ligne 462), `docs/mappings/google-sheets-schema-snapshot.json` (lignes 523, 534).
- **Comportement concerné :** Lecture et mise à jour des champs « ID international » et « Date d’expiration du passeport » d’un athlète.
- **Preuve :** Le snapshot de schéma de `ATHLETES` liste `id_international` et `date_expiration_passeport`. Or la page détail lit `row.id_federation_internationale` et `row["date_expiration passeport"]` (avec un espace), le formulaire envoie ces mêmes clés legacy, `PUT /api/athletes` ne les normalise pas vers les noms physiques, et `updateSheetCells` ignore silencieusement toute colonne absente des en-têtes (`if (idx === -1) continue`). De même, `POST /api/athletes` n’alimente pas `id_international` ni `date_expiration_passeport`.
- **Conséquence :** Affichage potentiellement vide et perte silencieuse des saisies/modifications de ces deux champs sur les fiches athlètes (sans message d’erreur à l’utilisateur).
- **Proposition éventuelle :** Après vérification en lecture seule des en-têtes réels actuels de l’onglet `ATHLETES`, supporter explicitement les noms physiques `id_international` et `date_expiration_passeport` (avec compatibilité en lecture si nécessaire) et couvrir par un test unitaire dédié.
- **Limite de vérification :** Vérifié sur `google-sheets-schema-snapshot.json` (24/09/2026) et `google-sheets-workbooks.md`, sans lecture live du classeur `02_ACTEURS` pendant cette prise en main.

### 2. Chargement anticipé de l’historique sportif au montage de la fiche Athlète (+ dernier avertissement ESLint) — Impact moyen-élevé, preuve directe dans le code
- **Fichiers / documents :** `app/dashboard/acteurs/athletes/[id]/athlete-detail-client.tsx` (lignes 97, 237–240), `components/dashboard/actor-record-layout.tsx` (lignes 53–58), `components/dashboard/athlete-sport-history.tsx` (lignes 16–29), `app/api/athletes/[id]/sport-history/route.ts`, `lib/athletes/sport-history-data.ts` (lignes 10–26), `docs/implementation/audit-cpu-activites-documents-2026-10-30/comparison.json` (ligne 63).
- **Comportement concerné :** Ouverture d’une fiche détaillée d’athlète (`/dashboard/acteurs/athletes/[id]`).
- **Preuve :** `ActorRecordLayout` ouvre par défaut l’onglet `general` et place `Équipes nationales` et `Sélections` dans des onglets secondaires. Contrairement à `ActorActivities` et `ActorNationalTeams` (qui chargent dans leur propre composant monté à l’ouverture de l’onglet), `AthleteDetailClient` appelle `useAthleteSportHistory(athlete.id)` inconditionnellement au montage. Cela déclenche aussitôt `GET /api/athletes/[id]/sport-history`, qui exécute des lectures sécurité fraîches (proxy + `canAccess`) puis lit **11 onglets sur 3 classeurs** (`07_COMPETITIONS`, `08_EQUIPES_NATIONALES`, `00_REFERENTIELS`) et projette toutes les lignes via `mapV1Row` avant de filtrer sur `athleteId`. De plus, `athlete-sport-history.tsx:27` produit le seul avertissement ESLint restant du dépôt (`react-hooks/set-state-in-effect`).
- **Conséquence :** Requêtes réseau, lectures Sheets à froid, contrôles d’accès répétés et projections globales exécutés même lorsque l’utilisateur consulte uniquement l’identité ou le passeport de l’athlète.
- **Proposition éventuelle :** Retenu comme **première intervention ciblée** (section 7 ci-dessous).
- **Limite de vérification :** Constat statique vérifié dans le code ; aucun impact CPU Vercel ou temps réseau réel mesuré.

### 3. Travaux locaux non commités (login) et écart entre `origin/main` (`710528f`) et la dernière production `READY` prouvée (`60ca688`) — Impact élevé (gouvernance / exploitation), preuve Git + rapports
- **Fichiers / documents :** `git status`, `git log`, `docs/interfaces/connexion-harmonisation-2026-11-29.md`, `docs/implementation/publication-saas-2026-10-28/post-publication.json`, `docs/implementation/audit-cpu-activites-documents-2026-10-30.md`.
- **Comportement concerné :** Traçabilité des livraisons et sécurité de collaboration multi-agents.
- **Preuve :** (a) Un lot complet d’harmonisation login (9 fichiers modifiés + 6 fichiers/dossiers non suivis) est présent dans le working tree de `design/coc-febaco-visual-20261019`, non commité. (b) La branche locale `main` (`748f6fe`) accuse 16 commits de retard sur `origin/main` (`710528f`). (c) La dernière preuve locale de déploiement Vercel `READY` dans le dépôt concerne `60ca688` (28/10/2026) ; les commits ultérieurs sur `origin/main` (`e6dbe71`, `01733bd`, `3c21ca9`, `e8bae68`, `fd1f1c6`, `710528f`) ne disposent pas d’une preuve `READY` archivée ici, et aucune recette authentifiée prod n’est consignée.
- **Conséquence :** Risque d’écraser le travail login d’un autre agent ou de présumer à tort que des correctifs sur `origin/main` sont effectivement servis et validés en production.
- **Proposition éventuelle :** Clôturer ou arbitrer explicitement le lot login avant toute autre modification touchant l’authentification ; vérifier l’état réel du déploiement servi sur `database.coc-rdc.net` avant toute publication.
- **Limite de vérification :** Aucune interrogation de l’API Vercel ni du dépôt distant pendant cette prise en main.

### 4. Quatre rubriques Site Web « Le Comité » cliquables mais menant en 404 + variable PDF Site Web absente de `.env.local` — Impact moyen, preuve code + configuration locale
- **Fichiers / documents :** `app/dashboard/site-web/page.tsx` (lignes 20–25, 37), `components/site-web/content-page.tsx` (ligne 8), `lib/site-web/schema.ts` (ligne 12), `lib/site-web/media.ts` (lignes 18–23), `.env.example` (lignes 16–18), `.env.local` (noms de variables).
- **Comportement concerné :** Accueil administration Site Web (`/dashboard/site-web`) et téléversement de PDF publics.
- **Preuve :** Les quatre cartes « Historique », « Gouvernance », « Jeux » et « Entités » portent le libellé discret « À configurer » mais restent des liens `<Link href="/dashboard/site-web/{slug}">` actifs ; comme `isResource(name)` ne reconnaît que les 9 ressources actives de `CONTENT_SCHEMAS`, `ContentPage` appelle `notFound()` (page 404). Par ailleurs, `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` est exigée par `mediaFolder(true)` mais absente de `.env.local`.
- **Conséquence :** Expérience utilisateur cassée (404) pour les éditeurs `AUT-COM` qui cliquent sur ces 4 blocs ; en environnement local, tout envoi de PDF public échoue avec une erreur de configuration tant que la variable n’est pas renseignée.
- **Proposition éventuelle :** Rendre ces 4 cartes non cliquables ou afficher une page d’état « Rubrique à configurer » cohérente au lieu d’un 404 ; confirmer la présence de `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` sur Vercel.
- **Limite de vérification :** Présence de la variable en production Vercel non vérifiée.

### 5. Neuf tests unitaires en échec chronique dans la suite générale et coût structurel des purges/lectures fraîches — Impact moyen, preuve rapports + code
- **Fichiers / documents :** `docs/implementation/audit-cpu-activites-documents-2026-10-30/comparison.json` (lignes 9–38), `lib/google/sheets.ts` (lignes 112–125), `proxy.ts`, `app/dashboard/layout.tsx`, `app/dashboard/page.tsx`, `app/dashboard/competitions/[id]/page.tsx`, `app/dashboard/equipes-nationales/[id]/page.tsx`.
- **Comportement concerné :** Signal de non-régression automatisé et profil d’appels Google Sheets.
- **Preuve :** Les rapports récents confirment 9 échecs permanents (`319/328`) dans `tests/unit` + `tests/integration` (dont plusieurs tests d’inspection de source devenus obsolètes après les harmonisations visuelles ou l’abandon temporaire de C2 ; un d’entre eux, `login-navigation.test.ts`, a été ajusté dans le lot login non commité). Côté charge, `runSheetMutation` conserve la purge globale de tous les classeurs bruts (`C2 différé`), les pages détail Compétition et Équipe nationale forcent plusieurs lectures `bypassCache: true`/`fresh: true`, et chaque requête `/dashboard` cumule les vérifications d’accès fraîches dans `proxy.ts`, `layout.tsx` et `page.tsx`.
- **Conséquence :** Bruit permanent dans la suite générale (risque de masquer une vraie régression) et sensibilité aux quotas/latences Google Sheets sans qu’un profilage de production permette encore d’attribuer précisément le CPU actif.
- **Proposition éventuelle :** Réconcilier explicitement (au cas par cas, sans masquer de vraie régression) les tests d’inspection obsolètes dans un lot dédié ; ne pas toucher aux contrôles de sécurité frais F1 ni déployer C2 sans validation des dépendances du classeur Site Web.
- **Limite de vérification :** Aucune suite de tests exécutée ni mesure de production collectée durant cette prise en main.

---

## 6. Contrôle ciblé de la page de connexion (`login`)

Périmètre vérifié par lecture directe du code : `app/login/page.tsx`, `app/login/login.module.css`, `app/api/auth/login/route.ts`, `lib/auth/login-form.ts`, `lib/auth/login-error.ts`, `lib/auth/login-redirect.ts`, `app/confidentialite/page.tsx`, `app/conditions-utilisation/page.tsx`, `lib/api/client.ts`, `proxy.ts`, `public/images/*`, `git diff HEAD`, et `docs/interfaces/connexion-harmonisation-2026-11-29.md`.

> **Fait clé d’état :** l’harmonisation de la page de connexion a été **développée et vérifiée localement le 29/11/2026** par une session précédente, mais ses modifications sont **non commitées et non publiées** (absentes de `HEAD` `710528f` et d’`origin/main`).

| Critère attendu | État constaté | Preuve & Détails |
| --- | --- | --- |
| **Composition ordinateur** (visuel gauche, formulaire droite) | **Présent** (en local non commité + socle sur HEAD) | Grille `1.22fr / 0.78fr` (`.page`), photo `/images/login/delegation-rdc.jpeg` (fichier présent dans `public/images/login/`) à gauche, panneau bleu nuit `#071c32` (`.loginPanel`, formulaire `max-width: 460px`) à droite. |
| **À gauche : logo et sigle COC sans répétition du nom complet** | **Présent** (avec nuance mineure) | `app/login/page.tsx:91-105` : logo `/images/logo-coc.png` (fichier présent) + texte `<p>COC</p>`, sans répétition textuelle du nom complet. *Nuance documentée : le fichier image du logo officiel inclut graphiquement le nom.* |
| **À droite : « Comité Olympique Congolais » et « Espace institutionnel »** | **Présent** | `app/login/page.tsx:119-122` : `.panelEyebrow` = « Comité Olympique Congolais », `<h1 id="login-title">` = « Espace institutionnel ». |
| **Mention « Comité national olympique »** | **Présent** | `app/login/page.tsx:107` : `<p className={styles.eyebrow}>Comité national olympique</p>` dans le panneau gauche (masqué sur mobile `< 1024px` avec `.hero`). |
| **Champs e-mail et mot de passe** | **Présent** | `app/login/page.tsx:129-180` : labels liés (`htmlFor`), `autoComplete="username"` / `"current-password"`, `spellCheck={false}`, `autoCapitalize="none"`, mot de passe non trimmé côté client ni serveur. |
| **Afficher / masquer le mot de passe** | **Présent** | `app/login/page.tsx:167-177` : bouton `type="button"`, icônes `Eye`/`EyeOff`, `aria-controls="password"`, `aria-pressed={showPassword}`, `aria-label` dynamique, focus clavier visible (`outline: 3px`). |
| **États de chargement, erreur et redirection** | **Présent** (amélioré dans le diff local) | Phases distinctes `idle` / `request` (« Connexion en cours… ») / `redirect` (« Redirection en cours… »), verrou synchrone `submissionLocked`, zone `role="status"` hors `aria-busy`, erreurs par champ en français (`lib/auth/login-form.ts`), distinction 401/400/429 (avec `Retry-After`)/503/réseau, navigation complète `window.location.replace(normalizeLoginRedirect(...))`. |
| **Liens Politique de confidentialité & Conditions d’utilisation** | **Divergent / incomplet sur le fond** | Les liens `href="/confidentialite"` et `href="/conditions-utilisation"` existent (`prefetch={false}`), ne sont pas cassés (routes publiques hors matcher `proxy.ts`, lien retour `/login`, aucun contenu FEBACO copié), **mais les deux pages ne contiennent qu’un texte provisoire (« sera publié prochainement » / « seront publiées prochainement »)**. |
| **Signature DS Concept** | **Présent** | `app/login/page.tsx:203-206` : `Design by DS Concept` (`aria-label="Design par DS Concept"`). |
| **Adaptation mobile et accessibilité** | **Présent** (dans le diff local ; **divergent sur HEAD**) | Sur HEAD, `.page` restait `position: fixed; overflow: hidden` sans logo mobile. Dans le diff local : `.hero` masqué sous `1024px`, `.mobileBrand` (logo 64×64 + `COC`), `position: relative; min-height: 100dvh; overflow: visible`, `aria-invalid`/`aria-describedby`/`role="alert"`, `prefers-reduced-motion`. *Divergences mineures observées :* (1) deux blocs `@media (max-width: 1023px)` redondants dans `login.module.css` (lignes 68–81 puis 100–105) et code CSS/composant mort (`.help`, `components/login/partners-strip.tsx` qui référence des classes absentes) ; (2) sur mobile, `<Image src="/images/login/delegation-rdc.jpeg" loading="eager">` reste monté dans `.hero { display: none }`, ce qui peut déclencher un chargement d’image inutilisée sur mobile. |
| **Chargements inutiles & préservation de l’authentification** | **Présent / préservé** | Page client pure sans `useEffect` ni appel API au montage ; `prefetch={false}` sur les liens juridiques ; `apiFetch` ne réessaie jamais un `POST` (`attempts = 1` dans `lib/api/client.ts:22`). Côté serveur (`app/api/auth/login/route.ts`) : validation avant toute lecture, `scrypt` + `dummyHash`, 1 snapshot `getAuthenticationSnapshot`, 429 distinct sans exposition de diagnostic 503, écritures audit/tentative/`derniereConnexion` différées via `after(...)`, proxy/cookies/autorisations intacts. |
| **Éléments non vérifiés** | **Non vérifié** | Rendu visuel live dans un navigateur pendant cette mission (interdit), lecteur d’écran réel / clavier mobile physique, et **parcours authentifié réel** contre `09_USERS` en recette/production. |

---

## 7. Première intervention proposée

### Objectif concret
**Différer le chargement de l’historique sportif sur la fiche Athlète jusqu’à l’ouverture effective de l’un des onglets sportifs (« Équipes nationales » ou « Sélections »), et éliminer le dernier avertissement ESLint du dépôt (`react-hooks/set-state-in-effect`).**

### Pourquoi cette intervention en premier ?
1. **Zéro conflit avec les travaux en cours :** ne touche aucun fichier du lot login non commité (`app/login/*`, `app/api/auth/login/*`, `lib/auth/*`).
2. **Gain structurel concret sans risque métier ni affaiblissement de sécurité :** évite à chaque ouverture d’une fiche Athlète (onglet « Général » par défaut) de lancer inutilement `GET /api/athletes/[id]/sport-history` (contrôles d’accès frais + lecture de 11 onglets sur 3 classeurs + projection complète de 7 tables).
3. **Alignement avec les autres fiches acteurs :** `ActorActivities` et `ActorNationalTeams` chargent déjà à l’activation de leur onglet.
4. **Périmètre chirurgical, réversible et sans écriture Google Sheets/Drive.**

### Périmètre strictement limité (fichiers probablement concernés)
- `components/dashboard/actor-record-layout.tsx` : ajouter une prop facultative `onTabChange?: (tabId: string) => void` transmise à `<Tabs onValueChange={...}>` (rétrocompatible avec toutes les autres fiches acteurs).
- `components/dashboard/athlete-sport-history.tsx` : faire accepter à `useAthleteSportHistory(athleteId, enabled: boolean)` un déclenchement paresseux (ne charge qu’une fois `enabled` passé à `true`, conserve les données en mémoire client lors des allers-retours entre onglets, conserve le bouton « Réessayer » en cas d’erreur, et supprime le `setState` synchrone dans `useEffect` à l’origine du warning ESLint).
- `app/dashboard/acteurs/athletes/[id]/athlete-detail-client.tsx` : suivre si un onglet sportif (`equipes-nationales` ou `selections`) a été activé et passer `enabled` à `useAthleteSportHistory`.
- `tests/unit/athlete-sport-history.test.ts` (ou nouveau test ciblé) : vérifier le comportement (aucun appel tant que l’onglet `general`/`documents` est actif, un seul appel à la première ouverture de `equipes-nationales` ou `selections`, réutilisation entre ces deux onglets, reprise après erreur).

### Risques et garde-fous
- **Risque UX :** bref état de chargement (« Chargement les équipes nationales… ») lors du premier clic sur l’onglet, au lieu d’un préchargement masqué. *Garde-fou :* l’état `LoadState` et le bouton `Réessayer` existent déjà ; veiller à ne pas afficher un état vide trompeur avant la fin du premier chargement.
- **Risque d’état obsolète :** si l’utilisateur change d’athlète (changement de `athleteId`), réinitialiser proprement l’état local et annuler les réponses obsolètes (`active` flag / `AbortController`).
- **Hors périmètre explicite :** ne pas modifier `/api/athletes/[id]/sport-history`, `lib/athletes/sport-history-data.ts`, les droits `AUT-SPT`, ni les caches Sheets dans cette première intervention (une éventuelle optimisation serveur de `sport-history-data.ts` pourra faire l’objet d’une seconde intervention séparée).

### Critères de validation
1. `node --test tests/unit/athlete-sport-history.test.ts` (et tout nouveau test ciblé) passe à 100 %.
2. `npm run lint` retourne **0 erreur et 0 avertissement** (disparition du dernier avertissement `react-hooks/set-state-in-effect` sur `athlete-sport-history.tsx:27`).
3. Contrôle TypeScript (`tsc --noEmit --incremental false`) réussit sans erreur.
4. En vérification manuelle/Playwright ciblée : ouvrir `/dashboard/acteurs/athletes/[id]` ne génère **0 requête** `/api/athletes/[id]/sport-history` sur l’onglet « Général » ; cliquer sur « Équipes nationales » déclenche **1 seule requête** partagée ensuite avec « Sélections » ; en cas d’erreur 500/réseau simulée, le message d’erreur et le bouton « Réessayer » fonctionnent sans afficher « Aucune campagne engagée ».

---

## 8. Questions restantes

Uniquement les informations que le dépôt et sa documentation ne permettent pas d’établir :

1. **État réel de la production Vercel (`database.coc-rdc.net`) :** quel SHA exact est actuellement servi en production (`60ca688` du 28/10/2026 ou `710528f` du 22/11/2026), et la variable `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` y est-elle configurée ?
2. **Sort du lot login en cours (29/11/2026) :** faut-il attendre la validation/commit de ce lot par son auteur ou prévoir sa revue/intégration séparée, et qui fournit les textes juridiques validés du COC pour `/confidentialite` et `/conditions-utilisation` ?
3. **En-têtes réels actuels de l’onglet `ATHLETES` (`02_ACTEURS`) :** la feuille de production utilise-t-elle bien `id_international` et `date_expiration_passeport` (comme dans le snapshot du 24/09/2026), confirmant ainsi le bug de mapping sur la fiche Athlète ?
4. **Priorité sur les 4 rubriques Site Web « Le Comité » (`historique`, `gouvernance`, `jeux`, `entites`) :** doivent-elles rester masquées/non cliquables (au lieu de mener en 404) ou être implémentées dans un prochain lot ?
5. **Calendrier et périmètre d’une recette authentifiée réelle :** existe-t-il un environnement ou des comptes de recette autorisés (`VIEWER`, `ADMIN` mono-bloc, `SUPER_ADMIN`) pour faire passer les blocs du statut `vérifié` / `publié` (anonymement) au statut `éprouvé en usage réel` ?
