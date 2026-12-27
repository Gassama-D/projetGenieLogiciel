# Contrat d'API proposé : pharmacie, stocks et matériel

Statut : **contrat validé et implémenté dans le backend par le chef de projet.** Les pages pharmacie, stocks et matériel sont branchées à l'API. En **mode API** (`clinicApi = 1`), une erreur 401, 403, 500 ou réseau affiche un bandeau d'erreur : jamais de données de démonstration, jamais d'écriture simulée. Le mode démonstration n'existe que sans `clinicApi`.

Conventions reprises de `docs/api/README.md` : routes sous `/api`, réponses en JSON, erreurs `{"message": "texte clair"}`, code 422 pour une règle métier non respectée, 403 si la permission manque.

## Permissions (déjà définies dans `backend/src/middlewares/permissions.js`)

| Permission | Rôles concernés | Usage |
|---|---|---|
| `produits.read` | Pharmacie, Responsable de pharmacie, Directeur général, Administrateur | Lire le catalogue |
| `stock.read` | idem | Lire lots et mouvements |
| `stock.write` | Pharmacie, Responsable de pharmacie | Entrées, sorties, délivrances |
| `materiel.read`, `materiel.create`, `materiel.update` | Administrateur (lecture : Directeur général) | Matériel |

## Produits et lots

| Route | Détails |
|---|---|
| `GET /produits` | Catalogue. Chaque produit renvoie `id`, `reference`, `nom`, `categorie`, `seuil_alerte` et `quantite_disponible` (somme des lots non périmés). Recherche : `?q=` |
| `GET /lots` | Lots en stock : `id`, `produit_id`, `numero_lot`, `quantite`, `date_peremption`. Filtre : `?produit_id=` |
| `GET /mouvements-stock` | Historique : `id`, `lot_id`, `numero_lot`, `produit`, `type_mouvement` (Entrée ou Sortie), `quantite`, `motif`, `utilisateur`, `created_at`. Pagination `?page=&limite=` |

## Entrées et sorties

| Route | Corps de la requête | Réponse |
|---|---|---|
| `POST /stock/entrees` | `produit_id`, `numero_lot`, `quantite`, `date_peremption` (AAAA-MM-JJ) | 201, le lot créé ou mis à jour |
| `POST /stock/sorties` | `produit_id`, `quantite`, `motif` | 201, la liste des lots touchés : `[{ lot_id, numero_lot, quantite }]` |

Une délivrance à un patient passe **uniquement** par `POST /ordonnances/:id/delivrer` (permission `stock.write`) : toutes les lignes sortent en une transaction, motif `Vente - ORD-<id>`. `POST /stock/sorties` refuse les motifs `Vente - ORD-…` et `Délivrance…` (422).

### Produits (permission `produits.write`, réservée au responsable de pharmacie)

| Route | Corps | Réponse |
|---|---|---|
| `POST /produits` | `reference` (unique), `nom`, `categorie`, `prix_achat`, `prix_vente`, `seuil_alerte` | 201 le produit ; 409 si la référence existe ; 422 si invalide |
| `PATCH /produits/:id` | un ou plusieurs des champs ci-dessus | 200 ; 404 ; 409 ; 422 |

## Règles métier que le serveur doit appliquer (le frontend les contrôle déjà, mais le serveur reste l'autorité)

- Quantité : entier de 1 à 100 000. Numéro de lot : 40 caractères au plus. Motif : obligatoire, 200 caractères au plus.
- Une sortie plus grande que le stock disponible est refusée (422), sans rien modifier.
- La sortie prend d'abord le lot dont la péremption est la plus proche (FEFO). Un lot périmé ne sort jamais. Un lot qui expire aujourd'hui reste utilisable.
- Une entrée avec un numéro de lot existant mais une autre date de péremption est refusée (422). Une entrée avec une date passée est refusée (422).
- Toute entrée ou sortie crée une ligne dans `mouvements_stock`, dans la **même transaction** que la mise à jour du lot, avec `utilisateur_id` pris dans la session. Chaque opération importante va aussi au journal.
- Les consommables (gants, seringues, compresses) ne sont jamais délivrés à un patient : ils sortent seulement par `POST /stock/sorties`. Le serveur refuse (422) de les délivrer (`/ordonnances/:id/delivrer`) et de les prescrire (`POST /ordonnances`).

## Matériel

| Route | Détails |
|---|---|
| `GET /materiel` | Liste des équipements |
| `POST /materiel` | Ajouter un équipement |
| `PATCH /materiel/:id/etat` | Changer l'état : `{ "etat": "..." }` |

## Décision appliquée dans la base

La table `materiels` conserve les états officiels du cahier des charges (`Bon état`, `À réparer`, `En panne`) et contient désormais les informations affichées par l'interface :

| L'interface affiche | Dans la base |
|---|---|
| Catégorie, localisation, prochaine maintenance | colonnes présentes dans `materiels` |
| États `Bon état`, `À réparer`, `En panne` | mêmes états officiels dans la base |
| Historique des changements d'état de chaque équipement | table `materiel_operations` |

Le backend doit reprendre exactement ces noms afin que l'interface et la base restent compatibles.
