# Harmonisation des fiches acteurs COC — fiche longue verticale sans onglets (30 novembre 2026)

## 1. Base COC et références en lecture seule

| Dépôt | Chemin réel vérifié | Branche | SHA | État local observé avant lot |
| --- | --- | --- | --- | --- |
| **COC (cible)** | `C:\Projets\SNDS-RDC\data\multisport\coc-managment` | `design/coc-febaco-visual-20261019` | `710528f9bb2914110ccef68addc26c797f52d292` | Lot login non commité (`app/login/*`, `app/api/auth/login/route.ts`, `lib/auth/login-*`, tests login) + preuves locales préservés intacts |
| **FEVOCO (référence RO)** | `C:\Projets\SNDS-RDC\data\monosport\fevoco-managment` | `feature/competitions-fevoco` | `2c437e30b21faf793f018b1084b1eaf644e9341f` | `components/athletes/athlete-detail.tsx` (fiche longue sans onglets), `components/actors/record-sections.tsx` ; `athlete-transfers-panel.tsx` modifié localement hors périmètre |
| **FEBACO (référence RO)** | `C:\Projets\SNDS-RDC\data\monosport\febaco-managment` | `livraison/febaco-harmonisation-l1-l5-20261127` | `420a2cf8fe0329f4c1174fea5b230b14b4efde1f` | `app/dashboard/athletes/[id]/page.tsx` (fiche longue sans onglets harmonisée le 25/11/2026) ; `docs/reprise-febaco-2026-11-24/{acteurs-harmonisation,athletes-interfaces-harmonisation}.md` |

### Comparaison FEVOCO vs FEBACO et socle commun retenu pour COC

- **Convergence des deux références :** sur leurs fiches longues les plus récentes (`AthleteDetail` FEVOCO et `AthleteDetailPage` FEBACO), les deux dépôts partagent exactement la même grammaire visuelle :
  1. barre supérieure avec bouton `Retour à la liste` à gauche et actions autorisées à droite ;
  2. bandeau de synthèse compact (`Card`, `Avatar` réduit, nom complet `break-words`, badge de statut, sous-titre et grille de repères synthétiques en 3 colonnes sur grand écran) ;
  3. groupes de champs plats en `<dl className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2 xl:grid-cols-3">` avec lignes séparées par `border-b border-border/40`, libellés atténués (`text-muted-foreground`), valeurs lisibles (`break-words font-medium`, `font-mono` pour les identifiants), et valeurs absentes explicites (`Non renseigné` / `Non renseignée`) ;
  4. sections métier empilées verticalement sous des titres `<h2>` explicites, sans `<Tabs>`.
- **Différences légitimes écartées (non copiées dans COC) :**
  - FEVOCO intègre suppression/tombstone (`DeleteRecordButton`), `ID FIVB`, `Club actuel`, `Licence active` et `Historique des transferts/licences`.
  - FEBACO intègre `AvatarUploadModal` en bandeau (COC gère la photo dans le volet latéral d’édition), `ID FIBA`, `Catégorie d’âge`, `Numéro de licence à vie` et `Historique des affiliations/licences`.
  - Dans FEVOCO et FEBACO, les cinq autres familles utilisent encore historiquement `<Tabs>`. Dans COC, la fiche longue verticale sans onglets est généralisée de manière homogène aux **6 catégories d’acteurs** via `ActorRecordLayout`.

---

## 2. Matrice d’écart avant implémentation

