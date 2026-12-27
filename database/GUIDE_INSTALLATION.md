\# Guide d'installation de la base de données – Clinique TOURE



\## 1. Prérequis

\- MySQL 8.4.7 recommandé.

\- Accès au serveur MySQL.

\- Accès au dépôt GitHub du projet.



\## 2. Installation de la base de données



Ouvrir CMD dans le dossier du projet et exécuter :



```cmd

mysql -u root -e "CREATE DATABASE clinique CHARACTER SET utf8mb4 COLLATE utf8mb4\_unicode\_ci;"

```



Importer ensuite le schéma :



```cmd

mysql -u root clinique < database\\schema.sql

```



Pour ajouter les données fictives de test :



```cmd

mysql -u root clinique < database\\data\_test.sql

```



Attention : ne pas importer les données de test dans une base contenant de vraies données de patients.



\## 3. Configuration du backend



Configurer les variables suivantes dans le fichier `.env` du backend :



\- DB\_HOST=localhost

\- DB\_PORT=3306

\- DB\_NAME=clinique

\- DB\_USER=nom\_utilisateur

\- DB\_PASSWORD=mot\_de\_passe

\- AUTH\_SECRET=clé\_secrète\_de\_32\_caractères\_au\_minimum

\- NODE\_ENV=production



Ne jamais publier le fichier `.env` ou les mots de passe sur GitHub.



\## 4. Sauvegarde



Effectuer régulièrement des sauvegardes de la base de données et conserver les copies dans un emplacement sécurisé.



\## 5. Sécurité



\- Utiliser un compte MySQL dédié à l'application.

\- Ne pas utiliser le compte root en production.

\- Protéger les données des patients.

\- Ne pas partager les sauvegardes contenant des informations personnelles.



\## 6. Assistance



En cas de difficulté, contacter l'équipe technique du projet Clinique TOURE.

