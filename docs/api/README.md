# Contrat d'API

Le backend utilise Node.js et Express. Toutes les routes commencent par `/api`. Les réponses sont en JSON.

- Adresse de l'API en recette et production : `https://projetgenielogiciel-production.up.railway.app/api` (backend hébergé sur Railway). En développement local : `http://localhost:3000/api`.
- Lien de secours : `https://projetgenielogiciel-production.up.railway.app` ; le même service sert le site et l'API. Voir [finance.md](finance.md) et `docs/deploiement-production.md`.
- `GET /api/health` vérifie que le serveur répond.
- Facturation, paiements et statistiques : voir [finance.md](finance.md).

## Erreurs

Les erreurs ont la forme `{"message": "texte clair"}`, avec un tableau `details` pour les erreurs de validation.

| Code | Sens |
|---|---|
| 400 | Données ou identifiant invalides |
| 401 | Session absente, invalide ou expirée |
| 403 | Permission insuffisante, ou rendez-vous qui n'appartient pas à l'utilisateur |
| 404 | Élément introuvable |
| 409 | Conflit avec une règle métier (routes finance) |
| 422 | Règle métier non respectée (routes médicales) |
| 429 | Trop de tentatives de connexion |
| 500 | Erreur interne du serveur |

## Droits d'accès

Les routes ci-dessous vérifient le rôle et la permission de l'utilisateur à partir de la session.

1. `POST /api/auth/login` avec `{ "login", "password" }` renvoie `{ user, token }`.
2. Les appels suivants envoient `Authorization: Bearer <jeton>` (jeton valable 8 heures).
3. Après 5 échecs de connexion en 15 minutes, l'API répond 429.

La création et l'activation des comptes sont décrites dans `docs/authentification.md`. L'en-tête `x-user-role` ne sert qu'aux tests automatisés et n'est jamais lu en production.

Les listes acceptent la pagination `?page=&limite=` (20 par défaut, 100 au plus).

## Patients

| Route | Détails |
|---|---|
| `GET /patients` | Recherche : `?q=` |
| `GET /patients/:id` | Un patient |
| `POST /patients` | `nom` et `prenom` obligatoires ; `date_naissance`, `sexe` (F, M, Autre), `telephone`, `adresse`, `groupe_sanguin` |
| `PUT /patients/:id` | Modifier un patient |

## Rendez-vous

| Route | Détails |
|---|---|
| `GET /rendez-vous` | Filtres : `patient_id`, `medecin_id`, `date`, `statut` |
| `GET /rendez-vous/:id` | Un rendez-vous |
| `POST /rendez-vous` | `patient_id`, `medecin_id`, `date_rendez_vous` (AAAA-MM-JJ), `heure` (HH:MM) ; `motif` facultatif (255 caractères au plus) ; `rendez_vous_remplace_id` facultatif pour reprogrammer un rendez-vous annulé |
| `PUT /rendez-vous/:id` | Modifier un rendez-vous demandé ou confirmé ; `motif` facultatif |
| `PATCH` ou `POST /rendez-vous/:id/confirmer` | Confirmer un rendez-vous demandé |
| `PATCH` ou `POST /rendez-vous/:id/annuler` | Annulation directe ; motif obligatoire : `motif` ou `motif_annulation` |
| `PATCH` ou `POST /rendez-vous/:id/demande-annulation` | Demande d'annulation d'un rendez-vous confirmé, faite par un patient ; motif comme ci-dessus |
| `PATCH` ou `POST /rendez-vous/:id/valider-annulation` | La réception valide la demande : le rendez-vous passe à « Annulé » |
| `PATCH` ou `POST /rendez-vous/:id/refuser-annulation` | La réception refuse la demande : le rendez-vous redevient « Confirmé » ; `motif` de refus facultatif (200 caractères au plus) |

Statuts d'un rendez-vous : Demandé, Confirmé, Annulation demandée, Annulé, Réalisé.

## Consultations

| Route | Détails |
|---|---|
| `GET /consultations` | Filtres : `patient_id`, `medecin_id` |
| `GET /consultations/:id` | Une consultation |
| `POST /consultations` | `rendez_vous_id`, `observations` et/ou `diagnostic` ; `motif` facultatif, repris du rendez-vous s'il est absent |
| `PUT /consultations/:id` | Modifier les observations, le diagnostic ou le `motif` |

## Médecins

| Route | Détails |
|---|---|
| `GET /medecins` | Liste des médecins, pour choisir un médecin lors de la prise de rendez-vous |

## Ordonnances

| Route | Détails |
|---|---|
| `GET /ordonnances` | Filtres : `patient_id`, `consultation_id` |
| `GET /ordonnances/:id` | Une ordonnance avec ses lignes |
| `POST /ordonnances` | `consultation_id` et `lignes` : `produit_id`, `quantite`, `duree`, `designation` (facultative) |
| `POST /ordonnances/:id/delivrer` | Délivrance par le responsable de pharmacie ; voir [delivrance-ordonnance.md](delivrance-ordonnance.md) |

## Règles métier médicales

- Pas de rendez-vous dans le passé (erreur 422).
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même moment (erreur 422).
- Un rendez-vous annulé n'est jamais supprimé.
- Seul un rendez-vous demandé ou confirmé peut être modifié, et seul un rendez-vous demandé peut être confirmé (sinon erreur 422).
- Un patient n'annule directement qu'un rendez-vous « Demandé » ; un rendez-vous confirmé passe par une demande d'annulation (erreur 422 sinon). La réception et les médecins annulent directement.
- Seul un rendez-vous annulé du même patient peut être reprogrammé, une seule fois. Une place annulée par un médecin n'est plus réservable (erreur 422).
- Un patient ne voit que ses rendez-vous et un médecin que son planning (erreur 403 sinon).
- Le motif d'un rendez-vous ou d'une consultation est enregistré et renvoyé par l'API.
- Une consultation n'est créée qu'à partir d'un rendez-vous confirmé, qui passe alors à « Réalisé » (sinon erreur 422).
- Une ordonnance a au moins une ligne et n'est ni modifiable ni supprimable.

## Pharmacie, stocks et matériel

Routes présentes sur `main`, dont le détail des corps de requête reste à documenter avec leurs auteurs :

| Route | Permission |
|---|---|
| `GET /produits` | `produits.read` |
| `POST /produits` | `produits.write` |
| `PATCH /produits/:id` | `produits.write` |
| `GET /lots` | `stock.read` |
| `GET /mouvements-stock` | `stock.read` |
| `POST /stock/entrees` et `POST /stock/sorties` | `stock.write` |
| `GET /materiel` et `GET /materiel/operations` | `materiel.read` |
| `POST /materiel` | `materiel.create` |
| `PATCH /materiel/:id/etat` | `materiel.update` |

États officiels du matériel : Bon état, À réparer, En panne.

## Convention de fichiers

Les fichiers d'un module portent son nom dans `backend/src/` : `routes/`, `controllers/`, `services/`, `validators/`.

Aucun exemple ne doit contenir de donnée médicale réelle.
