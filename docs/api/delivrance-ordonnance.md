# Délivrance d'ordonnance

`POST /api/ordonnances/:id/delivrer` — permission `stock.write` (responsable de pharmacie). Pas de corps de requête.

Toutes les lignes de l'ordonnance sortent du stock dans **une seule transaction** : si un produit manque, **rien** n'est retiré. Les lots qui périment en premier sortent en premier, un lot périmé n'est jamais délivré (même règle que `POST /api/stock/sorties`).

| Cas | Code | Réponse |
|---|---|---|
| Délivrance réussie | 200 | l'ordonnance (avec ses lignes), `delivree: 1` et `message: "Ordonnance délivrée."` |
| Un produit manque | 422 | `{ message: "Stock insuffisant pour <produit> : sortie refusée." }`, aucun stock retiré |
| Déjà délivrée | 422 | `{ message: "Cette ordonnance a déjà été délivrée." }` |
| Ordonnance sans ligne | 422 | `{ message: "Cette ordonnance ne contient aucune ligne à délivrer." }` |
| Ordonnance inconnue | 404 | `{ message: "Ordonnance introuvable." }` |
| Rôle sans permission | 403 | `{ message: "Permission insuffisante." }` |

## Champ `delivree`

`GET /api/ordonnances` et `GET /api/ordonnances/:id` renvoient maintenant `delivree` : **1** si l'ordonnance a été délivrée, **0** sinon (nombre, pas booléen : utiliser `Boolean(ordonnance.delivree)` côté écran).

Une ordonnance est « délivrée » quand ses sorties de stock portent le motif `Vente - ORD-<id>` : la base n'a pas de colonne de plus, donc aucune migration n'est nécessaire. Ne pas utiliser ce motif pour une sortie manuelle.

## Vérification

`node ..\scripts\verifier-delivrance.mjs --rapport ..\database\preuve-delivrance.md` (depuis `backend`, avec `DB_NAME=clinique_test` dans `backend\.env`) rejoue ces cas, dont deux délivrances simultanées, sur une base de test.
