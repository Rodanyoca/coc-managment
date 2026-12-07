# Fédérations et Acteurs — CPU, appels API et montée en charge native

Date : 7 décembre 2026. Dépôt exclusif : `coc-managment`. Base : répertoire de travail local au-dessus de `710528f9bb2914110ccef68addc26c797f52d292`, incluant les modifications d’interface déjà en cours. Aucune assimilation à la version de production.

## Résultat et niveau de preuve

Les principaux traitements inutiles ont été réduits avec les mécanismes déjà présents : projections ciblées, index Map/Set, lectures groupées et séparation consultation/édition. Aucune dépendance, infrastructure ou couche de cache supplémentaire n’est ajoutée. Les équipes nationales ne sont pas modifiées.

**Mesures locales simulées**, exécutant les vrais modules métier et le véritable adaptateur Sheets avec un transport Google remplacé par des fixtures. Le CPU correspond à `process.cpuUsage()` utilisateur + système : ce n’est ni une mesure Vercel Active CPU, ni une latence réseau réelle, ni une estimation de facture.

Les améliorations fortes concernent les fiches et les contacts. Les listes étaient déjà filtrées et paginées côté navigateur et leurs lectures ordinaires déjà mutualisées dans le processus. Elles restent tributaires de la lecture de plages complètes.

## Écarts constatés et correction implémentée

| Parcours | Avant | Implémentation native | Préservation |
| --- | --- | --- | --- |
| Structure d’une fédération | `loadFederationStructure` chargeait le contexte de toutes les fédérations, 8 feuilles référentielles et 6 territoriales, puis filtrait la fédération | Lecture de `TYPES_STRUCTURE` et des 6 feuilles territoriales ; filtre avant projection ; projection des seuls parents nécessaires aux libellés | Même hiérarchie, noms, sigles, ordre, valeurs absentes et liens historiques, y compris liens inter-fédérations et identifiants avec espaces |
| Liste des fédérations | Deux services préparaient séparément la liste et les références du formulaire | `loadFederationListData` prépare les deux depuis le même résultat brut ; projection des références réutilisée par la création | Le nombre de requêtes Google était déjà réduit à 1 à froid par le partage des promesses. **Aucun gain réseau supplémentaire revendiqué** |
| Personnes de contact, édition | Pour chaque acteur, recherches répétées dans FEDERATIONS et OFFICIELS_AFFILIATIONS ; nouvelle recherche linéaire de l’acteur pour chaque contact | Ensembles des fédérations/officiels rattachés et index par famille d’acteurs ; retrait de TYPES_ACTEURS qui n’était pas utilisé | Même liste de candidats, mêmes contacts, premier acteur conservé en cas d’identifiant répété, règles de désignation inchangées |
| Personnes de contact, consultation | La vue détaillée recevait aussi tous les candidats d’édition et chargeait systématiquement les 5 familles d’acteurs et les affiliations | `GET /api/federations/contacts?...&mode=display` ; aucune option de création ; uniquement les feuilles d’acteurs référencées par les contacts de l’entité | Le composant utilise ce mode lorsque `canWrite=false`. Contacts et types affichés identiques. Le mode par défaut conserve le contrat d’édition |
| Fiche Autres acteurs | Lecture de toute la feuille, projection de 23 champs par acteur, enrichissement et tri de tous les acteurs, puis recherche de la personne | Filtrage de l’identifiant avant la projection détaillée et l’enrichissement ; seules les options de formulaire restent calculées globalement | Mêmes options de fonctions/statuts, noms et références ; identifiant normalisé ; personne introuvable conservée comme telle |
| Affiliations d’un officiel | Lecture séparée des en-têtes et des lignes ; projection de toutes les affiliations avant filtrage | `getSheetsTables` pour une réponse fraîche cohérente en-têtes/lignes ; filtrage par officiel avant projection | Validation du schéma complet, absence de cache ou de repli obsolète pour cette lecture, ordre et champs conservés |
| Synthèse Acteurs | Plusieurs filtres intermédiaires et normalisations répétées par famille | Un passage par famille, normalisation du sexe et du statut une seule fois par ligne | Comptages strictement identiques ; sexes/statuts inconnus et identifiants vides restent traités comme avant. Le périmètre historique des familles comptabilisées n’est pas changé |

Fichiers applicatifs : `lib/federations/{structure,data,creation,creation-model,entity-contacts}.ts`, `lib/acteurs/{autres-data,official-affiliations,dashboard}.ts`, `app/dashboard/federations/page.tsx`, `app/api/federations/contacts/route.ts`, `components/dashboard/entity-contacts-section.tsx`.

Les doublons déclaratifs CERCLES/EQUIPES ont été retirés du chargeur territorial global. Ils étaient déjà neutralisés dans l’adaptateur : ce nettoyage n’est pas compté comme une économie de requêtes.

## CPU avant/après

