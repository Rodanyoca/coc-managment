# Fédération : rattachements continentaux et internationaux

## Rapport d’écart avant correction

Le volet `components/dashboard/federation-edit-sheet.tsx` demandait directement `id_entite_continentale` et `id_entite_internationale`. Les dates d’affiliation étaient déjà présentes. La fiche détaillée résolvait les organismes, mais le volet n’exposait ni leur liste ni un parcours de création.

Sources vérifiées : `AGENTS.md`, guides Next.js locaux `route.js` et `use client`, `docs/interfaces/federations.md`, `federation-modification-completude-2026-11-30.md`, `docs/mappings/google-sheets-workbooks.md`, documentation des habilitations LOT 2, services `lib/federations/{creation,edit,detail,data}.ts` et formulaire `federation-create-sheet.tsx`.

Le formulaire de création utilisait déjà `CATEN002` pour les organismes continentaux et `CATEN003` pour les internationaux. Aucune feuille autonome d’organismes ni aucun service de création autonome n’était présent. La documentation des habilitations réserve la gestion des référentiels aux super-administrateurs, même si la modification d’une fédération relève de `AUT-SPT:WRITE`.

## Modèle conservé et services réutilisés

- Classeur `00_REFERENTIELS`, configuré par `GOOGLE_SHEETS_REFERENTIEL_SPREADSHEET_ID`.
- Options issues de `ENTITES` : `id_entite`, `id_categorie_entite`, `nom_officiel`, `sigle`.
- Catégories contrôlées dans `CATEGORIES_ENTITES.id_categorie_entite` avant création. Aucun identifiant de catégorie ajouté.
- Deux rattachements uniques dans `FEDERATIONS` : `id_entite_continentale` et `id_entite_internationale`. Le nom et le sigle servent à l’affichage, jamais à remplacer la valeur technique.
- `date_affiliation_continentale`, `date_affiliation_internationale`, statuts, observations et autres champs du brouillon sont conservés dans leur emplacement existant.
- Popover Radix et Command/cmdk du SaaS : recherche, options, navigation clavier, Entrée, Échap, restauration du focus. Portail au-dessus du volet (`z-[60]`), largeur liée au déclencheur, hauteur bornée.
- Génération `nextSequentialId(..., "id_entite", "RDCENT")`, lectures et écritures de `lib/google/sheets.ts`, client HTTP `apiFetch`, notifications Sonner, sauvegarde partielle `updateFederationIdentification` et relecture de la fiche existantes.

## Recherche et conservation des données

`federation-organism-select.tsx` partage une seule lecture `GET /api/federations/organismes` entre les deux sélecteurs. Les options sont conservées pendant la vie du volet et filtrées localement par catégorie, nom et sigle, sans casse ni accents. Aucune requête par caractère, aucun polling. La fermeture annule la lecture en cours ; la réouverture démarre une lecture indépendante, sans réutiliser la promesse HTTP annulée. Une réponse tardive ne modifie pas le nouvel état.

Les états chargement, liste disponible, aucun résultat et erreur de source sont distincts. Un échec de lecture propose de réessayer et n’offre jamais une création comme si la liste était vide. L’identifiant enregistré n’est jamais modifié au chargement. Le libellé connu reste visible pendant l’attente ; une référence absente ou relevant d’une mauvaise catégorie est signalée sans effacement. « Non renseigné » est un choix explicite de l’utilisateur.

La mutation fédération vérifie la catégorie des seuls rattachements modifiés : les références historiques inchangées restent conservées. Les noms continentaux et internationaux sont également résolus dans `loadFederationDetail`; la fiche affiche déjà les noms et sigles des entités liées.

## Création depuis une recherche sans résultat

L’action explicite « Ajouter un organisme continental/international » ouvre un petit groupe de champs dans la section, sans formulaire HTML imbriqué. Le nom est prérempli depuis la recherche ; le sigle reste facultatif. La catégorie découle du sélecteur, le statut initial `ACTIF` reprend la convention de création existante. Les autres colonnes ENTITES sont laissées vides, sans ajout de données ou de colonnes.

