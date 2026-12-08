# Audit CPU — Équipes nationales / délégations de compétition

Date : 7 décembre 2026. Périmètre : liste, fiche, sélections de délégation, campagnes, mobilisations d’athlètes, affectations du staff, synthèse du dashboard, routes API et dépendances partagées.

## Conclusion et portée

Les principaux coûts évitables viennent de la projection de lignes étrangères à la délégation consultée, de résolutions de noms portant sur des familles d’acteurs entières, de lectures fraîches séparées et de rechargements identiques dans une même fiche. Ces chemins sont optimisés. Les compteurs de campagnes côté client passent aussi d’un parcours des affectations par campagne à une indexation en un passage.

Les mesures ci-dessous sont des **mesures CPU locales sur sources synthétiques**, exécutant les véritables services métier et le véritable adaptateur Sheets. Elles ne mesurent ni l’Active CPU facturé en production, ni le temps d’attente réseau Google, ni le rendu React/DOM. Aucune écriture dans un classeur réel, aucun changement de droits et aucun déploiement ne font partie de cet audit.

## Inventaire et parcours

L’inventaire statique recense **10 fichiers de routes API et 22 méthodes exportées**. Ce compte décrit la surface de code, pas le trafic. Voir [inventory.json](equipes-nationales-2026-12-07/inventory.json).

| Parcours | Chargement / coût à surveiller | Couverture de cet audit |
| --- | --- | --- |
| Liste `/dashboard/equipes-nationales` | Équipes et rattachements, compteurs, références ; filtres et pagination locaux | Comparaison CPU de l’orchestration des services, lectures à froid/chaud et concurrence |
| Fiche `/dashboard/equipes-nationales/[id]` | Délégation puis références, sélections, campagnes, mobilisations et staff ; résolution des noms | Comparaison CPU des données préparées pour la fiche ; partage des promesses et projection du staff uniquement |
| Sélections de délégation | En-têtes, sélections, types d’acteurs, fédérations et noms des familles concernées | Projection ciblée et noms demandés uniquement ; ordre et valeurs conservés |
| Campagnes | Lecture des campagnes, formulaire de référence, compteurs d’affectations | Filtrage avant projection ; compteurs en un passage ; modification/invalidation testées hors réseau |
| Mobilisations | Campagnes + sélections initiales + athlètes | Réutilisation des résultats de la fiche ; enrichissement comparé avant/après |
| Staff et historique d’un acteur | Jointure sélections/campagnes/mobilisations/staff, puis filtres | Filtrage avant projection ; sélection par équipe et par acteur testée |
| Dashboard | Équipes, membres actifs, références et unions par sport | Comparaison complète des statistiques et tests des doublons, multisport et orphelins |
| Engagements | Route différée ; dépendances du bloc Compétitions | Revue statique ; pas de chiffre CPU attribué à cette route dans le présent benchmark |
| Documents | Route différée sous `AUT-ADM`, documents liés et Drive | Revue des frontières et du déclenchement ; pas de transfert Drive chronométré |
| Mutations | Validation, références fraîches, écriture Sheets, audit et invalidation | Scénario métier existant et test d’invalidation après modification ; latence des écritures réelles non mesurée |

Les pages serveur appellent les services directement : une navigation HTML/RSC, un appel JSON du navigateur et une requête Google sortante sont trois unités différentes. Les engagements et documents restent chargés à la demande. Aucun polling n’est ajouté.

## Rapport d’écart et implémentation

