#!/bin/sh
set -eu
exec "$(dirname "$0")/linux/install.sh" "$@"
