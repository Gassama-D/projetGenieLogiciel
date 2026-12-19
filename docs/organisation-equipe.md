# Organisation de l'équipe — version 2

## Règle générale

Chaque module possède un responsable frontend et un responsable backend. Personne ne modifie les fichiers d'un autre membre sans accord du chef. Tout changement passe par une Pull Request relue avant fusion dans `main`.

## Répartition

| Membre | Pôle | Responsabilités | Dossiers principaux |
|---|---|---|---|
| Salim Diaby | Coordination et frontend socle | Connexion, tableau de bord, comptes utilisateurs, journal, composants communs, styles, intégration et rapport final | `frontend/src/modules/auth/`, `dashboard/`, `utilisateurs/`, `journal/`, `components/`, `styles/`, `utils/`, `.github/` |
| Ahmadou Bah | Frontend médical | Patients, personnel, rendez-vous, consultations et ordonnances | `frontend/src/modules/patients/`, `personnel/`, `rendez-vous/`, `consultations/`, `ordonnances/` |
| Aly Joseph Kamano | Backend sécurité | Authentification, comptes, rôles, permissions, journal et configuration | `backend/src/middlewares/`, `config/`, fichiers `auth.*`, `utilisateurs.*`, `roles.*`, `journal.*` |
| Mohamed Mara | Backend médical | Patients, rendez-vous, consultations et ordonnances | Fichiers backend `patients.*`, `rendez-vous.*`, `consultations.*`, `ordonnances.*` |
| Ibrahima Sory Keita | Base de données et backend métier | MCD, SQL, migrations, seeders, personnel, pharmacie et matériel | `database/`, `backend/database/`, `docs/uml/`, fichiers `personnel.*`, `pharmacie.*`, `materiel.*` |
| Souleymane Mara | Backend finance et documentation | Facturation, paiements, statistiques, guide utilisateur, documentation technique et API | Fichiers `facturation.*`, `paiements.*`, `dashboard.*`, `docs/` |
| Sâa Mexan Tenkiano | Frontend finance et sauvegardes | Facturation, paiements, sauvegardes, restauration, scripts et mise en ligne | `frontend/src/modules/facturation/`, `paiements/`, `sauvegardes/`, `scripts/`, `backend/storage/` |
| Fabert Dramou | Frontend pharmacie et qualité | Pharmacie, stocks, matériel, tests fonctionnels et tests responsive | `frontend/src/modules/pharmacie/`, `stocks/`, `materiel/`, `tests/` |

## Branches de départ

`feat/frontend-socle`, `feat/frontend-medical`, `feat/backend-auth`, `feat/backend-medical`, `feat/database-schema`, `feat/backend-finance`, `feat/frontend-finance`, `feat/frontend-pharmacie`.