| Écart constaté | Comportement attendu | Correction livrée / limite |
| --- | --- | --- |
| Une fiche projetait toutes les équipes avant de rechercher son identifiant | Ne préparer que la délégation demandée | `loadNationalTeams` filtre les lignes et les rattachements avant leur projection. Validation des deux schémas conservée. La lecture physique des feuilles reste complète |
| Campagnes et sélections projetées avant filtrage | Ne construire les objets que pour le périmètre demandé | Filtrage des identifiants et de l’équipe avant `mapCampaign` / `mapTeamSelection`. Ordre source et normalisation conservés |
| Membres de toutes les équipes projetés avant filtrage | Appliquer équipe, acteur et famille avant construction des objets | Filtrage des trois sources avant projection ; rattachement de secours par campagne, priorité de l’équipe explicite et exclusion des mobilisations déjà liées à une sélection initiale conservés |
| La fiche lisait/projetait les mobilisations et sélections dans le chargeur de membres pour ne garder ensuite que le staff | Charger les sources utiles à cette vue | Option `staffOnly` : trois feuilles au lieu de quatre, sans objets `SELECTION_EQUIPE` / `MOBILISATION`. Le contrat par défaut des autres appelants reste inchangé |
| Compteurs et membres frais utilisaient quatre requêtes séparées | Regrouper les plages sans affaiblir la fraîcheur | `getMemberTables` : une requête groupée sur le chemin nominal. En cas d’échec du lot, relecture fraîche feuille par feuille avec la tolérance historique. Ce mode dégradé peut donc coûter cinq requêtes |
| La fiche chargeait deux fois ses campagnes et ses sélections enrichies | Réutiliser les résultats de la même requête | Promesses locales partagées via `getNationalTeamDetailSelections`. La lecture des mobilisations démarre immédiatement ; elle n’attend pas la résolution des promesses |
| Pour quelques personnes, tous les acteurs de leur famille étaient projetés, dédupliqués, triés et indexés | Résoudre les noms nécessaires sans tri global | Mode `requestedOnly` : parcours des lignes de chaque famille requise, dictionnaire limité aux identifiants demandés, aliases famille/code COC, dernier doublon gagnant et erreurs de mapping conservés |
| Tous les noms de la famille du staff étaient envoyés dans les props de la fiche | Envoyer seulement les noms utilisés | La fiche active `requestedOnly`. Les libellés affichés restent comparés avant/après ; les entrées inutilisées du dictionnaire sont intentionnellement omises |
| La synthèse rescannait les membres actifs pour chaque sport | Vérifier qu’une indexation réduit effectivement le coût | Variante testée puis retirée après des mesures défavorables sous concurrence. Agrégation initiale conservée ; comptages multisport, équipes dupliquées et total global des orphelins protégés par un test |
| Les compteurs client filtraient toutes les affectations pour chaque campagne | Un passage par source | `countCampaignAssignments` : O(campagnes + athlètes + staff), plutôt que O(campagnes × affectations). Le retrait exact `RETIRE`, les doublons et le comptage du staff sont conservés |
| Des tests métier utilisaient les modules VM sans le drapeau Node requis | Exécuter réellement ces scénarios | `test:unit` utilise désormais `--experimental-vm-modules`. Deux assertions de fraîcheur ont été adaptées à la nouvelle orchestration ; la fraîcheur est également vérifiée par exécution dans les tests CPU |

Fichiers applicatifs modifiés par cet audit : `lib/equipes-nationales/data.ts`, `lib/equipes-nationales/campaign-counts.ts`, `app/dashboard/equipes-nationales/[id]/page.tsx`, `components/dashboard/national-team-campaigns.tsx`. `dashboard.ts` a été étudié et remis à son état de référence.

## Protocole et lecture des mesures

Référence : sources `lib` sauvegardées dans `.cache/cpu-audit/national-teams-before` avant les changements de cet audit, **pas** un checkout de `HEAD` : le dépôt contenait déjà des modifications métier. Les empreintes avant/après des modules mesurés figurent dans le résultat JSON. L’archive [reference-lib.zip](equipes-nationales-2026-12-07/reference-lib.zip) conserve ces sources pour une reproduction hors du cache local ; elle ne contient ni variables d’environnement ni identifiants de connexion.

