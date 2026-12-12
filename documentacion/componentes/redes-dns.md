# Redes y DNS (integrante 3)

## Direccionamiento (alineado con el Avance 1)
| Red | Subred | Gateway | IP fijas | Dinámicas (réplicas) | Salida a Internet |
|---|---|---|---|---|---|
| backend_net | 192.168.10.0/28 | .1 | DNS .5, balanceador .6, bastión .7 | .8 – .14 | No |
| frontend_net | 192.168.10.16/28 | .17 | balanceador .18, bastión .22 | .24 – .30 | Sí |
| data_net | 192.168.10.32/29 | .33 | base de datos .34, bastión .35 | .36 – .38 | No |
| management_net | 192.168.10.40/29 | .41 | bastión .42, monitoreo .43 | .44 – .46 | Sí |

Las réplicas toman IP automáticas de la zona de reserva, no las de referencia del Avance 1
(API .2 – .4, frontend .19 – .21). Así no chocan con las IP fijas.

`data_net` admite como máximo 3 instancias de la API.

## DNS
- Docker resuelve los nombres de servicio, incluidas las réplicas.
- dnsmasq (192.168.10.5, solo backend_net) resuelve `wallethub.internal`.
- Lo usan backend, balanceador y bastión. Frontend, base de datos y monitoreo usan solo el DNS de Docker.
- Como está en una red interna, dnsmasq no resuelve nombres de Internet.

## Ejecución (desde la raíz del repositorio)
    powershell -ExecutionPolicy Bypass -File .\infraestructura\redes\probar-redes.ps1

## Límites
- El bastión alcanza el puerto 1433 por estar en data_net. Restringirlo requiere reglas de firewall.
- Entre contenedores de una misma red no se filtran puertos.
