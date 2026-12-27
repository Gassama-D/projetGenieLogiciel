# Déploiement permanent du backend

Le frontend reste publié par Netlify. Le backend Node/Express est prévu pour
être déployé comme service web permanent avec `backend/Dockerfile` et
`railway.toml`. Une base MySQL de recette puis une base de production doivent
être créées séparément.

## Variables privées à définir sur l'hébergeur

```text
NODE_ENV=production
PORT=3000
DB_HOST=<hote-mysql>
DB_PORT=3306
DB_NAME=clinique
DB_USER=<utilisateur-mysql>
DB_PASSWORD=<mot-de-passe-mysql>
AUTH_SECRET=<cle-aleatoire-de-32-caracteres-minimum>
CORS_ORIGINS=https://clinique-docteur-toure.netlify.app
```

Ne jamais placer ces valeurs dans GitHub, `runtime-config.js` ou un fichier
commité.

## Procédure de recette

1. Créer une base MySQL dédiée à la recette.
2. Importer `database/schema.sql`, puis `database/data_test.sql` en utf8mb4.
3. Exécuter `node scripts/creer-comptes-test.mjs <mot-de-passe-temporaire>`
   avec `DB_NAME` pointant vers la base de recette.
4. Déployer le service backend et vérifier `GET /api/health`.
5. Remplacer dans `frontend/public/runtime-config.js` l'URL temporaire par
   `https://<backend-permanent>/api`.
6. Déployer le frontend Netlify et tester tous les rôles.

## Mises à jour de l'équipe

Chaque fusion dans `main` peut déclencher automatiquement :

- le redéploiement du frontend par Netlify ;
- le redéploiement du backend par Railway ;
- la reprise des tests CI avant publication.

Une modification de structure de base doit toutefois être livrée avec une
migration SQL versionnée et exécutée d'abord sur la base de recette.
