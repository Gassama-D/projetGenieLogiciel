param(
    [string]$OutputDirectory = "./storage/backups"
)

# Ce modèle sera relié à la commande de sauvegarde de la base choisie par l'équipe.
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDirectory = Join-Path $OutputDirectory $timestamp

New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
Write-Host "Répertoire de sauvegarde préparé : $backupDirectory"
Write-Host "TODO : appeler ici l'outil officiel de sauvegarde de la base de données."
