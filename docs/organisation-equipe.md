# Organisation de l'équipe

## Répartition

| Membre | Pôle | Responsabilité | Dossier |
|---|---|---|---|
| Chef de projet | Coordination et frontend | Intégration, validation, connexion, tableau de bord | Tout le projet, `frontend/src/modules/auth/`, `dashboard/` |
| Membre 2 | Frontend | Patients, personnel, consultations et rendez-vous | `frontend/src/modules/` |
| Membres 3 et 4 | Backend | API, utilisateurs, rôles, consultations et ordonnances | `backend/src/` |
| Membre 5 | Base de données | UML, tables, relations et migrations | `database/`, `backend/database/`, `docs/uml/` |
| Membre 6 | Pharmacie et gestion | Stocks, matériel, factures et paiements | `frontend/src/modules/` et `backend/src/` |
| Membre 7 | Tests | Vérification fonctionnelle et responsive | `tests/` |
| Membre 8 | Documentation et déploiement | Guide, API, sauvegarde et mise en ligne | `docs/`, `scripts/` |

## Règle de travail

Chaque membre crée une branche, travaille dans son dossier, fait un commit, pousse sa branche et ouvre une Pull Request vers `main`. Le chef de projet vérifie puis fusionne.
