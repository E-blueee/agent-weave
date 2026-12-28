#!/bin/sh
# Optional user-level adapter for a licensed Linux WPS Writer installation.
set -eu
umask 077
test "$(id -u)" != 0 || { echo "Run this as the desktop user." >&2; exit 1; }
for tool in xdg-mime bwrap xvfb-run Xvfb dbus-run-session xauth fc-list python3; do
    test -x "/usr/bin/$tool" || { echo "Missing /usr/bin/$tool" >&2; exit 1; }
done
test -x /opt/kingsoft/wps-office/office6/wps || { echo "Install WPS Writer first." >&2; exit 1; }
grep -Fqx 'common\AcceptedEULA=true' "$HOME/.config/Kingsoft/Office.conf" ||
    { echo "Complete first-run setup in WPS Writer first." >&2; exit 1; }
base="$HOME/.local/share/agent-weave"
dest="$base/word-runtime"
mkdir -p "$base"
if [ ! -e "$dest" ]; then
    tmp=$(mktemp -d "$base/.word-runtime.XXXXXXXX")
    trap 'rm -rf -- "$tmp"' EXIT
    /usr/bin/python3 -m pip install --no-deps --only-binary=:all: --no-compile \
        --target "$tmp" 'pywpsrpc==2.3.3'
    test -f "$tmp/pywpsrpc/rpcwpsapi.so"
    mv -Tn "$tmp" "$dest"
fi
test -f "$dest/pywpsrpc/rpcwpsapi.so" || { echo "Incomplete adapter at $dest" >&2; exit 1; }
echo "WPS adapter: $dest"
for type in application/msword application/vnd.openxmlformats-officedocument.wordprocessingml.document; do
    echo "$type: $(xdg-mime query default "$type")"
done
