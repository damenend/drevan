#!/bin/bash
# Only the phase selects a sandbox. The descriptor travels on stdin, never as shell code.
set -euo pipefail
export LC_ALL=C PATH=/opt/drevan-node/bin:/usr/bin:/bin
[[ $# = 0 && ${SUDO_USER-} = drevan-deploy ]]
IFS= read -r -n 12 phase
case "$phase" in
  copy) paths=(-p ReadWritePaths=/var/lib/drevan-trial) ;;
  trial) paths=(-p ReadWritePaths=/var/lib/drevan-trial -p InaccessiblePaths=/srv/drevan/shared) ;;
  verify) paths=(-p ReadOnlyPaths=/srv/drevan/shared -p InaccessiblePaths=/var/lib/drevan-trial) ;;
  migrate|seed) paths=(-p ReadWritePaths=/srv/drevan/shared -p InaccessiblePaths=/var/lib/drevan-trial) ;;
  *) exit 1 ;;
esac
exec /usr/bin/systemd-run --unit=drevan-transition.service --quiet --pipe --wait --collect --uid=drevan --gid=drevan \
  -p PrivateNetwork=yes -p PrivateTmp=yes -p NoNewPrivileges=yes -p ProtectSystem=strict \
  -p ProtectHome=yes -p UMask=0077 -p RuntimeMaxSec=10min -p KillMode=control-group \
  -p InaccessiblePaths="/var/lib/drevan-deploy /etc/drevan /srv/drevan/backups /srv/drevan/repo" \
  "${paths[@]}" /opt/drevan-node/bin/node /usr/local/libexec/drevan-control/data.mjs "$phase"
