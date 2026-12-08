> **Composition corrigée après retour utilisateur :** la version finale utilise désormais le grand logo COC sur fond clair, selon FEBACO. Les descriptions photographiques ci-dessous décrivent la première livraison et sont remplacées par la correction documentée en fin de rapport.

# Connexion COC — 29 novembre 2026

Rapport préalable : COC branche design/coc-febaco-visual-20261019, SHA 710528f9bb2914110ccef68addc26c797f52d292. Chemins réels vérifiés sous C:/Projets/SNDS-RDC/data : multisport/coc-managment, multisport/cnac-managment, monosport/fevoco-managment, monosport/febaco-managment.
Références en lecture seule : CNAC 27fb11bb1c22b8de2206b7dc6717bad0183ac94b ; FEVOCO 2c437e30b21faf793f018b1084b1eaf644e9341f ; FEBACO 420a2cf8fe0329f4c1174fea5b230b14b4efde1f. Fichiers login examinés sans écart local signalé.

| Élément | État COC | Référence | Adaptation retenue | Validation prévue |
|---|---|---|---|---|
| Composition | Photo délégation, grille 61/39 et formulaire 460 px | CNAC photographique ; FEVOCO/FEBACO grand logo sur fond clair | Garder photo et identité COC, panneau commun bleu nuit | Desktop, recadrages |
| Champs et police | Geist global, hauteur 48 px, rayon 6 px | Socle commun déjà présent | Conserver, améliorer contrastes secondaires | Navigateur |
| Mobile | Cadre fixe, visuel masqué sans logo | FEVOCO/FEBACO document défilant et logo | Défilement naturel et logo COC compact | 320 px et paysage |
| Identité | Logo + COC à gauche, nom complet à droite | Hiérarchie commune | Conserver, catégorie Comité national olympique | DOM |
| Validation | Native, erreurs génériques | FEBACO récent erreurs par champ | Messages français et focus premier champ | Fixtures |
| Erreurs | Réseau/service confondus, diagnostic 503 exposable, blocage 401 | FEBACO contrat public sûr | Adapter au minimum le contrat COC, 429 distinct | Handler simulé |
| Succès | Verrou synchrone et navigation complète | Socle partagé | Préserver et vérifier succès JSON | Double soumission/activation |
| Juridique | Routes publiques, textes à venir | Liens communs et DS Concept | Conserver contenus, signaler rédaction nécessaire | HTTP sans session |
| Charge | Aucun appel initial, snapshot USERS à la soumission | Login distinct du métier | Préserver sans polling | Requêtes |

Instructions et documents consultés : AGENTS COC/CNAC/FEVOCO (aucun FEBACO trouvé), README et CONTEXT disponibles (CONTEXT absent FEBACO), ADR 0001 COC, correction-connexion-navigation-2026-09-01, harmonisation-visuelle-febaco-2026-10-19 ; rapports FEVOCO docs/connexion-coc-fevoco.md, CNAC docs/implementation/cnac-connexion-audit.md, FEBACO docs/reprise-febaco-2026-11-24/connexion-harmonisation.md et connexion-messages-2026-11-27.md ; guides Next installés formulaires et Image.

Travaux locaux préexistants préservés : next-env.d.ts, tsconfig.tsbuildinfo, .next-ui-verify/, archive selected-source.zip de l'audit F1/A1, preview-server.log des communiqués, post-publication.json et runtime-errors.jsonl de publication SaaS, dossier publication-site-web-2026-10-25. Aucun fichier login modifié initialement.

Ressources COC existantes : /images/login/delegation-rdc.jpeg et /images/logo-coc.png. Aucun slogan, photo, dépendance ni thème global ajouté. La différence de visuel avec FEVOCO/FEBACO est volontaire, conformément au visuel COC demandé.

Les deux pages juridiques existent mais annoncent des textes à venir : rédaction/validation COC nécessaire (responsable, finalités, périmètre multisport, destinataires, conservation, droits, contacts et conditions). Aucun engagement FEBACO ni durée de quatre ans importé. Contenu conservé.

