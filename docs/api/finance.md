# API finance

État de `main` au 29 décembre 2026. Toutes les routes commencent par `/api`.

## Adresses

| Usage | Adresse |
|---|---|
| Recette (backend hébergé sur Render) | `https://clinique-toure-recette.onrender.com/api` |
| Vérification que le service répond | `https://clinique-toure-recette.onrender.com/api/health` |
| Site publié (frontend sur Netlify) | `https://clinique-docteur-toure.netlify.app` |
| Site de vérification et lien de secours | `https://clinique-toure-recette.onrender.com` |
| Développement local uniquement | `http://localhost:3000/api` |

Le backend est redéployé à chaque fusion dans `main` (`render.yaml`). Le même service sert aussi le site : si Netlify est indisponible, ouvrir directement l'adresse Render ci-dessus (la page d'accueil et l'API partagent alors la même origine, d'après `frontend/public/runtime-config.js`). Sur le plan gratuit de Render, le service peut se mettre en veille : le premier appel après une période d'inactivité peut être lent.

La base MySQL de recette est hébergée sur Railway (connexion SSL, variables `DB_SSL` et `DB_SSL_CA_PATH`). Le fichier `railway.toml` décrit un hébergement alternatif du backend sur Railway ; l'adresse utilisée par le site est celle de Render. La procédure d'hébergement est décrite dans `docs/deploiement-production.md`.

## Authentification

Chaque route finance exige une session.

1. `POST /api/auth/login` avec `{ "login": "...", "password": "..." }`.
2. La réponse contient `{ "user": { ... }, "token": "..." }`. Le jeton est signé et valable 8 heures.
3. Les appels suivants envoient l'en-tête `Authorization: Bearer <jeton>`.

Les mots de passe ne sont jamais stockés en clair. Voir `docs/authentification.md` pour la création et l'activation des comptes.

L'en-tête `x-user-role` n'est plus une méthode de connexion. Il n'est lu que lorsque le serveur est lancé pour des tests (`NODE_ENV=test` ou `AUTH_TEST_MODE=true`), et jamais en production.

## Routes

| Méthode et route | Rôle de la route | Permission |
|---|---|---|
| GET `/facturation?q=&patient_id=&statut=&page=&limite=` | Liste des factures | `finance.invoice.read` |
| GET `/facturation/:id` | Facture et ses lignes | `finance.invoice.read` |
| GET `/facturation/patients?q=&limite=` | Recherche de clients pour la saisie d'une facture (identifiant, nom, prénom) | `finance.invoice.create` |
| GET `/facturation/produits?q=&limite=` | Recherche de produits avec un prix de vente (référence, nom, prix) | `finance.invoice.create` |
| POST `/facturation` | Créer une facture | `finance.invoice.create` |
| PUT `/facturation/:id` | Remplacer les lignes (sans paiement) | `finance.invoice.update` |
| GET `/paiements?facture_id=&statut=` | Liste des paiements | `finance.payment.read` |
| GET `/paiements/:id` | Détail d'un paiement | `finance.payment.read` |
| POST `/paiements` | Enregistrer un paiement | `finance.payment.create` |
| POST `/paiements/:id/verifier` ou `/refuser` | Traiter un paiement en attente | `finance.payment.create` |
| GET `/paiements/:id/recu` | Données du reçu (paiement vérifié) | `finance.payment.read` |
| GET `/dashboard` | Statistiques selon le rôle | session requise |

Les routes `/facturation/patients` et `/facturation/produits` ne renvoient ni téléphone, ni adresse, ni donnée médicale ; `limite` ne dépasse pas 100. Chaque facture de la liste contient `montant_paye` (paiements vérifiés) et `montant_engage` (paiements non refusés, y compris ceux en attente).

L'export CSV de l'interface est réalisé côté frontend : il n'existe pas de route d'export dans l'API.

## Qui peut faire quoi

| Rôle | Factures | Paiements |
|---|---|---|
| Personnel financier | Lire, créer, modifier | Lire, enregistrer, vérifier, refuser |
| Directeur général | Lire | Lire |
| Administrateur | Lire, créer, modifier | Lire, enregistrer, vérifier, refuser |

Les trois rôles disposent de l'export (`finance.export`). L'Administrateur n'a pas le droit de supprimer une facture ni d'annuler un paiement : ces actions n'existent pas dans l'API. Ces droits correspondent à `backend/src/middlewares/permissions.js` et aux tests `tests/unit/permissions.test.mjs` (commit 4f8fd13, « vision globale de la finance »). Le Directeur général reste en lecture seule.

L'alias `Finance` reste accepté temporairement pour `Personnel financier`.

## Exemples

Facture (`ordonnance_id` est facultatif et ajoute les produits prescrits au prix de vente) :

```json
{ "patient_id": 1, "ordonnance_id": 1, "lignes": [{ "libelle": "Consultation", "prix_unitaire": 50000 }] }
```

Paiement (`mode` : `Espèces` ou `Orange Money`, référence obligatoire pour Orange Money) :

```json
{ "facture_id": 1, "montant": 30000, "mode": "Orange Money", "reference_transaction": "OM-EXEMPLE" }
```

Un paiement en espèces est vérifié immédiatement. Un paiement Orange Money reste « En attente » jusqu'à `/verifier` ou `/refuser`. Aucun code PIN ni OTP n'est accepté.

## Statistiques (`GET /dashboard`)

Le contenu dépend du rôle de la session :

| Rôle | Contenu |
|---|---|
| Personnel financier | Factures et paiements par statut, encaissements par mois |
| Directeur général | Vue d'ensemble médicale et financière |
| Médecin | Patients, ses rendez-vous et ses consultations |
| Responsable de pharmacie | Stocks faibles |
| Administrateur | Comptes actifs, personnel, matériel, sauvegardes |

## Erreurs

Format : `{ "message": "texte clair", "details": [ ... ] }`. Le tableau `details` n'existe que pour les erreurs de validation.

| Code | Sens |
|---|---|
| 400 | Données ou identifiant invalides |
| 401 | Session absente, invalide ou expirée |
| 403 | Permission insuffisante ou rôle sans statistiques |
| 404 | Facture, paiement ou patient introuvable |
| 409 | Règle métier : montant supérieur au reste à payer, référence Orange Money déjà utilisée, paiement déjà traité, facture non modifiable |
| 429 | Trop de tentatives de connexion (`POST /api/auth/login`) |
| 500 | Erreur interne du serveur |
