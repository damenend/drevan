#!/bin/bash
# The sole privileged entry point for the SSH account.
set -euo pipefail
export LC_ALL=C
if ! IFS= read -r -n 41 sha || [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]] ||
  IFS= read -r -n 1 extra || [[ -n "${extra-}" ]]; then
  echo 'Expected exactly one lowercase, full commit SHA.' >&2
  exit 1
fi
if [[ ! -f /etc/drevan/automation-enabled ]]; then
  echo 'Alpha automation is disabled on the Droplet.' >&2
  exit 1
fi
unit="drevan-deploy@$sha.service"
started=$(/usr/bin/date '+%Y-%m-%d %H:%M:%S')
result=0
/usr/bin/systemctl start "$unit" || result=$?
/usr/bin/journalctl --unit "$unit" --since "$started" --no-pager --output=cat || true
if (( result != 0 )) &&
  [[ "$(/usr/bin/systemctl show --property=ExecMainStatus --value "$unit")" = 75 ]]; then
  echo 'Deployment lock busy. Wait for the active deployment or manual maintenance.' >&2
fi
exit "$result"
