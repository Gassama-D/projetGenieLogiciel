# API finance

Base : `http://localhost:3000/api`. Réponses en JSON ; les montants (GNF) lus en base sont renvoyés sous forme de texte (`"50000.00"`).
Prérequis : schéma v2 (`database/schema.sql` de la branche `base-de-donnees`).

| Méthode et route | Rôle de la route | Permission |
|---|---|---|
| GET `/facturation?q=&patient_id=&statut=&page=&limite=` | Liste des factures | `finance.invoice.read` |
| GET `/facturation/:id` | Facture et ses lignes | `finance.invoice.read` |
| POST `/facturation` | Créer une facture | `finance.invoice.create` |
| PUT `/facturation/:id` | Remplacer les lignes (sans paiement) | `finance.invoice.update` |
| GET `/paiements?facture_id=&statut=` | Liste des paiements | `finance.payment.read` |
| GET `/paiements/:id` | Détail d'un paiement | `finance.payment.read` |
| POST `/paiements` | Enregistrer un paiement | `finance.payment.create` |
| POST `/paiements/:id/verifier` ou `/refuser` | Traiter un paiement en attente | `finance.payment.create` |
| GET `/paiements/:id/recu` | Données du reçu (paiement vérifié) | `finance.payment.read` |
| GET `/dashboard` | Statistiques selon le rôle | selon le rôle |

## Exemples

Facture (`ordonnance_id` est facultatif et ajoute les produits prescrits au prix de vente) :

```json
{ "patient_id": 1, "ordonnance_id": 1, "lignes": [{ "libelle": "Consultation", "prix_unitaire": 50000 }] }
```

Paiement (`mode` : `Espèces` ou `Orange Money`, référence obligatoire pour Orange Money) :

```json
{ "facture_id": 1, "montant": 30000, "mode": "Orange Money", "reference_transaction": "OM-EXEMPLE" }
```

Codes d'erreur : 400 données invalides, 403 permission, 404 introuvable, 409 règle métier.

En attendant l'authentification définitive, le rôle est lu dans l'en-tête `x-user-role` (par exemple `Personnel financier` ou l'alias ASCII `finance`). Ce mécanisme de développement sera remplacé par le login sécurisé avant la mise en ligne.
