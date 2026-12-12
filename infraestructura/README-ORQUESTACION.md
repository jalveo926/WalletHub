# WalletHub — Manual de orquestación con Docker Swarm

## 1. Objetivo

Este documento describe la infraestructura final de WalletHub desplegada mediante Docker Swarm.

Incluye:

- Orquestación de servicios.
- Escalabilidad del frontend y backend.
- Balanceador Nginx.
- Segmentación mediante redes overlay.
- Gestión de credenciales con Docker Secrets.
- Persistencia mediante volúmenes.
- Acceso administrativo con Bastion SSH.
- Monitoreo mediante Netdata.
- Administración mediante Portainer.
- Preparación de un entorno nuevo y comprobaciones operativas.

El stack principal se define en:

`infraestructura/stack/stack.yml`

Portainer se despliega mediante un stack independiente:

`infraestructura/portainer/portainer-agent-stack.yml`

## 2. Obtener el proyecto

Repositorio:

`https://github.com/Jessz3/WalletHub-Redes`

Rama de orquestación:

`feature/orquestacion`

Para clonar el repositorio:

```bash
git clone https://github.com/Jessz3/WalletHub-Redes.git
cd WalletHub-Redes
git checkout feature/orquestacion
```

Si ya existe una copia local:

```bash
git fetch origin
git checkout feature/orquestacion
git pull origin feature/orquestacion
```

### Importante: Git no transfiere el estado de Docker

El repositorio contiene el código y los archivos de configuración, pero no transfiere automáticamente:

- Contenedores en ejecución.
- Imágenes construidas localmente.
- Secretos almacenados en Docker Swarm.
- Volúmenes y datos de SQL Server.
- Datos persistentes de Portainer y Netdata.
- Llaves privadas del equipo.

Cada integrante debe preparar su propio entorno. No se deben compartir claves privadas ni credenciales reales mediante Git.

## 3. Requisitos previos

Se necesita:

- Docker Desktop con Docker Engine iniciado, o Docker Engine compatible con Swarm.
- Docker CLI.
- Git.
- PowerShell en Windows o una terminal compatible.
- OpenSSH para generar y utilizar las llaves del bastión.
- Memoria y CPU suficientes para ejecutar SQL Server y los demás servicios.

Comprobar Docker:

```powershell
docker version
docker info
```

Comprobar el estado de Swarm:

```powershell
docker info --format "Swarm: {{.Swarm.LocalNodeState}} | Nodo: {{.Name}}"
```

Si Swarm todavía no está inicializado:

```powershell
docker swarm init
```

No ejecutar ese comando si Swarm ya está activo.

Para consultar los nodos:

```powershell
docker node ls
```

Los comandos de este manual están escritos para un despliegue local de un solo nodo. En un clúster de varios nodos se deben distribuir las imágenes a través de un registro accesible por todos los nodos y preparar la persistencia compartida o replicada según corresponda.

## 4. Arquitectura implementada

El stack principal contiene seis servicios:

| Servicio | Réplicas configuradas | Función |
|---|---:|---|
| `wallethub_balanceador` | 1 | Punto de entrada y distribución de solicitudes |
| `wallethub_web` | 2 | Frontend de WalletHub |
| `wallethub_api` | 2 | API ASP.NET Core |
| `wallethub_database` | 1 | SQL Server |
| `wallethub_bastion` | 1 | Acceso administrativo SSH |
| `wallethub_monitor` | 1 | Monitoreo Netdata |

Portainer se despliega en un stack independiente.

### Flujo de solicitudes

1. El usuario accede a `http://localhost`.
2. El balanceador Nginx recibe la solicitud por el puerto 80.
3. Las solicitudes generales se dirigen a las réplicas del frontend.
4. Las rutas `/api/` y `/swagger/` se dirigen a la API.
5. La API se comunica con SQL Server a través de la red de datos.

La configuración del balanceador se encuentra en:

`infraestructura/balanceador/nginx.conf`

La disponibilidad de Swagger depende del entorno de ejecución. En Production puede devolver 404 porque la aplicación no lo habilita en ese entorno.

