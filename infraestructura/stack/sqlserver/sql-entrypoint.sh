#!/bin/bash
set -e

if [ ! -r /run/secrets/db_password ]; then
    echo "ERROR: secret db_password not mounted" >&2
    exit 1
fi

export MSSQL_SA_PASSWORD="$(cat /run/secrets/db_password)"

exec /opt/mssql/bin/launch_sqlservr.sh "$@"