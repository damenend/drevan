#!/bin/bash
set -euo pipefail
export LC_ALL=C
unit=drevan.service
/usr/bin/systemctl is-active --quiet "$unit"
invocation=$(/usr/bin/systemctl show --property=InvocationID --value "$unit")
[[ "$invocation" =~ ^[0-9a-f]{32}$ && "$invocation" != 00000000000000000000000000000000 ]]
pid=$(/usr/bin/systemctl show --property=MainPID --value "$unit")
[[ "$pid" =~ ^[1-9][0-9]*$ ]]
# Verify the running process uses the two files the backup command snapshots.
for setting in DATABASE_URL=/srv/drevan/shared/game.sqlite SESSION_DB_PATH=/srv/drevan/shared/sessions.sqlite; do
  /usr/bin/grep -zFxq -- "$setting" "/proc/$pid/environ"
done
# Match only the existing startup identity format in the current service invocation.
identity=$(/usr/bin/journalctl --unit "$unit" "_SYSTEMD_INVOCATION_ID=$invocation" \
  --quiet --no-pager --output=cat -n 1 --grep='^Drevan [^[:space:]]+ \(commit [0-9a-f]{40}\)$')
[[ -n "$identity" ]]
/usr/bin/systemctl is-active --quiet "$unit"
[[ "$invocation" = "$(/usr/bin/systemctl show --property=InvocationID --value "$unit")" ]]
printf '%s %s\n' "$invocation" "$identity"
