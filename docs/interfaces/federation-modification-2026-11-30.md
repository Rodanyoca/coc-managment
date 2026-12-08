# Modification Fédération COC — 30 novembre 2026

COC vérifié : C:/Projets/SNDS-RDC/data/multisport/coc-managment ; branche design/coc-febaco-visual-20261019 ; SHA 710528f9bb2914110ccef68addc26c797f52d292. Référence en lecture seule vérifiée : C:/Projets/SNDS-RDC/data/monosport/fevoco-managment ; SHA 2c437e30b21faf793f018b1084b1eaf644e9341f.

Instructions AGENTS COC/FEVOCO, CONTEXT COC, documentation docs/interfaces/federations.md et docs/implementation/creation-federation.md lues. Pas d’AGENTS imbriqué COC. Travaux locaux préservés : lot login et ses preuves/tests, incidents et publications/audits, prise-en-main, next-env.d.ts/tsconfig.tsbuildinfo générés et .next-ui-verify. Aucun fichier Fédération modifié au départ. FEVOCO : athlete-transfers-panel.tsx, étude acteurs/licences et debug.log déjà modifiés/non suivis, non touchés.

## Parcours et contrat observés

Liste → fiche (bouton de consultation) → Modifier (lien Paramètres) → Modifier l’identification → EditorFields dans Dialog centré. Clone des valeurs FederationData au clic. PUT /api/federations/identification, {id,row} ; serveur filtre dix colonnes, vérifie les entités liées, écrit puis revalidatePath ; client ferme puis router.refresh. AUT-SPT:WRITE conservé côté page/API.

Inventaire exhaustif des dix champs : statut_reconnaissance_ministere, date_reconnaissance_nationale, statut_affiliation_coc, date_affiliation_coc, id_entite_continentale, date_affiliation_continentale, id_entite_internationale, date_affiliation_internationale, statut, observations. Nom, sigle, sport, catégorie et coordonnées ne sont pas modifiables par ce contrat. Logo et contacts ont leurs propres composants.

Référence réellement montée : components/athletes/athlete-form-dialog.tsx depuis athletes-client et athlete-detail. Sheet à droite, w-full/sm:max-w-2xl. Création : sections numérotées avec icônes et grilles à deux colonnes ; modification : grille simple. Les sections de création sont la référence visuelle, le Sheet commun la référence d’interaction. Fermeture bloquée en sauvegarde, sans confirmation d’abandon ; Radix confine/rétablit le focus. Documentation FEVOCO : docs/parcours-creation-athlete-complet.md, différence création/modification confirmée par le code.

## Écart préalable

| Élément | État COC | Référence FEVOCO | Adaptation retenue | Risque | Validation |
|---|---|---|---|---|---|
| Ouverture | Navigation puis Dialog | Sheet droit | Panneau réutilisé fiche/Paramètres ; lien territorial conservé | Perte du contexte ou d’accès territorial | Deux déclencheurs |
| Largeur/mobile | max-w-xl centré | max-w-2xl et pleine largeur mobile | 672 px maximum, corps défilant, footer accessible | Débordement | Navigateur |
| Structure | Dix champs à plat | Numéros/icônes/titres en création | 4 sections adaptées, pas de nouveaux champs | Perte de champs | Payload simulé |
| Valeurs | Clone au clic, statut vide remplacé par Actif | État local | Clone sans défaut, historique explicite, pas d’effet de resynchronisation | Écrasement de saisie | Annuler/réouvrir/rerender/changer de sélection |
| Sauvegarde | Pas de garde synchrone, fermeture possible | Garde et verrouillage | Une requête, fermeture bloquée en envoi | Doublon/résultat incertain | Succès/refus/réseau simulés |
| Erreurs | Source et validation en 400 | États explicites | Validation 400, indisponibilité 503 sans détail brut | Contrat d’erreur | Handler simulé |
| Références | IDs texte et statuts fixes | Référentiels Athlète | Garder IDs COC et valeurs historiques/vides | Remplacement implicite | Fixtures |
| Accessibilité | Dialog et labels non associés | Radix Sheet | Labels, titre, description, focus et fermeture nommée | Composant partagé | Options rétrocompatibles et contrôle autres usages |

