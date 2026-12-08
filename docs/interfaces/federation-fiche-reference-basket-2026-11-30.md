# Fiche Fédération COC — référence Club FEBACO

30 novembre 2026. Cette composition remplace l’essai sans cartes décrit dans `federation-fiche-compacte-2026-11-30.md`, écarté par l’utilisateur.

Référence en lecture seule : `data/monosport/febaco-managment`, SHA `420a2cf8fe0329f4c1174fea5b230b14b4efde1f`, seul fichier local non suivi `debug.log`. Vue réellement montée : `app/dashboard/clubs/[id]/page.tsx`, composant `components/dashboard/detail-card.tsx`, rapport `docs/reprise-febaco-2026-11-24/club-detail-harmonisation.md` et capture `club-detail-preuves/club-1440.png` consultés. Base COC : `710528f9bb2914110ccef68addc26c797f52d292`, branche `design/coc-febaco-visual-20261019`. Modifications locales préexistantes conservées.

| Élément | Écart COC | Adaptation fidèle à Club FEBACO | Validation |
| --- | --- | --- | --- |
| Identité | Placée dans les informations générales | Bandeau distinct avec logo, nom, sigle et statut existants | Contrôle visuel |
| Informations | Sections sans cartes, pleine largeur | Quatre cartes en deux rangées ; informations générales / coordonnées, continental / international | Largeur, hauteur et alignement identiques par paire vérifiés dans le navigateur |
| Lignes | Séparateurs et valeurs à gauche | Labels sobres, valeurs à droite, même rythme vertical | 1440, 1024, 390, 320 px |
| Contacts | Section simple | Carte pleine largeur sans seconde carte imbriquée | Données simulées |
| Structure | Compteurs en texte et tableaux sans cartes | Compteurs homogènes des seuls niveaux configurés et tableaux pleine largeur en cartes | Recherche et pagination |

Adaptations COC : reconnaissance ministérielle et affiliation olympique, rattachements continental/international et coordonnées conservés ; aucun champ Club ou indicateur d’athlètes ajouté. Hauteurs égales par rangée sur ordinateur, hauteur naturelle sur mobile pour éviter des espaces inutiles. Textes longs autorisés à revenir à la ligne, sans troncature des données. Logo existant sans modification ni déformation.

Fichiers : `app/dashboard/federations/[id]/page.tsx`, `components/dashboard/federation-structure-section.tsx`, fixture `tests/helpers/federation-editor-preview.cjs`, recette `scripts/verify-federation-detail.cjs`. L’option contacts embedded du lot précédent reste utilisée. Aucun changement métier, de permission, de chargement, de mutation ou de référentiel. Aucun accès ni écriture Sheets/Drive.

Vérifications réussies : TypeScript sans émission, lint complet, 10 tests ciblés identification/structure/présentation ; navigateur avec quatre dimensions et assertions d’égalité de taille par rangée, absence de débordement horizontal du document, recherche et pagination. Captures dans `federation-fiche-preuves-2026-11-30`. Données et services simulés ; composants de fiche, contacts et structure réels. Pas de validation sur un compte réel ni de clavier mobile physique. Aucun commit, push ou déploiement.

Build final réussi : compilation, TypeScript et génération des 43 pages avec deux workers. Aucun serveur applicatif lancé ou arrêté pour ce lot.
