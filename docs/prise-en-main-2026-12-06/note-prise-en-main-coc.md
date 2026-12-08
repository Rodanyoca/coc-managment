# Note de prise en main — Système de gestion du Comité Olympique Congolais (COC)

- **Date :** 6 décembre 2026
- **Mode d’intervention :** Analyse statique et documentation uniquement (aucune modification applicative, aucun build, aucun serveur, aucune suite de tests, aucun navigateur automatisé, aucune lecture/écriture Google Sheets ou Drive, aucun sous-agent, aucun commit/push/déploiement).
- **Périmètre cible :** `C:\Projets\SNDS-RDC\data\multisport\coc-managment`
- **Note sur l’existant documentaire :** Un dossier antérieur `docs/prise-en-main-2026-11-29/` existe déjà dans le dépôt et n’a pas été modifié. La présente note établit une photographie indépendante et actualisée au **6 décembre 2026**, intégrant les évolutions non commitées survenues les 29 et 30 novembre 2026 (bascule FEBACO de la page de connexion, modèle permanent des équipes nationales, fiches longues verticales des acteurs, édition en panneau latéral des fédérations).

---

## 1. Identité technique du dépôt

| Propriété | Constat vérifié |
| --- | --- |
| **Chemin réel vérifié** | `C:\Projets\SNDS-RDC\data\multisport\coc-managment` |
| **Dépôt distant (`origin`)** | `https://github.com/Rodanyoca/coc-managment.git` |
| **Branche active** | `design/coc-febaco-visual-20261019` |
| **SHA HEAD** | `710528f9bb2914110ccef68addc26c797f52d292` (`2026-11-09` — *merge: integrer main et publier les changements COC en attente*) |
| **Autres branches locales** | `main` (`748f6fe`, en retard de 16 commits sur `origin/main`) ; `design/harmonisation-febaco` (`4dd9731`) |
| **Worktrees / Stash** | 1 seul worktree actif ; `git stash list` vide |
| **Stack technique (`package.json`)** | Next.js `^16.3.4` (App Router + `proxy.ts`), React `19.2.4`, TypeScript `5.7.3`, Tailwind CSS `^4.2.0`, Radix UI / shadcn, `googleapis ^174.0.1`, Playwright `^1.62.1` |
| **Configuration Next (`next.config.mjs`)** | `distDir` séparé : `.next-dev` en développement, `.next` en production (ou `NEXT_DIST_DIR`) ; `devIndicators: false` |
| **Stockage V1** | Google Sheets (10 classeurs dédiés : `00_REFERENTIELS` à `10_SITE_WEB_CONTENUS`) + Google Drive (dossiers privés médias/documents) |
| **`AGENTS.md` / `CLAUDE.md`** | `AGENTS.md` à la racine du dépôt COC (bloc Next.js auto-généré rappelant la consultation de `node_modules/next/dist/docs/`) + `CLAUDE.md` (`@AGENTS.md`). Aucun `AGENTS.md` parent dans `C:\Projets\SNDS-RDC`, `data/` ou `data/multisport/`. |

### Base étudiée et modifications locales en cours

La base étudiée est le **répertoire de travail réel** (`HEAD 710528f` + **65 fichiers suivis modifiés** et **43 entrées non suivies**). Aucune modification locale n’a été réinitialisée, modifiée ou écrasée.

Les modifications non commitées témoignent d’interventions récentes (29–30 novembre 2026) menées par d’autres sessions/agents sur **quatre chantiers parallèles** :

1. **Lot Connexion (29/11/2026) :** `app/login/page.tsx`, `app/login/login.module.css`, `app/api/auth/login/route.ts`, `lib/auth/login-error.ts`, `lib/auth/login-form.ts` (nouveau), `tests/e2e/login.spec.ts`, `tests/unit/login-config.test.ts`, `tests/unit/login-navigation.test.ts`, `tests/unit/login-messages.test.ts` (nouveau), `playwright.login.config.ts` (nouveau), `docs/interfaces/connexion-harmonisation-2026-11-29.md` et `docs/interfaces/connexion-preuves-2026-11-29/`.
2. **Lot Fédérations — fiche compacte & panneau latéral d’édition (30/11/2026) :** `app/dashboard/federations/[id]/page.tsx`, `app/dashboard/federations/[id]/parametres/parametres-client.tsx`, `app/api/federations/[resource]/route.ts`, `components/dashboard/federation-edit-sheet.tsx` (nouveau), `components/dashboard/federation-structure-section.tsx`, `components/dashboard/entity-contacts-section.tsx`, `components/ui/sheet.tsx`, `lib/federations/{data,detail,types,edit,edit-model}.ts`, `tests/unit/federation-{identification,sheet-batch}.test.ts`, `scripts/verify-federation-{detail,editor}.cjs`, `docs/interfaces/federation-*.md`.
3. **Lot Fiches acteurs — harmonisation fiche longue verticale sans onglets (30/11/2026) :** `components/dashboard/actor-record-layout.tsx`, `actor-activities.tsx`, `actor-national-teams.tsx`, `athlete-sport-history.tsx`, `access-context.tsx`, pages détail des 6 catégories d’acteurs, `app/dashboard/acteurs/error.tsx` (nouveau), `lib/acteurs/detail-presentation.ts` (nouveau), `tests/unit/actor-detail-harmonisation.test.ts`, `docs/interfaces/harmonisation-fiches-acteurs-2026-11-30.md`.
4. **Lot Équipes nationales — bascule vers le modèle permanent (30/11/2026) :** `lib/equipes-nationales/*`, `app/dashboard/equipes-nationales/*`, `app/api/equipes-nationales/[id]/{selections-equipe,engagements,documents}/` (nouveaux), `components/dashboard/team-selections.tsx` (nouveau), `national-team-*.tsx`, `campaign-*.tsx`, `lib/competitions/{data,quality,types,v1-model}.ts`, `lib/athletes/sport-history*.ts`, `docs/mappings/google-sheets-workbooks.md`, `docs/implementation/equipes-nationales-modele-permanent-2026-11-30.md`, `tests/unit/national-teams-permanent-model.test.ts`.
5. **Artefacts et notes annexes non suivis :** `docs/prise-en-main-2026-11-29/`, `docs/implementation/connexion-reseau-local-2026-11-29.md`, `docs/implementation/incident-postcss-2026-11-{29,30}.md`, `.next-ui-verify/`, `next-env.d.ts`, `tsconfig.tsbuildinfo`, preuves de publications antérieures (`selected-source.zip`, `preview-server.log`, `post-publication.json`, `runtime-errors.jsonl`, `publication-site-web-2026-10-25/`).