| Catégorie / Section | État COC avant lot | Référence FEVOCO / FEBACO | Adaptation retenue pour COC | Données nécessaires | Impact de chargement | Validation prévue |
| --- | --- | --- | --- | --- | --- | --- |
| **En-tête & bandeau (6 catégories)** | `ActorRecordLayout` : grande carte + avatar `size-20` + nom + sous-titre + statut + `Tabs` (2 à 5 onglets) | Bandeau compact (`Avatar` réduit, nom, statut, sous-titre + grille de 3 repères synthétiques) + barre Retour/Actions | Remplacer `<Tabs>` par une page longue verticale structurée ; bandeau compact avec catégorie, statut et 2–3 repères réels COC ; conserver Retour à la liste et `Modifier` (`canWrite`) | Déjà présentes dans les props serveur | Aucun appel supplémentaire | Tests structurels + responsive mobile/desktop |
| **Identité, Coordonnées, Identifiants, Rattachement, Observations (6 catégories)** | 4 cartes `ActorInfoCard` dans l’onglet `Général` ; `nationalite` absente de la projection Athlètes alors que la colonne existe dans `ATHLETES` ; fallback absent sur `id_international` / `date_expiration_passeport` (Athlètes & Officiels) ; dates brutes non formatées | Groupes plats `<dl>` multi-colonnes (`sm:grid-cols-2 xl:grid-cols-3`), séparateurs fins, textes longs en retour à la ligne, valeurs absentes explicites | Sections verticales titrées avec icône discrète et ancres (`#identite`, `#coordonnees`, `#identifiants`, `#rattachement`, `#observations`) ; projeter `nationalite` en lecture seule sur Athlètes et ajouter les fallbacks lecture `id_international` / `date_expiration_passeport` sans changer de schéma ni d’écriture ; conserver `id_national` masqué sur `Autres` | Déjà lues côté serveur depuis `02_ACTEURS` et référentiels | Aucun appel supplémentaire | Tests unitaires de présentation, cas incomplets, textes longs, non-régression `Autres` |
| **Documents / Passeport (6 catégories)** | Onglet `Documents` avec `ActorPassportCard` (numéro, délivrance, expiration, lien PDF, bouton `MediaUploadDialog` sauf `Autres` lecture seule) | Section verticale dédiée (pas d’onglet) | Section verticale `#documents` affichée directement avec dates formatées, lien `Ouvrir` et action `Ajouter`/`Remplacer` (`canWrite && canManageMedia`) | Déjà présentes sur la ligne acteur | Aucun appel supplémentaire | Tests droits lecture seule (`Autres` et `VIEWER`) + préservation `MediaUploadDialog` |
| **Athlètes — Équipes nationales & Sélections** | 2 onglets (`Équipes nationales`, `Sélections`) mais `useAthleteSportHistory(athlete.id)` lançait `GET /api/athletes/[id]/sport-history` (11 onglets / 3 classeurs) **dès le montage** + warning ESLint `set-state-in-effect` | Sections verticales dédiées sous la fiche, sans double lecteur | 2 sections verticales `#equipes-nationales` et `#selections` alimentées par **un seul hook partagé** en **chargement différé à la demande** (bouton « Charger l’historique sportif ») ; 0 requête au montage ; annulation `AbortController` + garde anti-réponse tardive ; distinction 403 / panne / vide + Réessayer ; suppression du warning ESLint | `GET /api/athletes/[id]/sport-history` (inchangé) | **Réduction** : 0 appel au montage au lieu de 11 feuilles / 3 classeurs ; 1 seule requête partagée à la demande | Tests unitaires hook/source + lint 0 warning |
| **Officiels — Parcours institutionnel** | Onglet `Parcours` (`OfficialAffiliations` lecture seule ; édition dans le volet `Modifier`) | Section verticale dédiée | Section verticale `#parcours` directement visible (données déjà chargées côté serveur pour résoudre l’organisation du bandeau), lecture seule dans la fiche et édition préservée dans le volet `Modifier` | Déjà fournies par `officiels/[id]/page.tsx` (`OFFICIELS_AFFILIATIONS`) | Aucun appel supplémentaire | Non-régression `official-affiliation-edit-icon.test.ts` |
| **Entraîneurs, Arbitres, Médecins, Officiels — Équipes nationales** | Onglet `Équipes nationales` (`ActorNationalTeams` chargeait au montage de l’onglet) | Section verticale dédiée sans lancer toutes les requêtes au montage | Section verticale `#equipes-nationales` avec **chargement différé à la demande** (« Charger les équipes nationales »), `AbortController`, garde changement d’`actorId`, distinction 403 / panne / vide + Réessayer | `GET /api/equipes-nationales/acteurs/[id]` (inchangé) | **Préservé** : 0 appel au montage (comme l’ancien onglet fermé) | Tests unitaires du composant et de la gestion d’erreur |
| **Entraîneurs, Arbitres, Médecins, Officiels — Activités** | Onglet `Activités` (`ActorActivities` chargeait au montage de l’onglet ; route `/api/activites/acteurs/[id]` soumise à `AUT-ADM:READ`) | Section verticale dédiée respectant les droits par bloc | Section verticale `#activites` avec **chargement différé à la demande** (« Charger les activités »), contrôle UI `useCanRead("AUT-ADM")` (évite une requête 403 garantie pour un compte `AUT-SPT` seul tout en conservant le contrôle serveur), `AbortController`, garde `actorId`, distinction 403 / panne / vide + Réessayer | `GET /api/activites/acteurs/[id]` (inchangé) + `access` déjà fourni par `DashboardLayout` | **Préservé / amélioré** : 0 appel au montage, 0 appel 403 inutile sans `AUT-ADM` | Tests unitaires droits `AUT-ADM` et gestion d’erreur |
| **Autres acteurs — Entité liée** | Carte conditionnelle sous l’onglet `Général` si entité continentale/internationale ; pas de Parcours/Équipes/Activités | Section verticale dédiée, sans sections non applicables | Section verticale `#entite-liee` conservée lorsque l’entité est continentale/internationale ; `additionalSections={[]}` et `canManageMedia={false}` conservés ; distinction panne source vs acteur introuvable (ne plus convertir un échec `loadOtherActor` en `notFound()`) | Déjà lues par `loadOtherActor` | Aucun appel supplémentaire | Tests `other-actors.test.ts` + `actor-detail-harmonisation.test.ts` |
| **Liens / ancres & erreurs de page** | 0 lien `?tab=`/`#` trouvé dans le dépôt ; pas d’`error.tsx` dédié sous `app/dashboard/acteurs/` | Compatibilité d’ancres + distinction acteur introuvable / indisponible avec reprise | Prise en charge de `?tab=` / `?section=` / `#ancre` dans `ActorRecordLayout` (défilement vers la section correspondante) + ajout de `app/dashboard/acteurs/error.tsx` avec bouton Réessayer | — | Aucun appel supplémentaire | Tests unitaires `resolveActorAnchor` + présence `error.tsx` |

