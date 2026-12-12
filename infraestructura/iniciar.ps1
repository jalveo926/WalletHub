$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $raiz

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker no está instalado o no está disponible en PATH. Instala Docker Desktop y vuelve a intentarlo.'
}
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker Compose v2 no está disponible.' }

$secretos = Join-Path $raiz '.secrets'
$clavePrivada = Join-Path $secretos 'wallethub_bastion'
$llavesAutorizadas = Join-Path $secretos 'authorized_keys'
New-Item -ItemType Directory -Force -Path $secretos | Out-Null

if (-not (Test-Path $clavePrivada)) {
    if (-not (Get-Command ssh-keygen -ErrorAction SilentlyContinue)) {
        throw 'No se encontró ssh-keygen. Instala el cliente OpenSSH de Windows y vuelve a intentarlo.'
    }
    ssh-keygen -t ed25519 -N '""' -C 'wallethub-bastion' -f $clavePrivada
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo generar la llave SSH.' }
}
if (-not (Test-Path ($clavePrivada + '.pub'))) { throw "Falta la llave pública: $clavePrivada.pub" }
$llavePublica = (Get-Content -Raw ($clavePrivada + '.pub')).Trim()
if (-not (Test-Path $llavesAutorizadas)) { New-Item -ItemType File -Path $llavesAutorizadas | Out-Null }
if (-not (Select-String -Path $llavesAutorizadas -SimpleMatch $llavePublica -Quiet)) {
    Add-Content -Path $llavesAutorizadas -Value $llavePublica
}

$envLocal = Join-Path $raiz '.env'
if (-not (Test-Path $envLocal)) { Copy-Item (Join-Path $raiz '.env.example') $envLocal }

docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml up --build -d
if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el stack de WalletHub.' }

Write-Host ''
Write-Host 'WalletHub y la infraestructura del Avance 2 están iniciados.'
Write-Host 'Web:        http://localhost:3000'
Write-Host 'Netdata:    http://localhost:19999'
Write-Host "Bastión:    ssh -i `"$clavePrivada`" -p 2222 wallethub@localhost"
Write-Host 'Túnel API:  ssh -i <llave> -p 2222 -L 8080:api:8080 wallethub@localhost'
Write-Host 'Túnel DB:   ssh -i <llave> -p 2222 -L 1433:database:1433 wallethub@localhost'
