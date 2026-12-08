# Complétude de la modification Fédération — 30 novembre 2026

Base COC : branche design/coc-febaco-visual-20261019, SHA 710528f9bb2914110ccef68addc26c797f52d292. Chemin vérifié. Les modifications locales login, acteurs et Fédération sont conservées ; aucune autre application modifiée.

## Écart avant implémentation

| Information affichée | Source / champ | Nature | Modifiable | Contrôle avant | Serveur avant | Adaptation retenue |
| --- | --- | --- | --- | --- | --- | --- |
| Nom | ENTITES.nom_officiel via id_entite | A | Oui | Lecture seule | Ignoré | Champ Nom, écriture de l’entité liée |
| Sigle | ENTITES.sigle | A | Oui | Lecture seule | Ignoré | Champ Sigle, même source |
| Catégorie | ENTITES.id_categorie_entite → CATEGORIES_ENTITES | A/C | Oui, choix explicite | Libellé seul | Ignoré | Sélecteur d’identifiants, historique conservé |
| Sport | FEDERATIONS.id_sport → SPORTS | C/D | Protégé dans ce parcours | Lecture seule | Ignoré | Conserver : changement affecterait les structures et affiliations sportives, sans contrat de migration |
| Reconnaissance ministère et date | FEDERATIONS.statut_reconnaissance_ministere, date_reconnaissance_nationale | A | Oui | Présent | Raccordé | Préserver, validation des changements |
| Affiliation COC et date | FEDERATIONS.statut_affiliation_coc, date_affiliation_coc | A | Oui | Présent | Raccordé | Préserver, oui/non/vide distincts |
| Rattachements et dates | FEDERATIONS.id_entite_continentale, date_affiliation_continentale, id_entite_internationale, date_affiliation_internationale | A/D | Relation et dates uniquement | Présent | Raccordé | Historique inchangé accepté ; pas d’édition des coordonnées de l’entité externe |
| Noms et coordonnées continentales/internationales | ENTITES des références associées | C/D | Autre entité | Absent | Hors mutation | Lecture seule ; ne jamais écrire sur une entité tierce depuis ce formulaire |
| Statut | FEDERATIONS.statut | A | Oui | Présent | Raccordé | Préserver |
| Adresse | ENTITES.adresse_siege | A | Oui | Absent | Ignoré | Coordonnées, pleine largeur |
| Téléphone | ENTITES.telephone | A | Oui | Absent | Ignoré | Coordonnées |
| E-mail | ENTITES.email | A | Oui | Absent | Ignoré | Coordonnées, validation |
| Site web | ENTITES.site_web | A | Oui | Absent | Ignoré | Coordonnées, HTTP(S), sans recopier des données d’acteurs |
| Observations | FEDERATIONS.observations (ancien repli ENTITES.observations) | A | Oui | Présent | Raccordé | Corriger le repli pour qu’un effacement explicite reste vide |
| Logo | FEDERATIONS.logo_drive_id/url | E | Outil dédié | Hors formulaire | Route logo existante | Lien vers paramètres, pas d’écriture d’URL libre |
| Identifiants Fédération/entité | FEDERATIONS.id_federation/id_entite | B | Non | Contexte | Protégés | Aucun recalcul ni changement |
| Personnes de contact | PERSONNES_CONTACT_ENTITES + acteurs | D | Désignation par parcours dédié | Paramètres | API contacts | Lien explicite, aucune copie d’identité personnelle |
| Hiérarchie, ligues, ententes, clubs | Classeur territorial | D | Paramètres territoriaux | Parcours dédié | Routes existantes | Conserver |
| Effectifs des niveaux | Longueurs des collections configurées | F | Non | Aucun | Aucun | Agrégats calculés, pas de champ |
| Tous les éléments en lecture seule | AUT-SPT | G | Selon droits | Pas de déclencheur | Refus 403 | Préserver |

Aucune discipline ni date de création dans le contrat/mapping Fédération actuel ; aucun champ ou colonne créé. La création reste un composant et un endpoint distincts.

Le contrat PUT {id,row} reste partiel et compatible ; seul le formulaire enverra ses différences. Les champs absents ne seront jamais vidés. Les cellules FEDERATIONS et ENTITES ciblées seront prévalidées et regroupées dans une seule requête Google, sans écriture séquentielle de deux sauvegardes indépendantes. Validation sur fixtures uniquement.

## Adaptations réalisées

Sept champs éditables ajoutés : nom officiel, sigle, catégorie (identifiant), adresse du siège, téléphone, e-mail, site web. Les dix champs administratifs restent présents. Les quatre dates restent des chaînes ISO sans conversion de fuseau ; une date historique non ISO reste affichée et acceptée tant qu’elle n’est pas modifiée. Le nom modifié ne peut pas être vide, le sigle est facultatif. Validation client et serveur des coordonnées et des dates réellement modifiées. Les noms/sigles sont vérifiés contre les autres entités pour éviter un doublon, comme à la création.

