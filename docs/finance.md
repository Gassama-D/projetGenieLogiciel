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

État vérifié sur `main` après les corrections du module finance.

Déjà branché sur l'API :

- la liste des factures et des paiements (`GET /facturation` et `GET /paiements`) ;
- la création d'une facture pour un client, avec plusieurs produits et prestations (`POST /facturation`) ;
- la modification des lignes d'une facture sans paiement en cours (`PUT /facturation/:id`) ;
- l'enregistrement d'un paiement en espèces ou Orange Money (`POST /paiements`) ;
- la vérification et le refus des paiements en attente (`POST /paiements/:id/verifier` et `/refuser`) ;
- l'impression du document facture et du reçu d'un paiement vérifié ;
- le rechargement des listes après une opération et l'affichage des erreurs serveur.

Pas encore relié :

- la création d'une facture directement depuis une ordonnance ;
- le reçu doit être retesté avec un vrai paiement vérifié sur la base distante ;
- l'export CSV s'appuie sur les factures chargées par l'API et reste à vérifier sur la recette distante.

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