### Inventaire des variables d’environnement (noms uniquement, aucune valeur divulguée)

- **Présentes et renseignées dans `.env.local` (25 variables) :** `AUTH_SECRET`, `AUTH_TELEMETRY_HMAC_KEY`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY`, `GOOGLE_SHEETS_USERS_SPREADSHEET_ID`, `GOOGLE_SHEETS_REFERENTIEL_SPREADSHEET_ID`, `GOOGLE_SHEETS_STRUCTURE_TERRITORIALE_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTEURS_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTEURS_AFFILIATIONS_SPREADSHEET_ID`, `GOOGLE_SHEETS_ACTIVITES_SPREADSHEET_ID`, `GOOGLE_SHEETS_DOCUMENTS_SPREADSHEET_ID`, `GOOGLE_SHEETS_COMPETITIONS_SPREADSHEET_ID`, `GOOGLE_SHEETS_EQUIPES_NATIONALES_SPREADSHEET_ID`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`, `GOOGLE_DRIVE_ACTEURS_AVATARS_FOLDER_ID`, `GOOGLE_DRIVE_ACTEURS_PASSEPORTS_FOLDER_ID`, `GOOGLE_DRIVE_DOCUMENTS_FOLDER_ID`, `GOOGLE_DRIVE_SITE_WEB_SLIDERS_FOLDER_ID`, `GOOGLE_SHEETS_TIMEOUT_MS`, `GOOGLE_SHEETS_CACHE_TTL_MS`, `GOOGLE_API_TIMEOUT_MS`, `GOOGLE_API_RETRY_ATTEMPTS`.
- **Présente mais vide dans `.env.local` (1 variable) :** `GOOGLE_DRIVE_FEDERATION_LOGOS_FOLDER_ID`.
- **Déclarées dans `.env.example` mais absentes de `.env.local` (3 variables) :** `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` (requise par `lib/site-web/media.ts` pour les PDF publics du Site Web), `GOOGLE_DRIVE_SITE_WEB_IMAGES_FOLDER_ID` (facultative, repli sur `GOOGLE_DRIVE_SITE_WEB_SLIDERS_FOLDER_ID`), `SITE_WEB_MEDIA_BASE_URL` (facultative, défaut `https://database.coc-rdc.net`).
- **Incohérence `.env.example` :** `.env.example` ne déclare que 11 variables et omet la majorité des IDs de classeurs métier ainsi que `AUTH_TELEMETRY_HMAC_KEY`.
- *Limite de vérification :* les variables configurées dans Vercel en production n’ont pas été consultées.

---

## 2. Compréhension du système

### Finalité et positionnement dans le SNDS

`coc-managment` constitue la **V1 du SaaS de gestion interne du Comité Olympique Congolais (COC)**, inscrite dans le **SNDS (Standard National de Données Sportives)** développé par DS Concept. Elle couvre la gouvernance administrative, sportive et éditoriale du mouvement olympique congolais. Conformément aux principes du SNDS (`docs/contexte-projet.md`), le COC reste autonome sur sa propre base (aucune synchronisation automatique inter-organisations), et l’architecture V1 Google Sheets / Google Drive est une implémentation dissociée des principes métier normatifs.

### Spécificités multisports vérifiées dans le code

- **Fédérations et multi-disciplines :** les fédérations sont rattachées à des entités et à un sport principal (`00_REFERENTIELS`), avec reconnaissance ministérielle, affiliation COC, rattachements continental/international, logos Drive et structure territoriale propre (`01_STRUCTURE_TERRITORIALE` : hiérarchie, ligues, ententes, cercles, clubs, équipes, contacts).
- **Séparation temporelle stricte (ADR 0003, `lib/competitions/v1-model.ts`, `lib/equipes-nationales/`) :**
  - **Équipe nationale permanente** (`EQUIPES_NATIONALES`, passée à 5 colonnes dans le lot du 30/11 : 1 équipe unique par `id_federation`) ≠ **Sélection dans l’équipe** (`SELECTIONS_EQUIPES_NATIONALES`) ≠ **Campagne datée** (`CAMPAGNES_EQUIPES_NATIONALES`) ≠ **Mobilisation d’athlète en campagne** (`SELECTIONS_ATHLETES`) ≠ **Engagement de campagne dans un programme de compétition** (`ENGAGEMENTS_CAMPAGNES_PROGRAMMES`) ≠ **Participation effective** (`PARTICIPATIONS_ACTEURS_COMPETITION`).
  - **Résultats sportifs :** versionnés dans `07_COMPETITIONS/RESULTATS` (`numero_version`, `id_resultat_precedent`, `est_version_courante`, `motif_correction`), rattachés au programme, à l’engagement et à l’unité participante (`UNITES_PARTICIPANTES`), jamais recopiés dans le bloc Équipes nationales.
  - **Orientation SNDS « Référentiel commun Résultats » et ranking :** non implémenté comme référentiel transversal fédérant compétitions et équipes nationales ; **aucun moteur de ranking automatique n’existe** (confirmé dans `components/dashboard/competition-results.tsx` : *« Aucun classement n’est calculé. »* et ADR 0003).
