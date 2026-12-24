param(
    [string]$OutputDirectory = $(if ($env:CLINIQUE_BACKUP_DIRECTORY) { $env:CLINIQUE_BACKUP_DIRECTORY } else { Join-Path $env:ProgramData "Clinique\backups" }),
    [string]$MySqlDump = "mysqldump",
    [string]$DatabaseHost = $(if ($env:DB_HOST) { $env:DB_HOST } else { "127.0.0.1" }),
    [int]$DatabasePort = $(if ($env:DB_PORT) { [int]$env:DB_PORT } else { 3306 }),
    [string]$DatabaseName = $(if ($env:DB_NAME) { $env:DB_NAME } else { "clinique" }),
    [string]$DatabaseUser = $(if ($env:DB_USER) { $env:DB_USER } else { "root" })
)

# Le mot de passe doit être fourni par MYSQL_PWD et ne doit jamais être écrit dans le dépôt.
if (-not $env:MYSQL_PWD) {
    throw "Définissez la variable d'environnement MYSQL_PWD avant de lancer la sauvegarde."
}

if (-not (Get-Command $MySqlDump -ErrorAction SilentlyContinue)) {
    throw "mysqldump est introuvable. Indiquez son chemin avec -MySqlDump."
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupDirectory = Join-Path $OutputDirectory $timestamp
$backupFile = Join-Path $backupDirectory "$DatabaseName-$timestamp.sql"

New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
& $MySqlDump --host=$DatabaseHost --port=$DatabasePort --user=$DatabaseUser --single-transaction --routines --triggers --databases $DatabaseName --result-file=$backupFile
if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $backupFile)) {
    throw "La sauvegarde MySQL a échoué."
}

Write-Host "Sauvegarde créée : $backupFile"
