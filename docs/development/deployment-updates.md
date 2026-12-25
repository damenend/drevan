# Update or roll back Drevan

The [hourly protection plan](deployment-automation.md#hourly-protection-and-activation-plan) is integrated on the epic. Installation and activation need separate approval. Installed coverage remains unknown. Keep the stopped game and session backup for each update. Check the [emergency card](deployment-recovery.md#emergency-card) before recovery.

Start after the [first private deployment](deployment.md) passes Gate 3. For the Gate 4 rehearsal, update a line of copy and practice switching back while both releases support the same database. Keep the database and sessions in `shared/` and the secret in `/etc/drevan`. To diagnose a failed release or restore a database, see [recovery](deployment-recovery.md).

Use this procedure when the [automation policy](deployment-automation.md#deployment-eligibility) refuses the complete diff or a release needs a migration, catalog refresh, session transition, backfill, dependency change, or manual compatibility review. Document whether the previous build understands saves and sessions written by the candidate. If it cannot, record the matching verified backup and the restore-based recovery procedure before activation. A controlled activation establishes the next active compatibility baseline, including its persistence marker.

## Serialize maintenance with automation

Once the [automation helper](deployment-automation.md) is installed, acquire its lock on the Droplet before any changes to release worktrees, service state, databases or release links. Keep one operator in charge and run the update commands in the resulting shell. The shell exiting releases the lock. After a disconnect, check whether it is still held and inspect the current state before proceeding.

```sh
flock --nonblock --conflict-exit-code 75 /var/lib/drevan-deploy/deploy.lock /bin/bash
```

Expect an operator shell. Exit code 75 means another operation holds the lock. If you intentionally deploy an older approved revision or need several maintenance sessions, disable automation during that work. With the shared layout, tell Git which exact automated release directories you trust when inspecting them as `operator`. Use `git -c safe.directory="$PREVIOUS_RELEASE" -C "$PREVIOUS_RELEASE" rev-parse HEAD`, for example. Apply that per-command option to the recorded release path when required. Use your operator privileges to read private automated backup folders during recovery.

## 1. Make and publish a change you can recognize

**Run on your Mac**, in your checkout. Edit one line of login-page copy and record the old and new text. Keep the schema, runtime, catalog, and sessions unchanged for this rehearsal. Run `nvm use`, `yarn check`, `yarn test:a11y`, and `yarn build`. Follow the [branch and pull request workflow](workflow.md#branches-pull-requests-and-ci) and wait for CI before merging.

Once the code is merged, **run on your Mac** `git fetch origin` then `git log -1 --oneline origin/main` and `git rev-parse origin/main`. Confirm the commit on the approved branch includes the expected change and record the full SHA. If a merge changes the commit ID, deploy the merged commit.

## 2. Build the candidate alongside the live release

**Run on your Mac**

```sh
ssh -i ~/.ssh/drevan_alpha operator@DROPLET_IP
```

**Run on your DigitalOcean Droplet**

```sh
export PATH="/opt/drevan-node/bin:$PATH"
NEXT_SHA=PASTE_UPDATE_COMMIT_ID
NEXT_RELEASE="/srv/drevan/releases/$NEXT_SHA"
PREVIOUS_RELEASE=$(readlink -e /srv/drevan/current) &&
PREVIOUS_SHA=$(git -C "$PREVIOUS_RELEASE" rev-parse HEAD) &&
printf 'Live release: %s (%s)\n' "$PREVIOUS_RELEASE" "$PREVIOUS_SHA"
```

Confirm that this is the recorded live release. If the repository is private, load the [read-only repository key](deployment.md#optional-private-repository-access) again. **Run on the Droplet** to prepare the approved full SHA.

```sh
umask 022
git -C /srv/drevan/repo fetch origin &&
test "$(git -C /srv/drevan/repo rev-parse --verify "$NEXT_SHA^{commit}")" = "$NEXT_SHA" &&
git -C /srv/drevan/repo merge-base --is-ancestor "$NEXT_SHA" origin/main &&
git -C /srv/drevan/repo worktree add --detach "$NEXT_RELEASE" "$NEXT_SHA" &&
cd "$NEXT_RELEASE" &&
test "$(node --version)" = "v$(cat .nvmrc)" &&
test "yarn@$(yarn --version)" = "$(node -p 'require("./package.json").packageManager')" &&
yarn install --immutable &&
yarn build &&
node -e 'require("node:assert/strict").equal(require("./dist/build-identity.json").commit, process.argv[1])' "$NEXT_SHA" &&
cat dist/build-identity.json
```

Expect a successful build and a JSON record whose `commit` equals `NEXT_SHA`. The old release keeps running during preparation. If the block stops early, check the approved SHA, tool versions, and first error. If the release directory already exists, confirm its Git SHA and clean status before retrying from the build step. If the Node pin changes, plan a tested runtime upgrade before taking the service down.

**Run on the Droplet** to compare the two commits before touching production data.

```sh
git -C "$NEXT_RELEASE" diff --name-status "$PREVIOUS_SHA" "$NEXT_SHA"
```

For the rehearsal, expect only the copy change. For later releases, review any migration, schema, and seed changes and test them on a [disposable restored snapshot](deployment-recovery.md#check-a-candidate-against-restored-data).

## 3. Stop writes and make a consistent backup

Tell testers about the maintenance window. Stop Drevan so it cannot change the game or session database while you prepare the update. SQLite's `.backup` makes consistent game and session snapshots while the writers are stopped. [SQLite backup command](https://www.sqlite.org/cli.html)

**Run on your DigitalOcean Droplet**

```sh
sudo systemctl stop drevan &&
test "$(sudo systemctl show --property=ActiveState --value drevan)" = inactive &&
BACKUP_DATE=$(date -u +%Y%m%dT%H%M%SZ) &&
BACKUP_DIR=$(mktemp -d "/srv/drevan/backups/${BACKUP_DATE}-XXXXXXXX") &&
sudo test -s /srv/drevan/shared/game.sqlite &&
sudo sqlite3 -readonly /srv/drevan/shared/game.sqlite ".backup '$BACKUP_DIR/game.sqlite'" &&
sudo chown operator:operator "$BACKUP_DIR/game.sqlite" &&
chmod 600 "$BACKUP_DIR/game.sqlite" &&
printf '%s\n' "$PREVIOUS_SHA" > "$BACKUP_DIR/release.txt" &&
INTEGRITY=$(sqlite3 -readonly "$BACKUP_DIR/game.sqlite" 'PRAGMA integrity_check;') &&
printf 'Game integrity: %s\n' "$INTEGRITY" &&
test "$INTEGRITY" = ok &&
sudo test -s /srv/drevan/shared/sessions.sqlite &&
sudo sqlite3 -readonly /srv/drevan/shared/sessions.sqlite ".backup '$BACKUP_DIR/sessions.sqlite'" &&
sudo chown operator:operator "$BACKUP_DIR/sessions.sqlite" &&
chmod 600 "$BACKUP_DIR/sessions.sqlite" &&
SESSION_INTEGRITY=$(sqlite3 -readonly "$BACKUP_DIR/sessions.sqlite" 'PRAGMA integrity_check;') &&
printf 'Session integrity: %s\n' "$SESSION_INTEGRITY" &&
test "$SESSION_INTEGRITY" = ok &&
printf 'Verified backup: %s\n' "$BACKUP_DIR"
```

Expect `ok` for both databases and a `Verified backup` path. If the path is missing, inspect the service status and backup errors before continuing. The old release can be restarted while its schema is still intact. Normal updates keep the session database. Follow the recovery procedure for the session handling appropriate to a restore.

**Run on your Mac**. Copy the backup folder to your encrypted backup location. Substitute the directory name printed above. Check both copies too. The game database contains private player data and the session database contains sign-in state. Restrict access to both.

```sh
scp -i ~/.ssh/drevan_alpha -r operator@DROPLET_IP:/srv/drevan/backups/BACKUP_FOLDER /path/to/encrypted/backups/ &&
GAME_CHECK=$(sqlite3 -readonly /path/to/encrypted/backups/BACKUP_FOLDER/game.sqlite 'PRAGMA integrity_check;') &&
SESSION_CHECK=$(sqlite3 -readonly /path/to/encrypted/backups/BACKUP_FOLDER/sessions.sqlite 'PRAGMA integrity_check;') &&
printf 'Game: %s\nSessions: %s\n' "$GAME_CHECK" "$SESSION_CHECK" &&
test "$GAME_CHECK" = ok &&
test "$SESSION_CHECK" = ok
```

Expect `ok` for both off-server copies. Check that the copied folder includes `release.txt`. Stop here if verification fails.

## 4. Apply required migrations and activate the candidate

**Skip the next two blocks for the copy-only exercise.** For later releases, run reviewed migrations when needed and seed only for an approved catalog change. Seeding can unequip items that no longer meet level requirements. Keep Drevan stopped. **Run on the Droplet.**

```sh
cd "$NEXT_RELEASE" &&
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:migrate
```

If the migration fails, keep Drevan stopped and follow [recovery](deployment-recovery.md#decide-whether-to-switch-code-or-restore-data). After any required migration succeeds, seed only if the release calls for it.

```sh
cd "$NEXT_RELEASE" &&
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:seed
```

If seeding fails, keep Drevan stopped and inspect the seed output and database before activation.

### Load the release switch command

**Run on the Droplet.** This function lasts for the current SSH session. It creates a fresh staging directory beside the destination, renames the new link into place in one operation, then checks where the link points. Use it for both activation and rollback.

```sh
switch_release() (
  cd /srv/drevan || return 1
  release=$(readlink -e -- "$1") || return 1
  test -f "$release/dist/app.js" || return 1
  staging=$(mktemp -d .release-link.XXXXXXXX) || return 1
  trap 'rm -f -- "$staging/link"; rmdir -- "$staging"' EXIT

  ln -sT -- "$release" "$staging/link" &&
    mv -Tf -- "$staging/link" "$2" &&
    test "$(readlink -e -- "$2")" = "$release"
)
```

### Activate and check the candidate

**Run on the Droplet.** Keep one operator in charge of release changes. This block checks that `current` still points to the release you backed up before changing either pointer.

```sh
test "$(readlink -e /srv/drevan/current)" = "$PREVIOUS_RELEASE" &&
switch_release "$PREVIOUS_RELEASE" previous &&
switch_release "$NEXT_RELEASE" current &&
sudo systemctl restart drevan &&
sudo systemctl is-active drevan &&
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
```

Expect `active` and HTTP 200. Run `sudo journalctl -u drevan -n 30 --no-pager` and confirm the latest startup line shows `NEXT_SHA`. If the HTTP probe is refused just after restart and the service stays active, wait a few seconds and retry only the probe. If it still fails, inspect both release links and the service journal before taking another release action. A stopped service or incompatible schema needs [recovery](deployment-recovery.md).

**On your Mac**, open the Serve URL in a signed-out window and confirm the new copy. In the original signed-in window, compare the account, progression, inventory, equipment, gold, and saved activity to your baseline.

## 5. Roll back to a compatible release

Only switch code if the target release supports the game and session schemas now on disk. Switching the link leaves migrations in place. When compatibility is unclear, start with [recovery](deployment-recovery.md#decide-whether-to-switch-code-or-restore-data).

**Run on the Droplet.** If you reconnected, load the [release switch command](#load-the-release-switch-command) again. Set `ROLLBACK_SHA` to the recorded full SHA of the compatible previous release. For the rehearsal, that is the SHA you backed up.

```sh
ROLLBACK_SHA=PASTE_PREVIOUS_COMMIT_ID
ROLLBACK_RELEASE=$(readlink -e /srv/drevan/previous) &&
test "$(git -C "$ROLLBACK_RELEASE" rev-parse HEAD)" = "$ROLLBACK_SHA" &&
switch_release "$ROLLBACK_RELEASE" current &&
sudo systemctl restart drevan &&
sudo systemctl is-active drevan &&
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
```

Expect `active`, HTTP 200, and `ROLLBACK_SHA` in the latest startup log. Confirm the old copy and the expected player data over HTTPS. If a check fails, use [troubleshooting](deployment-recovery.md) before attempting another switch.

To finish the rehearsal, **run on the Droplet** from the same update session and put the verified candidate back.

```sh
test "$(readlink -e /srv/drevan/current)" = "$ROLLBACK_RELEASE" &&
switch_release "$NEXT_RELEASE" current &&
sudo systemctl restart drevan &&
sudo systemctl is-active drevan &&
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
```

Confirm the candidate SHA in the startup log and the new copy over HTTPS again. Record the active and previous SHAs and the backup path.

**Verification checklist**

- [ ] The verified new commit is active, the expected change appears through Serve, and the previous commit is identified.
- [ ] Both snapshots pass integrity checks on the Droplet and off-server. Existing gameplay data and sessions survived.
- [ ] The rollback rehearsal verified either switching code with compatible data or restoring the matching earlier release and backup. The intended release is running again.