- **Licences fédérales non applicables au COC :** aucune route, table, règle ou mention applicative de licence fédérale ni de transfert n’existe dans `app/`, `components/` ou `lib/` (`git grep -i licenc` = 0 résultat). Le classeur `03_ACTEURS_AFFILIATIONS` ne porte que `OFFICIELS_AFFILIATIONS`.

### Utilisateurs, modèle d’habilitation et principaux parcours

- **Utilisateur ≠ Acteur (`CONTEXT.md`) :** un compte nominatif (`09_USERS/USERS`) est strictement séparé d’un acteur sportif (`02_ACTEURS`).
- **Profils et blocs (`lib/auth/authorization.ts`, `lib/auth/route-policy.ts`, ADR 0001 & 0002) :**
  - `type_user` : `ADMIN` (lecture + écriture sur blocs attribués) ou `VIEWER` (lecture uniquement sur blocs attribués ; toute écriture refusée même si `est_super_admin` est incohérent).
  - `est_super_admin` (avec `type_user !== "VIEWER"`) : accès complet aux trois blocs métier + gestion exclusive des Utilisateurs (`09_USERS`) et Paramètres (`SAISONS`).
  - Blocs d’autorisation datés et révocables (`USER_AUTORISATIONS`, évalués à la date civile `Africa/Kinshasa`) : `AUT-SPT` (Fédérations, Acteurs, Compétitions, Équipes nationales), `AUT-ADM` (Activités, Documents, Référentiels), `AUT-COM` (Site Web).
- **Parcours clés vérifiés :**
  - **Entrée et session :** `/` redirige vers `/login`. `proxy.ts` protège `/dashboard/*`, `/api/*`, `/activation`, `/mon-compte` (hors routes publiques `/login`, `/service-indisponible`, `/api/auth/login` et `GET/HEAD /api/site-web/media/...`). Les sessions portent `session_version` et sont confrontées sans cache à `USERS` et `USER_AUTORISATIONS` (`lib/users/google-adapter.ts` via `getSheetsTables`). En cas de panne 503 de la source, `/service-indisponible` conserve le menu affiché via le cookie signé `coc_navigation` (affichage uniquement, jamais utilisé pour autoriser).
  - **Tableau de bord (`/dashboard`) :** charge en parallèle les synthèses des blocs autorisés (`Promise.allSettled`) avec dégradation partielle si un bloc échoue ; bouton d’actualisation manuelle appelant `POST /api/dashboard/refresh` (`clearSheetCache()` global).
  - **Navigation latérale (`components/dashboard/sidebar.tsx`, `lib/navigation/dashboard-navigation.ts`) :** filtrée selon `initialAccess` et `initialIsSuperAdmin`.

---

## 3. Carte des blocs

> **Convention de statuts appliquée :** `préparé`, `développé`, `vérifié`, `publié`, `éprouvé en usage réel`.  
> **Distinction complémentaire :** `absent`, `développé mais désactivé`, `non applicable`, `indisponible à cause d’une erreur`.  
> *Note transversale :* les preuves de publication Vercel documentées s’arrêtent fin octobre / 9 novembre 2026 (`HEAD 710528f`) ; **aucune des modifications non commitées des 29–30 novembre 2026 n’est publiée ni éprouvée en usage réel**, et aucun bloc ne dispose dans le dépôt de preuve d’exploitation réelle continue justifiant le statut `éprouvé en usage réel`.

