# Module finance

Le frontend finance comprend les écrans de facturation, paiements et sauvegardes.

## Fonctionnalités déjà préparées

- recherche dans les factures et les paiements ;
- validation locale des formulaires ;
- export local des factures au format CSV ;
- tableau de bord financier réservé aux profils Finance et Administrateur ;
- permissions différenciées entre Administrateur et Finance ;
- modèles de scripts pour préparer les sauvegardes et la restauration ;
- tests unitaires des fonctions de recherche et d'export.

## Connexion future à l'API

Les formulaires affichent actuellement un message de préparation. Ils devront appeler les routes backend lorsqu'elles seront disponibles, par exemple `POST /api/facturation` et `POST /api/paiements`.

Les scripts de sauvegarde attendent également la confirmation du moteur de base de données, du stockage sécurisé et des variables d'environnement de déploiement.

## Permissions

L'administrateur peut créer, modifier et supprimer les factures, annuler un paiement et gérer les sauvegardes. Le responsable financier peut créer et modifier les factures, enregistrer des paiements, exporter les données et consulter l'état des sauvegardes. La suppression, l'annulation et la restauration restent réservées à l'administrateur.
