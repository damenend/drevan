#!/bin/bash
# Fixed sudo entry. Input is a disposable SQLite image, never a caller path.
set -euo pipefail
export PATH=/usr/bin:/bin LC_ALL=C
[[ $# = 0 && ${SUDO_USER-} = drevan-deploy ]]
release=$(readlink -e /srv/drevan/current)
[[ "$release" =~ ^/srv/drevan/releases/([0-9a-f]{40})$ ]]
sha=${BASH_REMATCH[1]}
# The only release mount is read-only. A transient identity gets no shared
# game directory, network, deployment files or caller environment.
/usr/bin/systemd-run --unit=drevan-hourly-reader.service --quiet --pipe --wait --collect \
  -p DynamicUser=yes -p NoNewPrivileges=yes -p ProtectSystem=strict \
  -p PrivateNetwork=yes -p PrivateTmp=yes -p PrivateDevices=yes -p ProtectHome=yes \
  -p ProtectProc=invisible -p RestrictAddressFamilies=AF_UNIX \
  -p TemporaryFileSystem=/srv:ro -p "BindReadOnlyPaths=$release:/srv/reader" \
  -p "InaccessiblePaths=/var/lib/drevan-deploy /etc/drevan -/var/lib/drevan-trial -/var/lib/drevan-build" \
  -p RuntimeMaxSec=90s -p LimitFSIZE=512M -p UMask=0077 \
  /bin/bash -ec '
    cd /srv/reader
    test -s scripts/check-ruins-saves.mjs
    test -s dist/services/ruins/state.js || test -s dist/services/ruins-state.js
    /usr/bin/cat > /tmp/game.sqlite
    exec /usr/bin/env -i PATH=/opt/drevan-node/bin:/usr/bin:/bin \
      /opt/drevan-node/bin/node scripts/check-ruins-saves.mjs /tmp/game.sqlite
  ' >/dev/null 2>&1
printf '%s\n' "$sha"
