# Fiche Fédération — présentation compacte, 30 novembre 2026

Périmètre confirmé : fiche Fédération uniquement. Base COC `710528f9bb2914110ccef68addc26c797f52d292`, branche `design/coc-febaco-visual-20261019`. Travaux locaux préexistants conservés.

| Élément | Avant | Adaptation |
| --- | --- | --- |
| Informations et coordonnées | Cartes et grilles verticales espacées | Sections titrées et listes descriptives à deux colonnes titre / donnée |
| Rattachements | Cartes, sous-titres répétés et états vides de 256 px | Lignes compactes ; absence de lien distinguée de référence introuvable |
| Contacts | Carte imbriquée | Option embedded locale ; présentation habituelle conservée ailleurs |
| Structure | Carte de hiérarchie, mini-cartes de compteurs, cartes de tableaux | Hiérarchie et compteurs en ligne, sections simples et tableaux sans ombre |

Logo, données, badges de statut, liens, permissions, bouton Modifier, panneau latéral et paramètres territoriaux conservés. Aucun changement de contrat, de chargement ou de mutation ; aucune écriture de données réelles.

Fichiers modifiés pour cette adaptation :
- app/dashboard/federations/[id]/page.tsx
- components/dashboard/entity-contacts-section.tsx (option compatible avec les autres consommateurs)
- components/dashboard/federation-structure-section.tsx
- tests/helpers/federation-editor-preview.cjs (option de fixture)
- scripts/verify-federation-detail.cjs

Contrôles réussis : TypeScript sans émission ; lint complet ; 8 tests unitaires identification/structure ; 2 tests ciblés de présentation ; ouverture du panneau de modification dans le navigateur. Vérification de la fiche à 1440, 1024, 390 et 320 px : données affichées, aucun composant Card, aucune largeur de page débordante, recherche et pagination opérationnelles, aucune erreur JavaScript. Captures et résultats dans federation-fiche-preuves-2026-11-30. Capture mobile examinée visuellement.

Les composants de fiche, contacts et tableaux sont réels dans la fixture ; les données, le logo et les services serveur sont simulés. Seule la lecture simulée des contacts est déclenchée côté navigateur. Aucun accès Sheets/Drive, aucune sauvegarde réelle, aucun test de clavier physique mobile.

Build de production réussi : compilation, TypeScript et génération des 43 pages avec deux workers. Captures ordinateur et mobile examinées. Aucun serveur de fixture laissé en fonctionnement.

Composition remplacée à la demande de l’utilisateur par federation-fiche-reference-basket-2026-11-30.md : cartes alignées selon la fiche Club FEBACO.
