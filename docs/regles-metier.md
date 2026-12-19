# Règles métier prioritaires

- Chaque patient possède un identifiant unique.
- Un rendez-vous possède une date, une heure, un patient, un médecin et un statut.
- Les statuts d'un rendez-vous sont : Demandé, Confirmé, Annulation demandée, Annulé et Réalisé.
- Une date ou une heure passée ne peut pas être choisie pour un nouveau rendez-vous.
- Un médecin ne peut pas avoir deux rendez-vous non annulés au même moment.
- Un rendez-vous annulé n'est jamais supprimé ; son motif, son auteur et sa date sont conservés.
- Une consultation est créée à partir d'un rendez-vous confirmé qui devient Réalisé.
- Les dossiers médicaux sont réservés aux utilisateurs autorisés.
- Une sortie de stock supérieure à la quantité disponible est refusée.
- Les lots dont la péremption est la plus proche sortent en premier.
- Les paiements Orange Money ne contiennent jamais de code PIN ni d'OTP.
- Un reçu est disponible uniquement après vérification du paiement.
- La restauration d'une sauvegarde est réservée à l'administrateur.
- Les opérations importantes sont enregistrées dans le journal.
