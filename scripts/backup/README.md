# Scripts de sauvegarde

Ces scripts réalisent une sauvegarde SQL et une restauration MySQL contrôlée.

## Préparation

1. définir `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` et `MYSQL_PWD` dans la session PowerShell ;
2. choisir `CLINIQUE_BACKUP_DIRECTORY` en dehors du dépôt Git ;
3. lancer `./backup.template.ps1 -MySqlDump "C:\chemin\mysqldump.exe"` ;
4. vérifier la sauvegarde sur une base de développement ;
5. restaurer avec `./restore.template.ps1 -BackupFile "C:\chemin\base.sql" -MySql "C:\chemin\mysql.exe"` ;
6. conserver les fichiers de sauvegarde dans un emplacement protégé et non versionné.

Les scripts ne contiennent volontairement aucun mot de passe réel. La restauration demande une confirmation explicite, sauf si `-Force` est fourni dans un environnement automatisé.
