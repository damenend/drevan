#!/bin/bash
# Fixed game-only source. Run as drevan with a clean sudo environment.
set -euo pipefail
umask 077
[[ $# = 0 && ${SUDO_USER-} = drevan-deploy ]]
source=/srv/drevan/shared/game.sqlite
[[ -s "$source" && ! -L "$source" ]]
scratch=$(/usr/bin/mktemp -d /tmp/drevan-online.XXXXXXXX)
trap '/usr/bin/rm -rf -- "$scratch"' EXIT
/usr/bin/sqlite3 -readonly -batch -bail "$source" '.timeout 3000' ".backup '$scratch/game.sqlite'"
/usr/bin/cat "$scratch/game.sqlite"