- 100, 1 000 et 10 000 lignes par grande source ; relations distribuées sur 40 équipes pour les affectations, 40 fédérations et 10 sports utilisés.
- La délégation ciblée par la fixture résout une famille d’encadrement et le chargeur de mobilisations utilise aussi la famille ATHLETE. Les comptes de requêtes ne sont donc pas des constantes universelles pour une délégation contenant toutes les familles d’acteurs.
- 11 scénarios de services, soit 33 comparaisons ; 2 passages de chauffe, 5 échantillons alternant les ordres AB/BA, au moins 2 exécutions et 80 ms par échantillon.
- CPU : `process.cpuUsage()` utilisateur + système, médiane par opération. Les modules et fixtures sont construits hors chronométrage. Le parcours métier et le parsing lignes → objets du véritable adaptateur Sheets sont inclus.
- Les caches ordinaires sont réchauffés pour les mesures CPU. Les chemins `fresh: true` continuent de relire et convertir les sources à chaque opération. Les requêtes/plages sont aussi comptées séparément à froid puis à chaud.
- Le SDK Google est remplacé à sa frontière transport par des réponses synthétiques. Ni latence réelle, ni parsing JSON HTTP du SDK, ni autorisation/audit, ni rendu Next/React, ni calcul du rapport qualité de la page ne sont chronométrés.
- La taille UTF-8 des objets JSON est mesurée hors chronométrage. Pour la fiche, la comparaison porte sur toutes les données affichées et tous les noms de staff demandés ; les dictionnaires de noms étrangers à l’affichage sont exclus de cette comparaison, mais conservés dans les mesures de taille avant/après.
- Concurrence : 1, 8 et 16 appels à froid pour liste, fiche, membres et dashboard ; égalité des sorties et absence d’écriture vérifiées. Ce test dans un processus ne simule pas plusieurs instances de production.
- Compteurs client : comparaison de la fonction pure avec le corps de calcul précédemment utilisé dans le composant. Ce chiffre décrit le calcul, pas le rendu navigateur.

Les petites durées sont sensibles à la granularité des compteurs CPU Windows, au GC et à la charge de la machine. Les échantillons bruts sont conservés ; une baisse de requêtes ne doit pas être interprétée automatiquement comme une baisse équivalente de CPU.

<!-- MEASUREMENTS:START -->
### CPU à 10 000 lignes par grande source

| Traitement | Avant, ms CPU | Après, ms CPU | Baisse observée |
| --- | ---: | ---: | ---: |
| Liste et formulaire | 422 | 453 | -7,35 % |
| Délégation seule | 101,5 | 85,5 | 15,76 % |
| Délégation introuvable | 133 | 86 | 35,34 % |
| Campagnes | 117,5 | 93,5 | 20,43 % |
| Sélections de délégation | 328 | 55 | 83,23 % |
| Membres d’une équipe | 305 | 250 | 18,03 % |
| Historique d’un acteur | 328 | 250 | 23,78 % |
| Mobilisations | 703,5 | 422 | 40,01 % |
| Compteurs de liste | 250 | 266 | -6,4 % |
| Synthèse dashboard | 296,5 | 289,5 | 2,36 % |
| Données de la fiche | 1 773,5 | 734,5 | 58,58 % |

Une baisse négative indique une hausse mesurée. Les 33 comparaisons conservent leurs résultats métier : JSON complet pour 30 cas ; données affichées et noms demandés pour les 3 variantes de fiche. Les détails à 100 et 1 000 lignes, y compris les mesures défavorables, figurent dans le JSON.

### Requêtes Google à froid et à chaud

| Service / orchestration | Avant, requêtes / plages à froid | Après, requêtes / plages à froid | Avant → après, requêtes à chaud |
| --- | ---: | ---: | ---: |
| Liste et formulaire | 14 / 25 | 11 / 25 | 11 → 8 |
| Délégation seule | 6 / 8 | 6 / 8 | 4 → 4 |
| Délégation introuvable | 6 / 8 | 6 / 8 | 4 → 4 |
| Campagnes | 1 / 1 | 1 / 1 | 1 → 1 |
| Sélections de délégation | 5 / 6 | 5 / 6 | 2 → 2 |
| Membres d’une équipe | 4 / 4 | 1 / 4 | 4 → 1 |
| Historique d’un acteur | 4 / 4 | 1 / 4 | 4 → 1 |
| Mobilisations | 8 / 9 | 8 / 9 | 4 → 4 |
| Compteurs de liste | 4 / 4 | 1 / 4 | 4 → 1 |
| Synthèse dashboard | 8 / 21 | 8 / 21 | 0 → 0 |
| Données de la fiche | 25 / 38 | 18 / 32 | 15 → 9 |

