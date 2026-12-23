param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [string]$MySql = "mysql",
    [string]$DatabaseHost = $(if ($env:DB_HOST) { $env:DB_HOST } else { "127.0.0.1" }),
    [int]$DatabasePort = $(if ($env:DB_PORT) { [int]$env:DB_PORT } else { 3306 }),
    [string]$DatabaseName = $(if ($env:DB_NAME) { $env:DB_NAME } else { "clinique" }),
    [string]$DatabaseUser = $(if ($env:DB_USER) { $env:DB_USER } else { "root" }),
    [switch]$Force
)

# Le mot de passe doit être fourni par MYSQL_PWD et ne doit jamais être écrit dans le dépôt.
if (-not $env:MYSQL_PWD) {
    throw "Définissez la variable d'environnement MYSQL_PWD avant de lancer la restauration."
}

if (-not (Test-Path -LiteralPath $BackupFile)) {
    throw "Le fichier de sauvegarde indiqué est introuvable."
}
if (-not (Get-Command $MySql -ErrorAction SilentlyContinue)) {
    throw "mysql est introuvable. Indiquez son chemin avec -MySql."
}

if (-not $Force) {
    $confirmation = Read-Host "Cette action remplacera les données de $DatabaseName. Tapez RESTAURER pour continuer"
    if ($confirmation -ne "RESTAURER") { throw "Restauration annulée." }
}

Get-Content -LiteralPath $BackupFile -Raw | & $MySql --host=$DatabaseHost --port=$DatabasePort --user=$DatabaseUser $DatabaseName
if ($LASTEXITCODE -ne 0) {
    throw "La restauration MySQL a échoué."
}

Write-Host "Restauration terminée depuis : $BackupFile"
