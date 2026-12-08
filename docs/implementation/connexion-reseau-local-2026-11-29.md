# Connexion locale : accès réseau du serveur — 29 novembre 2026

Le serveur de développement relancé par l'agent tournait dans le sandbox réseau restreint. Les essais utilisateur sur POST /api/auth/login répondaient 503. Les paramètres d'authentification nécessaires sont présents ; aucune valeur confidentielle affichée.

## Diagnostic différentiel en lecture seule

Le vrai getAuthenticationSnapshot a été appelé avec une adresse .invalid par le chargeur TypeScript local .cache/login-diagnostic/read.cjs. Les vrais modules Google, validations et autorisations sont utilisés ; seul le marqueur server-only est neutralisé pour cette sonde hors Next. Aucun handler login exécuté, tentative enregistrée, audit, création de session ou écriture.

Même commande node --env-file=.env.local .cache/login-diagnostic/read.cjs : échec de requête réseau dans le sandbox ; succès hors sandbox en 6 269 ms, avec lecture et validation du snapshot utilisateurs/autorisations/tentatives. Les diagnostics ont été expurgés des URL et valeurs confidentielles. Cette comparaison confirme un blocage lié au contexte réseau, sans erreur d'identifiants démontrée.

## Correction et validation

Arrêt limité à l'instance COC précédemment lancée par l'agent. Relance de node node_modules/next/dist/bin/next dev --port 3000 avec l'autorisation réseau hors sandbox. Même code, cache, variables, comptes et protections. Chromium vérifie ensuite http://localhost:3000/login : HTTP 200, formulaire fonctionnel, commande afficher/masquer active, aucune erreur JavaScript, fond clair et photo absente.

Le serveur doit être lancé depuis un terminal disposant du réseau, ou avec l'escalade adaptée côté agent. Servir localhost dans le sandbox ne garantit pas l'accès sortant à Google Sheets. Les vérifications du design et réponses simulées précédentes ne prouvaient pas cet accès du processus serveur.

Aucune modification des données, comptes, mots de passe, cookies, droits, délais ou limitations. Aucun commit, push ou déploiement. Pas de nouveau build nécessaire : aucune source applicative modifiée pour cette correction d'exécution. Aucun compte réel testé par l'agent ; le succès authentifié reste à confirmer par l'utilisateur avec ses propres identifiants. Le serveur reste disponible sur http://localhost:3000.
