# Monitoreo

Netdata se ejecuta como servicio `monitor` usando la imagen `netdata/netdata:stable`. Recibe acceso al socket Docker y consulta métricas de CPU/memoria de los contenedores. En Docker Desktop los contadores de red por servicio pueden no estar disponibles; para demostrar tráfico usamos la captura temporal con `tcpdump`. El panel se publica en `127.0.0.1:19999`, por lo que no queda expuesto a otros equipos.

## Uso y evidencia

1. Inicie el entorno con `infraestructura/iniciar.ps1`.
2. Abra [http://localhost:19999](http://localhost:19999).
3. En la vista Docker, seleccione `wallethub-api-1` o `wallethub-web-1`.
4. Genere actividad visitando la web o iniciando sesión y observe las métricas del contenedor.
5. Capture la pantalla del panel con el contenedor seleccionado y actividad visible para adjuntarla al avance.

Ver logs del recolector:

```powershell
docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml logs -f monitor
```

## Comprobar métricas de red por contenedor

Netdata puede mostrar CPU y memoria al filtrar `Containers-vms` por `wallethub-api-1`. Para tráfico de red por API, usa la captura TCP de abajo.

## Captura TCP de la API

Desde CMD en la raíz del repo, inicia el capturador temporal:

```cmd
docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml --profile capture run --rm capture -i any -nn -tttt "tcp port 8080"
```

En otra ventana genera solicitudes desde el frontend:

```cmd
for /L %i in (1,1,20) do @curl -s -o NUL http://localhost:3000/api/Login
```

La ventana de captura debe imprimir los paquetes hacia/desde `:8080`. El `GET` devuelve 405 porque login espera POST, pero sí alcanza la API y sirve para demostrar el tráfico. Guarda una captura de la terminal con los paquetes visibles y pulsa `Ctrl+C` para finalizar.

Netdata requiere acceso al socket Docker; trate el panel como herramienta administrativa y no cambie el binding de loopback sin protegerlo con autenticación y TLS.