| Bloc / Périmètre | Pages & API principales | Sources de données & droits | Tests & documentation associés | Statut connu & nuance |
| --- | --- | --- | --- | --- |
| **Authentification, sessions, activation, compte** | `/login`, `/activation`, `/mon-compte`, `/service-indisponible`, `/confidentialite`, `/conditions-utilisation` ; `/api/auth/{login,logout,session,activate,change-password}` | `09_USERS` (`USERS`, `USER_AUTORISATIONS`, `AUTH_TENTATIVES`, `JOURNAL_OPERATIONS`) ; `proxy.ts` + `lib/auth/*` | Tests unitaires/intégration (`login-*`, `session-*`, `password`, `account-workflows`) + E2E (`tests/e2e/login.spec.ts`) ; ADR 0001/0002, `docs/lot-2-*.md`, `connexion-harmonisation-2026-11-29.md` | **Publié** (socle LOT 2 en `HEAD 710528f`) / **Développé** (lot harmonisation login du 29/11 non commité ; vérifié localement par l’agent du 29/11 sur mocks, non re-vérifié ici ; pages juridiques **préparées** avec texte « à venir ») |
| **Tableau de bord (synthèse)** | `/dashboard` ; `/api/dashboard/refresh` | Agrège `00` à `08` selon `AUT-SPT` / `AUT-ADM` ; `lib/dashboard/fresh-load.ts`, `lib/*/dashboard.ts` | `tests/cpu/dashboard.test.mjs`, `audit-dashboard-2026-10-23.md` | **Publié** (version `HEAD 710528f`) ; impacts indirects du lot `equipes-nationales` (30/11) **développés** localement |
| **Identification — Fédérations & structure territoriale** | `/dashboard/federations`, `/[id]`, `/[id]/parametres` ; `/api/federations`, `/[resource]`, `/contacts`, `/logo/[id]` | `00_REFERENTIELS` (`FEDERATIONS`, `ENTITES`, `SPORTS`, `PROVINCES`, `VILLES`) + `01_STRUCTURE_TERRITORIALE` (`HIERARCHIE`, `LIGUES`, `ENTENTES`, `CERCLES`, `CLUBS`, `EQUIPES`, `PERSONNES_CONTACT_ENTITES`) ; `AUT-SPT` | `federations-*`, `federation-identification.test.ts`, `federation-sheet-batch.test.ts` ; `docs/interfaces/federations.md`, `federation-modification-2026-11-30.md` | **Publié** (socle `HEAD`) / **Développé** (fiche compacte + `FederationEditSheet` du 30/11 non commité ; `GOOGLE_DRIVE_FEDERATION_LOGOS_FOLDER_ID` vide en `.env.local` → upload logo potentiellement **indisponible à cause d’une erreur** de config locale) |
| **Identification — Acteurs & affiliations** | `/dashboard/acteurs` + 6 familles (`athletes`, `entraineurs`, `arbitres`, `officiels`, `medecins`, `autres`) en liste et `[id]` ; `/api/{athletes,coachs,arbitres,officiels,medecins,autres}`, `/api/officiels/affiliations`, `/api/athletes/[id]/sport-history`, `/api/upload-media` | `02_ACTEURS` (6 onglets) + `03_ACTEURS_AFFILIATIONS` (`OFFICIELS_AFFILIATIONS`) + Drive avatars/passeports ; `AUT-SPT` (`AUT-ADM` requis pour onglet/section activités) | `actor-*`, `athlete-*`, `official-*`, `other-actors.test.ts` ; `docs/interfaces/acteurs.md`, `harmonisation-fiches-acteurs-2026-11-30.md` | **Publié** (socle `HEAD`) / **Développé** (fiches longues verticales + chargements différés du 30/11 non commité) |
| **Identification — Licences & transferts** | Aucune route ni API | Aucune feuille | Aucun | **Non applicable** au profil multisport COC (absent volontairement du code) |
| **Performance — Compétitions (programmes, engagements, participations, unités, résultats, médailles)** | `/dashboard/competitions`, `/nouveau`, `/[id]` ; `/api/competitions`, `/[id]/{programmes,engagements,equipes-nationales,participants,unites,resultats,medailles}` | `07_COMPETITIONS` (8 onglets) + `00_REFERENTIELS` + `08_EQUIPES_NATIONALES` + `02_ACTEURS` ; `AUT-SPT` (+ `AUT-ADM` pour lecture documents) | `competitions-*`, `tests/cpu/competitions.test.mjs`, `tests/e2e/competitions-reception.spec.ts` ; ADR 0003, `docs/competitions/*`, `audit-cpu-competitions-2026-10-30.md` | **Publié** (socle V1 + CP1/CP2/CP3 en `HEAD`) / **Développé** (résilience références orphelines liée à la purge `08_EQUIPES_NATIONALES` du 30/11 non commité) |
| **Performance — Équipes nationales** | `/dashboard/equipes-nationales`, `/nouveau`, `/[id]` ; `/api/equipes-nationales`, `/[id]/{campagnes,membres,selections,selections-equipe,engagements,documents}`, `/acteurs`, `/acteurs/[id]` | `08_EQUIPES_NATIONALES` (6 onglets dont nouveaux `SELECTIONS_EQUIPES_NATIONALES` et `EVOLUTIONS_EQUIPES_NATIONALES`) ; `AUT-SPT` (`AUT-ADM` pour `/documents`) | `national-team-*.test.ts`, `national-teams-permanent-model.test.ts` ; `cahier-des-charges-bloc-equipes-nationales.md`, `equipes-nationales-modele-permanent-2026-11-30.md` | **Développé** (refonte majeure modèle permanent du 30/11 non commité ; non vérifié en recette authentifiée réelle sur le classeur vide `08_EQUIPES_NATIONALES`) |
| **Performance — Référentiel commun Résultats & Ranking** | Aucune route dédiée (résultats rattachés aux compétitions uniquement) | Pas de source transversale dédiée | Mentionné en orientation SNDS / ADR 0003 | **Absent** (orientation future non implémentée ; aucun moteur de ranking) |
| **Administration — Activités** | `/dashboard/activites`, `/[id]` ; `/api/activites`, `/[id]/{entites,participants}`, `/acteurs/[id]` | `05_ACTIVITES` (4 onglets) + `00_REFERENTIELS` + `02_ACTEURS` ; `AUT-ADM` | `activities-*`, `tests/cpu/activities-documents.test.mjs` ; `audit-cpu-activites-documents-2026-10-30.md` | **Publié** (socle `HEAD 710528f`, optimisations CPU du 30/10 commitées dans `e8bae68`) |
| **Administration — Documents internes** | `/dashboard/documents`, `/nouveau`, `/[id]` ; `/api/documents`, `/[id]/{file,preview,download}` | `06_DOCUMENTS` (`DOCUMENTS`) + Google Drive privé (`GOOGLE_DRIVE_DOCUMENTS_FOLDER_ID`) ; `AUT-ADM` | `documents-*`, `tests/cpu/{documents,document-drive-size,private-documents,activities-documents}.test.mjs` ; `audit-cpu-activites-documents-2026-10-30.md` | **Publié** (socle `HEAD 710528f`, incluant D1 et aperçu PDF à la demande) |
| **Communication — Site Web (8 rubriques actives)** | `/dashboard/site-web`, `/sliders`, `/[resource]` (Sliders, Actualités, Communiqués, Événements, Galeries, Documents, Athlètes, Catégories) ; `/api/site-web/{sliders,[resource],uploads,media/...}` | `10_SITE_WEB_CONTENUS` (ID codé en dur dans `lib/site-web/config.ts`) + Drive dossiers Site Web ; `AUT-COM` (route `/api/site-web/media/...` publique filtrée) | `tests/site-web/{content,http-media,insertion}.test.mjs` ; `cahier-des-charges-section-site-web.md`, `administration-site-web.md` | **Publié** (socle `HEAD 710528f`, y compris retrait image communiqués du 28/10) ; en local, l’upload PDF Site Web est **indisponible à cause d’une erreur** de config (`GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` absent de `.env.local`) |
| **Communication — Site Web (4 rubriques « Le Comité »)** | Liens affichés dans `/dashboard/site-web` (`historique`, `gouvernance`, `jeux`, `entites` avec mention « À configurer ») | `ContentPage` renvoie `notFound()` (`!isResource(name)`) | `administration-site-web.md` | **Préparé** (entrées de navigation présentes, écrans et schémas **absents** → 404 au clic) |
| **Transversal — Utilisateurs, autorisations & audit** | `/dashboard/utilisateurs`, `/nouveau`, `/[id]` ; `/api/users`, `/[id]/{authorizations,reset-access,revoke-sessions}` | `09_USERS` (`USERS`, `USER_AUTORISATIONS`, `JOURNAL_OPERATIONS`) ; `SUPER_ADMIN` uniquement | `users-*`, `authorization*`, `audit.test.ts`, `user-administration.test.ts`, `tests/users-ui/user-detail.test.mjs` ; `docs/lot-2-*.md`, `harmonisation-utilisateurs-2026-10-23.md` | **Publié** (socle `HEAD 710528f`) |
| **Transversal — Paramètres & référentiels** | `/dashboard/parametres` (Saisons) ; `/api/parametres/saisons` | `00_REFERENTIELS` (`SAISONS`) ; `SUPER_ADMIN` uniquement | `tests/settings/seasons.test.mjs`, `parametres-saisons-2026-10-23.md` | **Publié** pour les Saisons ; les autres onglets de `00_REFERENTIELS` n’ont pas d’écran CRUD dédié (**absents** malgré la règle `page-users` mentionnant `referentiels`) |

