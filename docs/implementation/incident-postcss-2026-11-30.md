# Récidive du timeout PostCSS — 30 novembre 2026

Dépôt exclusif : C:/Projets/SNDS-RDC/data/multisport/coc-managment. Procédure diagnosing-bugs appliquée, AGENTS et guides Next installés Turbopack/mémoire consultés. Aucun changement de source applicative, dépendance ou configuration ; travaux locaux conservés.

## Reproduction

Commande de contrôle : `node .cache/postcss-20261130/check.cjs` ; GET /login, sans cookie ni soumission, vérifie le statut et les trois marqueurs publics du timeout. Avant intervention : HTTP 500 en 470 ms, puis 164 ms, avec `failed to receive message`, `timeout while receiving message`, `Error evaluating Node.js code`. Aucun formulaire rendu.

Processus Windows vérifiés par chemin COC et parenté : CLI 32044, serveur 13796 sur 3000, worker PostCSS 22028. Environ 685 Mio libres sur 8 Go ; pression mémoire possible, causalité non démontrée. Les processus des autres projets et services n’ont pas été arrêtés.

Hypothèses : état bloqué du serveur/worker, cache défectueux, compilation CSS invalide. Intervention minimale : renouveler les trois processus COC en conservant exactement le cache .next-dev, les options Turbopack et les styles. Aucun reset, clean, suppression de cache, changement de délai ou remplacement de moteur.

## Résultat

Serveur relancé en fenêtre masquée : CLI PID 27860, même port 3000. Premier contrôle : HTTP 200 en 7 679 ms, formulaire présent, aucun marqueur PostCSS. Contrôle après recette : HTTP 200 en 120 ms.

Chromium headless sur la vraie page locale : HTTP 200, bouton Se connecter et champ Mot de passe visibles, zéro erreur JavaScript, deux feuilles de styles HTTP 200, aucune requête API. Aucune saisie ni authentification, aucune lecture ou écriture métier. Capture, résultats et sondes locales ignorés par Git dans .cache/postcss-20261130. Navigateur de contrôle fermé ; serveur COC laissé disponible sur http://localhost:3000.

Le renouvellement des processus résout cet incident avec le cache et le CSS inchangés. Il ne prouve pas la cause interne du blocage IPC et ne garantit pas l’absence de récidive. Pas de test applicatif artificiel ni de build de production supplémentaire pour un redémarrage sans diff de code. Les erreurs de typage global hors Fédérations constatées pendant la mission précédente sont distinctes de ce timeout de développement.

Aucun secret dans les résultats, aucun changement de données réelles, commit, push ou déploiement.
