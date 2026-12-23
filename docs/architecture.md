# Architecture proposée

Le frontend présente l'interface et appelle l'API. Le backend applique les règles métier, contrôle les droits et communique avec la base de données. Les sauvegardes sont exécutées uniquement par des utilisateurs autorisés.

## Rôles retenus dans la version 2

Directeur général, Administrateur, Médecin, Personnel d'accueil, Responsable de pharmacie, Personnel financier et Patient. Le Directeur général supervise et consulte ; l'Administrateur gère les comptes, les paramètres, le matériel et les sauvegardes ; chaque pôle modifie uniquement ses propres données.

## Priorité de réalisation

1. Authentification définitive, rôles et journalisation.
2. Patients, personnel, consultations et rendez-vous.
3. Dossiers médicaux et ordonnances.
4. Pharmacie, stocks et matériel.
5. Facturation, paiements et reçus.
6. Tableau de bord, sauvegarde et restauration.
