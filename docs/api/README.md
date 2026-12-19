# Contrat d'API

Le backend utilise Node.js et Express. Toutes les routes métier commencent par `/api`.

## Route disponible

`GET /api/health` vérifie que le serveur répond.

## Convention par module

Chaque module possède un contrôleur, un service, un modèle, un validateur et une route. Les fichiers partagés sont nommés avec le module :

```text
backend/src/controllers/rendez-vous.controller.js
backend/src/routes/rendez-vous.routes.js
backend/src/services/rendez-vous.service.js
backend/src/models/rendez-vous.model.js
backend/src/validators/rendez-vous.validator.js
```

Les rôles et les droits doivent être documentés pour chaque route. Aucun exemple ne doit contenir de donnée médicale réelle.