### Alcance de las réplicas

El frontend y la API están configurados con dos réplicas cada uno.

En la implementación actual, todas las tareas se ejecutan sobre el nodo Docker Desktop. Esto permite demostrar orquestación, escalabilidad de servicios y distribución de solicitudes, pero no alta disponibilidad entre servidores físicos independientes.

## 5. Redes overlay

La arquitectura utiliza cuatro redes overlay basadas en el direccionamiento `192.168.10.0/24`.

| Red | Subred | Característica | Uso |
|---|---|---|---|
| `wallethub_backend` | `192.168.10.0/28` | Interna | Comunicación del backend |
| `wallethub_frontend` | `192.168.10.16/28` | No interna | Comunicación del frontend |
| `wallethub_data` | `192.168.10.32/29` | Interna | Comunicación con SQL Server |
| `wallethub_management` | `192.168.10.40/29` | No interna | Administración y monitoreo |

Las redes se declaran como externas en `stack.yml`. Por ello deben existir antes de desplegar el stack.

Para crear las redes en un entorno nuevo:

```powershell
docker network create --driver overlay --internal --subnet 192.168.10.0/28 wallethub_backend
docker network create --driver overlay --subnet 192.168.10.16/28 wallethub_frontend
docker network create --driver overlay --internal --subnet 192.168.10.32/29 wallethub_data
docker network create --driver overlay --subnet 192.168.10.40/29 wallethub_management
```

Comprobar:

```powershell
docker network ls
```

Si las redes ya existen, no es necesario crearlas nuevamente. Antes de reutilizarlas, verificar que tengan las subredes y características esperadas.

Docker Swarm proporciona descubrimiento DNS interno para localizar los servicios y sus tareas. No es necesario asignar direcciones IP fijas a cada réplica.

## 6. Construcción de imágenes

Las imágenes personalizadas deben estar disponibles en el nodo donde se ejecutarán los servicios.

Desde la raíz del repositorio, construirlas en este orden:

### 6.1. Imagen base de la API

```powershell
docker build -t wallethub-api:swarm .\backend\WalletHub\WalletHub
```

### 6.2. Imagen de la API con entrypoint para Secrets

Esta imagen utiliza como base `wallethub-api:swarm`:

```powershell
docker build -t wallethub-api:swarm-secrets -f .\infraestructura\stack\api\Dockerfile .\infraestructura\stack\api
```

### 6.3. Imagen del frontend

```powershell
docker build -t wallethub-web:swarm .\frontend
```

### 6.4. Imagen del balanceador

```powershell
docker build -t wallethub-balanceador:swarm .\infraestructura\balanceador
```

### 6.5. Imagen de SQL Server con entrypoint para Secrets

```powershell
docker build -t wallethub-database:swarm-secrets -f .\infraestructura\stack\sqlserver\Dockerfile .\infraestructura\stack\sqlserver
```

### 6.6. Imagen del bastión

```powershell
docker build -t wallethub-bastion:swarm .\infraestructura\bastion
```

Comprobar las imágenes:

```powershell
docker image ls
```

Deben estar disponibles las imágenes personalizadas:

- `wallethub-api:swarm-secrets`
- `wallethub-web:swarm`
- `wallethub-balanceador:swarm`
- `wallethub-database:swarm-secrets`
- `wallethub-bastion:swarm`

Netdata y Portainer utilizan imágenes de sus respectivos proyectos.

En un despliegue de varios nodos, las imágenes locales no se comparten automáticamente entre máquinas. Se requiere un registro de imágenes accesible por los nodos o un procedimiento para distribuirlas.

## 7. Volúmenes persistentes

El stack principal declara volúmenes externos para conservar datos y configuraciones.

| Volumen | Uso |
|---|---|
| `wallethub_sqlserver_data` | Datos de SQL Server |
| `wallethub_bastion_host_keys` | Llaves de host SSH del bastión |
| `wallethub_netdata_config` | Configuración de Netdata |
| `wallethub_netdata_lib` | Datos persistentes de Netdata |
| `wallethub_netdata_cache` | Caché de Netdata |

