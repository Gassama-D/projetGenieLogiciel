# Guide utilisateur : facturation et paiements

Destiné au personnel financier. Les noms des boutons seront précisés quand les écrans seront reliés à l'API.

## Créer une facture
1. Choisir le patient.
2. Ajouter les actes (libellé et prix) et, s'il y a lieu, le numéro de l'ordonnance.
3. Valider : le montant est calculé automatiquement et la facture est « Impayée ».

Une facture ne peut plus être modifiée dès qu'un paiement est en attente ou vérifié.

## Enregistrer un paiement
- Espèces : le paiement est vérifié immédiatement.
- Orange Money : saisir la référence de la transaction. Le paiement reste « En attente » jusqu'à sa vérification, puis il est vérifié ou refusé.
- Ne jamais demander ni saisir le code PIN ou l'OTP du client.

La facture devient « Partielle » puis « Payée » selon les paiements vérifiés.

## Remettre un reçu
Le reçu n'est disponible que pour un paiement vérifié.
