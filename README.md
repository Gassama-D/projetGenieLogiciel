# Projet Génie Logiciel — Gestion d'une clinique médicale

Structure de départ pour l'application web de gestion de la clinique.

## Technologies

- Frontend : HTML, CSS, JavaScript et Bootstrap
- Backend : Node.js et Express
- Base de données : MySQL avec WampServer et phpMyAdmin

## Organisation

- `frontend/` : interface web. Le prototype HTML actuel doit être placé dans `frontend/public/`, puis découpé progressivement dans `frontend/src/`.
- `backend/` : API Node.js/Express, organisée par contrôleurs, modèles, routes, services et validations.
- `database/` : schéma SQL partagé et documentation des données.
- `docs/` : cahier des charges résumé, architecture, UML et contrat d'API.
- `tests/` : tests unitaires, d'intégration et de parcours utilisateur.
- `scripts/` : scripts d'installation, de sauvegarde et de restauration.
- `.github/` : modèles de tickets et de Pull Requests.

## Modules fonctionnels

Authentification et rôles, tableau de bord, patients, personnel, consultations, rendez-vous, dossiers médicaux, ordonnances, pharmacie, stocks, matériel, facturation, paiements, statistiques et sauvegardes.

## Règles Git

La branche `main` reste stable. Chaque fonctionnalité se développe sur une branche dédiée :

```bash
git checkout -b feat/nom-de-la-fonctionnalite
git add .
git commit -m "feat: description courte"
git push -u origin feat/nom-de-la-fonctionnalite
```

Ensuite, ouvrez une Pull Request vers `main`. Une personne différente de l'auteur relit la Pull Request avant fusion.

## Démarrage du backend

```bash
cd backend
npm install
copy .env.example .env
npm run dev
```

La route `GET http://localhost:3000/api/health` permet de vérifier que l'API répond.

Le prototype frontend peut être lancé avec Live Server depuis `frontend/public/index.html`.