Protocole : 100, 1 000 et 10 000 lignes par grande source variable, 40 fédérations synthétiques, 2 passages de chauffe, 5 échantillons alternant avant/après. Chaque échantillon exécute au moins 2 opérations et dure au moins 80 ms. Les valeurs ci-dessous sont des médianes CPU par opération avec les caches ordinaires réchauffés ; les sources explicitement fraîches continuent d’être relues et converties. Le transport réel, sa latence et le parsing HTTP du SDK Google sont hors mesure. La construction des fixtures et le chargement des modules sont hors chronométrage. La sérialisation complète des réponses n’est pas incluse dans ces médianes.

| Traitement — 10 000 lignes par grande source | Avant, ms CPU | Après, ms CPU | Baisse observée |
| --- | ---: | ---: | ---: |
| Structure d’une fédération | 305 | 39 | 87,2 % |
| Fiche Autres acteurs | 172 | 54,5 | 68,3 % |
| Fiche Autres introuvable | 156 | 46,5 | 70,2 % |
| Affiliations d’un officiel | 70 | 47 | 32,9 % |
| Synthèse Acteurs | 27,25 | 23,5 | 13,8 % |
| Contacts avec options d’édition | 2 578 | 94 | 96,4 % |

Pour la liste des fédérations, la mesure reste sous 1 ms avec 40 fédérations ; la différence est trop petite pour en faire un engagement de performance. L’intérêt de ce changement est la préparation cohérente de la liste et du formulaire sans orchestration redondante.

**21 comparaisons avant/après ont des sorties JSON identiques** : 7 scénarios à 3 volumes. Le mode consultation des contacts fait l’objet de comparaisons séparées : contacts et types identiques, options volontairement omises.

## Requêtes API et volumes

L’inventaire statique recense **13 fichiers de routes et 26 méthodes exportées** dans les familles API Fédérations/Acteurs. Ce n’est pas un volume de trafic. Les pages serveur appellent généralement les services directement : il faut distinguer navigation HTML/RSC, requête JSON du navigateur et requête Google sortante.

| Service isolé, lectures Google | Avant à froid | Après à froid | Comportement à chaud |
| --- | --- | --- | --- |
| Liste Fédérations + références | 1 requête / 4 plages | 1 / 4 | 0 requête avant et après, pendant le TTL existant |
| Structure de la fédération | 2 / 14 | 2 / 7 | 0 avant et après, pendant le TTL existant ; moins de données et d’objets préparés |
| Fiche Autres acteurs | 2 / 5 | 2 / 5 | La feuille AUTRES reste fraîche : 1 requête ; gain CPU, pas suppression de la lecture complète |
| Affiliations d’un officiel | 2 / 2 | 1 / 2 | 1 requête avant et après avec en-têtes chauds ; après : en-têtes et données dans la même réponse fraîche |
| Contacts, édition | 4 / 10 | 4 / 9 | Contacts et affiliations restent frais ; options indexées ; référentiel TYPES_ACTEURS inutilisé supprimé |
| Contacts, consultation, une famille référencée | 4 / 10 | 3 / 3 | Seuls les contacts sont explicitement relus ; références/acteurs utilisent les caches ordinaires existants |
| Contacts, consultation, aucun contact | 4 / 10 historiquement | 2 / 2 | Aucun classeur d’acteurs ni d’affiliations n’est nécessaire |

Une plage est une étendue Sheets, pas une requête HTTP. Une requête groupée peut contenir plusieurs plages. Les comptes ci-dessus excluent les contrôles d’accès, Google Drive et les autres sections d’une page.

Dans la fixture de consultation à 10 000 lignes, dont les contacts de l’entité appartiennent à une seule famille :

- réponse JSON : **135 930 → 68 985 octets**, soit environ 49 % de moins ;
- cellules sources demandées : **450 336 → 140 178** ;
- JSON des valeurs sources simulées : **3 854 342 → 1 146 868 octets**.

Ces octets sont calculés sur les tableaux de valeurs des fixtures, sans enveloppe Google ni compression HTTP. Si les contacts référencent plusieurs familles, plusieurs feuilles restent nécessaires : ces ratios ne sont pas universels.

Les sections secondaires des acteurs — activités, équipes nationales et historique sportif — sont déjà chargées à la demande. Aucun polling ajouté. La recherche et la pagination des listes restent locales. Les formulaires d’organismes continuent de filtrer les options chargées sans requête par caractère.

## Montée en charge

Simulation d’une rafale à froid dans **un seul processus**, 1 000 lignes par grande source. Les requêtes simultanées réutilisent les promesses de lectures ordinaires ; les lectures fraîches restent indépendantes. Les chiffres CPU ci-dessous sont ceux d’une seule rafale, à interpréter comme diagnostic, contrairement aux médianes du tableau précédent.