### Dépendances transversales et inconnues clés

- **Couche Google Sheets (`lib/google/sheets.ts`) :** cache mémoire global par processus (`CACHE_TTL_MS` défaut 5 min), partage des promesses en vol, concurrence plafonnée à 6 (`MAX_CONCURRENT_SHEETS_READS`), timeout 20 s, retries bornés (`lib/google/request.ts`), invalidation globale conservatrice après mutation (C2 d’invalidation fine reste différé).
- **Inconnues non vérifiables statiquement :** contenu réel actuel des 10 classeurs de production, variables exactes déployées sur Vercel, statut réel du déploiement `database.coc-rdc.net` après le commit `710528f` du 9 novembre 2026, et métriques CPU/quotas Google réelles en production.

---

## 4. Documentation utile (registre court)

| Document | Date | Objet | Statut / Limites |
| --- | --- | --- | --- |
| `CONTEXT.md` | 2026-09-23 | Langage métier partagé (utilisateurs, autorisations, compétitions, équipes nationales) | **Référence active partiellement datée :** définit encore `Équipe nationale` avec discipline/catégorie/sexe, contredit par le modèle permanent du 30/11. |
| `docs/contexte-projet.md` | 2026-09-23 | Hiérarchie normative (lois → SNDS → cahier des charges → annexes → code) et séparation SNDS vs V1 | **Référence active** pour les principes. |
| `docs/adr/0001`, `0002`, `0003` | 2026-09-23 | Décisions d’architecture : auth Google Sheets (`scrypt`), révocation sans cache par `session_version`, modèle V1 Compétitions | **Références actives** (socle sécurité et compétitions). |
| `docs/mappings/google-sheets-workbooks.md` | 2026-11-30 | Inventaire des 10 classeurs, onglets et colonnes physiques | **Référence active avec contradiction interne :** ligne 9 indique qu’`AUT-COM` n’a pas de classeur alors que la ligne 145 décrit `10_SITE_WEB_CONTENUS` ; note ligne 141 encore formulée avant `SELECTIONS_EQUIPES_NATIONALES`. |
| `docs/lot-2-utilisateurs-authentification-autorisations.md` | 2026-11-09 | Spécification complète utilisateurs, blocage 10 échecs / 30 min, activation 24h, autorisations | **Référence active** sauf mention visuelle « design LOT 1 conservé » (dépassée par le 29/11). |
| `docs/interfaces/administration-site-web.md` & `cahier-des-charges-section-site-web.md` | 2026-10-28 / 11-09 | Contrat complet des 8 rubriques Site Web, médias privés contrôlés, contrat site public | **Référence active** pour `AUT-COM`. |
| `docs/implementation/audit-cpu-{cloture,competitions,activites-documents}-*.md` | 2026-10-22 à 11-09 | Benchmarks synthétiques et livraisons D1/C1/S1/F1/A1/CP1-CP3 | **Référence active performance :** aucune métrique Vercel réelle ; ne jamais revendiquer d’économie CPU Vercel à partir de ces benchmarks locaux. |
| `docs/implementation/service-indisponible-navigation-2026-10-30.md` | 2026-10-30 | Conservation du menu via cookie `coc_navigation` en cas de panne 503 | **Référence active.** |
| `docs/interfaces/connexion-harmonisation-2026-11-29.md` | 2026-11-29 | Journal d’harmonisation de `/login` et correction ultérieure vers la composition FEBACO | **Référence du chantier non commité :** documente le pivot de visuel (photo → grand logo fond clair) en divergence avec le cadrage CNAC. |
| `docs/interfaces/harmonisation-fiches-acteurs-2026-11-30.md` | 2026-11-30 | Fiches acteurs longues verticales sans onglets et chargements différés | **Référence du chantier non commité.** |
| `docs/interfaces/federation-modification-2026-11-30.md` & `federation-fiche-compacte-2026-11-30.md` | 2026-11-30 | Fiche fédération compacte et `FederationEditSheet` | **Référence du chantier non commité.** |
| `docs/implementation/equipes-nationales-modele-permanent-2026-11-30.md` | 2026-11-30 | Bascule Équipes nationales vers le modèle permanent (5 colonnes, `SELECTIONS_EQUIPES_NATIONALES`) | **Référence du chantier non commité.** |
| `docs/prise-en-main-2026-11-29/note-prise-en-main-coc.md` | 2026-11-29 | Note de prise en main antérieure | **Document historique :** antérieur au pivot FEBACO du login et aux 3 lots du 30/11. |
| `README.md` | 2026-09-23 | Gabarit générique v0 (`v0-comite-olympique-congolais-dashboard`) | **Obsolète :** pointe vers `app/page.tsx` et un projet v0/Kiro sans refléter l’exploitation réelle du dépôt. |

