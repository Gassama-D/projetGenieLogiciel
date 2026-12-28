# Plan de tests — pharmacie, stocks, matériel

Dernière mise à jour : 19/12/2026. Modules testés : `frontend/src/modules/pharmacie/`, `stocks/`, `materiel/`.

## Comment tester

- **Tests automatiques de la logique** (règles de stock et de matériel), depuis la racine du projet :
  `node --test "tests/unit/*.test.mjs"`
- **Parcours automatique dans un navigateur**, sur ordinateur et sur téléphone (Playwright, installation une seule fois) :
  `npm install --no-save playwright`, puis `npx playwright install chromium`, puis `node tests/e2e/pharmacie.e2e.mjs`
- **Tests manuels** : ouvrir `frontend/public/index.html` avec Live Preview dans VS Code, se connecter avec `pharmacie / demo1234` (ou `admin / demo1234`), puis suivre le tableau ci-dessous.

Les données affichées sont des données de démonstration : elles reviennent à zéro quand on recharge la page.

## Choix appliqués (à faire valider par l'équipe)

1. Un lot **périmé** ne compte pas dans la quantité disponible et ne peut jamais sortir.
2. « **Stock bas** » signifie quantité disponible inférieure **ou égale** au seuil d'alerte du produit.
3. « **Péremption proche** » signifie 30 jours restants ou moins.
4. Un lot qui expire aujourd'hui est encore utilisable.
5. Si un même numéro de lot est ré-enregistré avec une autre date de péremption, l'entrée est refusée.
6. Les consommables (gants, seringues, compresses) ne sont pas délivrés aux patients : ils sortent depuis la page Stocks. Le serveur le garantit (refus 422).
8. En mode API, la délivrance se fait en choisissant une ordonnance non délivrée ; en cas d'erreur 401/403/500, la page affiche l'erreur et aucune donnée de démonstration.
7. Le schéma SQL actuel n'a pas de table pour le matériel : à ajouter par le pôle base de données.

## Tests manuels

Colonnes à remplir : **Résultat obtenu** (OK ou description du bug) et **Date**.

### Accès

| N° | Test | Résultat attendu | Résultat obtenu |
|---|---|---|---|
| A1 | Se connecter en `pharmacie` | Menu avec Pharmacie et stocks, Stocks, Matériel | |
| A2 | Se connecter en `admin` | Mêmes pages visibles | |
| A3 | Se connecter en `reception` | Aucune page pharmacie dans le menu | |
| A4 | En `reception`, saisir `#stocks` dans l'adresse | Retour au tableau de bord | |
| A5 | Se déconnecter après une opération | Retour à la page de connexion | |

### Pharmacie

| N° | Test | Résultat attendu | Résultat obtenu |
|---|---|---|---|
| P1 | Ouvrir Pharmacie et stocks | 8 produits, 4 indicateurs | |
| P2 | Rechercher « amoxi » | Une seule ligne visible | |
| P3 | Délivrer 5 Amoxicilline avec une ordonnance | Message vert, disponible 25 → 20 | |
| P4 | Délivrer 999 Amoxicilline | Message « Sortie refusée », stock inchangé | |
| P5 | Délivrer sans numéro d'ordonnance | Message demandant l'ordonnance ou le patient | |
| P6 | Délivrer une quantité 0, négative ou décimale | Message d'erreur | |
| P7 | Délivrer sans choisir de produit | Message « Choisissez un produit » | |
| P8 | Produit en rupture (sérum physiologique) | Pas de bouton Délivrer, « Indisponible » | |
| P9 | Consommable (gants) | « Sortie via Stocks », pas de bouton Délivrer | |

### Stocks

| N° | Test | Résultat attendu | Résultat obtenu |
|---|---|---|---|
| S1 | Ouvrir Stocks | Lots triés par péremption, périmé en premier | |
| S2 | Sortie de 20 Paracétamol | 12 du lot PCM-2301 puis 8 du lot PCM-2405 | |
| S3 | Sortie sans motif | Message « motif obligatoire » | |
| S4 | Sortie de sérum physiologique (lot périmé) | Refusée, disponible (0) | |
| S5 | Entrée d'un lot valide | Message vert, ligne dans « Derniers mouvements » | |
| S6 | Entrée avec une date de péremption passée | Refusée | |
| S7 | Entrée avec quantité vide ou numéro de lot vide | Refusée | |
| S8 | Entrée sur un lot existant avec la même date | La quantité s'ajoute, pas de nouvelle ligne | |
| S9 | Un lot vidé par une sortie | Affiché « Épuisé » | |
| S10 | Annuler un formulaire ouvert | Formulaire fermé, rien d'enregistré | |

### Matériel

| N° | Test | Résultat attendu | Résultat obtenu |
|---|---|---|---|
| M1 | Ouvrir Matériel | 7 équipements, un en retard de maintenance | |
| M2 | Marquer le Nébuliseur « À réparer » | État « À réparer », ligne dans les opérations | |
| M3 | Remettre en bon état | État « Bon état » | |
| M4 | Ajouter un équipement complet | Ajouté, 8 lignes | |
| M5 | Ajouter avec champs vides | Message d'erreur | |
| M6 | Ajouter avec une maintenance dans le passé | Refusé | |

