# Base de données de la clinique

Base MySQL `clinique` (moteur InnoDB, jeu de caractères utf8mb4), alignée sur le MCD v1.1.
Elle ne contient aucune donnée réelle de patient.

## Fichiers

| Fichier | Rôle |
|---|---|
| `schema.sql` | Crée la base `clinique`, ses 23 tables et les 7 rôles du cahier des charges. Sans `DROP` : à exécuter sur une base vide. |
| `data_test.sql` | Données **fictives** de test (utilisateurs, médecins, patients, rendez-vous, stock, facture…). À exécuter après `schema.sql`. |
| `migrations/20261224_materiel_officiel.sql` | Ajoute les champs et l'historique du matériel sur une base déjà installée, sans supprimer les données. |

## Versions requises

- **MySQL 5.7 ou plus**, ou **MariaDB 10.2 ou plus** : le schéma utilise une colonne calculée (`creneau_actif`) qui n'existe pas avant.
- Avec WampServer 2 (MySQL 5.6), `schema.sql` s'arrête sur l'erreur `#1064` à `GENERATED ALWAYS AS` : utiliser une version plus récente de WampServer ou XAMPP (MariaDB 10.4 vérifié).

## Installation (WampServer / phpMyAdmin)

1. Lancer WampServer (icône verte), puis ouvrir `http://localhost/phpmyadmin` (utilisateur `root`, mot de passe vide).
2. Onglet **Importer** (recommandé) : choisir `schema.sql`, jeu de caractères **utf-8**, puis **Importer**. Résultat attendu : 23 tables.
3. Sélectionner la base `clinique`, onglet **Importer** : choisir `data_test.sql`, jeu de caractères **utf-8**, puis **Importer**.

Le copier-coller dans l'onglet **SQL** fonctionne sur certaines installations, mais il peut abîmer les accents (par exemple « AnnulÃ© » au lieu de « Annulé ») : en cas de doute, utiliser l'onglet **Importer**.

**Pour recommencer à zéro** : `DROP DATABASE IF EXISTS clinique;` dans l'onglet **SQL**. Si cette commande est désactivée dans votre phpMyAdmin, ouvrir la base `clinique`, onglet **Structure**, cliquer sur **Tout cocher**, choisir **Supprimer** (en décochant « Vérification des clés étrangères »), puis refaire les étapes 2 et 3.

## Charger la base de test isolée (procédure exacte)

Pour valider le schéma sans toucher à la base de développement, on charge une base séparée, `clinique_test`.

Prérequis : WampServer démarré (icône verte), Node.js installé, `npm install` fait dans `backend`, et le fichier `backend\.env` créé (`copy ..\.env.example .env` depuis le dossier `backend`).

```
cd backend
node ..\scripts\charger-base.mjs clinique_test --recreer
node ..\scripts\verifier-base.mjs clinique_test --rapport ..\database\preuve-execution.md
```

1. `charger-base.mjs` supprime puis recrée `clinique_test`, exécute `schema.sql` puis `data_test.sql` et affiche « prête : 23 tables ». Sans `--recreer`, il refuse de toucher à une base qui contient déjà des tables.
2. `verifier-base.mjs` contrôle la structure et les contraintes (voir ci-dessous), écrit la preuve dans `database/preuve-execution.md` et renvoie un code d'erreur s'il y a un échec. Ses tests d'écriture sont faits dans une transaction annulée : la base n'est pas modifiée.

Pour utiliser cette base avec le backend, mettre `DB_NAME=clinique_test` dans `backend\.env`, puis créer les comptes de test (section suivante).

## Contraintes vérifiées par `verifier-base.mjs`

- Les 23 tables existent, toutes en InnoDB (les clés étrangères sont donc appliquées), et les 7 rôles sont présents.
- Toutes les clés étrangères pointent vers des lignes existantes (aucune ligne orpheline).
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même créneau, et un rendez-vous annulé libère le créneau.
- Une consultation exige un rendez-vous existant ; deux consultations pour un même rendez-vous sont refusées.
- Un patient qui a des rendez-vous ne peut pas être supprimé ; un patient a un seul dossier médical.
- Un identifiant de connexion ne peut pas être utilisé deux fois.
- Une quantité de lot négative est refusée (contraintes `CHECK`, appliquées par MySQL 8.0.16+ et MariaDB 10.2+ ; sur un serveur plus ancien, le script signale un avertissement).