Sections prévues : 01 Identification (contexte en lecture seule), 02 Reconnaissance nationale (4 champs), 03 Rattachements (4 champs), 04 Informations administratives (statut et observations multiligne). Aucune section vide, coordonnée ajoutée ou génération d’identifiant. Sheet : 36 fichiers utilisateurs trouvés ; options de fermeture compatibles, valeurs par défaut conservées. Aucun thème global, dépendance ni lecture supplémentaire à l’ouverture.

## Résultat implémenté

Le nouveau FederationEditSheet est monté directement depuis Modifier sur la fiche, et depuis Modifier l’identification dans Paramètres. Le lien distinct Paramètres territoriaux conserve l’accès à la page existante, à ses contacts, logo et ressources territoriales. La liste conserve sa seule action de consultation. Aucun déclencheur existant de modification de fédération ne reste dans le Dialog centré ; ce Dialog reste réservé aux ressources territoriales.

Panneau Radix à droite, pleine largeur sur mobile, maximum sm:max-w-2xl (672 px), fond superposé existant. En-tête accessible avec nom/sigle et titre Modifier la fédération. Les quatre sections annoncées sont livrées avec numéros, icônes Lucide, séparateurs, grilles à deux colonnes et observations en Textarea pleine largeur. Aucun nouveau champ métier : identité/catégorie/sport seulement en lecture seule ; dix champs de mutation conservés. Aucun champ e-mail ne figurait dans cette mutation, donc aucune nouvelle validation de coordonnées n’a été inventée.

Le corps défile séparément du pied de formulaire. L’en-tête a une hauteur maximale défilante pour les noms et sigles très longs. Les actions Annuler et Enregistrer les modifications restent accessibles dans les formats testés, y compris hauteur réduite simulant un clavier. La référence a été comparée au code FEVOCO actuel et à sa capture existante docs/verification/athlete-registration/desktop-identite.png ; aucun serveur FEVOCO lancé.

## Données, sauvegarde et fermeture

Ouverture : clone local unique de la fédération déjà disponible, sans lecture supplémentaire ni état vide intermédiaire. Aucun effet ne recopie les props pendant la saisie. Une mise à jour tardive du même enregistrement n’écrase pas le brouillon ; un changement d’identifiant ferme et abandonne le panneau précédent avant la nouvelle ouverture, y compris lors d’un retour rapide A/B/A. Annulation, croix, Échap et extérieur abandonnent le brouillon ; la réouverture prend les données enregistrées/disponibles, pas une ancienne saisie annulée. Pas de confirmation ajoutée, conformément à la convention FEVOCO.

Valeurs absentes conservées sans défaut Actif. Les statuts enregistrés absents des options COC apparaissent explicitement avec leur valeur conservée. Les rattachements restent des identifiants texte, comme auparavant : pas de référentiel supplémentaire chargé et aucune substitution silencieuse. Une référence inconnue est toujours refusée par la validation serveur existante. Les dates historiques non ISO restent visibles en texte, avec une aide, au lieu d’être présentées comme vides. Aucun changement de catégorie, relation, identifiant ou génération.

Envoi : garde synchrone par ref, un seul PUT, champs et actions désactivés, fermeture bloquée sur toutes les voies jusqu’au résultat. Échec : brouillon conservé, 400 distingué de 403 et 503, erreurs de rattachement reliées au champ avec aria-invalid/aria-describedby et message à proximité ; focus sur le champ concerné. Les autres erreurs sont annoncées et focalisées dans le corps défilant. Une panne réseau ou un faux succès JSON indique une sauvegarde non confirmée, sans prétendre annuler une écriture.

