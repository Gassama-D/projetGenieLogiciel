# Déploiement de recette et de production

## Architecture actuelle

- Le backend Node/Express est déployé sur Render à partir de `main`, avec `backend/Dockerfile` et `render.yaml`.
- Le service Render sert aussi l'interface depuis `frontend/`. L'adresse de recette est `https://clinique-toure-recette.onrender.com`.
- L'API est disponible sur `https://clinique-toure-recette.onrender.com/api` et son contrôle de santé sur `/api/health`.
- La base MySQL reste sur Railway. Render s'y connecte avec les variables privées du service et TLS activé.
- Le frontend Netlify peut aussi utiliser l'API Render par `frontend/public/runtime-config.js`. Il garde son propre cycle de déploiement.

La base et le service backend sont des ressources séparées. Déployer le code ne recrée ni ne remplace les données MySQL.

## Variables privées du backend Render

Configurer les valeurs sensibles dans les variables d'environnement du service Render. Ne jamais les ajouter à Git, à `runtime-config.js`, aux captures d'écran ou aux messages d'équipe.

```text
NODE_ENV=production
DB_HOST=<hôte TCP public fourni par Railway>
DB_PORT=<port TCP public fourni par Railway>
DB_NAME=clinique
DB_USER=<utilisateur MySQL Railway>
DB_PASSWORD=<mot de passe MySQL Railway>
DB_SSL=true
DB_SSL_CA_PATH=/app/certs/railway-mysql-ca.pem
AUTH_SECRET=<secret aléatoire d'au moins 32 caractères>
CORS_ORIGINS=https://clinique-toure-recette.onrender.com,https://clinique-docteur-toure.netlify.app,https://projetgenielogiciel-77hr.netlify.app
```

Render fournit `PORT` au service. `DB_SSL_CA_PATH` doit pointer vers le certificat CA présent dans l'image si le fournisseur MySQL l'exige. Le pilote valide les certificats TLS (`rejectUnauthorized: true`). Ne pas remplacer l'hôte Railway par `mysql.railway.internal` depuis Render : cette adresse privée n'est pas accessible hors du réseau Railway.

## Recette

1. Vérifier que le service MySQL Railway et la base `clinique` sont disponibles. Ne pas réimporter le schéma sur une base qui contient déjà les données de recette.
2. Si une base de test neuve est nécessaire, importer `database/schema.sql`, puis `database/data_test.sql` en `utf8mb4` dans cette base.
3. Déployer le backend sur Render et contrôler `GET /api/health` ; la réponse attendue contient `"status":"ok"`.
4. Vérifier le journal Render pour confirmer le démarrage du backend et, lors d'un parcours authentifié, la connexion à MySQL. Un contrôle de santé seul ne prouve pas l'accès à la base.
5. Ouvrir `https://clinique-toure-recette.onrender.com` et tester les rôles et parcours nécessaires. Pour Netlify, vérifier `frontend/public/runtime-config.js`, la configuration CORS et le déploiement actif avant le test.
6. Ne pas utiliser les comptes de recette comme comptes de production. Les désactiver ou changer leurs mots de passe avant une livraison réelle.

## Déploiements et mises à jour

- Render est configuré avec `autoDeploy: true` sur `main` (`render.yaml`) : une nouvelle fusion peut déclencher le déploiement du backend et du site servi par Render.
- Netlify publie séparément le frontend si son dépôt est connecté et si les déploiements sont autorisés sur le compte. Un déploiement Render ne met pas à jour le site Netlify.
- Après une mise à jour, vérifier le commit déployé dans le tableau de bord Render/Netlify, puis ouvrir le site et contrôler les fichiers concernés.
- Les changements de schéma de données doivent être accompagnés d'une migration SQL versionnée, testée sur une base de recette avant toute application en production.

Le niveau gratuit de Render peut mettre le service en veille ; le premier accès après une période d'inactivité peut donc prendre plus de temps. Pour une disponibilité permanente, confirmer le plan et les limites actuels auprès de l'hébergeur.
