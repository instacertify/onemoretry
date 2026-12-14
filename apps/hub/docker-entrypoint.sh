#!/bin/sh
set -eu

node dist/cli/migrate.js

if [ "$#" -eq 0 ]; then
  exec node dist/main.js
fi

exec "$@"
