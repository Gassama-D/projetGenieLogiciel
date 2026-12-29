# Documentation technique — Gestion de la Clinique Touré

État au 28 décembre 2026. Ce document décrit l'état de la branche `main`.

## 1. Architecture

```
Navigateur (HTML, CSS, JavaScript)        site publié sur Netlify
        |  requêtes HTTP, JSON, jeton Bearer
API Node.js / Express                     en recette : backend hébergé sur Render
        |                                 en local (développement) : http://localhost:3000/api
        |  mysql2 (requêtes paramétrées)
Base MySQL « clinique »                   en recette : MySQL sur Railway (SSL)
                                          en local : WampServer
```

L'adresse du backend utilisée par le site est définie dans `frontend/public/runtime-config.js`.

### Hébergement (recette et production)

| Élément | Détail |
|---|---|
| Frontend | Netlify, `https://clinique-docteur-toure.netlify.app` |
| Backend | Render (plan gratuit), `https://clinique-toure-recette.onrender.com/api`, construit avec `backend/Dockerfile` et `render.yaml` |
| Base de données | MySQL hébergé sur Railway, connexion SSL (`DB_SSL`, `DB_SSL_CA_PATH`) |
| Contrôle | `https://clinique-toure-recette.onrender.com/api/health` doit répondre « ok » |
| Site de vérification et lien de secours | `https://clinique-toure-recette.onrender.com` : le même service sert le site et l'API |
| Redéploiement | Automatique à chaque fusion dans `main` (Netlify et Render) |

Les variables privées (`DB_*`, `AUTH_SECRET`, `CORS_ORIGINS`) se définissent uniquement sur l'hébergeur, jamais dans GitHub. `CORS_ORIGINS` doit contenir l'adresse du site Netlify. La procédure complète est décrite dans `docs/deploiement-production.md`.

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
2. Dans phpMyAdmin, exécuter `database/schema.sql` présent sur `main` (schéma version 2) sur une base vide. Pour des données fictives, exécuter ensuite `database/data_test.sql`.
3. Installer et lancer l'API :

```bash
cd backend
npm install
copy ..\.env.example .env
npm run dev
```

4. Vérifier `http://localhost:3000/api/health` (en local uniquement ; en recette, utiliser l'adresse Render ci-dessus).
5. Ouvrir `frontend/public/index.html` avec Live Server.

Variables de `.env` : `PORT`, `NODE_ENV`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `DB_SSL_CA_PATH`, `AUTH_SECRET` (clé de signature des sessions, obligatoire) et `CORS_ORIGINS` (liste des sites autorisés). En production, une clé d'exemple n'est pas acceptée. Ce fichier ne doit jamais être envoyé sur GitHub.

Les comptes de test se créent avec `node scripts/creer-comptes-test.mjs <mot-de-passe-temporaire>` (voir `docs/authentification.md`). Ils doivent être retirés ou changés avant la livraison.

## 3. Base de données (schéma v2, 23 tables)

| Domaine | Tables |
|---|---|
| Comptes | `utilisateurs`, `roles`, `utilisateur_roles` |
| Personnel | `personnel`, `services`, `personnel_services` |
| Médical | `patients`, `dossiers_medicaux`, `rendez_vous`, `consultations`, `ordonnances`, `lignes_ordonnance` |
| Pharmacie | `produits`, `lots`, `mouvements_stock` |
| Finance | `factures`, `lignes_facture`, `paiements` |
| Administration | `journal_operations`, `sauvegardes`, `restaurations`, `materiels`, `materiel_operations` |

## 4. Modules de l'API

| Module | Route | État |
|---|---|---|
| Santé | `/api/health` | Sur `main` |
| Patients, rendez-vous, consultations, ordonnances | `/api/patients`, etc. | Disponible sur `main` avec permissions |
| Facturation, paiements, statistiques | voir `docs/api/finance.md` | Disponible sur `main` avec permissions |
| Authentification | `/api/auth` (inscription, connexion, activation des comptes) | Disponible sur `main` |
| Médecins | `/api/medecins` | Disponible sur `main` |
| Pharmacie, stocks, matériel | `/api/produits`, `/api/lots`, `/api/mouvements-stock`, `/api/stock`, `/api/materiel` | Disponible sur `main` |
| Délivrance d'ordonnance | `POST /api/ordonnances/:id/delivrer` | Disponible sur `main`, voir `docs/api/delivrance-ordonnance.md` |
| Journal | `/api/journal` | Disponible sur `main` |

## 5. Règles de la finance

- Les montants des produits viennent de la base ; les totaux sont calculés par le serveur.
- Le statut d'une facture dépend uniquement des paiements vérifiés.
- Les paiements en attente sont comptés dans le montant déjà engagé.
- Les écritures utilisent des transactions, avec verrouillage de la facture.
- Aucun code PIN ni OTP n'est accepté.

## 6. Sécurité

Déjà en place sur `main` :

- Connexion réelle : mots de passe hachés (scrypt), jeton signé valable 8 heures, envoyé dans `Authorization: Bearer`.
- Comptes créés inactifs : un administrateur doit les activer.
- Limitation des tentatives de connexion : après 5 échecs en 15 minutes, l'API répond 429. Le compteur est gardé en mémoire du serveur ; il devra être remplacé par un stockage partagé si le backend tourne sur plusieurs instances.
- Permissions par rôle sur les routes médicales, financières, de pharmacie et de matériel. Accès par objet : un patient ne voit que son dossier, un médecin que son planning.
- L'en-tête `x-user-role` n'est lu que pour les tests (`NODE_ENV=test` ou `AUTH_TEST_MODE=true`), jamais en production.
- CORS : seules les origines listées dans `CORS_ORIGINS` sont acceptées.
- L'Administrateur a une vision globale de la finance : il lit, crée et modifie les factures, lit et enregistre les paiements, et exporte (voir `docs/api/finance.md`).
- Le libellé officiel du rôle est `Personnel financier` ; l'alias `finance` reste accepté temporairement.

À traiter avant la livraison :

- Retirer ou changer les comptes de test.
- Rejouer les parcours par rôle sur le backend permanent.

## 7. Contribution

Une branche par membre, puis une Pull Request relue par le chef de projet. Voir `CONTRIBUTING.md`.
