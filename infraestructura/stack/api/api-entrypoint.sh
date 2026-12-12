#!/bin/sh
set -eu

if [ ! -r /run/secrets/db_password ] || [ ! -r /run/secrets/jwt_key ]; then
    echo "ERROR: required secrets are not mounted" >&2
    exit 1
fi

DB_PASSWORD="$(cat /run/secrets/db_password)"
JWT_KEY="$(cat /run/secrets/jwt_key)"

export ConnectionStrings__DefaultConnection="Server=database,1433;Database=WallethubDB;User Id=sa;Password=${DB_PASSWORD};TrustServerCertificate=True;MultipleActiveResultSets=true"
export Jwt__Key="${JWT_KEY}"

unset DB_PASSWORD JWT_KEY

exec dotnet WalletHub.dll "$@"