Les en-têtes et les références sont inclus dans ces compteurs de service ; autorisation, audit, Drive et transport HTTP entrant sont exclus. Une plage n’est pas une requête. Les lectures fraîches ne sont ni servies par le cache ordinaire ni placées dans ce cache.

À ce volume synthétique, les données JSON préparées pour la fiche passent de **973 367 à 353 691 octets** (63,66 % de moins). Cette réduction correspond aux noms de personnes étrangères au staff affiché, précédemment transportés dans le dictionnaire. Ce nombre n’est pas la taille HTML/RSC réelle.

### Concurrence : 16 demandes, 1 000 lignes par source

| Parcours | CPU total avant → après, ms | Requêtes Google avant → après |
| --- | ---: | ---: |
| Liste et formulaire | 890 → 750 | 209 → 161 |
| Données de la fiche | 3 375 → 1 547 | 280 → 183 |
| Membres d’une équipe | 530 → 406 | 64 → 16 |
| Synthèse dashboard | 671 → 611 | 38 → 38 |

Ces observations de concurrence sont des passages à froid uniques, pas des p95 ni des médianes de charge. La charge, le GC et le regroupement des promesses influencent ces valeurs. La limite de six lectures Sheets simultanées existante reste inchangée.

### Calcul des compteurs dans le composant de campagnes

| Affectations par famille / campagnes | Ancien calcul, ms CPU | Calcul indexé, ms CPU |
| --- | ---: | ---: |
| 100 / 10 | 0,02 | 0,01 |
| 1 000 / 100 | 2,52 | 0,15 |
| 10 000 / 1 000 | 218,5 | 1,66 |

Résultats strictement identiques. Les coûts React, DOM et hydratation sont exclus ; les chiffres décrivent uniquement la fonction de calcul.

### Itération de contrôle

Les variantes ont présenté une régression sur la synthèse du dashboard. Une normalisation du type d’acteur ajoutée au filtrage sans filtre de famille a été supprimée et protégée par un test. La réécriture de l’agrégation par sport a ensuite été retirée, son gain n’étant pas établi sous concurrence. Le module de synthèse est identique à la référence ; il bénéficie seulement des changements de son chargeur de membres. Les trois volumes et les trois niveaux de concurrence de la synthèse ont été remesurés, puis intégrés aux résultats finaux avec leurs empreintes ; `data.ts` est identique entre cette reprise et le passage complet. Les autres scénarios ne dépendent pas du module de synthèse. Les mesures des variantes sont conservées dans [benchmark-intermediaire.json](equipes-nationales-2026-12-07/benchmark-intermediaire.json) et [benchmark-avant-retrait-dashboard.json](equipes-nationales-2026-12-07/benchmark-avant-retrait-dashboard.json).
<!-- MEASUREMENTS:END -->

## Validation et preuves

- **91 tests CPU passent**, dont 12 tests spécifiques à ce bloc : projection ciblée, en-têtes, ordre, noms, batching frais, sources partielles, partage des promesses, parallélisme, modification et invalidation, multisport, doublons et absence de normalisation redondante sans filtre.
- Les tests unitaires des compteurs vérifient notamment le nombre de visites des affectations, indépendant du nombre de campagnes.
- **353 / 368 tests unitaires passent**. Les 15 échecs restants sont reproduits avec l’état de référence : anciennes assertions de structure/texte des interfaces, de styles, de droits dans le code source et d’organisation des lectures. Aucun n’est masqué ni annoncé comme réussi. Voir [existing-failures.json](equipes-nationales-2026-12-07/existing-failures.json), les journaux courant/référence et la méthode de reconstruction de la page décrite dans ce JSON.
- TypeScript (`tsc --noEmit --incremental false`) et ESLint ciblé passent. La revue React porte sur les dépendances de `useMemo`, l’absence d’état global de requête et le démarrage parallèle des lectures ; les contrôles d’interface existants restent en place.

