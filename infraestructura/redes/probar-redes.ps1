# Pruebas de redes, DNS y segmentacion.
# Uso:  powershell -ExecutionPolicy Bypass -File .\infraestructura\redes\probar-redes.ps1
$archivos = @("-f", "$PSScriptRoot/compose.redes.yml", "-f", "$PSScriptRoot/compose.prueba.yml")
$script:fallos = 0

function Reportar($nombre, $ok) {
    if ($ok) { Write-Host "[OK]    $nombre" -ForegroundColor Green }
    else     { Write-Host "[FALLO] $nombre" -ForegroundColor Red; $script:fallos++ }
}

function Resuelve($desde, $nombre, $ip) {
    $salida = (docker compose @archivos exec -T $desde getent hosts $nombre) -join "`n"
    Reportar "DNS: $desde resuelve $nombre -> $ip" ($salida -match ("(?m)^" + [regex]::Escape($ip) + "\s"))
}

function Puerto($desde, $destino, $puerto, [bool]$permitido) {
    docker compose @archivos exec -T $desde nc -z -w 2 $destino $puerto 2>$null | Out-Null
    $conecta = ($LASTEXITCODE -eq 0)
    $esperado = if ($permitido) { "permitido" } else { "bloqueado" }
    Reportar "${desde} -> ${destino}:${puerto} ($esperado)" ($conecta -eq $permitido)
}

docker compose @archivos up -d --build --wait
if ($LASTEXITCODE -ne 0) { Write-Host "No se pudo levantar el entorno."; exit 1 }
Start-Sleep -Seconds 3

Write-Host "`n== DNS =="
Resuelve backend dns.wallethub.internal 192.168.10.5
Resuelve backend db.wallethub.internal 192.168.10.34
Resuelve backend api.wallethub.internal 192.168.10.6
Resuelve balanceador app.wallethub.internal 192.168.10.18
Resuelve bastion monitoreo.wallethub.internal 192.168.10.43
Resuelve backend bastion.wallethub.internal 192.168.10.7

Write-Host "`n== Comunicaciones permitidas =="
Puerto balanceador frontend 80 $true
Puerto balanceador backend 8080 $true
Puerto backend db.wallethub.internal 1433 $true
Puerto bastion backend 8080 $true
Puerto bastion monitoreo 19999 $true
# Alcanzable porque el Avance 1 conecta el bastion a data_net
Puerto bastion database 1433 $true

Write-Host "`n== Comunicaciones bloqueadas =="
Puerto frontend 192.168.10.34 1433 $false
Puerto balanceador 192.168.10.34 1433 $false
Puerto monitoreo 192.168.10.34 1433 $false
Puerto frontend 192.168.10.6 80 $false

Write-Host "`nFallos: $script:fallos"
Write-Host "Para apagar: docker compose -f infraestructura/redes/compose.redes.yml -f infraestructura/redes/compose.prueba.yml down"
exit $script:fallos
