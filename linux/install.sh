#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then set -- install; fi
exec python3 -B -X utf8 deploy.py --target linux "$@"
