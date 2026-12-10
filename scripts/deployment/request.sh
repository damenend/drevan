#!/bin/bash
set -euo pipefail
export LC_ALL=C
sha=${SSH_ORIGINAL_COMMAND-}
if [[ ! "$sha" =~ ^[0-9a-f]{40}$ ]]; then
  echo 'Expected exactly one lowercase, full commit SHA.' >&2
  exit 1
fi
printf '%s\n' "$sha" | /usr/bin/sudo -n /usr/local/libexec/drevan-dispatch
