# Timeout PostCSS local — 29 novembre 2026

Cible exclusive : C:/Projets/SNDS-RDC/data/multisport/coc-managment, branche design/coc-febaco-visual-20261019, SHA 710528f9bb2914110ccef68addc26c797f52d292. Travaux locaux d'harmonisation login et autres fichiers préexistants conservés. Aucun changement applicatif, de dépendance, configuration, donnée réelle, commit, push ou déploiement.

## Reproduction et mesures

Le serveur Next 16.3.4/Turbopack existant sur le port 3000 répondait HTTP 500 à GET /login en 0,870 s. La réponse et le journal de développement contenaient exactement failed to receive message et timeout while receiving message from process, pour l'évaluation PostCSS de app/globals.css. Son worker était toujours présent.

Processus identifiés par leur chemin COC et leur parent : CLI 12920, serveur 7532, worker PostCSS 39212. Mémoire Windows disponible : 760 656 Kio sur 8 023 652 Kio, soit environ 743 Mio libres. Pression mémoire possible, sans lien causal démontré. Aucun autre projet arrêté.

Hypothèses examinées : worker bloqué, cache défectueux, compilation CSS défaillante. Le précédent incident du 23 octobre et les guides Next installés (Turbopack, CLI, mémoire) ont été consultés. Compilation directe du vrai globals.css avec les versions installées de postcss et @tailwindcss/postcss : succès en 17 371 ms, 193 523 octets CSS, zéro avertissement. Cette sonde ne couvre pas le protocole IPC Turbopack.

## Intervention isolée

Arrêt ciblé des trois processus COC après nouvelle vérification de leur chemin. Relance de node node_modules/next/dist/bin/next dev --port 3000, avec les mêmes options et le même cache .next-dev conservé. Aucun reset, clean, suppression ou déplacement de cache. Aucun changement de délais, Tailwind, styles globaux ou scripts npm. Le redémarrage renouvelle plusieurs processus ensemble : il établit la résolution par renouvellement du serveur et de son worker, sans identifier la cause interne exacte du blocage.

## Validation réelle

- GET /login après redémarrage : HTTP 200 en 11,165 s, compilation comprise.
- Chromium headless sur la vraie page de développement : HTTP 200, formulaire visible, zéro erreur JavaScript, aucune superposition du timeout PostCSS.
- Les deux feuilles de styles chargées par la page répondent HTTP 200, tailles 206 674 et 10 920 caractères.
- Aucune soumission du formulaire, aucun compte réel ou cookie authentifié, aucune lecture/écriture métier déclenchée par ces contrôles.
- next-env.d.ts inchangé par rapport à sa sauvegarde de début de diagnostic ; changements de connexion et fichiers préexistants préservés.

Les sondes et la capture sans identifiants sont dans .cache/postcss-20261129/ (ignoré par Git). Un test applicatif supplémentaire ne reproduirait pas de façon fiable l'état transitoire de ce worker : validation par le vrai trajet HTTP et navigateur, plutôt qu'un test qui ne ferait que vérifier une configuration. Pas de nouveau build de production nécessaire pour ce redémarrage sans modification de source ; les builds et tests de l'harmonisation restent des contrôles distincts.

Serveur laissé disponible sur http://localhost:3000. Recharger l'onglet s'il conserve l'ancienne superposition. En cas de récidive, conserver le journal et relever la mémoire avant redémarrage ; ne pas conclure à un problème CSS ni supprimer le cache sans comparaison. La cause précise du timeout et une garantie d'absence de récidive ne sont pas établies.
