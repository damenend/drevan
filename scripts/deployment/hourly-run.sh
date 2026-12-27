#!/bin/bash
# Count attempts within this activation, even after a recent catch-up.
# Never sleep holding the maintenance lock.
set -eu
[[ $# = 0 ]]
for attempt in 1 2 3; do
  [[ -f /etc/drevan/hourly-enabled ]] || exit 1
  if /usr/bin/flock --nonblock --conflict-exit-code 75 --no-fork /var/lib/drevan-deploy/deploy.lock /opt/drevan-node/bin/node /usr/local/libexec/drevan-control/hourly.mjs; then
    echo "Verified on attempt $attempt after ${SECONDS}s"
    exit 0
  else
    result=$?
  fi
  echo "Attempt $attempt failed (exit $result, 75 means busy) after ${SECONDS}s" >&2
  if [[ $attempt != 3 ]]; then /usr/bin/sleep 300; fi
done
exit "$result"
