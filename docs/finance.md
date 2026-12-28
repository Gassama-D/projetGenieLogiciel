# Module finance

Le frontend finance comprend les écrans de facturation, paiements et sauvegardes.

## Fonctionnalités déjà préparées

- recherche dans les factures et les paiements ;
- validation locale des formulaires ;
- export local des factures au format CSV ;
- tableau de bord financier consultable par le Directeur général et géré par le Personnel financier ;
- permissions séparées : le Directeur général consulte, le Personnel financier et l'Administrateur créent et traitent les opérations ;
- l'Administrateur a une vision globale de la finance (lecture, création, modification des factures, enregistrement des paiements, export) et conserve la gestion des paramètres et des sauvegardes, sans pouvoir supprimer une facture ;
- modèles de scripts pour préparer les sauvegardes et la restauration ;
- tests unitaires des fonctions de recherche et d'export.

## Connexion de l'interface à l'API

État au 28 décembre 2026, d'après `frontend/src/modules/finance/finance.js` sur `main` (commit 5355276).

Déjà branché sur l'API :

- la liste des factures et celle des paiements (`GET /facturation?limite=100` et `GET /paiements?limite=100`) ;
- le formulaire de facture : un patient, un libellé et un montant, ce qui crée une facture d'une seule ligne (`POST /facturation`) ;
- le formulaire de paiement : une facture, un montant, un mode et une référence (`POST /paiements`) ;
- après chaque enregistrement, la liste est rechargée. Si le serveur ne répond pas, un message le signale.

Pas encore relié :

- les boutons « Voir » et « Modifier » d'une facture : le code les affiche sans action associée ;
- la vérification et le refus d'un paiement depuis l'écran, alors que les routes `/paiements/:id/verifier` et `/paiements/:id/refuser` existent ;
- le reçu d'un paiement (`GET /paiements/:id/recu`) ;
- la création d'une facture à partir d'une ordonnance ou avec plusieurs lignes (possible dans l'API, absente du formulaire) ;
- l'export CSV produit un fichier à partir de la liste déjà chargée, sans appel à l'API ; il n'a pas réagi lors du test du 26 décembre et doit être retesté.

Les scripts de sauvegarde attendent également la confirmation du moteur de base de données, du stockage sécurisé et des variables d'environnement de déploiement.

## Permissions

Ces droits correspondent à `backend/src/middlewares/permissions.js` et sont vérifiés par `tests/unit/permissions.test.mjs`.

| Rôle | Factures | Paiements | Export | Sauvegardes |
|---|---|---|---|---|
| Directeur général | Lire | Lire | Oui | Consulter l'état |
| Personnel financier | Lire, créer, modifier | Lire, enregistrer, vérifier, refuser | Oui | Consulter l'état |
| Administrateur | Lire, créer, modifier | Lire, enregistrer, vérifier, refuser | Oui | Créer et restaurer (permissions) |

- Le Directeur général consulte les factures, les paiements et les indicateurs, et exporte les données ; il ne modifie aucune opération.
- Le Personnel financier crée et modifie les factures, enregistre et traite les paiements, exporte les données et consulte l'état des sauvegardes. L'ancien libellé `Finance` reste accepté temporairement.
- L'Administrateur a une vision globale de la finance : il lit, crée et modifie les factures, lit et enregistre les paiements (et les vérifie ou les refuse), et exporte les données. Il gère aussi les comptes, les paramètres, le matériel et les sauvegardes.
- La suppression de factures et l'annulation de paiements n'existent ni dans l'API ni dans les permissions (`finance.invoice.delete` est refusée à tous les rôles). Elles restent à définir explicitement dans le backend avant leur activation.
- Les permissions de création et de restauration des sauvegardes existent pour l'Administrateur, mais aucune route de sauvegarde n'est disponible sur `main` à ce jour.