---

## 5. Points de vigilance (5 maximum, classés par impact et solidité des preuves)

### 1. [Impact Élevé — Preuve directe Git] Accumulation de 4 chantiers applicatifs non commités et dérive de branche locale
- **Fichier / document :** `git status`, `git branch -vv`, `docs/implementation/equipes-nationales-modele-permanent-2026-11-30.md`, `docs/interfaces/{connexion-harmonisation-2026-11-29,harmonisation-fiches-acteurs-2026-11-30,federation-modification-2026-11-30}.md`.
- **Comportement concerné :** gestion de version et intégrité de livraison du dépôt COC.
- **Preuve :** 65 fichiers suivis modifiés et 43 fichiers/dossiers non suivis coexistent sur `design/coc-febaco-visual-20261019` au-dessus de `HEAD 710528f`, mêlant quatre lots fonctionnels (Connexion, Fédérations, Acteurs, Équipes nationales) et des artefacts locaux (`.next-ui-verify/`, logs, zip). Par ailleurs, la branche locale `main` (`748f6fe`) est en retard de 16 commits sur `origin/main`.
- **Conséquence :** risque élevé d’écrasement entre sessions d’agents, impossibilité de livrer ou annuler un lot isolément, et perte de traçabilité entre code local et production.
- **Proposition éventuelle :** ne rien réinitialiser ; figer et isoler chaque lot validé (à commencer par le lot Connexion après arbitrage) dans des commits dédiés et propres avant toute nouvelle évolution.
- **Limite de vérification :** la dernière version réellement servie sur Vercel (`database.coc-rdc.net`) n’a pas été interrogée.

### 2. [Impact Élevé — Preuve directe code] Divergence de composition sur `/login` et pages juridiques vides (« à venir »)
- **Fichier / document :** `app/login/page.tsx`, `app/login/login.module.css`, `app/confidentialite/page.tsx`, `app/conditions-utilisation/page.tsx`, `docs/interfaces/connexion-harmonisation-2026-11-29.md`.
- **Comportement concerné :** présentation de la page de connexion et accès aux mentions légales COC.
- **Preuve :** le code local actuel implémente une composition FEBACO (fond clair `#f4f7fb`, grand logo sans sigle texte `COC` séparé, photo retirée du JSX, logo mobile 240 px, mention « Comité national olympique » en eyebrow gauche), en contradiction avec le cadrage de référence CNAC attendu par la mission. De plus, `/confidentialite` et `/conditions-utilisation` n’affichent qu’une phrase d’attente (*« sera publié prochainement »*).
- **Conséquence :** incohérence visuelle par rapport à la spécification CNAC demandée dans cette mission et absence d’information légale effective pour les utilisateurs traitant des données personnelles.
- **Proposition éventuelle :** obtenir un arbitrage explicite (maintien composition FEBACO du 29/11 ou alignement CNAC) et faire valider les textes juridiques propres au COC (sans copier ceux de FEBACO).
- **Limite de vérification :** aucun rendu navigateur n’a été lancé dans cette mission (constat basé sur le code source et les rapports existants).

### 3. [Impact Moyen-Élevé — Preuve directe code] Chargements serveur anticipés sur la fiche Compétition et lectures de droits répétées par requête
- **Fichier / document :** `app/dashboard/competitions/[id]/page.tsx` (lignes 24–37), `lib/auth.ts` (lignes 30–60), `proxy.ts` (lignes 41–57), `app/dashboard/layout.tsx` (lignes 10–11), `docs/implementation/audit-cpu-competitions-2026-10-30.md`.
- **Comportement concerné :** nombre de lectures Google Sheets et volume de props sérialisées lors d’une visite authentifiée.
- **Preuve :**
  1. `CompetitionDetailPage` exécute 11 chargeurs en parallèle dès l’ouverture de l’onglet Général (programmes, engagements, participants, résultats historiques, médailles et `getDocumentsForEntity`, alors même que les documents ne sont pas affichés à l’écran et ne servent qu’au contrôle qualité `sectionIssues`).
  2. Pour une même requête page dashboard, `proxy.ts` relit `USERS` + `USER_AUTORISATIONS` sans cache, puis `DashboardLayout` appelle `getSession()` + `getNavigationAccess()`, puis la page appelle `canAccess(...)` — chaque appel `canAccess` relisant `USERS` et `USER_AUTORISATIONS` via `getSheetsTables` sans mutualisation par requête (`React.cache`).
- **Conséquence :** amplification du nombre de requêtes sortantes Google Sheets et de l’attente réseau à chaque chargement de page, surtout sous forte latence ou quotas serrés.
- **Proposition éventuelle :** étudier une mémoïsation strictement bornée à la **durée d’une seule requête HTTP** (sans cache inter-requêtes, préservant intégralement la révocation déterministe de l’ADR 0002), et différer les onglets secondaires de Compétitions dans un lot dédié.
- **Limite de vérification :** aucune mesure CPU active, durée réelle ni comptage réseau de production n’a été effectué ; aucune économie Vercel n’est revendiquée.