Crear los volúmenes si todavía no existen:

```powershell
docker volume create wallethub_sqlserver_data
docker volume create wallethub_bastion_host_keys
docker volume create wallethub_netdata_config
docker volume create wallethub_netdata_lib
docker volume create wallethub_netdata_cache
```

Comprobar:

```powershell
docker volume ls
```

Los volúmenes pertenecen al entorno Docker local y no se transfieren mediante Git.

**Importante:** no eliminar `wallethub_sqlserver_data` durante una detención normal. Si se utiliza una base de datos ya inicializada, la contraseña configurada en el secreto debe corresponder a la contraseña vigente de SQL Server.

## 8. Docker Secrets

Docker Secrets permite entregar credenciales a los servicios mediante archivos montados en:

`/run/secrets/`

El stack espera estos nombres exactos:

| Secreto | Contenido |
|---|---|
| `wallethub_db_password_v2` | Contraseña de SQL Server |
| `wallethub_jwt_key_v2` | Clave de firma JWT |
| `wallethub_bastion_authorized_keys_v1` | Llaves públicas autorizadas para SSH |

Los archivos fuente deben mantenerse localmente y fuera del repositorio.

### 8.1. Preparar los archivos

Crear el directorio local:

```powershell
New-Item -ItemType Directory -Force .secrets
```

Preparar estos archivos localmente:

- `.secrets/db_password.txt`
- `.secrets/jwt_key.txt`
- `.secrets/authorized_keys`

El archivo de contraseña debe contener la contraseña vigente de SQL Server. La clave JWT debe ser un valor seguro de al menos 32 caracteres. `authorized_keys` debe contener las llaves públicas de los usuarios autorizados.

Para generar una llave SSH propia:

```powershell
ssh-keygen -t ed25519 -C "wallethub-bastion" -f .secrets/wallethub_bastion
```

La llave pública se encuentra en:

`.secrets/wallethub_bastion.pub`

Añadir su contenido a `.secrets/authorized_keys`. La llave privada no debe copiarse al bastión ni compartirse.

### 8.2. Crear los secretos en Swarm

Ejecutar una sola vez en el entorno nuevo, desde un nodo manager:

```powershell
docker secret create wallethub_db_password_v2 .secrets/db_password.txt
docker secret create wallethub_jwt_key_v2 .secrets/jwt_key.txt
docker secret create wallethub_bastion_authorized_keys_v1 .secrets/authorized_keys
```

Comprobar los nombres sin mostrar los valores:

```powershell
docker secret ls
```

Los nombres deben coincidir exactamente con las referencias externas declaradas en `infraestructura/stack/stack.yml`.

Si un secreto ya existe, no se debe intentar crearlo nuevamente con el mismo nombre. Para cambiar credenciales en Swarm se debe utilizar un nombre versionado nuevo y actualizar la referencia del stack de forma coordinada.

No cambiar la contraseña de SQL Server sin considerar el volumen de datos existente y la configuración de la API.

## 9. Preparación de la base de datos

SQL Server se ejecuta como un servicio independiente dentro del stack.

El archivo que define su imagen y entrypoint es:

- `infraestructura/stack/sqlserver/Dockerfile`
- `infraestructura/stack/sqlserver/sql-entrypoint.sh`

La base de datos utiliza el volumen persistente `wallethub_sqlserver_data` y recibe la contraseña mediante Docker Secrets.

En una instalación nueva se debe completar la inicialización de la base de datos y ejecutar las migraciones requeridas por la aplicación antes de considerar el sistema listo para uso.

Si se restaura una copia de seguridad, verificar primero que el respaldo sea válido y que la credencial utilizada sea coherente con el estado de SQL Server.

No asumir que los datos de la computadora de otro integrante aparecerán al clonar el repositorio.

## 10. Despliegue del stack principal

Archivo:

`infraestructura/stack/stack.yml`

Antes de desplegar, verificar:

1. Docker Swarm activo.
2. Imágenes personalizadas construidas.
3. Redes overlay externas creadas.
4. Volúmenes externos creados.
5. Secretos creados con los nombres requeridos.
6. Base de datos inicializada o restaurada según corresponda.

Validar la configuración:

```powershell
docker stack config -c .\infraestructura\stack\stack.yml
```

Desplegar:

```powershell
docker stack deploy -c .\infraestructura\stack\stack.yml wallethub
```

Comprobar los servicios:

```powershell
docker stack services wallethub
```

Consultar las tareas:

```powershell
docker stack ps wallethub
```

El estado esperado del despliegue estable es:

| Servicio | Réplicas esperadas |
|---|---:|
| `wallethub_api` | 2/2 |
| `wallethub_balanceador` | 1/1 |
| `wallethub_bastion` | 1/1 |
| `wallethub_database` | 1/1 |
| `wallethub_monitor` | 1/1 |
| `wallethub_web` | 2/2 |

Si algún servicio no alcanza el estado esperado, revisar sus tareas y logs antes de continuar.

## 11. Portainer

Portainer permite administrar visualmente los recursos de Docker Swarm.

Archivo:

`infraestructura/portainer/portainer-agent-stack.yml`

Se despliega por separado:

```powershell
docker stack deploy -c .\infraestructura\portainer\portainer-agent-stack.yml portainer
```

Comprobar:

```powershell
docker stack services portainer
```

Acceso:

`https://localhost:9443`

El primer acceso requiere configurar el usuario administrador. El entorno local utiliza un certificado autofirmado.

Portainer permite consultar:

- Stacks.
- Services.
- Containers.
- Networks.
- Volumes.
- Logs.
- Estado de las réplicas.

La información de Portainer se conserva en su volumen persistente `portainer_data`.

## 12. Netdata

Netdata se ejecuta como servicio del stack principal.

Acceso:

`http://localhost:19999`

Permite consultar métricas como:

- Uso de CPU.
- Memoria.
- Actividad del sistema.
- Consumo de recursos.
- Información disponible de los contenedores.

La disponibilidad de determinadas métricas depende del entorno Docker y de los permisos de acceso al sistema anfitrión.

## 13. Puertos publicados y accesos

| Puerto | Servicio | Acceso |
|---:|---|---|
| 80 | Balanceador / WalletHub | HTTP |
| 9443 | Portainer | HTTPS |
| 19999 | Netdata | HTTP |
| 2222 | Bastion | SSH |

Accesos principales:

- WalletHub: `http://localhost`
- Portainer: `https://localhost:9443`
- Netdata: `http://localhost:19999`
- Bastion: `localhost:2222`

SQL Server no se publica directamente al host. Su comunicación se realiza mediante la red interna de datos.

Los puertos administrativos deben mantenerse restringidos a equipos y redes autorizados. No se recomienda exponer Portainer, Netdata o SSH directamente a Internet.

## 14. Acceso SSH al bastión

El bastión utiliza autenticación mediante llave pública.

Con una llave privada local:

```powershell
ssh -i .\.secrets\wallethub_bastion -p 2222 wallethub@localhost
```

La llave privada debe permanecer en el equipo cliente. Solo la llave pública correspondiente debe estar incluida en el secreto `wallethub_bastion_authorized_keys_v1`.

El acceso SSH debe realizarse únicamente desde equipos autorizados.

## 15. Comprobaciones operativas

### 15.1. Estado general

```powershell
docker info
docker node ls
docker stack ls
docker stack services wallethub
docker stack services portainer
```

### 15.2. Estado de las réplicas

```powershell
docker service ps wallethub_web
docker service ps wallethub_api
docker service ps wallethub_balanceador
```

### 15.3. Logs de los servicios

```powershell
docker service logs wallethub_balanceador
docker service logs wallethub_web
docker service logs wallethub_api
docker service logs wallethub_database
docker service logs wallethub_bastion
docker service logs wallethub_monitor
```

### 15.4. Comprobar la aplicación

```powershell
curl.exe -I http://localhost/
curl.exe -i http://localhost/healthz
```