`POST /api/federations/organismes` vérifie la session et les droits côté serveur, puis valide le type, le nom obligatoire, le sigle, la catégorie existante et les colonnes indispensables d’ENTITES. Une lecture fraîche contrôle les doublons selon la règle déjà utilisée par la création de fédération : nom officiel identique ou sigle non vide identique, après trim et sans distinction de casse, sur toutes les entités. Une correspondance dans la bonne catégorie est proposée à la sélection ; une correspondance d’une autre catégorie ne peut pas être rattachée dans le mauvais champ.

Après écriture confirmée, l’option est ajoutée localement et sélectionnée. La notification précise qu’il reste à enregistrer la fédération. Annuler le volet ne supprime pas l’organisme créé. Un échec conserve les champs ; une réponse perdue ne produit pas de faux succès et invite à rechercher avant de réessayer. Les doubles soumissions sont bloquées par un verrou synchrone et un état occupé ; la sauvegarde et la fermeture du volet sont bloquées pendant la création.

## Autorisations

- Lecture des options : `AUT-SPT:READ`.
- Modification de la fédération : `AUT-SPT:WRITE`, inchangé.
- Création d’un organisme du référentiel : session activée, super-administrateur, profil autre que `VIEWER`, comme les paramètres de référentiels existants. Le serveur ne se fie pas au bouton masqué.
- Le GET retourne la capacité effective `canCreate` sans mise en cache HTTP. Un administrateur sportif ordinaire peut sélectionner un organisme existant mais ne reçoit pas de droit supplémentaire de création.
- Aucun changement de politique d’accès et aucune intervention dans les équipes nationales.

## Vérifications sur données simulées

Commande unitaire : `node --test tests/unit/federation-organisms.test.ts tests/unit/federation-identification.test.ts tests/unit/federation-sheet-batch.test.ts` : **23 tests réussis**. Couverture : recherches, catégories, créations, génération d’ID, doublons, concurrence dans le processus, schéma incomplet, erreurs de source/écriture/confirmation, droits, sauvegarde partielle, préservation des dates/observations, noms et sigles relus.

Commande navigateur : `node scripts/verify-federation-organisms.cjs`. Le script utilise les vrais composants React dans la fixture isolée existante `federation-editor-preview.cjs`; toutes les API sont interceptées. Onze scénarios couvrent préremplissage, clavier/Échap et focus de création, recherche, créations continentale/internationale, sélection automatique, annulation, échec de création, doublon concurrent, indisponibilité, référence introuvable, droits limités, chargement, fermeture/réouverture pendant une lecture et mobile 390 px. Les captures et résultats restent dans `.cache/federation-editor/`, sans données réelles.

Résultat final : **11 scénarios navigateur réussis**, aucune erreur JavaScript ni requête inattendue. Capture mobile inspectée. `npx.cmd tsc --noEmit --incremental false` réussit sur le dépôt complet. ESLint ciblé sur les sept fichiers applicatifs créés/modifiés réussit sans erreur ni avertissement. `git diff --check` ne signale pas d’erreur d’espacement. Les vérifications lourdes finales (compilation de fixture/navigateur puis TypeScript puis lint) ont été exécutées successivement.

## Limites

Google Sheets ne fournit pas de contrainte d’unicité transactionnelle. Le nouveau chemin sérialise les créations au sein d’un processus et vérifie les doublons sur lecture fraîche ; cela ne constitue pas un verrou entre plusieurs instances ni avec un autre chemin d’écriture concurrent. Le même générateur séquentiel que le projet est conservé. Une garantie distribuée exigerait un mécanisme de stockage/verrouillage distinct, hors de ce lot.

Aucune recette ne crée de données dans les classeurs réels. Aucun commit, push, déploiement ou changement manuel de classeur n’est effectué. Le build complet n’est pas requis par AGENTS.md ; la fixture compile les composants modifiés pour la recette navigateur.