## Résultat livré

Composition photographique COC conservée, marque logo + COC sans nom développé ajouté à gauche ; nom complet puis titre Espace institutionnel à droite. Le nom incorporé au dessin du logo officiel demeure naturellement dans cette ressource non retouchée. Geist existant, proportions 1.22/0.78, formulaire de 460 px maximum, champs/bouton de 48 px et rayons de 6 px restent le socle commun vérifié. La capture FEBACO historique connexion-preuves/febaco-desktop.png a également été inspectée en lecture seule ; elle confirme le panneau commun et la différence volontaire de visuel.

Mobile : photo masquée sous 1024 px, logo COC compact présent après le titre, document défilant naturellement, pas de cadre fixe bloquant les petits écrans. Contrastes secondaires et bordures de champs renforcés localement. À titre de repère, les couleurs pleines texte/fond donnent 16,4:1, texte secondaire/fond 8,35:1 et bouton 9,82:1. Le bord #627d94 donne environ 3,4:1 contre la couleur de champ #162a3e ; le fond réel comprend aussi le dégradé existant. Focus clavier contrôlé dans le navigateur (contour 3 px sur afficher/masquer). Aucun thème global changé.

Validation française explicite sans requête pour les champs invalides, focus sur le premier champ concerné, messages associés par aria-describedby/aria-invalid et role=alert. Les refus d'identifiants restent communs aux deux champs. États d'envoi et de redirection distincts, annonce live hors de la zone aria-busy, verrou synchrone conservé, mot de passe non transformé. Les erreurs communes gardent leur place, masquée pendant une nouvelle tentative sans changement de saisie. Les liens ne sont pas préchargés.

Adaptation minimale du contrat COC : mêmes endpoint, corps et succès {ok,redirectTo} ; validation de présence/format avant lecture ; 401 public strictement identique pour adresse inconnue, mauvais mot de passe et comptes refusés ; blocage existant désormais 429, avec Retry-After uniquement calculé depuis blockedUntil après les attentes existantes. Aucun changement des seuils, fenêtres ou délais. Les 503 ne contiennent plus de diagnostic de configuration et l'exception brute n'est plus journalisée par la route. Le client ignore les textes d'erreur serveur et distingue réseau, service et limitation. Un faux succès ne déclenche aucune navigation.

Le hash factice existant est attendu sur les deux chemins avant la vérification ; les paramètres scrypt ne changent pas. La destination est calculée avant la création de session, puis reste filtrée par la liste fermée COC côté client. Pas de reprise du backend FEBACO/FEVOCO.

## Authentification et charge préservées

Mêmes scrypt, utilisateurs actifs, expiration d'accès temporaire, version de session, cookies, autorisations par blocs/périmètres, révocations, activation obligatoire, audit et opérations différées après succès. Navigation complète window.location.replace conservée, avec activation prioritaire et liste fermée des destinations COC. Aucun nouveau stockage navigateur, compte, mot de passe, inscription, récupération, consentement ou mécanisme de session.

Page initiale statique sans lecture USERS ou métier ; soumission valide : un snapshot USERS/AUTH_TENTATIVES/USER_AUTORISATIONS ; saisie invalide : aucune lecture. Aucune lecture acteurs, affiliations, licences, compétitions, équipes, activités, documents ou statistiques pour afficher l'écran. Aucun polling, relancement automatique ni délai raccourci. Les mécanismes de session et de proxy existants sont inchangés.

## Fichiers du lot

