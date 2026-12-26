# Preuve d'exécution : délivrance d'ordonnance « tout ou rien »

- Date : 2026-12-26 07:58 (UTC)
- Serveur : 8.4.7
- Base : `clinique_test`
- Bilan : 14 vérifications réussies, 0 échec(s)

| Résultat | Vérification | Détail |
|---|---|---|
| OK | Un produit manque : la délivrance est refusée avec le message « Stock insuffisant pour <produit> : sortie refusée. » |  |
| OK | Rien n’est retiré du stock (le 1er produit n’est pas sorti) |  |
| OK | Aucun mouvement de stock n’est enregistré |  |
| OK | L’ordonnance reste « non délivrée » (delivree = 0) |  |
| OK | Délivrance réussie : l’ordonnance est renvoyée avec delivree = 1 |  |
| OK | Les deux produits sont sortis du stock (10 → 7 et 2 → 1) |  |
| OK | Deux mouvements de sortie sont enregistrés avec le motif de l’ordonnance |  |
| OK | Une ordonnance déjà délivrée est refusée (422) |  |
| OK | La seconde tentative ne retire rien du stock |  |
| OK | Après réapprovisionnement, l’ordonnance refusée est délivrée (A : 7 → 4, B : 11 → 6) |  |
| OK | Ordonnance inconnue : 404 |  |
| OK | Ordonnance sans ligne : 422 |  |
| OK | Deux délivrances simultanées : une seule réussit |  |
| OK | Le stock n’est retiré qu’une seule fois |  |