Le sport est conservé en lecture seule, avec son identifiant si son libellé manque : les équipes territoriales et les affiliations utilisent ce rattachement. Cette mission n’introduit pas de migration sportive. Catégorie et libellé sont désormais séparés dans les données de lecture : seul id_categorie_entite est transmis, jamais le libellé résolu. Les options proviennent de CATEGORIES_ENTITES déjà lu par les deux pages ; aucune requête à l’ouverture, aucun chargement d’acteurs ou d’équipes nationales ajouté.

Cinq sections numérotées : 01 Identification ; 02 Reconnaissance nationale ; 03 Rattachements ; 04 Coordonnées ; 05 Informations administratives. Adresse, site et observations disposent de la largeur utile. Le panneau droit de 672 px, son défilement, ses actions et sa gestion du focus sont conservés. Le formulaire de création reste distinct et inchangé.

Les observations conservent le repli historique de lecture sur ENTITES. Une modification ordinaire écrit seulement FEDERATIONS.observations et préserve une observation distincte de l’entité. Un effacement explicite efface aussi le repli ENTITES.observations lorsqu’il existe, afin que l’ancien texte ne réapparaisse pas à la relecture. Aucun autre champ n’est vidé.

Le PUT /api/federations/identification conserve {id,row}, sa permission AUT-SPT:WRITE et le support des requêtes partielles. Le formulaire envoie uniquement ses différences. Les anciennes requêtes de ligne complète restent acceptées : comparaison aux valeurs actuelles et filtrage des champs protégés/dérivés. Une valeur historique identique à la source n’est pas revalidée comme une nouvelle référence.

Le nouveau service sépare les cellules FEDERATIONS des cellules de son ENTITES liée. L’adaptateur opt-in updateSheetRecords vérifie toutes les lignes physiques et colonnes nécessaires avant une seule requête values.batchUpdate RAW. Colonne absente ou dupliquée, ligne absente ou ambiguë : refus complet avant tout appel d’écriture. Les lignes vides physiques ne décalent pas la cible. Les anciennes fonctions d’écriture et leurs consommateurs restent inchangés. Les caches existants sont invalidés ; aucun cache ou polling supplémentaire.

Une réponse réseau perdue reste une sauvegarde non confirmée, sans prétendre annuler une écriture. Les erreurs de validation exposent un champ et un message public ; les erreurs techniques restent génériques (503). Le brouillon et le panneau restent ouverts. Double soumission et fermeture pendant envoi bloquées. Succès confirmé : un router.refresh, avec avertissement distinct si revalidatePath échoue après la sauvegarde. La réouverture immédiate utilise le dernier brouillon confirmé comme nouvelle base, pour ne pas renvoyer les modifications précédentes.

Logo et personnes de contact : lien vers les paramètres depuis le formulaire. Action Gérer les personnes de contact ajoutée à la section concernée de la fiche, réservée aux droits de modification. Les coordonnées des acteurs restent dans leurs fiches ; aucune donnée personnelle n’est dupliquée dans ENTITES.

## Fichiers concernés

- components/dashboard/federation-edit-sheet.tsx
- app/dashboard/federations/[id]/page.tsx
- app/dashboard/federations/[id]/parametres/parametres-client.tsx
- app/api/federations/[resource]/route.ts (branche identification seulement)
- lib/federations/edit-model.ts, edit.ts, types.ts, detail.ts, data.ts
- lib/google/sheets.ts (nouvel adaptateur opt-in seulement)
- tests/helpers/federation-identification.cjs, federation-sheet-batch.cjs, federation-editor-preview.cjs
- tests/unit/federation-identification.test.ts, federation-sheet-batch.test.ts
- scripts/verify-federation-editor.cjs

## Vérifications

25 tests ciblés réussis : identification, vrai mapper et relecture sur données simulées, adaptateur Sheets fermé, création, logo et structure. Sont notamment couverts : un seul champ, conservation des autres, modifications mixtes, oui/non/vide, dates invalides et sans décalage, anciennes références, coordonnées, effacement d’observations, doublons, 403 avant lecture, indisponibilité, écritures groupées et invalidation refusée après succès.

TypeScript sans émission et lint complet réussis. Première recette navigateur de 27 scénarios réussie ; répétition finale et build consignés ci-dessous après exécution. Les seuls services utilisés dans ces tests sont des adaptateurs fermés et des fixtures ; aucun identifiant Google réel, aucune écriture de classeur, aucun compte réel. Les données simulées sont signalées dans les captures. Clavier mobile physique et session authentifiée réelle non vérifiés.

## Détail des informations issues d’autres parcours

