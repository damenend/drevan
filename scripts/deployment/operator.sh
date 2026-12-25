#!/bin/bash
# Fixed no-argument sudo entry. No candidate code runs as the operator or root.
set -euo pipefail
export PATH=/opt/drevan-node/bin:/usr/bin:/bin LC_ALL=C
[[ $# = 0 && ${SUDO_USER-} = operator ]]
IFS= read -r -n 256 line
if IFS= read -r -n 1 extra || [[ -n "${extra-}" ]]; then exit 1; fi
server() {
  /usr/sbin/runuser -u drevan-deploy -- /usr/bin/env -i PATH="$PATH" node /usr/local/libexec/drevan-control/server.mjs "$@"
}
if [[ "$line" = status ]]; then server status; exit; fi
[[ ${#line} -lt 256 && "$line" =~ ^(apply|rehearse|status)\ ([0-9a-f]{64})(\ [a-z0-9]+)*$ ]]
action=${BASH_REMATCH[1]}
id=${BASH_REMATCH[2]}
if [[ $action = status ]]; then
  [[ "$line" = "status $id" ]]
  server status "$id"
  exit
fi
test -f /etc/drevan/controlled-enabled
record=$(printf '%s' "$line" | server admit)
/usr/bin/systemctl start --no-block "drevan-control@$id.service"
printf '%s\n' "$record"
