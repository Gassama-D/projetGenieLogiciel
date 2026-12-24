# Base de données de la clinique

Base MySQL `clinique` (moteur InnoDB, jeu de caractères utf8mb4), alignée sur le MCD v1.1.
Elle ne contient aucune donnée réelle de patient.

## Fichiers

| Fichier | Rôle |
|---|---|
| `schema.sql` | Crée la base `clinique`, ses 23 tables et les 7 rôles du cahier des charges. Sans `DROP` : à exécuter sur une base vide. |
| `data_test.sql` | Données **fictives** de test (utilisateurs, médecins, patients, rendez-vous, stock, facture…). À exécuter après `schema.sql`. |
| `migrations/20261224_materiel_officiel.sql` | Ajoute les champs et l'historique du matériel sur une base déjà installée, sans supprimer les données. |

## Installation (WampServer / phpMyAdmin)

1. Lancer WampServer (icône verte), puis ouvrir `http://localhost/phpmyadmin` (utilisateur `root`, mot de passe vide).
2. Onglet **SQL** : coller le contenu de `schema.sql`, puis **Exécuter**. Résultat attendu : 23 tables.
3. Onglet **SQL** de la base `clinique` : coller le contenu de `data_test.sql`, puis **Exécuter**.

Pour recommencer à zéro : `DROP DATABASE IF EXISTS clinique;` puis refaire les étapes 2 et 3.

## Règles gérées par la base

- Un utilisateur peut avoir plusieurs rôles (`utilisateur_roles`) ; un membre du personnel peut avoir plusieurs services (`personnel_services`).
- Un patient a exactement un dossier médical (`dossiers_medicaux`).
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même créneau (index unique `uq_agenda_medecin`).
- Un rendez-vous annulé n'est jamais supprimé ; une reprogrammation pointe vers le rendez-vous remplacé (`rendez_vous_remplace_id`).
- Une ligne de facture sans produit représente un acte médical (`produit_id` vide).
- Le matériel (`materiels`) garde catégorie, localisation, prochaine maintenance et les états officiels du cahier des charges (`Bon état`, `À réparer`, `En panne`) ; son historique est dans `materiel_operations`.
- Quantités et montants contrôlés (`CHECK`), clés étrangères sur toutes les relations.

## Vérifications effectuées (23/12/2026)

- `schema.sql` puis `data_test.sql` exécutés sans erreur sous WampServer (phpMyAdmin) : 23 tables, 7 rôles, données de test insérées.
- Backend de `main` (commit `075258a`) lancé sur cette base : toutes les routes de lecture répondent sans erreur SQL (`/api/medecins`, `patients`, `rendez-vous`, `consultations`, `ordonnances`, `facturation`, `paiements`, `dashboard`) et les rôles non autorisés reçoivent 403.
- Scénario d'écriture réussi : création d'un patient (avec son dossier médical), d'un rendez-vous, confirmation, consultation, ordonnance avec ligne, facture avec acte et produit, paiement. Une double réservation du même médecin renvoie 422 et une annulation sans motif renvoie 400.

## À savoir

- Les comptes de `data_test.sql` ont de faux mots de passe (`HASH_TEST_...`) : ils servent aux relations de la base, pas à se connecter. Pour se connecter, créer un compte par l'inscription puis l'activer avec un administrateur.
- La connexion (`/api/auth/register`, `/api/auth/login`) n'a pas été rejouée dans cette vérification.