Les lignes suivantes complètent la matrice pour les données répétées dans les deux cartes de rattachement. Pour chacune : contrôle absent du formulaire national, écriture directe interdite par sa whitelist, aucune duplication ; seule la relation et sa date appartiennent à la Fédération.

| Information affichée | Source exacte | Nature | Modifiable ici | Contrôle / serveur / écart | Adaptation |
| --- | --- | --- | --- | --- | --- |
| Nom continental | ENTITES[id_entite_continentale].nom_officiel | C/D | Non | Aucun / exclu / aucun manque légitime | Résolution de la relation |
| Sigle continental | ENTITES[id_entite_continentale].sigle | C/D | Non | Aucun / exclu | Lecture seule |
| Adresse continentale | ENTITES[id_entite_continentale].adresse_siege | D | Non | Aucun / exclu | Lecture seule |
| Téléphone continental | ENTITES[id_entite_continentale].telephone | D | Non | Aucun / exclu | Lien tel conservé |
| E-mail continental | ENTITES[id_entite_continentale].email | D | Non | Aucun / exclu | Lien mailto conservé |
| Site continental | ENTITES[id_entite_continentale].site_web | D | Non | Aucun / exclu | Lien externe conservé |
| Nom international | ENTITES[id_entite_internationale].nom_officiel | C/D | Non | Aucun / exclu | Résolution de la relation |
| Sigle international | ENTITES[id_entite_internationale].sigle | C/D | Non | Aucun / exclu | Lecture seule |
| Adresse internationale | ENTITES[id_entite_internationale].adresse_siege | D | Non | Aucun / exclu | Lecture seule |
| Téléphone international | ENTITES[id_entite_internationale].telephone | D | Non | Aucun / exclu | Lien tel conservé |
| E-mail international | ENTITES[id_entite_internationale].email | D | Non | Aucun / exclu | Lien mailto conservé |
| Site international | ENTITES[id_entite_internationale].site_web | D | Non | Aucun / exclu | Lien externe conservé |
| Nom du contact | Identité de l’acteur référencé par PERSONNES_CONTACT_ENTITES | C/D | Non | Parcours Acteur | Aucune copie dans ENTITES |
| Type du contact | TYPES_ACTEURS + id_type_acteur | C/D | Désignation seulement | Paramètres contacts | Parcours dédié conservé |
| Fonction du contact | PERSONNES_CONTACT_ENTITES.fonction_contact | D | Paramètres | API contacts distincte | Action Gérer les personnes de contact |
| Téléphone du contact | Coordonnées de l’acteur référencé | C/D | Non | Parcours Acteur | Ne pas confondre avec téléphone national |
| E-mail du contact | Coordonnées de l’acteur référencé | C/D | Non | Parcours Acteur | Ne pas confondre avec e-mail national |
| Principal / secondaire | PERSONNES_CONTACT_ENTITES.est_contact_principal | D | Paramètres | API contacts distincte | Parcours dédié conservé |
| Statut du contact | PERSONNES_CONTACT_ENTITES.statut | D | Paramètres | API contacts distincte | Parcours dédié conservé |
| Niveaux de hiérarchie | HIERARCHIE.id_type_structure / niveau_hierarchique → TYPES_STRUCTURE | C/D | Paramètres | Ressource hiérarchie | Aucun champ dans l’identité Fédération |
| Nombre de ligues | Collection LIGUES filtrée par id_federation | F | Non | Calcul | Aucun champ d’écriture |
| Nombre d’ententes | Collection ENTENTES filtrée par id_federation | F | Non | Calcul | Aucun champ d’écriture |
| Nombre de cercles | Collection CERCLES filtrée par id_federation | F | Non | Calcul | Aucun champ d’écriture |
| Nombre de clubs | Collection CLUBS filtrée par id_federation | F | Non | Calcul | Aucun champ d’écriture |
| Nombre d’équipes territoriales | Collection EQUIPES filtrée par id_federation | F | Non | Calcul | Aucun changement de ce parcours ; aucune équipe nationale |
| Nom dans les tableaux | LIGUES.nom_ligue / ENTENTES.nom_entente / CLUBS.nom_club | D | Paramètres | Ressources territoriales existantes | Aucun deuxième point d’écriture |
| Sigle / pseudo dans les tableaux | LIGUES.sigle_ligue / ENTENTES.sigle_entente / CLUBS.sigle_club | D | Paramètres | Ressources territoriales existantes | Alias de lecture conservés |
| Parent Ligue / Entente | Relations id_structure_parent_coc résolues | C/D | Paramètres | Ressources territoriales existantes | Ne pas écrire le libellé résolu |
| Téléphone dans les tableaux | LIGUES/ENTENTES/CLUBS.telephone | D | Paramètres | Ressources territoriales existantes | Distinct du téléphone national |
| E-mail dans les tableaux | LIGUES/ENTENTES/CLUBS.email | D | Paramètres | Ressources territoriales existantes | Distinct de l’e-mail national |
| Statut dans les tableaux | LIGUES/ENTENTES/CLUBS.statut | D | Paramètres | Ressources territoriales existantes | Distinct du statut Fédération |