- app/login/page.tsx et app/login/login.module.css : présentation, responsive, états et accessibilité locale.
- lib/auth/login-form.ts : validation et messages publics purs, utilisables client/serveur.
- app/api/auth/login/route.ts et lib/auth/login-error.ts : adaptation d'erreurs limitée au besoin identifié.
- tests/unit/login-messages.test.ts et tests/helpers/coc-login.cjs : vrai handler compilé avec dépendances d'I/O fermées et simulées.
- tests/unit/login-config.test.ts : attente actualisée pour le diagnostic public sûr.
- tests/unit/login-navigation.test.ts : ancien test source attendait assign alors que le COC utilisait déjà replace ; assertion corrigée pour protéger la navigation existante.
- tests/e2e/login.spec.ts et playwright.login.config.ts : recette isolée sans traces contenant des identifiants.
- Ce rapport et connexion-preuves-2026-11-29/ : preuves locales.

Ressources existantes uniquement, aucun fichier image institutionnel modifié. Pages juridiques, proxy, session, mots de passe, droits et adaptateurs Google non modifiés. next-env.d.ts restauré exactement depuis sa sauvegarde préalable après les builds ; tsconfig.tsbuildinfo était déjà modifié au départ et reste un artefact généré susceptible d'être régénéré par les contrôles.

## Contrôles réellement exécutés

| Contrôle | Résultat |
|---|---|
| Tests Node ciblés connexion, tentatives, redirections, autorisations, source indisponible et account-workflows | 49 réussis ; adaptateurs mémoire/simulés, dont vrai scrypt dans account-workflows |
| node node_modules/typescript/bin/tsc --noEmit --incremental false | Réussi ; un premier lancement anormalement lent avait été interrompu, puis relancé avec succès |
| ESLint ciblé page login, route login, login-form et login-error | Réussi sans erreur ni avertissement au dernier passage |
| npm.cmd run build final | Réussi, compilation et TypeScript inclus, 43 pages statiques générées |
| Playwright sur le build final | 25 tests réussis en 38,2 s, un worker et un seul serveur |
| git diff --check | Réussi |

Tests du handler : champs invalides sans lecture, corps JSON null, inconnue/mauvais mot de passe exactement équivalents, compte inactif et temporaire expiré refusés, panne de source/session en 503 sans détail brut, 429 avec délai réellement dérivé du blocage, succès et activation avec mot de passe synthétique dont les espaces sont conservés. Ces contrôles ne certifient pas un temps constant de l'ensemble du trajet réseau.

Navigateur Chromium : clavier/ordre des contrôles/focus visible, montrer/masquer, erreurs françaises, réseau, 400/401/403/429/503, double soumission, faux succès, succès/redirection/activation simulés, stabilité initiale et nouvelle tentative, aucun délai inventé, absence d'erreur JavaScript au chargement et d'appel API métier. Les deux liens juridiques pointent vers les bonnes routes, répondent HTTP 200 sans session et portent l'identité COC. Formats : 320×568, 390×844, 844×390, 1024×600, 1366×768, 1440×900, 1920×1080 ; aucun débordement horizontal. Les captures revues montrent le recadrage central de la délégation, le logo lisible et les liens accessibles par défilement. Le contrôle des hauteurs réduites simule la contrainte du clavier ; aucun clavier logiciel mobile ni lecteur d'écran réel testé.

Toutes les requêtes POST de connexion des tests navigateur sont interceptées. Aucun compte réel, cookie authentifié, écriture Google ou succès authentifié réel vérifié. Les références ont été comparées par leur code, leurs rapports et une capture FEBACO existante ; leurs serveurs n'ont pas été démarrés. Le lancement automatique du serveur Playwright sous Windows attendait indéfiniment son arrêt ; la recette finale utilise un serveur séparé, arrêté après les tests, et la commande de tests termine avec code 0.

Reproduction successive après installation déjà présente : npm.cmd run build ; démarrer node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3199 dans un terminal, puis node node_modules/@playwright/test/cli.js test --config playwright.login.config.ts dans un autre ; arrêter ensuite le serveur. Ne pas lancer plusieurs serveurs.

## Preuves et limites de finalisation