| 16 consultations simultanées du même service | Lectures Google avant → après | CPU total de la rafale avant → après |
| --- | ---: | ---: |
| Structure fédération | 2 → 2 | 797 → 141 ms |
| Fiche Autres acteurs | 17 → 17 | 327 → 79 ms |
| Affiliations d’un officiel | 32 → 16 | 110 → 61 ms |
| Contacts en consultation | 34 → 18 | 500 → 156 ms |

Des rafales de 1 et 8 appels sont aussi enregistrées dans les preuves. Aucun débit utilisateurs maximal, p95 réel ni respect d’un quota Google/Vercel n’est déduit de cette simulation sans réseau.

Limites restantes et priorités suivantes :

1. **Plages A:Z complètes.** Les vues d’acteurs fraîches restent proportionnelles au nombre de lignes ; filtrer après la lecture diminue l’enrichissement mais pas le transfert initial de la feuille. Une pagination visuelle n’est pas une pagination serveur.
2. **Cache par processus.** Les instances ne partagent ni cache ni lectures en vol. Les gains d’une rafale dans un processus ne décrivent pas plusieurs instances. Les mutations conservent l’invalidation globale conservative actuelle.
3. **Authentification fraîche.** L’ADR 0002 impose la confrontation fraîche du compte et des autorisations. Proxy, layout et services peuvent répéter ces lectures. Aucune durée de cache de sécurité n’a été allongée. Une éventuelle mutualisation strictement bornée à une requête devra préserver la révocation et faire l’objet d’un lot spécifique.
4. **Paramètres territoriaux et mutations.** Le chargeur global reste nécessaire aux parcours existants de paramètres et de synthèse ; la projection par fédération de ces écrans est une piste distincte. Les téléversements Drive, écritures, confirmations et audits ne sont pas benchmarkés comme s’ils étaient des consultations.
5. **Production non mesurée.** Il manque le trafic réel par route, les tailles des classeurs, le nombre d’instances, les compteurs CPU, les erreurs de quota et les latences Google. La prochaine validation utile est une observation de ces métriques avant/après publication autorisée ; aucune infrastructure supplémentaire n’est justifiée par ces seules fixtures.

## Validation, reproduction et preuves

Sources lues : AGENTS.md, guides Next.js locaux sur le cache sans Cache Components et les composants clients, ADR 0002, cartographie Sheets, audits CPU antérieurs. Next.js reste dynamique ; aucune directive `use cache` n’est ajoutée aux données sensibles.

- Suite CPU complète : **79 tests réussis**, dont **12 nouveaux tests ciblés** Fédérations/Acteurs. Couverture : équivalence, erreurs des sources requises, sources inutiles évitées, fraîcheur, schéma incomplet, invalidation après écriture simulée, concurrence, options d’édition, contacts affichés et refus d’accès avant lecture/écriture.
- Tests unitaires métier/sécurité sélectionnés : **88 réussis**. La suite unitaire générale, qui comporte des échecs déjà connus hors de ce lot, n’est pas présentée comme intégralement verte.
- TypeScript sur le dépôt : `npx.cmd tsc --noEmit --incremental false` réussi.
- ESLint ciblé sur les 11 fichiers applicatifs modifiés : aucune erreur ni avertissement.
- Recette navigateur isolée : **4 formats** 1440, 1024, 390 et 320 px ; contacts visibles, requêtes GET en mode consultation, aucune action d’écriture, pagination locale et absence de débordement horizontal. Toutes les API sont interceptées.
- Aucun build de production nécessaire pour ces projections : les composants sont compilés par la fixture navigateur. Aucun déploiement, commit, push, changement de classeur réel ou modification d’environnement.

Commandes reproductibles depuis le dépôt :

```powershell
node --experimental-vm-modules scripts/cpu-audit/federations-actors-benchmark.mjs .cache/cpu-fed-acteurs-2026-12-07/baseline . docs/performance/federations-acteurs-2026-12-07/benchmark.json
node --experimental-vm-modules --test tests/cpu/*.test.mjs
node scripts/verify-federation-native-performance.cjs
node scripts/cpu-audit/federations-actors-inventory.mjs docs/performance/federations-acteurs-2026-12-07/inventory.json
npx.cmd tsc --noEmit --incremental false
```

La baseline locale a été copiée **avant toute optimisation de ce lot** dans `.cache/cpu-fed-acteurs-2026-12-07/baseline/lib`. Elle contient les changements antérieurs et n’est pas une restauration de HEAD. Les empreintes SHA-256 avant/après des modules concernés sont enregistrées dans le benchmark ; la baseline locale n’est pas publiée ni ajoutée au suivi Git.

Preuves : [benchmark complet](federations-acteurs-2026-12-07/benchmark.json), [inventaire API](federations-acteurs-2026-12-07/inventory.json), [suite CPU](federations-acteurs-2026-12-07/cpu-tests.log), [tests unitaires](federations-acteurs-2026-12-07/unit-tests.log), [recette navigateur](federations-acteurs-2026-12-07/browser.json), [capture mobile](federations-acteurs-2026-12-07/contacts-mobile.png).
