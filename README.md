# Projet Génie Logiciel — Gestion d'une clinique médicale

Structure de départ pour l'application web de gestion de la clinique.

## Organisation

- `frontend/` : interface web. Le prototype HTML actuel doit être placé dans `frontend/public/`, puis découpé progressivement dans `frontend/src/`.
- `backend/` : API et logique serveur, organisée par contrôleurs, modèles, routes, services et validations.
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

## Démarrage

Les technologies backend et la base de données doivent être choisies par l'équipe avant l'implémentation. Le prototype fourni est compatible avec une migration progressive vers une interface modulaire.