Succès : HTTP réussi et ok:true exigés ; fermeture, notification et un seul router.refresh. Le brouillon confirmé permet une réouverture immédiate cohérente avant la nouvelle réponse du routeur. revalidatePath reste appelé une fois côté serveur. Si cette invalidation échoue après l’écriture, la réponse reste un succès avec l’indicateur facultatif refreshWarning ; le client signale une sauvegarde réussie mais une actualisation indisponible. Une exception synchrone de callback/routeur est également distinguée d’un échec de l’écriture.

Contrat de requête inchangé : PUT /api/federations/identification avec {id,row}, même whitelist des dix colonnes et même contrôle AUT-SPT:WRITE. Adaptation limitée des réponses : erreurs de validation connues restent en 400 ; panne de lecture/écriture devient un 503 public sans texte technique brut ; refreshWarning facultatif après écriture confirmée. Les autres ressources de l’API, la création, les autorisations et la génération d’identifiants ne sont pas modifiées.

## Fichiers du lot

- components/dashboard/federation-edit-sheet.tsx : panneau, sections, brouillon, sauvegarde et accessibilité.
- app/dashboard/federations/[id]/page.tsx : ouverture directe et lien territorial conservé.
- app/dashboard/federations/[id]/parametres/parametres-client.tsx : réutilisation du panneau, suppression du seul ancien éditeur identification.
- components/ui/sheet.tsx : options closeLabel et closeDisabled, defaults Close/false conservés pour les autres consommateurs. Aucun style global modifié.
- app/api/federations/[resource]/route.ts : classification d’erreurs et avertissement d’actualisation uniquement pour identification.
- tests/unit/federation-identification.test.ts et tests/helpers/federation-identification.cjs : vrai handler et dépendances d’I/O simulées.
- tests/helpers/federation-editor-preview.cjs et scripts/verify-federation-editor.cjs : vraie UI dans une fixture autonome, sources serveur et routeur simulés, mutations interceptées.
- Ce rapport et federation-modification-preuves-2026-11-30/ : captures et résultats.

Aucune dépendance, route de fixture dans app/, modification de création ni lecture métier ajoutée à l’ouverture. Le composant Sheet partagé conserve ses defaults ; les ouvertures/fermetures de la création Fédération et du dialogue territorial ont été contrôlées. Revue React appliquée : composants stables hors rendu, mises à jour fonctionnelles, état dérivé sans effet de réinitialisation, garde de mutation, interface et focus accessibles.

## Contrôles réellement exécutés

| Contrôle | Résultat |
|---|---|
| node --test sur federation-identification, federation-creation, federation-logo-ui, federation-structure-model | 16 tests réussis ; aucune écriture réelle |
| Recette navigateur isolée | 23 scénarios réussis lors de la dernière exécution complète, dont modification des dix champs et retour A/B/A |
| Réexécution ciblée après placement des erreurs près des champs | 3 cas 400/403/503 réussis |
| Captures mobiles normales supplémentaires | Réussies, sans mutation |
| npm.cmd run lint complet | Réussi, sans erreur ni avertissement |
| TypeScript --noEmit --incremental false | Réussi |
| Build final npm.cmd run build avec CIRCLE_NODE_TOTAL=3 | Réussi, compilation + TypeScript, 43 pages statiques et deux workers ; variable limitée à la commande, configuration inchangée |
| git diff --check | Réussi |

Les tests du handler couvrent permission refusée sans lecture/écriture, dix colonnes transmises, identifiant immuable, valeurs vides/historiques, référence inconnue, JSON invalide, pannes de source/persistance et invalidation après écriture. La classification JSON a d’abord échoué en 503 dans le nouveau test puis a été corrigée en 400 ; le test passe désormais.

La recette navigateur vérifie les deux vrais déclencheurs, le droit de modification, valeurs préremplies, sélection des trois statuts et modification des quatre dates/deux rattachements/observations, payload complet sans perte des champs non modifiés, absence de faux succès, une mutation et un refresh, réseau, double soumission, fermeture en envoi, Annuler/croix/Échap/extérieur, retour et confinement du focus, saisie conservée sur réponse tardive, changement de fédération, textes et observations longs. Formats : 1440×1000, 1024×600, 390×844, 320×568, 390×400 et 844×390. Aucun débordement horizontal ni appel API inattendu ; zéro erreur JavaScript dans la fixture.