Preuves : [benchmark.json](equipes-nationales-2026-12-07/benchmark.json), [validation.json](equipes-nationales-2026-12-07/validation.json), [cpu-tests.log](equipes-nationales-2026-12-07/cpu-tests.log), [unit-tests.log](equipes-nationales-2026-12-07/unit-tests.log), [baseline-existing-failures.log](equipes-nationales-2026-12-07/baseline-existing-failures.log).

Commandes reproductibles depuis la racine du dépôt :

```powershell
npm.cmd run test:cpu
npm.cmd run test:unit
node scripts/cpu-audit/national-teams-validate.mjs
node scripts/cpu-audit/national-teams-inventory.mjs docs/performance/equipes-nationales-2026-12-07/inventory.json
node --experimental-vm-modules scripts/cpu-audit/national-teams-benchmark.mjs .cache/cpu-audit/national-teams-before . docs/performance/equipes-nationales-2026-12-07/benchmark.json
node scripts/cpu-audit/national-teams-compare-existing-failures.mjs
node scripts/cpu-audit/national-teams-report-metrics.mjs
npx.cmd tsc --noEmit --incremental false
```

Pour reconstruire la référence après suppression de `.cache`, extraire `reference-lib.zip` dans un répertoire tel que `.cache/cpu-audit/national-teams-reference`, puis utiliser ce répertoire comme premier argument du benchmark. Les scripts de test et les dépendances Node restent ceux du dépôt courant. La commande de validation conserve un code de sortie non nul lorsque la suite unitaire contient ses 15 échecs ; le détail de chaque étape figure dans `validation.json`.

## Écarts restants et suite recommandée

| Priorité | Écart restant | Décision / condition de traitement |
| --- | --- | --- |
| P1 | Lecture de plages complètes `A:Z`, même pour une fiche ou un acteur | Les objets inutiles sont évités, mais le parsing des données brutes reste O(volume de feuille). Une source requêtable par identifiant ou des plages/index fiables seraient nécessaires pour supprimer ce coût sans changer les résultats |
| P1 | Lectures explicitement fraîches multipliées sous concurrence | Le nombre de requêtes reste proportionnel aux demandes fraîches. Aucune mutualisation globale n’est introduite, pour conserver les barrières d’invalidation et les garanties inter-instance. Mesurer le trafic et l’Active CPU réels avant de changer cette politique |
| P1 | Route différée des engagements : projections des programmes/campagnes/équipes dans le bloc Compétitions | Étudier ensemble les consommateurs de cette API avant de réduire ses tableaux : le formulaire d’engagement et les libellés consomment plusieurs références. Aucun gain fictif n’est attribué à cette route ici |
| P1 | Mutations : lectures de référence, recherche de doublon et journal d’audit partagé | Le coût du journal croît avec son volume. L’indexation durable de l’idempotence et la latence Google doivent être mesurées séparément. Les garanties métier et le résultat d’enregistrement ne sont pas modifiés pour économiser du CPU |
| P2 | Liste : références complètes et toutes les délégations transmises au client | Pagination actuellement locale. Passer à une pagination/recherche serveur change le contrat des filtres, des totaux et du formulaire ; ce n’est pas simulé par une simple découpe côté client |
| P2 | Matrices et tableaux de sélections / campagnes dans le navigateur | Le compteur quadratique est corrigé. Le rendu React, le nombre de lignes DOM, les filtres par fédération et les matrices restent à profiler dans une session authentifiée représentative avant de décider pagination ou virtualisation |
| P2 | Synthèse du dashboard | La variante d’indexation n’a pas établi de gain et n’est pas conservée. Les chargeurs globaux et références dominent encore ; envisager une projection de références propre à la synthèse et mesurer séparément son agrégation |
| P2 | Documents et Drive | Conserver le chargement à la demande ; un test de performance des téléchargements doit distinguer CPU, octets et latence Drive |
| P2 | Absence de profil CPU de production attaché à cet audit | Relever les ressources par route et par volume réel, puis confronter les gains locaux au déploiement effectivement utilisé. Les nombres de ce rapport ne constituent pas une prévision de facture |

La migration de stockage, le cache dérivé persistant, les droits, les règles de sélection/affectation, les schémas Sheets et les politiques d’invalidation restent hors du correctif. Aucun TTL supplémentaire n’est introduit.