## Comptes de test

Les comptes de `data_test.sql` ont de faux mots de passe : ils servent aux relations de la base, pas à se connecter. Pour disposer d'un compte actif par rôle, lancer depuis la racine du projet, avec un mot de passe de votre choix (8 caractères minimum) :

```
node scripts/creer-comptes-test.mjs VotreMotDePasse
```

Le script active `admin` (Administrateur), `dg` (Directeur général), `dr.diallo` et `dr.camara` (Médecin, fiches `personnel` déjà liées), `accueil1` (Personnel d'accueil), `pharmacie1` (Responsable de pharmacie), `finance1` (Personnel financier) et crée `patient1` (Patient, lié au patient `PAT-0001`). Le fichier `.env` doit contenir la configuration de la base. Ne jamais lancer ce script en production.

## Fiche médecin d'un compte créé par l'inscription

Un compte Médecin créé par l'inscription n'a pas de fiche dans `personnel` : l'administrateur doit en créer une et la relier au compte (`utilisateur_id`), sinon le médecin n'apparaît pas dans la liste des médecins. Exemple :

```sql
INSERT INTO personnel (utilisateur_id, matricule, nom_complet, fonction, specialite)
VALUES (<id du compte>, 'MED-003', 'Dr Prénom Nom', 'Médecin', 'Médecine générale');
```

De même, un compte Patient doit être relié à sa fiche : `UPDATE patients SET utilisateur_id = <id du compte> WHERE identifiant = 'PAT-00001';`.

## Règles gérées par la base

- Un utilisateur peut avoir plusieurs rôles (`utilisateur_roles`) ; un membre du personnel peut avoir plusieurs services (`personnel_services`).
- Un patient a exactement un dossier médical (`dossiers_medicaux`).
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même créneau (index unique `uq_agenda_medecin`).
- Un rendez-vous annulé n'est jamais supprimé ; une reprogrammation pointe vers le rendez-vous remplacé (`rendez_vous_remplace_id`).
- Une ligne de facture sans produit représente un acte médical (`produit_id` vide).
- Le matériel (`materiels`) garde catégorie, localisation, prochaine maintenance et les états officiels du cahier des charges (`Bon état`, `À réparer`, `En panne`) ; son historique est dans `materiel_operations`.
- Quantités et montants contrôlés (`CHECK`), clés étrangères sur toutes les relations.

## Migrations

- **Nouvelle installation** (`schema.sql` puis `data_test.sql`) : aucune migration à lancer.
- **Base créée avant la mise à jour du matériel (24/12/2026)** : lancer `migrations/20261224_materiel_officiel.sql` (non destructive, elle ne touche pas aux données), ou recréer la base.
- Aucune autre migration n'est nécessaire à ce jour.

## Vérifications effectuées (23/12/2026)

- `schema.sql` puis `data_test.sql` exécutés sans erreur sous WampServer (phpMyAdmin) : 23 tables, 7 rôles, données de test insérées.
- Backend de `main` (commit `075258a`) lancé sur cette base : toutes les routes de lecture répondent sans erreur SQL (`/api/medecins`, `patients`, `rendez-vous`, `consultations`, `ordonnances`, `facturation`, `paiements`, `dashboard`) et les rôles non autorisés reçoivent 403.
- Scénario d'écriture réussi : création d'un patient (avec son dossier médical), d'un rendez-vous, confirmation, consultation, ordonnance avec ligne, facture avec acte et produit, paiement. Une double réservation du même médecin renvoie 422 et une annulation sans motif renvoie 400.
- Rejoué le 25/12/2026 sur `main` (commit `a4eadc2`) : après `scripts/creer-comptes-test.mjs`, les 8 comptes (un par rôle) se connectent avec `POST /api/auth/login` et reçoivent le bon rôle (les fiches médecin et patient sont bien reliées) ; un mauvais mot de passe renvoie 401. Les routes stock et matériel de `main` fonctionnent sur ce schéma (lots, mouvements, entrée, sortie refusée au-delà du stock, changement d'état du matériel) sans erreur SQL.

## À savoir

- Les comptes de `data_test.sql` ne permettent pas de se connecter tant que `scripts/creer-comptes-test.mjs` n'a pas été lancé (voir « Comptes de test »).
