# Contrat d'API proposé : pharmacie, stocks et matériel

Statut : **proposition de Fabert Dramou, à valider par le chef de projet.** Aucune de ces routes n'existe encore dans le backend. Les pages `pharmacie`, `stocks` et `materiel` fonctionnent aujourd'hui avec des données de démonstration (fichiers `*-data.js`). Dès que ces routes existent, seuls ces fichiers seront remplacés par des appels à `apiRequest` (`frontend/src/services/api.js`).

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

Une délivrance de médicament est une sortie dont le `motif` est `Délivrance : <numéro d'ordonnance ou patient>`.

## Règles métier que le serveur doit appliquer (le frontend les contrôle déjà, mais le serveur reste l'autorité)

- Quantité : entier de 1 à 100 000. Numéro de lot : 40 caractères au plus. Motif : obligatoire, 200 caractères au plus.
- Une sortie plus grande que le stock disponible est refusée (422), sans rien modifier.
- La sortie prend d'abord le lot dont la péremption est la plus proche (FEFO). Un lot périmé ne sort jamais. Un lot qui expire aujourd'hui reste utilisable.
- Une entrée avec un numéro de lot existant mais une autre date de péremption est refusée (422). Une entrée avec une date passée est refusée (422).
- Toute entrée ou sortie crée une ligne dans `mouvements_stock`, dans la **même transaction** que la mise à jour du lot, avec `utilisateur_id` pris dans la session. Chaque opération importante va aussi au journal.
- Les consommables (gants, seringues, compresses) ne sont jamais délivrés à un patient : ils sortent seulement par `POST /stock/sorties`.

## Matériel

| Route | Détails |
|---|---|
| `GET /materiel` | Liste des équipements |
| `POST /materiel` | Ajouter un équipement |
| `PATCH /materiel/:id/etat` | Changer l'état : `{ "etat": "..." }` |

## Points à trancher avec l'équipe base de données (Ibrahima Sory Keita)

La table `materiels` actuelle ne contient que `designation`, `etat` (`Bon état`, `À réparer`, `En panne`) et `date_enregistrement`. L'interface utilise davantage d'informations :

| L'interface affiche | Dans la base |
|---|---|
| Catégorie, localisation, prochaine maintenance | colonnes absentes |
| États `Fonctionnel`, `En maintenance`, `Hors service` | `Bon état`, `À réparer`, `En panne` (correspondance à décider) |
| Historique des changements d'état de chaque équipement | aucune table |

Deux options : ajouter les colonnes et une table d'historique au schéma, ou réduire l'interface à ce que la table permet. Décision demandée au chef.
