$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $raiz
docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml down
