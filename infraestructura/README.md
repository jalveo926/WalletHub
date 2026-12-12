# Infraestructura de WalletHub

Esta carpeta contiene los recursos de infraestructura del proyecto WalletHub: balanceador Nginx, redes, bastión SSH, monitoreo, DNS del entorno previo y archivos de despliegue con Docker Swarm.

La implementación final utiliza Docker Swarm para administrar los servicios de la aplicación, sus réplicas, las redes overlay y los secretos.

## Componentes principales

| Componente | Ubicación | Responsabilidad |
|---|---|---|
| Balanceador | `balanceador/` | Recibe las solicitudes HTTP y las dirige al frontend o a la API |
| Bastion SSH | `bastion/` | Proporciona acceso administrativo mediante llaves SSH |
| Monitoreo | `monitoreo/` | Recursos y documentación de monitoreo y captura |
| Redes | `redes/` | Documentación y recursos relacionados con la segmentación |
| Stack Swarm | `stack/` | Definición de servicios, imágenes y entrypoints |
| Portainer | `portainer/` | Stack independiente para administración visual |

## Documentación de despliegue

El manual principal de la implementación final se encuentra en:

**[README-ORQUESTACION.md](README-ORQUESTACION.md)**

Este documento explica:

- Requisitos para preparar Docker Swarm.
- Construcción de las imágenes del proyecto.
- Creación de redes overlay.
- Preparación de volúmenes persistentes.
- Gestión de secretos.
- Despliegue del stack de WalletHub.
- Despliegue independiente de Portainer.
- Acceso a la aplicación y a los servicios administrativos.
- Comprobaciones, logs y mantenimiento.

## Arquitectura de redes

La implementación utiliza cuatro redes overlay:

| Red | Subred | Función |
|---|---|---|
| `wallethub_backend` | `192.168.10.0/28` | Comunicación del backend |
| `wallethub_frontend` | `192.168.10.16/28` | Comunicación del frontend |
| `wallethub_data` | `192.168.10.32/29` | Comunicación con SQL Server |
| `wallethub_management` | `192.168.10.40/29` | Administración y monitoreo |

Las redes Backend y Data son internas. El descubrimiento de servicios dentro del stack utiliza el DNS integrado de Docker Swarm.

## Accesos del entorno desplegado

| Servicio | Dirección |
|---|---|
| WalletHub | `http://localhost` |
| Portainer | `https://localhost:9443` |
| Netdata | `http://localhost:19999` |
| Bastion SSH | `localhost:2222` |

SQL Server no publica su puerto directamente al host. La API accede a la base de datos mediante la red de datos.

Los puertos administrativos deben mantenerse restringidos a los equipos y redes autorizados. No se recomienda exponer Portainer, Netdata o SSH directamente a Internet.

## Entorno anterior de Docker Compose

El repositorio conserva archivos del entorno de desarrollo y del Avance 2, como:

- `compose.avance2.yml`
- `iniciar.ps1`
- `iniciar.sh`
- `detener.ps1`
- `dns/`

Estos recursos corresponden al despliegue anterior con Docker Compose. No deben confundirse con el stack final de Docker Swarm, definido en `stack/stack.yml`.

El DNS `dnsmasq` y el servicio temporal de captura de tráfico del perfil Compose no forman parte de los seis servicios del stack Swarm actual.

## Documentación complementaria

- [Bastión SSH](bastion/README.md)
- [Monitoreo](monitoreo/README.md)
- [Redes](redes/README.md)

Los documentos complementarios se mantienen separados para conservar la documentación específica de cada componente.
