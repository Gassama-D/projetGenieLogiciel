# Contribuer au projet

1. Cloner le dépôt et créer une branche à partir de `main`.
2. Limiter chaque branche à une fonctionnalité ou une correction.
3. Ne jamais envoyer de mot de passe, de clé secrète, de dossier patient réel ou de fichier `.env`.
4. Mettre à jour la documentation lorsque le comportement ou l'API change.
5. Ouvrir une Pull Request avec une description, les captures utiles et les points à vérifier.

## Installation locale

Installer Git, VS Code, Node.js LTS, MySQL, WampServer et phpMyAdmin. Dans `backend/`, exécuter `npm install`, copier `.env.example` vers `.env`, puis renseigner uniquement les paramètres locaux.

## Convention de branches

- `feat/` pour une nouvelle fonctionnalité
- `fix/` pour une correction
- `docs/` pour la documentation
- `refactor/` pour une réorganisation sans changement fonctionnel

## Convention de commits

Utiliser `feat:`, `fix:`, `docs:`, `refactor:`, `chore:` ou `test:` suivi d'une description courte.

## Fichiers partagés

Les dossiers `controllers/`, `models/`, `routes/`, `services/` et `validators/` sont partagés par module. Chaque fichier porte le nom de son module. `backend/src/routes/index.js` reçoit une seule ligne par module ; en cas de conflit, le chef d'équipe tranche.