---

## 3. Ordre final des sections retenu (6 catégories)

Toutes les fiches détaillées d’acteurs COC utilisent désormais une **page longue verticale sans onglets** portée par `ActorRecordLayout` (`components/dashboard/actor-record-layout.tsx`) :

1. **En-tête & bandeau de synthèse** (`data-testid="actor-summary"`) : retour à la liste, action `Modifier` conditionnée à `AUT-SPT:WRITE`, avatar compact (`size-14`), nom complet (`break-words`), badge de catégorie, badge de statut, sous-titre principal et grille synthétique de 3 repères propres à la catégorie.
2. **Identité (`#identite`)** : nom complet, sexe (normalisé sans inventer), date de naissance (`JJ/MM/AAAA`), âge calculé, lieu de naissance, nationalité (projetée en lecture seule pour Athlètes depuis la colonne existante `nationalite`).
3. **Coordonnées (`#coordonnees`)** : téléphone, e-mail / adresse électronique, adresse (pleine largeur, retour à la ligne).
4. **Identifiants (`#identifiants`)** :
   - Athlètes, Entraîneurs, Arbitres, Officiels : ID national, ID fédéral, ID international (`font-mono break-all`) ;
   - Médecins : ID national, ID organisation, ID international ;
   - Autres : Identifiant technique (`id_autre_acteur_coc`), Identifiant dans l’entité, Identifiant international (`id_national` volontairement absent).
5. **Rattachement sportif ou institutionnel (`#rattachement`)** :
   - Athlètes / Entraîneurs : Fédération ;
   - Arbitres : Fédération, Grade, Date d’affiliation ;
   - Médecins : Organisation, Spécialité ;
   - Officiels : Organisation principale ;
   - Autres : Fonction ou qualité, Entité de rattachement, Fédération concernée, Catégorie d’entité (+ section `#entite-liee` si entité continentale ou internationale).
6. **Documents et passeport (`#documents`)** : N° de passeport, Délivré le, Expire le, état du PDF, lien `Ouvrir le PDF` et action `Ajouter`/`Remplacer` (`MediaUploadDialog`, uniquement si `AUT-SPT:WRITE` et `canManageMedia`, donc lecture seule conservée pour `Autres`).
7. **Sections métier applicables selon la catégorie** :
   - **Athlètes** : `#equipes-nationales` (**Équipes nationales**) et `#selections` (**Participations aux compétitions**) ;
   - **Officiels** : `#parcours` (**Parcours institutionnel**, lecture seule sur la fiche et modifiable dans le volet `Modifier`), `#equipes-nationales` (**Équipes nationales**), `#activites` (**Activités**) ;
   - **Entraîneurs, Arbitres, Médecins** : `#equipes-nationales` (**Équipes nationales**), `#activites` (**Activités**) ;
   - **Autres** : aucune section métier supplémentaire non applicable.
