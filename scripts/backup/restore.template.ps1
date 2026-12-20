param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile
)

# Ce modèle sera complété après validation du moteur de base de données.
if (-not (Test-Path -LiteralPath $BackupFile)) {
    throw "Le fichier de sauvegarde indiqué est introuvable."
}

Write-Host "Fichier vérifié : $BackupFile"
Write-Host "TODO : demander une confirmation puis appeler l'outil officiel de restauration."
