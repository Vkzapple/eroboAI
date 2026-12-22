#!/bin/sh
set -eu
umask 077
[ "$(date +%z)" = "+0000" ] || exit 1
tmp=$(mktemp)
trap 'rm -f "$tmp" "$tmp.err"' EXIT
if ! LC_ALL=C crontab -l >"$tmp" 2>"$tmp.err"; then
    grep -q '^no crontab for ' "$tmp.err" || exit 1
fi
sed -i '\|^0 23 \* \* \* /bin/sh "\$HOME/erobo/refresh\.sh"$|d' "$tmp"
entry='0 5,11,17,23 * * * /bin/sh "$HOME/erobo/refresh.sh"'
if ! grep -Fxq "$entry" "$tmp"; then
    echo "$entry" >>"$tmp"
    crontab "$tmp"
fi
