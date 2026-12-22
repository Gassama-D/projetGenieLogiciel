# Module finance

Le frontend finance comprend les écrans de facturation, paiements et sauvegardes.

## Fonctionnalités déjà préparées

- recherche dans les factures et les paiements ;
- validation locale des formulaires ;
- export local des factures au format CSV ;
- tableau de bord financier consultable par le Directeur général et géré par le Personnel financier ;
- permissions séparées : le Directeur général consulte, le Personnel financier crée et traite les opérations ;
- l'Administrateur conserve la gestion des paramètres et des sauvegardes, sans modifier les factures ni les paiements ;
- modèles de scripts pour préparer les sauvegardes et la restauration ;
- tests unitaires des fonctions de recherche et d'export.

## Connexion de l'interface à l'API

Les routes backend sont disponibles sur `main` (`POST /api/facturation` et `POST /api/paiements`). Les formulaires frontend restent à brancher sur ces routes après validation du contrat d'authentification et du format de session.

Les scripts de sauvegarde attendent également la confirmation du moteur de base de données, du stockage sécurisé et des variables d'environnement de déploiement.

## Permissions

Le Directeur général consulte les factures, les paiements et les indicateurs, et peut exporter les données ; il ne modifie pas les opérations. Le Personnel financier crée et modifie les factures, enregistre et traite les paiements, exporte les données et consulte l'état des sauvegardes. L'Administrateur gère les comptes, les paramètres, le matériel et les sauvegardes, mais n'a pas accès aux écritures financières. La suppression de factures, l'annulation de paiements et la restauration restent des actions à définir explicitement dans le backend avant leur activation.