### 4. [Impact Moyen — Preuve directe code + inventaire `.env`] Écarts de configuration locale et ID de classeur Site Web codé en dur
- **Fichier / document :** `.env.example`, `.env.local` (noms vérifiés sans valeurs), `lib/site-web/config.ts` (ligne 4), `lib/site-web/media.ts` (lignes 18–23).
- **Comportement concerné :** portabilité de la configuration et fonctionnement local des téléversements Drive (PDF Site Web, logos Fédérations).
- **Preuve :** `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` (obligatoire pour les PDF publics dans `lib/site-web/media.ts`) est absente de `.env.local` ; `GOOGLE_DRIVE_FEDERATION_LOGOS_FOLDER_ID` est vide dans `.env.local` ; `.env.example` omet la plupart des variables métier ; `SITE_WEB_SPREADSHEET_ID` est codé en dur dans `lib/site-web/config.ts` contrairement aux 9 autres classeurs.
- **Conséquence :** erreur immédiate en environnement local lors d’un upload PDF Site Web ou logo de fédération, et risque de mauvaise configuration lors de l’installation sur un nouveau poste.
- **Proposition éventuelle :** compléter `.env.example` avec l’ensemble des noms de variables attendus (sans valeurs) et clarifier avec l’équipe si `SITE_WEB_SPREADSHEET_ID` doit migrer vers une variable d’environnement.
- **Limite de vérification :** les variables de production Vercel n’ont pas été vérifiées.

### 5. [Impact Moyen-Faible — Preuve directe code] Liens Site Web « Le Comité » pointant vers des 404 et dettes de tests unitaires préexistantes
- **Fichier / document :** `app/dashboard/site-web/page.tsx` (lignes 20–25), `components/site-web/content-page.tsx` (ligne 8), `docs/interfaces/federation-modification-2026-11-30.md` (§Échec préexistant), `docs/implementation/audit-cpu-cloture-2026-10-22.md`.
- **Comportement concerné :** navigation dans l’espace Site Web et fiabilité du signal des tests automatisés.
- **Preuve :** les 4 cartes « Le Comité » (`historique`, `gouvernance`, `jeux`, `entites`) sur `/dashboard/site-web` sont des `<Link>` actifs vers `/dashboard/site-web/{slug}` qui aboutissent à `notFound()` dans `ContentPage`. De plus, les rapports récents documentent 6 à 9 échecs préexistants dans la suite générale (`tests/unit/federations-responsive-ui.test.ts` notamment).
- **Conséquence :** expérience déroutante (404 sur des liens affichés comme « À configurer ») et bruit persistant lors des vérifications automatisées.
- **Proposition éventuelle :** rendre les 4 tuiles « À configurer » non cliquables (ou afficher une vue explicite d’état préparé) et traiter séparément les tests unitaires obsolètes.
- **Limite de vérification :** aucune suite de tests n’a été exécutée dans cette mission.

---

## 6. Contrôle ciblé de la page de connexion (`/login`)

Inspection statique complète de `app/login/page.tsx`, `app/login/login.module.css`, `lib/auth/login-form.ts`, `app/api/auth/login/route.ts`, `lib/auth/login-error.ts`, `lib/auth/login-redirect.ts`, `app/confidentialite/page.tsx`, `app/conditions-utilisation/page.tsx` et `proxy.ts`.

| Critère attendu (Section 8) | État | Constat précis dans le code actuel |
| --- | --- | --- |
| **Composition ordinateur (visuel à gauche, formulaire à droite)** | **Divergent** | Grille 2 colonnes (`1.22fr / 0.78fr`) avec panneau bleu nuit `#071c32` à droite et fine ligne nationale présente, **mais** le panneau gauche n’affiche plus le visuel photographique (`/images/login/delegation-rdc.jpeg` retiré du JSX le 29/11 au profit du fond clair `#f4f7fb` + grand logo COC selon FEBACO). |
| **À gauche : logo et sigle COC, sans répétition du nom complet** | **Divergent** | Le nom complet n’est pas répété en texte HTML à gauche, **mais** aucun sigle texte `COC` n’est rendu à côté du logo (`brandName` supprimé) ; seul `<Image src="/images/logo-coc.png" />` apparaît (le dessin du logo contient lui-même le nom). De plus, un bloc éditorial complet (`Comité national olympique`, titre `h2`, paragraphe d’introduction) occupe le bas du panneau gauche. |
| **À droite : « Comité Olympique Congolais » puis « Espace institutionnel »** | **Présent** | `panelEyebrow` = `Comité Olympique Congolais`, suivi de `<h1 id="login-title">Espace institutionnel</h1>`. |
| **Mention « Comité national olympique »** | **Divergent (emplacement)** | Présente comme eyebrow dans la **colonne gauche** (`.heroContent`), tandis que le pied du panneau droit affiche `Plateforme du standard national de données sportives congolais`. |
| **Champs e-mail et mot de passe** | **Présent** | `id="email"` (`type="email"`, `autoComplete="username"`) et `id="password"` (`autoComplete="current-password"`), validation française client/serveur (`lib/auth/login-form.ts`) avec focus sur le premier champ en erreur. |
| **Afficher / masquer le mot de passe** | **Présent** | Bouton dédié avec `Eye`/`EyeOff`, `aria-controls="password"`, `aria-pressed={showPassword}`, `aria-label` dynamique, désactivé pendant le chargement. |
| **États chargement, erreur, redirection** | **Présent** | `phase` distingue `idle`, `request` (*« Connexion en cours… »*) et `redirect` (*« Redirection en cours… »*), annonce live `<span role="status">` hors zone `aria-busy`, distinction 400 / 401 / 429 (`Retry-After`) / 503 / réseau sans détail technique brut, verrou synchrone `submissionLocked`. |
| **Liens Politique de confidentialité et Conditions d’utilisation** | **Présent (liens) / Manquant (contenu)** | Liens `<Link prefetch={false}>` vers `/confidentialite` et `/conditions-utilisation` présents et **non cassés** (routes existantes, hors matcher restrictif de `proxy.ts`), **mais** les deux pages n’affichent qu’un texte provisoire (*« sera publié prochainement »*). |
| **Signature DS Concept** | **Présent** | `Design by DS Concept` avec `aria-label="Design par DS Concept"` et animation respectant `prefers-reduced-motion`. |
| **Adaptation mobile et accessibilité** | **Présent (divergent sur le logo mobile)** | Sous `1024px`, `.hero` est masqué (`display: none`), le document défile naturellement (`min-height: 100dvh`), labels/ARIA/focus clavier sont en place. Divergence mineure par rapport au modèle CNAC : un logo mobile circulaire de 240 px (`.mobileBrand`) est affiché au-dessus du formulaire (convention FEBACO). |
| **Chargements inutiles** | **Présent (conforme)** | Aucun `useEffect` ni appel API au montage ; `prefetch={false}` sur les liens juridiques ; `method="post"` sur le `<form>` ; lecture `USERS`/`AUTH_TENTATIVES`/`USER_AUTORISATIONS` uniquement sur soumission valide. |
| **Préservation du fonctionnement d’authentification** | **Présent (code) / Non vérifié (exécution réelle)** | Contrat `POST /api/auth/login` → `{ ok: true, redirectTo }`, `scrypt`, hash factice, blocage 10 échecs / 30 min (désormais 429 avec `Retry-After`), `window.location.replace(normalizeLoginRedirect(...))`, `after()` pour audit/tentatives/dernière connexion et liste fermée des redirections préservés. **Non vérifié :** aucun test en direct avec un vrai compte ni rendu navigateur n’a été exécuté durant cette prise en main. |

