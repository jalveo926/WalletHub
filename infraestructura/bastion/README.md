# Bastión SSH

El contenedor Debian `bastion` se conecta a `backend_net`, `data_net` y `management_net`; no se conecta a la red del frontend. Docker publica `2222` del host hacia el puerto SSH 22. El inicio asigna al usuario una contraseña aleatoria descartable para que OpenSSH no considere bloqueada la cuenta; `sshd_config` mantiene deshabilitada la autenticación por contraseña y limita el port forwarding local a `api.wallethub.internal:8080` y `db.wallethub.internal:1433`, resueltos por dnsmasq.

## Llaves

`infraestructura/iniciar.ps1` genera `.secrets/wallethub_bastion` y su llave pública. El Compose monta solo `authorized_keys` dentro del contenedor. La clave privada permanece en la PC cliente y está ignorada por Git. Para autorizar a otra persona, añade su llave `.pub` a `.secrets/authorized_keys` y reinicia `bastion`:

```powershell
Get-Content .\otra_persona.pub | Add-Content .\.secrets\authorized_keys
docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml restart bastion
```

Comandos de acceso y túneles están en [infraestructura/README.md](../README.md#validación-y-acceso).

## Comprobación

```powershell
docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml exec bastion getent hosts api.wallethub.internal db.wallethub.internal
ssh -i .\.secrets\wallethub_bastion -p 2222 wallethub@localhost
```

Dentro del bastión, SSH permite forward a los dos destinos indicados. No se habilita shell privilegiado ni acceso por contraseña.