### Responsive (téléphone 375 px, tablette 768 px, ordinateur 1280 px)

Dans le navigateur : touche F12, puis l'icône téléphone/tablette (mode appareil).

| N° | Test | Résultat attendu | Résultat obtenu |
|---|---|---|---|
| R1 | Les trois pages à 375 px | Aucun défilement horizontal de la page | |
| R2 | Tableaux à 375 px | Le tableau défile dans son cadre | |
| R3 | Formulaires à 375 px | Champs et boutons sur toute la largeur | |
| R4 | Boutons et champs à 375 px | Faciles à toucher (environ 44 px de haut) | |
| R5 | Menu à 375 px | Menu lisible, bouton Déconnexion accessible | |
| R6 | Page à 768 px | Indicateurs sur 2 colonnes | |

## Bugs trouvés pendant les tests

| N° | Gravité | Où | Description | Correction proposée |
|---|---|---|---|---|
| B1 | Moyenne | Utilisateurs, Journal (socle) | À 375 px, la page déborde de 450 px environ : le tableau élargit toute la page au lieu de défiler dans son cadre. | Ajouter `min-width: 0;` à la règle `.content` de `frontend/src/styles/main.css`. |
| B2 | Faible | Tableau de bord (socle) | Le lien « Gérer » des alertes de stock mène à `#stocks`. Pour un rôle sans accès (Réception, Médecin), la page revient silencieusement au tableau de bord. | Masquer ce lien pour les rôles sans accès, ou afficher un message « accès refusé ». |
| B3 | Faible | Connexion (socle) | Aucun compte de démonstration pour le rôle Pharmacie : la page Pharmacie ne peut être testée qu'avec `admin`. | Ajouter `pharmacie / demo1234` (inclus dans le fichier d'intégration). |
| B4 | Faible | Connexion (socle) | Avec des champs vides, le message est « Identifiant ou mot de passe incorrect » : un message « Remplissez tous les champs » serait plus précis. | Amélioration, pas une erreur. |


## Mise à jour du 24/12 : connexion réelle, tablette et cas d'erreur

- La connexion passe maintenant par l'API : le parcours navigateur simule la route `POST /api/auth/login`, il ne demande donc ni backend ni base de données.
- Accès par rôle contrôlés : Pharmacie voit Pharmacie et Stocks (pas Matériel) ; Administrateur voit Matériel (pas Pharmacie ni Stocks) ; Personnel d'accueil ne voit rien de ces trois pages, même en saisissant l'adresse à la main.
- Affichage vérifié à trois largeurs : ordinateur (1280 px), tablette (768 px), téléphone (375 px). Aucune page ne déborde sur le côté.
- Nouveaux cas d'erreur : quantité `0`, négative, décimale ou en notation scientifique (`1e2`) refusée ; quantité supérieure à 100 000 refusée ; numéro de lot vide ou de plus de 40 caractères refusé ; motif de plus de 200 caractères refusé ; nom d'équipement de plus de 100 caractères refusé ; dates impossibles (`2027-02-30`) refusées.
- Limites ajoutées à la validation : quantité entre 1 et 100 000, lot 40 caractères, motif 200, référence d'ordonnance 60, nom d'équipement 100. À confirmer par l'équipe.
- Reste à faire quand le backend existera : tests avec les vraies routes (voir `frontend/src/modules/pharmacie/contrat-api.md`).


## Mise à jour du 24/12 (soir) : pages branchées sur l'API

Les routes `inventaire.routes.js` existent et les pages les appellent (`/produits`, `/lots`, `/mouvements-stock`, `/stock/entrees`, `/stock/sorties`, `/materiel`, `/materiel/operations`, `PATCH /materiel/:id/etat`).

Nouveau test `tests/e2e/pharmacie-api.e2e.mjs` : un faux backend en mémoire reproduit ces routes (mêmes champs, mêmes messages 422). Contrôlé sur ordinateur, tablette et téléphone (42 contrôles) :

| N° | Parcours | Résultat attendu | Résultat |
|---|---|---|---|
| A1 | Pharmacie et Stocks | Les données affichées viennent de l'API, le jeton est envoyé à chaque appel | OK |
| A2 | Sortie de stock | FEFO : le lot le plus proche de la péremption sort en premier | OK |
| A3 | Sortie refusée par le serveur (422) | Message du serveur affiché, aucune fausse réussite | OK |
| A4 | Erreur serveur (500) sur une sortie | Message affiché, stock inchangé | OK |
| A5 | Produit dont tous les lots sont périmés | Sortie refusée | OK |
| A6 | Entrée d'un nouveau lot | Lot créé par l'API, visible dans les mouvements | OK |
| A7 | Même lot, autre date de péremption | Refusé (422) | OK |
| A8 | Matériel : liste, changement d'état, ajout | Passe par l'API, historique mis à jour | OK |
| A9 | Erreur serveur (500) sur le matériel | Message affiché, état inchangé | OK |
| A10 | Largeurs 1280 / 768 / 375 px | Aucun débordement horizontal | OK |

Limite connue : ce test utilise un faux backend. Le test avec le vrai backend et la vraie base MySQL se fait en local (voir le compte rendu).
