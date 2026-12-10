#!/bin/bash
set -euo pipefail
umask 077
# Run as the existing app user through a no-argument sudo rule.
/usr/bin/test "$(/usr/bin/systemctl show --property=ActiveState --value drevan.service)" = inactive
scratch=$(/usr/bin/mktemp -d /srv/drevan/shared/.deploy-backup.XXXXXXXX)
trap '/usr/bin/rm -rf -- "$scratch"' EXIT
for name in game sessions; do
  /usr/bin/test -s "/srv/drevan/shared/$name.sqlite"
  /usr/bin/sqlite3 -readonly -batch -bail "/srv/drevan/shared/$name.sqlite" \
    ".backup '$scratch/$name.sqlite'"
done
/usr/bin/tar -C "$scratch" -cf - game.sqlite sessions.sqlite
