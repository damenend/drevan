#!/bin/bash
# Fixed no-argument sudo entry. No candidate code runs as the operator or root.
set -euo pipefail
export PATH=/opt/drevan-node/bin:/usr/bin:/bin LC_ALL=C
[[ $# = 0 && ${SUDO_USER-} = operator ]]
IFS= read -r -n 256 line
[[ ${#line} -lt 256 && "$line" =~ ^(apply|rehearse|status)\ ([0-9a-f]{64})(\ [a-z0-9]+)*$ ]]
action=${BASH_REMATCH[1]}
id=${BASH_REMATCH[2]}
unit="drevan-control@$id.service"
if IFS= read -r -n 1 extra || [[ -n "${extra-}" ]]; then exit 1; fi
if [[ $action != status ]]; then test -f /etc/drevan/controlled-enabled; fi
record=$(printf '%s' "$line" | /usr/sbin/runuser -u drevan-deploy -- /usr/bin/env -i PATH="$PATH" node /usr/local/libexec/drevan-control/server.mjs admit)
if [[ $action != status ]]; then
  /usr/bin/systemctl start --no-block "$unit"
elif [[ $(/usr/bin/systemctl show -p ActiveState --value "$unit") != activating ]]; then
  printf '%s' "$record" | node /usr/local/libexec/drevan-control/server.mjs inactive
  exit
fi
printf '%s\n' "$record"