Contrastes des couleurs de texte COC sur #071c32 : principal 16,41:1, secondaire 7,88:1, erreur 4,52:1. Inspection visuelle et clavier réalisées ; pas de certification d’accessibilité automatique ou de lecteur d’écran réel.

### Échec préexistant hors périmètre

Une exécution élargie a trouvé un test existant en échec dans tests/unit/federations-responsive-ui.test.ts : il recherche littéralement [10, 25, 50, 100] dans le fichier de liste, qui délègue déjà la pagination à ListPagination. La liste et ce test sont inchangés par rapport à HEAD (git diff --quiet sur les deux fichiers : code 0). Ce test n’a pas été réécrit pour masquer l’écart ; il reste à actualiser dans son propre périmètre. Les autres contrôles de ce fichier ont passé lors de l’exécution initiale.

## Preuves, limites et préservation

- [Ordinateur](federation-modification-preuves-2026-11-30/desktop.png)
- [Mobile à l’ouverture](federation-modification-preuves-2026-11-30/mobile-initial.png)
- [Mobile, administration](federation-modification-preuves-2026-11-30/mobile-administration.png)
- [Stress mobile : nom et observations longs](federation-modification-preuves-2026-11-30/mobile.png)
- [Résultats principaux](federation-modification-preuves-2026-11-30/results.json)
- [Contrôle des dix champs](federation-modification-preuves-2026-11-30/results-additional.json)
- [Erreurs après dernière correction](federation-modification-preuves-2026-11-30/results-errors.json)

La fixture monte les vrais composants COC et primitives Radix, avec thème/police locaux et données synthétiques ; en-tête, logo, contacts, chargements serveur et routeur sont simulés. Le vrai handler est testé séparément avec adaptateurs fermés. Cela ne constitue pas une recette authentifiée Next/Google ni une mutation Sheets/Drive réelle. Aucun clavier logiciel physique ou lecteur d’écran réel testé ; la hauteur de clavier est simulée. Les références FEVOCO restent en lecture seule.

Des modifications supplémentaires du bloc Acteurs et de composants associés sont apparues pendant la mission ; elles n’ont pas été écrites ni annulées par cette intervention. Les contrôles globaux portent sur l’état partagé observé du workspace, sans revendiquer la validation métier de ces autres travaux. Les deux fichiers générés next-env.d.ts et tsconfig.tsbuildinfo ont été sauvegardés avant contrôles puis restaurés à cet état.

Reproduction : node --test tests/unit/federation-identification.test.ts tests/unit/federation-creation.test.ts tests/unit/federation-logo-ui.test.ts tests/unit/federation-structure-model.test.ts ; node scripts/verify-federation-editor.cjs. Le script navigateur construit sa fixture dans .cache, ouvre un seul serveur statique temporaire et le ferme en fin de recette. Aucun serveur applicatif relancé ou conservé pour cette livraison. Aucune donnée réelle modifiée, aucun reset/clean, commit, push ou déploiement.

### Régression de sélection contrôlée

Un test A → B → A a d’abord montré une réouverture automatique du brouillon A (dialogue attendu fermé, observé ouvert). Le brouillon est désormais abandonné lors d’un changement effectif d’identifiant, avant commit du rendu ; aucun effet ne resynchronise les champs lors d’un rafraîchissement de la même fédération. La dernière recette complète comporte 23 scénarios tous réussis, dont cette régression. Le déclencheur est aussi désactivé pendant un envoi encore en cours.

Clôture : build final après correction A/B/A réussi, avec TypeScript et deux workers. Les 23 scénarios de la recette complète finale sont verts. Artefacts générés restaurés depuis la sauvegarde préalable. Aucun serveur de recette conservé.

Suite de mission : voir [Complétude du formulaire](federation-modification-completude-2026-11-30.md). L’extension ultérieure raccorde sept champs d’identité et de coordonnées à leur source ENTITES ; le présent rapport reste la trace du premier lot à dix champs.
