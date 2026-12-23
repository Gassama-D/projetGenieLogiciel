# Contrat d'API

Le backend utilise Node.js et Express. Toutes les routes commencent par `/api`. Les réponses sont en JSON.

- `GET /api/health` vérifie que le serveur répond.
- Facturation, paiements et statistiques : voir [finance.md](finance.md).

## Erreurs

Les erreurs ont la forme `{"message": "texte clair"}`, avec un tableau `details` pour les erreurs de validation.

| Code | Sens |
|---|---|
| 400 | Données ou identifiant invalides |
| 403 | Permission insuffisante (routes protégées) |
| 404 | Élément introuvable |
| 409 | Conflit avec une règle métier (routes finance) |
| 422 | Règle métier non respectée (routes médicales) |
| 500 | Erreur interne du serveur |

## Droits d'accès

Les routes médicales ci-dessous vérifient le rôle et la permission de l'utilisateur. Le login définitif sera branché ultérieurement ; en développement, l'identité est fournie par le middleware d'identification temporaire décrit dans `docs/api/finance.md`.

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
| `POST /rendez-vous` | `patient_id`, `medecin_id`, `date_rendez_vous` (AAAA-MM-JJ), `heure` (HH:MM) ; `motif` facultatif (255 caractères au plus) |
| `PUT /rendez-vous/:id` | Modifier un rendez-vous demandé ou confirmé ; `motif` facultatif |
| `PATCH` ou `POST /rendez-vous/:id/confirmer` | Confirmer un rendez-vous demandé |
| `PATCH` ou `POST /rendez-vous/:id/annuler` | Motif obligatoire : `motif` ou `motif_annulation` |

## Consultations

| Route | Détails |
|---|---|
| `GET /consultations` | Filtres : `patient_id`, `medecin_id` |
| `GET /consultations/:id` | Une consultation |
| `POST /consultations` | `rendez_vous_id`, `observations` et/ou `diagnostic` ; `motif` facultatif, repris du rendez-vous s'il est absent |
| `PUT /consultations/:id` | Modifier les observations, le diagnostic ou le `motif` |

## Ordonnances

| Route | Détails |
|---|---|
| `GET /ordonnances` | Filtres : `patient_id`, `consultation_id` |
| `GET /ordonnances/:id` | Une ordonnance avec ses lignes |
| `POST /ordonnances` | `consultation_id` et `lignes` : `produit_id`, `quantite`, `duree`, `designation` (facultative) |

## Règles métier médicales

- Pas de rendez-vous dans le passé (erreur 422).
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même moment (erreur 422).
- Un rendez-vous annulé n'est jamais supprimé.
- Seul un rendez-vous demandé ou confirmé peut être modifié, et seul un rendez-vous demandé peut être confirmé (sinon erreur 422).
- Le motif d'un rendez-vous ou d'une consultation est enregistré et renvoyé par l'API.
- Une consultation n'est créée qu'à partir d'un rendez-vous confirmé, qui passe alors à « Réalisé » (sinon erreur 422).
- Une ordonnance a au moins une ligne et n'est ni modifiable ni supprimable.

## Convention de fichiers

Les fichiers d'un module portent son nom dans `backend/src/` : `routes/`, `controllers/`, `services/`, `validators/`.

Aucun exemple ne doit contenir de donnée médicale réelle.