- [Ordinateur](connexion-preuves-2026-11-29/1440x900.png)
- [Petit mobile défilant](connexion-preuves-2026-11-29/320x568-mobile.png)
- [Paysage](connexion-preuves-2026-11-29/844x390-landscape.png)
- [Ordinateur compact](connexion-preuves-2026-11-29/1024x600.png)

Ces captures sont au repos et ne contiennent aucun identifiant saisi. La finalisation juridique reste nécessaire, comme décrit plus haut. Une recette authentifiée réelle relève d'un environnement et de comptes explicitement autorisés ; elle n'a pas été exécutée dans cette mission.

Branches de référence : CNAC main ; FEVOCO feature/competitions-fevoco ; FEBACO livraison/febaco-harmonisation-l1-l5-20261127. États locaux observés hors périmètre login : CNAC propre ; FEVOCO athlete-transfers-panel.tsx modifié, ETUDE-SNDS-ACTEURS-AFFILIATIONS-LICENCES.md et debug.log non suivis ; FEBACO debug.log non suivi. Aucun de ces fichiers ni dépôt n'a été modifié par cette mission.

Aucun changement de données réelles, aucun commit, push ou déploiement. Validation locale terminée ; serveur de recette arrêté.

## Correction demandée : composition FEBACO

La première livraison conservait à tort le visuel photographique historique. La demande corrective impose désormais la composition FEBACO actuelle : grand logo COC centré sur fond clair, présentation institutionnelle compacte en dessous, panneau bleu nuit conservé, grand logo mobile avant le formulaire. La photo est retirée du rendu sans supprimer la ressource. Les règles et messages d’authentification déjà vérifiés restent inchangés. Validation prévue : navigateur sur le serveur COC existant, desktop et mobile, puis contrôles successifs.

### Correction FEBACO : résultat vérifié

La photo a été retirée du JSX (ressource conservée sur disque). Le panneau gauche utilise le fond #f4f7fb, le grand logo COC existant sans déformation, le sigle COC visible et les textes compacts centrés selon FEBACO. La taille du bloc logo est adaptée à 58vh pour garder le sigle demandé ; aucun nom institutionnel développé ajouté au texte de gauche. Le nom présent dans le dessin du logo est conservé avec cette ressource. Le logo mobile de 240 px précède désormais la présentation et le formulaire, selon FEBACO, tout en respectant le format portrait du logo COC. Le panneau droit, les erreurs accessibles, les protections et le backend COC déjà validés sont conservés. Le formulaire déclare aussi method=post pour éviter une soumission native dans l’URL avant activation de JavaScript.

Contrôles après correction : build final réussi (compilation + TypeScript), ESLint ciblé sans erreur, diff sans erreur ; 25 tests Playwright réussis en 45,9 s sur le build final, un worker et un seul serveur. L’assertion de composition vérifie explicitement le fond clair, le grand logo et l’absence de photo. Les 7 formats et les interactions existantes sont vérifiés avec des connexions interceptées, sans compte réel. Le premier essai sur dev a rencontré des interactions avant hydratation et a été interrompu ; il ne vaut pas validation. Le passage final sur production locale est entièrement réussi. Aucun changement des seuils de sécurité, de compte, de mot de passe ou des pages juridiques dans cette correction.

Nouvelles captures de la composition finale : [Desktop](connexion-preuves-2026-11-29/febaco-layout-1440x900.png), [Mobile](connexion-preuves-2026-11-29/febaco-layout-320x568-mobile.png), [Desktop compact](connexion-preuves-2026-11-29/febaco-layout-1024x600.png). Les captures photographiques précédentes restent seulement l’historique de la première livraison.

Vérification finale supplémentaire sur le serveur de développement laissé ouvert à http://localhost:3000/login : HTTP 200, fond clair rgb(244,247,251), aucune photo, commande afficher le mot de passe fonctionnelle, zéro erreur JavaScript. Adresse localhost utilisée pour éviter le refus HMR de l’alias 127.0.0.1 en développement. Aucun compte réel utilisé.