8. **Informations complémentaires (`#observations`)** : observations multi-lignes (`whitespace-pre-line break-words`, `Non renseignée` si vide).

---

## 4. Onglets retirés, compatibilité d’ancres et stratégie de chargement

- **Onglets retirés :** suppression complète de `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` dans `components/dashboard/actor-record-layout.tsx`. Le composant partagé `components/ui/tabs.tsx` est conservé intact pour le reste de l’application (compétitions, etc.).
- **Compatibilité des liens existants :** aucun lien `?tab=` ni `#ancre` vers les fiches acteurs n’existait dans le dépôt ; `ActorRecordLayout` prend néanmoins en charge `?tab=`, `?section=` et `#ancre` via `resolveActorAnchor` (`general`/`infos` → `#identite`, `documents` → `#documents`, `parcours` → `#parcours`, `equipes-nationales` → `#equipes-nationales`, `selections` → `#selections`, `activites` → `#activites`, `observations` → `#observations`).
- **Stratégie de chargement (anti-inflation des requêtes) :**
  - **Données principales, passeport, parcours officiel, entité liée :** déjà présents dans le rendu serveur de la fiche (0 appel client supplémentaire).
  - **Athlètes (`useAthleteSportHistory`) :** passage d’un chargement automatique au montage (11 onglets sur 3 classeurs) à un **chargement différé à la demande** (« Charger l’historique sportif »), partagé par une seule requête pour `#equipes-nationales` et `#selections`.
  - **Entraîneurs, Arbitres, Médecins, Officiels (`ActorNationalTeams`, `ActorActivities`) :** remplacement du déclencheur implicite de l’ancien onglet fermé par un **chargement différé explicite à la demande** (« Charger les équipes nationales » / « Charger les activités ») ; **0 appel secondaire au montage**.
  - **Protection navigation rapide et erreurs :** chaque chargeur secondaire utilise `AbortController` en nettoyage d’effet et lie son état à `actorId` (`store.actorId === actorId`) afin d’empêcher tout flash ou écrasement par une réponse tardive d’un acteur précédent. Les erreurs distinguent accès refusé (`401`/`403`, sans bouton trompeur) et indisponibilité (`5xx`/réseau, avec bouton « Réessayer »), sans jamais afficher « Aucune donnée » sur une panne.
  - **Erreurs de fiche serveur :** `app/dashboard/acteurs/autres/[id]/page.tsx` ne transforme plus une panne de `loadOtherActor` en `notFound()` ; une frontière `app/dashboard/acteurs/error.tsx` propose une reprise (« Réessayer »).

---

## 5. Droits et contrats préservés

- Aucune modification des routes API, des validations serveur, des formulaires latéraux (`Sheet`), de `proxy.ts`, des sessions, des permissions `AUT-SPT`/`AUT-ADM` ou des classeurs Google Sheets.
- `DashboardAccessProvider` (`components/dashboard/access-context.tsx`) expose désormais `useCanRead` sur le même objet `access` déjà calculé côté serveur dans `app/dashboard/layout.tsx` ; `ActorActivities` vérifie `useCanRead("AUT-ADM")` pour éviter d’émettre une requête 403 inutile lorsqu’un compte `AUT-SPT` n’a pas le bloc `AUT-ADM` (la garde serveur sur `/api/activites/acteurs/[id]` reste inchangée).
- `Autres` conserve `id_national` absent, `canManageMedia={false}` et `additionalSections={[]}`.
- `Officiels` conserve `#parcours` en lecture seule sur la fiche et l’édition des affiliations dans le volet `Modifier`.
- Les travaux locaux préexistants (lot login `app/login/*`, `app/api/auth/login/route.ts`, `lib/auth/login-*`, preuves locales) et les dépôts de référence FEVOCO/FEBACO sont restés strictement intacts.

---

## 6. Fichiers créés et modifiés (périmètre exclusif de ce lot)

