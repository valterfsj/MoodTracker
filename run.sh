#!/bin/sh
set -e
export DATA_DIR=/data
export PORT=8099
if [ -f /data/options.json ] && grep -q '"allow_registration": true' /data/options.json; then
  export ALLOW_REGISTRATION=true
else
  export ALLOW_REGISTRATION=false
fi
exec node /app/server.js
