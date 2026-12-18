# Architecture proposée

Le frontend présente l'interface et appelle l'API. Le backend applique les règles métier, contrôle les droits et communique avec la base de données. Les sauvegardes sont exécutées uniquement par des utilisateurs autorisés.

## Rôles à confirmer

Administrateur, réception/agent, médecin, pharmacien, comptable et patient. Les droits exacts doivent être validés par l'équipe et le commanditaire.

## Priorité de réalisation

1. Authentification, rôles et journalisation.
2. Patients, personnel, consultations et rendez-vous.
3. Dossiers médicaux et ordonnances.
4. Pharmacie, stocks et matériel.
5. Facturation, paiements et reçus.
6. Tableau de bord, sauvegarde et restauration.
