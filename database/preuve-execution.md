# Preuve d'exécution : validation de la base

- Date : 2026-12-25 23:28 (UTC)
- Serveur : 8.4.7
- Base vérifiée : `clinique_test` (chargée avec `schema.sql` puis `data_test.sql`)
- Bilan : 15 vérifications réussies, 0 échec(s), 0 avertissement(s)

| Résultat | Vérification | Détail |
|---|---|---|
| OK | Les 23 tables attendues existent | 23 tables au total |
| OK | Toutes les tables utilisent InnoDB (clés étrangères appliquées) |  |
| OK | Les 7 rôles du cahier des charges sont présents |  |
| OK | 31 clés étrangères déclarées |  |
| OK | Aucune ligne orpheline (toutes les clés étrangères pointent vers une ligne existante) |  |
| OK | Un rendez-vous est enregistré sur un créneau libre |  |
| OK | Double réservation du même médecin au même créneau | refusé par la base (ER_DUP_ENTRY) |
| OK | Un rendez-vous annulé libère le créneau |  |
| OK | Consultation sans rendez-vous existant (clé étrangère) | refusé par la base (ER_NO_REFERENCED_ROW_2) |
| OK | Suppression d’un patient qui a des rendez-vous | refusé par la base (ER_ROW_IS_REFERENCED_2) |
| OK | Identifiant de connexion déjà utilisé | refusé par la base (ER_DUP_ENTRY) |
| OK | Deux dossiers médicaux pour le même patient | refusé par la base (ER_DUP_ENTRY) |
| OK | Deux consultations pour le même rendez-vous | refusé par la base (ER_DUP_ENTRY) |
| OK | Quantité de lot négative refusée | erreur 3819 |
| OK | Tests d’écriture annulés (ROLLBACK) : la base n’a pas été modifiée |  |
