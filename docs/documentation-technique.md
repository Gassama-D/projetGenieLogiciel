# Documentation technique — Gestion de la Clinique Touré

État au 21 décembre 2026. Les modules situés sur des branches non fusionnées sont signalés.

## 1. Architecture

```
Navigateur (HTML, CSS, JavaScript)
        |  requêtes HTTP, JSON
API Node.js / Express   http://localhost:3000/api
        |  mysql2 (requêtes paramétrées)
Base MySQL « clinique » (WampServer)
```

| Dossier | Contenu |
|---|---|
| `frontend/public/` | Page d'entrée |
| `frontend/src/` | Modules, services et styles de l'interface |
| `backend/src/routes/` | Adresses de l'API et permissions |
| `backend/src/controllers/` | Lecture des requêtes et réponses |
| `backend/src/services/` | Règles métier et requêtes SQL |
| `backend/src/validators/` | Contrôle des données reçues |
| `backend/src/middlewares/`, `config/` | Permissions, variables d'environnement, connexion |
| `database/` | Schéma SQL |
| `scripts/`, `tests/` | Sauvegardes et tests |

Une requête suit le chemin : route → permission → contrôleur → validateur → service → base.

## 2. Installation locale (Windows)

Prérequis : Git, Node.js LTS, WampServer (MySQL, phpMyAdmin), VS Code avec Live Server.

1. Démarrer WampServer.
2. Dans phpMyAdmin, exécuter `database/schema.sql` de la branche `base-de-donnees` (version 2) sur une base vide. Pour des données fictives, exécuter ensuite `database/data_test.sql`.
3. Installer et lancer l'API :

```bash
cd backend
npm install
copy ..\.env.example .env
npm run dev
```

4. Vérifier `http://localhost:3000/api/health`.
5. Ouvrir `frontend/public/index.html` avec Live Server.

Variables de `.env` : `PORT`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET` (prévue, pas encore utilisée). Ce fichier ne doit jamais être envoyé sur GitHub.

## 3. Base de données (schéma v2)

| Domaine | Tables |
|---|---|
| Comptes | `utilisateurs`, `roles`, `utilisateur_roles` |
| Personnel | `personnel`, `services`, `personnel_services` |
| Médical | `patients`, `dossiers_medicaux`, `rendez_vous`, `consultations`, `ordonnances`, `lignes_ordonnance` |
| Pharmacie | `produits`, `lots`, `mouvements_stock` |
| Finance | `factures`, `lignes_facture`, `paiements` |
| Administration | `journal_operations`, `sauvegardes`, `restaurations`, `materiels` |

## 4. Modules de l'API

| Module | Route | État |
|---|---|---|
| Santé | `/api/health` | Sur `main` |
| Patients, rendez-vous, consultations, ordonnances | `/api/patients`, etc. | Branche `feat/backend-medical` |
| Facturation, paiements, statistiques | voir `docs/api/finance.md` | Branche `feat/backend-finance` |
| Authentification, personnel, pharmacie, matériel | — | Pas encore disponibles |

## 5. Règles de la finance

- Les montants des produits viennent de la base ; les totaux sont calculés par le serveur.
- Le statut d'une facture dépend uniquement des paiements vérifiés.
- Les paiements en attente sont comptés dans le montant déjà engagé.
- Les écritures utilisent des transactions, avec verrouillage de la facture.
- Aucun code PIN ni OTP n'est accepté.

## 6. Sécurité : limites actuelles

À corriger avant la mise en ligne :

- L'authentification n'existe pas encore : le rôle peut être fourni par l'en-tête `x-user-role`.
- Le libellé officiel est `Personnel financier`. L'ancien alias `Finance` reste accepté temporairement par l'API pour la compatibilité.
- Les routes médicales n'ont pas encore de contrôle des permissions.
- CORS accepte toutes les origines.

## 7. Contribution

Une branche par membre, puis une Pull Request relue par le chef de projet. Voir `CONTRIBUTING.md`.
