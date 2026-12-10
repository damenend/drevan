#!/bin/bash
set -euo pipefail
export LC_ALL=C
export COREPACK_HOME="$PWD/corepack"
export COREPACK_ENABLE_AUTO_PIN=0 HUSKY=0
export YARN_ENABLE_GLOBAL_CACHE=false YARN_CACHE_FOLDER="$PWD/yarn-cache"
export YARN_NETWORK_CONCURRENCY=2 YARN_TASK_POOL_CONCURRENCY=1 YARN_ENABLE_TELEMETRY=0
export UV_THREADPOOL_SIZE=2 MAKEFLAGS=-j1 npm_config_jobs=1
export NODE_OPTIONS=--max-old-space-size=768

# The build user owns only this staging area and its caches.
bundle=$1
rm -rf -- candidate
git init --quiet candidate
cd candidate
git -c core.hooksPath=/dev/null fetch --quiet "$bundle" refs/remotes/origin/main
git -c core.hooksPath=/dev/null checkout --quiet --detach FETCH_HEAD

if [[ "$(node --version)" != "v$(cat .nvmrc)" ||
      "yarn@$(yarn --version)" != "$(node -p 'JSON.parse(require("node:fs").readFileSync("package.json")).packageManager')" ]]; then
  echo 'Node or Yarn runtime mismatch.' >&2
  exit 1
fi

echo 'Installing immutable dependencies'
yarn install --immutable
echo 'Building Drevan'
yarn build