El endpoint `/healthz` del balanceador debe responder correctamente cuando el servicio está saludable.

Una respuesta HTTP 401 de una ruta protegida de la API puede indicar que la solicitud llegó a la aplicación, pero requiere autenticación.

### 15.5. Comprobar la distribución de solicitudes

Se puede realizar una prueba repetida contra el frontend a través del balanceador y revisar la cabecera `X-Served-By`:

```powershell
1..10 | ForEach-Object {
    curl.exe -s -I http://localhost/ |
        Select-String "X-Served-By"
}
```

La prueba permite observar los identificadores de las instancias que atienden las solicitudes. La distribución observada puede variar según el balanceador y el comportamiento de las conexiones.

## 16. Detención y mantenimiento

Para retirar el stack principal:

```powershell
docker stack rm wallethub
```

Para retirar Portainer:

```powershell
docker stack rm portainer
```

Estos comandos eliminan los servicios de los stacks, pero no deben confundirse con una eliminación de los datos persistentes.

No eliminar los volúmenes de SQL Server, Bastion, Netdata o Portainer durante una detención normal.

Las redes, secretos y volúmenes externos se administran por separado. Su eliminación requiere una decisión explícita y una copia de seguridad cuando corresponda.

## 17. Problemas comunes

### Un servicio no alcanza todas sus réplicas

Consultar:

```powershell
docker stack ps wallethub
docker service logs wallethub_api
docker service logs wallethub_web
```

Verificar también que las imágenes estén disponibles y que las redes, secretos y volúmenes externos existan.

### Error de resolución DNS en Nginx

Comprobar:

- Que los nombres de servicio del upstream coincidan con los servicios declarados en Swarm.
- Que el balanceador esté conectado a las redes correspondientes.
- Que las tareas de API y frontend estén activas.

La configuración del balanceador se encuentra en `infraestructura/balanceador/nginx.conf`.

### Error al desplegar por redes o secretos externos

Comprobar:

```powershell
docker network ls
docker secret ls
docker volume ls
```

Los nombres de recursos deben coincidir con los definidos en `stack.yml`.

### Portainer no permite iniciar sesión

Verificar primero el estado del stack y del volumen persistente `portainer_data`. No eliminar el volumen para intentar recuperar el acceso, ya que contiene la información de Portainer.

## 18. Limitaciones del entorno actual

La implementación demostrada se ejecuta en un único nodo Docker Swarm:

`docker-desktop`

Por tanto, se ha demostrado:

- Orquestación mediante Docker Swarm.
- Escalabilidad de servicios.
- Dos réplicas del frontend.
- Dos réplicas del backend.
- Distribución de solicitudes mediante Nginx.
- Segmentación de redes overlay.
- Gestión de secretos.
- Persistencia mediante volúmenes.
- Administración mediante Portainer.
- Monitoreo mediante Netdata.

Las réplicas se ejecutan sobre el mismo nodo físico. Esto no representa alta disponibilidad entre servidores independientes ni garantiza continuidad ante la caída del equipo anfitrión.

## 19. Historial de implementación

La configuración principal de orquestación se registró mediante commits separados:

- `8c845ff` — Despliegue de WalletHub con Swarm, secrets y balanceador.
- `db9285f` — Incorporación del stack de administración de Portainer.
- `968015a` — Eliminación de credenciales predeterminadas.

Rama de trabajo:

`feature/orquestacion`

## 20. Conclusión

WalletHub utiliza Docker Swarm para administrar los servicios de la aplicación, distribuir solicitudes mediante Nginx y ejecutar varias réplicas del frontend y del backend.

La arquitectura incorpora redes overlay segmentadas, secretos para credenciales, volúmenes persistentes, un bastión SSH y herramientas de administración y monitoreo.

Para reproducir el despliegue en otra computadora es necesario preparar el entorno Docker, construir o distribuir las imágenes, crear las redes y volúmenes, configurar los secretos y desplegar los stacks.

Git proporciona el código y los archivos de configuración, pero no transfiere el estado de ejecución ni los datos locales de Docker.