### Créés
- `lib/acteurs/detail-presentation.ts` : helpers purs de présentation (`shownValue`, `actorInitials`, `formatActorDate`, `formatActorSex`, `classifySecondaryLoadError`, `resolveActorAnchor`).
- `app/dashboard/acteurs/error.tsx` : frontière d’erreur avec distinction panne / introuvable et bouton Réessayer.
- `tests/unit/actor-detail-harmonisation.test.ts` : tests unitaires de présentation, structure verticale des 6 fiches, chargement différé, annulation, droits et ancres.
- `docs/interfaces/harmonisation-fiches-acteurs-2026-11-30.md` : présent rapport.

### Modifiés
- `components/dashboard/access-context.tsx`
- `components/dashboard/actor-record-layout.tsx`
- `components/dashboard/athlete-sport-history.tsx`
- `components/dashboard/actor-national-teams.tsx`
- `components/dashboard/actor-activities.tsx`
- `app/dashboard/acteurs/athletes/[id]/page.tsx` et `athlete-detail-client.tsx`
- `app/dashboard/acteurs/entraineurs/[id]/entraineur-detail-client.tsx`
- `app/dashboard/acteurs/arbitres/[id]/arbitre-detail-client.tsx`
- `app/dashboard/acteurs/medecins/[id]/medecin-detail-client.tsx`
- `app/dashboard/acteurs/officiels/[id]/page.tsx` et `officiel-detail-client.tsx`
- `app/dashboard/acteurs/autres/[id]/page.tsx` et `other-actor-detail-client.tsx`
- `tests/unit/other-actors.test.ts`

---

## 7. Contrôles réellement exécutés et limites

| Contrôle | Commande / Périmètre | Résultat |
| --- | --- | --- |
| **Tests unitaires Acteurs, Droits & Harmonisation** | 16 fichiers (`actor-detail-harmonisation`, `athlete-sport-history`, `other-actors`, `athlete-*`, `actor-*`, `official-*`, `authorization*`, `route-policy`) | **61/61 réussis** (0 échec) |
| **Non-régression Login & Navigation** | 5 fichiers (`login-config`, `login-navigation`, `login-messages`, `dashboard-navigation`, `navigation-snapshot`) | **18/18 réussis** (0 échec) |
| **Tests CPU Navigation & Activités/Documents** | `navigation-access`, `unavailable-navigation`, `activities-documents` | **10/10 réussis** (0 échec) |
| **ESLint ciblé (16 fichiers du lot)** | `eslint --no-cache` | **0 erreur, 0 avertissement** |
| **ESLint global dépôt** | `eslint app components lib proxy.ts` | **0 erreur, 0 avertissement** (dernier warning préexistant `athlete-sport-history.tsx:27` éliminé) |
| **TypeScript complet** | `node node_modules/typescript/bin/tsc --noEmit --incremental false` | **Réussi** (code 0, 0 erreur) |
| **Hygiène du diff** | `git diff --check` sur le périmètre du lot | **Réussi** (code 0) |
| **Intégrité des références** | `git status --short` sur FEVOCO et FEBACO | **Inchangés** |

### Limites et réserves
- **Build Next.js complet non exécuté dans le bac à sable :** `app/layout.tsx` charge `next/font/google` (téléchargement réseau bloqué en sandbox) et un build local toucherait `.next`/`next-env.d.ts` alors que le lot login non commité est présent dans le working tree. Le contrôle de types complet (`tsc --noEmit --incremental false`) et le lint global ont toutefois passé sans erreur ni avertissement.
- **Vérification visuelle navigateur non exécutée :** aucun outil navigateur n’était disponible dans cette session ; aucune capture ordinateur/mobile ni vérification pixel/contraste réelle n’est revendiquée.
- **Recette authentifiée et données réelles non exécutées :** aucun serveur démarré, aucune session créée, aucune lecture/écriture Google Sheets/Drive, aucun commit, push ou déploiement.
- **Mapping d’écriture Athlètes / Officiels :** les fallbacks lecture ajoutés (`id_international`, `date_expiration_passeport`) corrigent l’affichage sans toucher aux contrats d’écriture `PUT /api/athletes` et `PUT /api/officiels`, dont les clés legacy devront être confirmées contre les en-têtes live avant modification.