---

## 7. Première intervention proposée

- **Objectif concret :** **Clore et stabiliser le lot Connexion (alignement visuel arbitré + isolement Git)** afin de lever l’ambiguïté entre la composition CNAC (cadrage mission) et la composition FEBACO (livrée localement le 29/11), sans mélanger ce chantier avec les trois autres lots non commités du 30/11.
- **Périmètre strictement limité :**
  1. Appliquer uniquement l’arbitrage retenu par le responsable projet sur la composition de `/login` (visuel photographique CNAC vs grand logo fond clair FEBACO, présence du sigle texte `COC`, emplacement de `Comité national olympique`, présence du logo mobile).
  2. Ne toucher **ni** au backend d’authentification (`app/api/auth/login/route.ts` déjà assaini), **ni** à `proxy.ts`, **ni** aux permissions, **ni** aux autres lots non commités (Fédérations, Acteurs, Équipes nationales).
  3. Mettre à jour les textes des pages `/confidentialite` et `/conditions-utilisation` **uniquement si** un texte validé propre au COC est fourni (sinon laisser explicitement en attente de validation juridique).
- **Fichiers probablement concernés (2 à 5 fichiers maximum) :**
  - `app/login/page.tsx`
  - `app/login/login.module.css`
  - `tests/e2e/login.spec.ts` (mise à jour des assertions de composition si celle-ci change)
  - `app/confidentialite/page.tsx` et `app/conditions-utilisation/page.tsx` (uniquement si les textes COC validés sont fournis)
- **Risques :**
  - Casser les assertions existantes de `tests/unit/login-submission-lock.test.ts` ou `tests/e2e/login.spec.ts` lors d’un changement de balisage.
  - Emporter par erreur d’autres modifications locales non liées (`federations`, `acteurs`, `equipes-nationales`) si le périmètre Git n’est pas strictement cloisonné.
- **Critères de validation objectifs :**
  - `tsc --noEmit --incremental false` : 0 erreur.
  - ESLint ciblé sur `app/login/*` : 0 erreur, 0 avertissement.
  - Tests unitaires ciblés `tests/unit/login-*.test.ts` : 100 % verts.
  - Vérification visuelle desktop (`1440×900`, `1024×600`) et mobile (`390×844`, `320×568`) via `playwright.login.config.ts` : 0 erreur console/page, 0 débordement horizontal, navigation clavier complète, 0 appel API métier au montage, et capture de preuve archivée.
  - Contrat d’authentification (`400`, `401`, `429`, `503`, succès + redirection `replace`, double soumission verrouillée) inchangé.

---

## 8. Questions restantes (non résolubles depuis le dépôt seul)

1. **Arbitrage visuel définitif de `/login` :** faut-il conserver la **composition FEBACO (fond clair + grand logo COC)** livrée le 29/11 après retour utilisateur, ou revenir à la **composition photographique CNAC** décrite dans le brief de cette prise en main ?
2. **Contenu juridique COC :** quels sont les textes officiels validés par le COC pour `/confidentialite` (responsable de traitement, finalités, durée de conservation propre au COC, droits, contact) et `/conditions-utilisation` ?
3. **Stratégie de livraison des 4 lots non commités (29–30/11) :** dans quel ordre souhaitez-vous valider et commiter les quatre chantiers actuellement mêlés dans le répertoire de travail (Connexion, Fédérations, Fiches acteurs, Équipes nationales permanent), et la branche `design/coc-febaco-visual-20261019` reste-t-elle la branche de travail avant fusion vers `main` ?
4. **Configuration des dossiers Drive manquants en local :** les variables `GOOGLE_DRIVE_SITE_WEB_DOCUMENTS_FOLDER_ID` (absente de `.env.local`) et `GOOGLE_DRIVE_FEDERATION_LOGOS_FOLDER_ID` (vide dans `.env.local`) sont-elles bien configurées en production sur Vercel, et existe-t-il des dossiers Drive dédiés à raccorder pour le développement local ?
5. **Statut réel de la production (`database.coc-rdc.net`) :** le commit `710528f` du 9 novembre 2026 est-il actuellement déployé en `READY` sur Vercel, et les 6 feuilles de `08_EQUIPES_NATIONALES` en production sont-elles toujours vides (condition préalable à la bascule vers le modèle permanent) ?
