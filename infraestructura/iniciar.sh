#!/usr/bin/env sh
set -eu

raiz=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$raiz"

command -v docker >/dev/null 2>&1 || { echo "Instale Docker Engine/Desktop y Compose v2." >&2; exit 1; }
command -v ssh-keygen >/dev/null 2>&1 || { echo "Instale el cliente OpenSSH (ssh-keygen)." >&2; exit 1; }
docker compose version >/dev/null

mkdir -p .secrets
clave=.secrets/wallethub_bastion
if [ ! -f "$clave" ]; then
  ssh-keygen -t ed25519 -N "" -C wallethub-bastion -f "$clave"
fi
test -f "$clave.pub" || { echo "Falta $clave.pub" >&2; exit 1; }
touch .secrets/authorized_keys
llave_publica=$(cat "$clave.pub")
grep -Fqx "$llave_publica" .secrets/authorized_keys || printf '%s\n' "$llave_publica" >> .secrets/authorized_keys

if [ ! -f .env ]; then cp .env.example .env; fi

docker compose -f docker-compose.yml -f infraestructura/compose.avance2.yml up --build -d
printf '\nWalletHub:  http://localhost:3000\nNetdata:    http://localhost:19999\nBastion:    ssh -i %s -p 2222 wallethub@localhost\n' "$clave"
