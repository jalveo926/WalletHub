# WalletHub

Aplicación web de gestión de billeteras desarrollada con frontend, API ASP.NET Core y SQL Server. El proyecto utiliza Docker para empaquetar sus componentes y Docker Swarm para orquestar los servicios, administrar réplicas y distribuir solicitudes mediante Nginx.

## Arquitectura

El despliegue final está compuesto por:

| Servicio | Réplicas | Función |
|---|---:|---|
| Balanceador Nginx | 1 | Punto de entrada HTTP y distribución del tráfico |
| Frontend | 2 | Interfaz web |
| API | 2 | Lógica de negocio y servicios backend |
| SQL Server | 1 | Persistencia de datos |
| Bastion | 1 | Acceso administrativo mediante SSH |
| Netdata | 1 | Monitoreo de recursos |

La infraestructura utiliza cuatro redes overlay segmentadas: Frontend, Backend, Data y Management. Las credenciales sensibles se administran mediante Docker Secrets.

La implementación actual se ejecuta en un único nodo Docker Swarm. Las réplicas permiten distribuir solicitudes entre varias instancias, pero no representan alta disponibilidad entre servidores físicos independientes.

## Requisitos

- Git.
- Docker Desktop con Docker Engine iniciado, o Docker Engine compatible con Swarm.
- Docker CLI.
- Recursos suficientes de CPU y memoria para ejecutar SQL Server y los demás servicios.
- OpenSSH para generar y utilizar las llaves del bastión.

## Obtener el proyecto

Clona el repositorio:

```bash
git clone https://github.com/Jessz3/WalletHub-Redes.git
cd WalletHub-Redes
```

La implementación de orquestación se encuentra en la rama:

```bash
git checkout feature/orquestacion
```

Si ya tienes el repositorio clonado:

```bash
git fetch origin
git checkout feature/orquestacion
git pull origin feature/orquestacion
```

## Despliegue

El despliegue final utiliza Docker Swarm. Clonar el repositorio no transfiere automáticamente las imágenes construidas, los secretos, los volúmenes ni los datos de SQL Server.

Cada equipo debe preparar su propio entorno Docker.

Consulta el manual técnico:

**[Manual de orquestación con Docker Swarm](infraestructura/README-ORQUESTACION.md)**

## Accesos del entorno desplegado

| Componente | Dirección |
|---|---|
| WalletHub | http://localhost |
| Portainer | https://localhost:9443 |
| Netdata | http://localhost:19999 |
| Bastion SSH | `localhost:2222` |

Los puertos administrativos deben mantenerse restringidos a equipos y redes autorizados. SQL Server no se publica directamente al host.

## Estructura del repositorio

- `frontend/`: interfaz web y configuración Nginx del frontend.
- `backend/WalletHub/WalletHub/`: API ASP.NET Core.
- `database/`: recursos relacionados con la base de datos.
- `infraestructura/balanceador/`: configuración y Dockerfile del balanceador Nginx.
- `infraestructura/bastion/`: configuración del acceso SSH.
- `infraestructura/monitoreo/`: recursos de monitoreo y captura.
- `infraestructura/redes/`: documentación y recursos de redes.
- `infraestructura/stack/`: Dockerfiles, entrypoints y archivo principal del stack Swarm.
- `infraestructura/portainer/`: stack de administración de Portainer.

## Tecnologías principales

- Docker Engine y Docker Swarm.
- Docker Compose para el entorno previo de desarrollo.
- Nginx.
- ASP.NET Core 8.
- SQL Server 2022 Express.
- Docker Secrets.
- Redes overlay.
- OpenSSH.
- Netdata.
- Portainer.

## Consideraciones de seguridad

- No subir archivos `.env`, claves privadas, contraseñas ni archivos locales de secretos.
- Utilizar Docker Secrets para las credenciales del despliegue Swarm.
- No publicar SQL Server directamente a Internet.
- Restringir los puertos de administración.
- No eliminar volúmenes persistentes durante una detención normal.
