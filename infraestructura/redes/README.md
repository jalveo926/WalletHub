# Redes y DNS

La configuración Compose de la raíz del repositorio define las subredes reales y adjunta cada servicio a los segmentos que necesita. Para levantar solo la aplicación se usa `docker compose up --build -d`; para el Avance 2 completo, use `infraestructura/iniciar.ps1`, que añade bastión y Netdata.

| Red | CIDR | Gateway | IP fijadas del Avance 2 |
|---|---|---|---|
| `backend_net` | `192.168.10.0/28` | `192.168.10.1` | DNS `.5`, web/proxy `.6`, bastión `.7`, API `.8` |
| `frontend_net` | `192.168.10.16/28` | `192.168.10.17` | web `.18` |
| `data_net` | `192.168.10.32/29` | `192.168.10.33` | SQL Server `.34`, bastión `.35`, API `.36` |
| `management_net` | `192.168.10.40/29` | `192.168.10.41` | bastión `.42`, Netdata `.43` |

La API recibe IP dinámica en backend/data. SQL Server solo pertenece a `data_net`; API es el único servicio de aplicación con acceso normal a esa red. El bastión solo permite SSH con llave y forward a API/base de datos. El DNS `dnsmasq` usa `wallethub.hosts`; la resolución ordinaria de servicios usa nombres Docker.

`compose.redes.yml` y `compose.prueba.yml` son una simulación histórica de redes para el ejercicio; usan servicios falsos y no deben confundirse con el stack ejecutable actual. El arranque soportado está documentado en [infraestructura/README.md](../README.md).
