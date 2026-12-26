# Backend Node.js et Express

Garder les contrôleurs minces, placer les règles métier dans `services/` et valider toute donnée entrante avant traitement.

```bash
npm install
# Depuis la racine du dépôt (le modèle .env.example est à cet emplacement)
copy .env.example backend\.env
npm run dev
```

L'API répond sur `http://localhost:3000` et expose `GET /api/health`.