Les dates continentale/internationale sont couvertes par les quatre champs propres à FEDERATIONS dans la matrice initiale. Les tableaux ne montrent que les niveaux déjà configurés par le modèle existant. Aucun élargissement de leur contenu ni de leurs lectures dans ce lot.

## Résultat final des contrôles

- Recette finale : **27 scénarios navigateur réussis**, puis captures mobiles normales réussies. Aucune requête API inattendue et aucune erreur JavaScript. Données et mutations exclusivement simulées. Captures initiale/coordonnées/administration mobiles examinées visuellement ; actions accessibles, champs sur une colonne et défilement du corps indépendant.
- **25 tests ciblés réussis**. **ESLint complet réussi** avant les changements concurrents ; contrôle ESLint ciblé final consigné après exécution.
- TypeScript global initial réussi. Ensuite, des modifications concurrentes non liées à ce lot sont apparues dans `lib/equipes-nationales/types.ts`, `staff-roles.ts` et `validation.ts` (absentes du statut initial de cette mission). Elles retirent notamment des propriétés attendues par les consommateurs d’équipes nationales.
- **Build global exécuté : compilation réussie, échec au typage hors périmètre**. Nouvelle exécution TypeScript globale : mêmes erreurs dans `app/dashboard/equipes-nationales`, `components/dashboard/campaign-selections.tsx`, `lib/competitions/data.ts`, `lib/equipes-nationales/data.ts` et tests associés. Détails dans `federation-modification-preuves-2026-11-30/typescript-hors-perimetre.txt`. Ces fichiers n’ont pas été modifiés pour contourner l’échec.
- **TypeScript ciblé final du bloc Fédérations réussi** : `node node_modules/typescript/bin/tsc --project .cache/tsconfig.federation-completude.json`. Cette configuration temporaire étend le tsconfig existant et inclut les routes/pages Fédérations, composants federation-*, lib/federations et lib/google/sheets avec leurs dépendances. Aucune option de typage affaiblie, aucune modification du tsconfig de l’application.
- Les fichiers générés next-env.d.ts et tsconfig.tsbuildinfo sont restaurés à leur état juste avant le build. Aucune désactivation des vérifications Next.js et aucun build déclaré réussi après son échec.

Limite restante : un build global vert dépend de la finalisation des modifications concurrentes d’équipes nationales, explicitement exclues de cette mission. Le formulaire et son raccordement sont vérifiés localement sur fixtures. Aucune session réelle, écriture Google, publication, commit ou push ; les serveurs de fixture sont fermés par leurs recettes.

| Champ / section | Auparavant | Désormais | Vérification |
| --- | --- | --- | --- |
| Nom / Identification | Lecture seule | Champ relié à ENTITES.nom_officiel | Préremplissage, validation, mutation et relecture simulées |
| Sigle / Identification | Lecture seule | Champ facultatif relié à ENTITES.sigle | Mutation et relecture simulées ; identifiant immuable |
| Catégorie / Identification | Libellé seul | Sélecteur de CATEGORIES_ENTITES, identifiant enregistré | Historique inconnu, choix et relecture simulés |
| Adresse / Coordonnées | Aucun champ | Champ pleine largeur relié à ENTITES | Préremplissage et relecture simulés |
| Téléphone / Coordonnées | Aucun champ | Champ relié à ENTITES | Préremplissage, deuxième sauvegarde limitée à ce seul champ |
| E-mail / Coordonnées | Aucun champ | Champ relié à ENTITES, validation client/serveur | Relecture et erreur associée/focalisée |
| Site web / Coordonnées | Aucun champ | Champ relié à ENTITES, HTTP(S) | Relecture et refus de protocole invalide |
| Reconnaissances, dates, statut | Dix champs existants | Conservés, différences seulement et anciennes valeurs préservées | Oui/non/vide, dates, erreurs, double soumission |
| Observations | Texte multiligne avec repli historique | Conservé ; effacement explicite durable | Texte long, relecture et absence de réapparition |
| Logo et personnes de contact | Outils dédiés dans Paramètres | Outils conservés, accès explicite depuis le formulaire et la section contacts | Lien et non-régression logo |
| Sport, identifiants, agrégats | Lecture seule | Protection conservée et justifiée | Whitelist serveur, aucune écriture détournée |

ESLint ciblé final et git diff --check des fichiers suivis concernés : réussis. Aucun fichier hors Fédérations n’a été corrigé pour rendre le build artificiellement vert.
