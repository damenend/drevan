# Troubleshoot and recover Drevan

Use this guide for an existing [private deployment](deployment.md). Check SSH, the service, local HTTP, Tailscale HTTPS, then login and saved data in that order. Record the first failure and its error. If SSH is unavailable, start in the DigitalOcean control panel.

## Emergency card

Approved policy for the next installation. Actual host configuration is unknown. Keep the existing manual route until installation, activation and the application release are separately approved.

1. **Avoid a second update.** After disconnecting, ask for the same operation ID. Use the [operator procedure](deployment-automation.md#controlled-operations-in-review) if installed. Otherwise check the service, journal, links and backup records manually. Never delete the gate, clear an unexplained marker or retry an uncertain request.
2. **Separate service from job.** Read the current time, service, running commit, current and previous links, gate, marker and transition worker. A closed or unknown gate means keep access closed. A failed close can leave players writing. Even an open gate can accompany an incomplete job. Check loopback, private HTTPS and sign-in before declaring availability.
3. **Protect newer play.** Under the [shared lock](deployment-updates.md#serialize-maintenance-with-automation), suspend automated starts. Check service processes, transition units and open database files. Stop all writers before preserving the shared directory, including SQLite WAL, SHM and journal files, alongside the release and operation records. Keep these private. Never combine a restored database with old sidecars.
4. **Identify the loss.** Check verified capture time in UTC, matching release and off-server read-back. Restore into an empty isolated directory for inspection. Compare gold, gear, activities and receipts with the incident copy. Include play since capture even if upload finished later.
5. **Decide explicitly.** Prefer a reviewed forward repair, then a proved compatible code rollback, then a matching database and release restore. Get specific maintainer approval for the action, release, point and expected loss. Start with fresh sign-in. Session restoration needs separate permission because revoked sign-ins can return.
6. **Prove recovery.** Check integrity, migration history, service identity, HTTP, character and receipts, then reboot and repeat. Keep public access held until reviewed. Reconcile the incident and obtain clearance before resuming automation.

### Read the report

With or without a job ID, `live.coverage` measures age from the last verified game capture. Check `live.attempt` for start, outcome time and phase, `live.delivery` for notification and `live.incident` for an unresolved failed check. Fresh coverage can coexist with critical `live.severity`. An old job result, a busy lock or an unsuccessful retry cannot settle the incident. Only a newer verified capture clears it, even if delivery then fails. Investigate unknown or conflicting evidence before relying on it. Check the journal for lock conflicts that prevented the worker starting.

For integrity, expedition or read-back failures keep the good ID. The worker discards scratch data. Preserve separate private incident evidence using the emergency card above before repair. Check the matching reader and layout on an isolated copy, including visits with no current tile. Compare the destination with the checked source where available. Never promote a suspect copy or expose character identifiers in alerts.

After authorized activation, `yarn deploy:status --alpha` reports current observations. Add the original ID for operation history. For practice use `yarn deploy:status --fixture` with the [disposable operator](deployment-automation.md#controlled-operations-in-review). Status never approves a repair. A missing record or unverifiable measurement means unknown. `live.running` comes from the service invocation, `current` from the next boot pointer. Check both. `worker` describes the requested job. An activating oneshot may still be working. `transition` describes the data worker. Neither excludes a manual writer. `live.latest` identifies the newest locally recorded verified game or pair. Check that it still exists independently. Age warnings track game captures even if a recent pair exists.

| Example                                                                        | What to do                                                                                                                                            |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Active, running matches current, gate open, marker absent, game 19 minutes old | Verify player access. No action on a normal heartbeat.                                                                                                |
| Active, hourly data 137 minutes old, delivery failed                           | Check the hourly journal, lock, free space, repository and receiver separately. A failed alert does not invalidate an earlier verification.           |
| Interrupted after switching, worker inactive, gate closed, hold present        | Keep closed. Inspect both pointers, writers and evidence. A recovered update means prior service verified and update failed.                          |
| Proposed restore at 03:41 UTC, 1,100 gold then and 1,300 now                   | Show the 200 gold loss and all other later writes. Check newer verified pairs and compatible repair first. Obtain approval before replacing anything. |

A build failure leaves the prior game alone. If the mandatory backup or fresh trial fails, only a verified safe prior restart can be called recovered. Once migration, catalog refresh or private startup might have written, hold uncertain outcomes for intervention. A failed final status write can follow a verified opening. Query and observe before acting.

### Restore on a replacement machine

Use this walkthrough monthly and after material backup changes. Time provisioning separately from time to a playable character. Record the verified point, release, recovery duration and gaps. No downtime promise follows from a local VM drill.

1. On an independent recovery machine, use the separately stored repository address, read credentials, encryption password, CA trust, source access and verification inventory. If the host was lost, compare the inventory with `restic snapshots --json` and recover the exact ID into a new empty private directory with `restic restore --verify --target "$EMPTY" "$ID"`. Do not select by upload time. Recheck unclassified points on copies before considering them. A missing release, broken game, missing member of a claimed pair or unexplained difference blocks that point.
2. Check the restored `release.txt` against trusted history and the inventory. Compare `capture.json` for hourly copies. Run `sqlite3 -readonly "$GAME" 'PRAGMA integrity_check; PRAGMA foreign_key_check;'`. Expect only `ok`. For an authorized pair also check the session file. Review player state and the matching migration journal. Do not run a seed or migration to make a restore boot.
3. Follow [first deployment](deployment.md) for the isolated OS, accounts, pinned runtime, immutable dependencies and private access. Build the exact recorded source and verify the build identity. Provision new application secrets, private TLS and operator access independently. Transfer only necessary verified material. Use a clean directory and a new session database and signing secret by default. Never reuse recovered credentials during an exercise.
4. Start privately without deployment automation. Check actual release and paths, health, fresh sign-in, equipment, inventory, active expedition, fishing journal, pending encounter and commerce history. Replay only synthetic receipts on disposable copies. Reboot and verify again. On a surviving host follow the [manual update and rollback procedure](deployment-updates.md) under lock with incident files preserved. For either path, document the specific authorization, remaining unknowns and independent backup verification before allowing access or re-enabling timers.

## Find the failing step

**Run on your DigitalOcean Droplet**

```sh
sudo systemctl status drevan tailscaled --no-pager
sudo journalctl -u drevan -n 60 --no-pager
sudo journalctl -u tailscaled -n 60 --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
sudo ss -ltnp 'sport = :3000'
readlink -f /srv/drevan/current /srv/drevan/previous
df -h /srv/drevan
```

| Symptom                            | First check                                                                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public SSH times out               | Verify Droplet status, IP, your current public source, and Cloud Firewall. Use DigitalOcean recovery access if necessary.                                        |
| Service exits immediately          | Read the first error in the journal. Check the current link, Node binary, secret configuration, and DB ownership.                                                |
| Page opens locally and Serve fails | Check `tailscale status`, `tailscale serve status`, device approval, the grant, and the full hostname. A certificate warning requires a certificate or name fix. |
| New account or login fails         | Confirm the correct shared database and starter catalog, session file write permissions, and secure cookie handling through Serve.                               |
| Disk is full or SQLite is busy     | Pause deployment, inspect available space and identify other writers. Free reviewed expendable files and preserve the active release and database files.         |
| Migration stops with an error      | Keep the app stopped. Save the migration output and snapshot of the resulting state before deciding if it is safe to resume or roll back.                        |

If dependency installation or the build stops with a process reported as killed, check available RAM and the kernel journal before retrying. Run `free -h`, `swapon --show`, and `sudo journalctl -k -b` on the Droplet. If the log confirms an out-of-memory kill, choose more build capacity or consider swap, which uses disk to cover occasional memory spikes. Check available disk space before choosing swap. The repository records no measured minimum RAM or swap requirement for a Drevan build.

If the helper reports the persistence marker or an ineligible path, inspect the full diff from the active release. The refusal happens before candidate preparation, stopping the service or writing a maintenance hold. Use the [controlled update procedure](deployment-updates.md) for a persistence transition and the [operating guide](deployment-automation.md#roll-out-the-expanded-helper) for protected helper changes. An unchanged marker cannot authorize an ineligible path.

## Recover an automated update

Disable the two [enablement controls](deployment-automation.md#everyday-deployment) during incident response. Check the commit-specific `drevan-deploy@<sha>.service` journal and the shared lock before touching files or the service. A failed job can report a successful compatible rollback. Verify the prior SHA and both release links before retrying. An upload or verification failure may leave a private local backup directory without `snapshot.txt`. Select a verified backup using its recorded SHA and off-server snapshot ID.

If systemd killed the worker, a host reboot interrupted deployment, or automatic recovery failed, the helper holds further deploys. Acquire the [manual lock](deployment-updates.md#serialize-maintenance-with-automation). Inspect `/var/lib/drevan-deploy/private/interrupted` with sudo. It records the original SHA, candidate SHA and original previous path, or `-` if that pointer was absent. Check both pointers, service startup identity, and the journal. Recover using the compatible release and the manual pointer commands. The automation never runs migrations, so its normal recovery is a code switch with both shared databases left in place. Verify service health, the intended current and previous pointers, private HTTPS and existing sessions before clearing the hold with `sudo rm -- /var/lib/drevan-deploy/private/interrupted`. Use the approved restore procedure below if data is damaged.

### Retry an existing candidate

A rollback or backup failure can leave a prepared worktree at the candidate SHA. Automation refuses that path before building because the recorded identity does not verify ignored files such as `dist/` and `node_modules/`. If the failure is understood and you want to retry, keep the old candidate for diagnosis and free its SHA path for a fresh build.

On the Droplet, hold the [manual lock](deployment-updates.md#serialize-maintenance-with-automation) and use the full candidate SHA from the failed run. The following moves an automation-owned worktree to a private quarantine directory alongside the releases. It stops if either release pointer refers to the candidate or cannot be resolved.

```sh
(
  set -euo pipefail
  sha=PASTE_FULL_CANDIDATE_SHA
  [[ "$sha" =~ ^[a-f0-9]{40}$ ]]
  slot="/srv/drevan/releases/$sha"
  test "$(realpath -e -- "$slot")" = "$slot"
  current=$(readlink -e -- /srv/drevan/current)
  test "$current" != "$slot"
  if [[ -e /srv/drevan/previous || -L /srv/drevan/previous ]]; then
    previous=$(readlink -e -- /srv/drevan/previous)
    test "$previous" != "$slot"
  fi
  quarantine=$(sudo -u drevan-deploy mktemp -d /srv/drevan/releases/.quarantine.XXXXXXXX)
  sudo -u drevan-deploy git -c safe.directory=/srv/drevan/repo -C /srv/drevan/repo \
    worktree move "$slot" "$quarantine/release"
  printf 'Preserved candidate at %s\n' "$quarantine/release"
)
```

If a pointer check fails or Git cannot move the worktree, inspect the paths with the operator before proceeding. Once the slot is clear and any maintenance hold is resolved, exit the lock shell. If that SHA is still the validated tip of `main`, re-enable automation when approved and rerun deployment. The helper installs dependencies and builds from fresh source.

## Decide whether to switch code or restore data

Use [code rollback](deployment-updates.md#5-roll-back-to-a-compatible-release) when the old code supports the database and session schema now on disk. Use a restored backup with the release SHA saved alongside it when data is corrupted, the VM was lost, or the schema cannot safely run with either available release. Restoring an older snapshot discards later writes. Before an actual production restore, obtain the maintainer's approval for the recovery point, stop Drevan and any other writers, preserve copies of the current game database and associated SQLite sidecars, and record the incident.

On a new Droplet, rebuild the OS setup, check out the backup's release, and stage the restored game file under `shared/` with owner `drevan` and mode `0600`. For an in-place recovery after approval, move the existing database and its `-wal`, `-shm`, and `-journal` files if present out of the live directory as a set before placing the recovered database there. A stale sidecar must never accompany the restored game file. Use a fresh session store for incident recovery and plan for players to sign in again. For a planned V2 rollback, review the matching game and session backups together. Restoring the paired session snapshot requires maintainer approval because it can reintroduce sessions that were later revoked. If approved, preserve the current session database and its sidecars as a set before restoring the matching session copy, with the same private ownership and permissions as the game file. Keep the signing secret private. Confirm the secret and proxy configuration, activate the matching release, and repeat the service, HTTPS, and player checks. Only apply later migrations after the matching release works and a new snapshot exists.

## Rehearse with an off-server copy

Use a backup from the [manual update](deployment-updates.md#3-stop-writes-and-make-a-consistent-backup) and its `release.txt`. This drill creates a separate game database and session database. The production service keeps running, and the rehearsal listens on Droplet loopback only.

1. **Run on your Mac** to transfer the verified copy back into the operator home directory. Replace the encrypted backup path, folder name, and IP.

   ```sh
   scp -i ~/.ssh/drevan_alpha /path/to/encrypted/backups/BACKUP_FOLDER/game.sqlite operator@DROPLET_IP:~/drevan-recovery.sqlite
   ```

2. **Run on your DigitalOcean Droplet**. Substitute the SHA recorded next to the backup. Confirm the matching built release exists and its Git SHA matches. If needed, prepare that commit using the same worktree and build procedure without changing `current`.

   ```sh
   BACKUP_RELEASE=/srv/drevan/releases/PASTE_BACKUP_RELEASE_SHA
   git -C "$BACKUP_RELEASE" rev-parse HEAD
   chmod 600 ~/drevan-recovery.sqlite
   DRILL_DIR=$(sudo -u drevan mktemp -d /srv/drevan/shared/recovery.XXXXXXXX)
   sudo -u drevan mkdir "$DRILL_DIR/data"
   sudo install -m 0600 -o drevan -g drevan ~/drevan-recovery.sqlite "$DRILL_DIR/data/game.sqlite"
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'PRAGMA integrity_check;'
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'PRAGMA foreign_key_check;'
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'SELECT count(*) FROM users;'
   ```

   Expect `ok`, no foreign key violations, and the expected account count at the snapshot. If the backup is unusable, try the last known-good backup, then diagnose and verify the backup process again.

3. **Run on your DigitalOcean Droplet** to start the matching build on a spare loopback port. Set the production variables for this isolated directory. Generate an ephemeral secret and keep the service's production secret and session file out of the drill.

   ```sh
   sudo -u drevan env HOST=127.0.0.1 PORT=3001 NODE_ENV=production SESSION_SECRET="$(openssl rand -hex 32)" DATABASE_URL="$DRILL_DIR/data/game.sqlite" SESSION_DB_PATH="$DRILL_DIR/data/sessions.sqlite" /bin/sh -c 'cd "$1" && exec /opt/drevan-node/bin/node "$2/dist/app.js"' sh "$DRILL_DIR" "$BACKUP_RELEASE"
   ```

   The service account starts the matching compiled release from the drill directory. Drevan uses the rehearsal game and session paths from the environment.

   In a second **Droplet** shell, run `sudo ss -ltnp 'sport = :3001'` and expect a listener on `127.0.0.1:3001`. Run `curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3001/` and expect HTTP 200. If a check fails, read the startup output in the first shell. Confirm the snapshot's expected character values in SQLite. Use a separate verified private HTTPS origin if you also rehearse sign-in. Stop the process with **Ctrl+C** and dispose of the drill copy and transferred snapshot under your backup retention policy.

### Check a candidate against restored data

Once the matching release starts, stop the drill process and make another SQLite backup of the verified drill game. Point candidate migration and seed commands at the new copy's absolute path, using the candidate's pinned runtime and only the steps called for by its release instructions. Keep the verified pre-change drill copy and allocate a separate candidate session path. Compare integrity, foreign keys, expected accounts and progressed-character state, including HP, equipment, aptitudes, and any active expedition. Start the compiled candidate on the isolated port and verify its build identity. A private HTTPS sign-in rehearsal can also verify visible state.

If considering code-only rollback, also verify the previous release against a disposable copy of the candidate's resulting game and session state. When schema or catalog compatibility fails, record the verified backup path and matching SHA as the rollback route, along with the progress that a restore would discard. [Activation and rollback](deployment-updates.md#4-apply-required-migrations-and-activate-the-candidate)

#### Check saved expeditions

1. Keep the verified game and session backups, their integrity results and matching `release.txt` together under private access. Follow the [isolated restore drill](#rehearse-with-an-off-server-copy) first. Stop the drill app and make a disposable SQLite backup of that restored game. Keep the original backups unchanged. Never use a live path for this check.
2. From a clean checkout of the exact candidate with the pinned Node and Yarn, verify `git rev-parse HEAD` against the intended SHA. Run `yarn install --immutable`, `yarn build` and confirm the commit in `dist/build-identity.json`. For ENG.3 the existing game, catalog and session formats stay in place. No migration, seed or session reset is required.
3. Run the [read-only checker](../../scripts/check-ruins-saves.mjs) against the isolated game copy. It uses the compiled application reader without starting the server.

   ```sh
   yarn node scripts/check-ruins-saves.mjs /absolute/path/to/disposable/game.sqlite
   ```

   Expect counts for outside, active and unsupported characters. Compare their sum with the snapshot account count. Zero unsupported rows gives exit status 0. Unsupported rows give status 1 and only their internal user IDs. A command failure or missing totals leaves compatibility unknown. SQLite integrity alone cannot verify floor versions. A passing check confirms the stored trip is readable. It cannot guarantee that every future action fits the [numeric ranges](database.md#ruins-topology-save-compatibility). If a player sees an unsafe action message, preserve the save and escalate the action and affected ID privately even if the checker passes.

4. Stop the rollout on any unsupported result or incomplete check. Give the maintainer the two application SHAs, private backup reference, counts and affected IDs privately. Keep raw JSON, names, credentials and session contents out of reports. Preserve both copies for diagnosis. Never fill in a version, clear a tile or replay rewards. Any conversion or restore requires a separate maintainer decision. Restoring an older snapshot loses all progress after it. Follow the [existing session recovery procedure](#decide-whether-to-switch-code-or-restore-data).
5. On separate synthetic copies with a test secret, verify the candidate resumes a supported session and trip, then verify the prior build reads the resulting save and session on another copy. Exercise a malformed synthetic visit separately. Expect recovery, successful logout and the same saved bytes after sign-in. The previous build can mishandle unsupported rows, so a successful round trip for supported visits alone cannot clear a flagged copy for rollback.

**Verification checklist**

- [ ] You can identify which hop failed using host, app, and tailnet checks.
- [ ] A copy brought back from off-server passes integrity checks and the matching code starts against it in isolation. The expected game data is present.
- [ ] The compatible rollback exercise passed, and you recorded when switching code would require a restore instead.

## Routine server maintenance

Use this schedule as a maintenance reference once solo staging is live.

| When                             | What to do                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before each update               | Check available disk space, validate the release, take and verify the off-server snapshot, and keep the previous compatible release.                                                                                                                                                                                                                              |
| Daily while people play          | Check `systemctl is-active drevan tailscaled`, run the loopback and enrolled-device HTTPS checks, review recent journal errors, and confirm the latest backup timestamp. The approved goal is [hourly verified off-server game coverage](deployment-automation.md#hourly-protection-and-activation-plan), even while idle. Verify the actual schedule separately. |
| Weekly                           | Review CPU, RAM, disk, and burst-test results. Check Tailscale membership, OS updates, and certificate expiry from an enrolled browser. Review release records and rotate credentials when access changes.                                                                                                                                                        |
| Monthly and after backup changes | Restore an off-server copy in isolation, record how long recovery took and what data the snapshot contains, and review backup and release retention. Keep the current and a verified previous release and multiple known-good backups.                                                                                                                            |

For a routine game-only snapshot, SQLite's `.backup` can run while the service is up. Use the game snapshot portion of the [manual backup commands](deployment-updates.md#3-stop-writes-and-make-a-consistent-backup), from `BACKUP_DATE` through the game integrity check, omitting its final `&&`. Set `PREVIOUS_SHA` to the active Git SHA first. Verify and copy the game snapshot and release record off-server. Take the shared maintenance lock during routine backups after installing automation. If SQLite reports a lock or the integrity check fails, retry when no maintenance is underway. Set up checks for missed backups, low disk space, certificate expiry, and downtime. An end-to-end monitor needs approved tailnet access.

**Run on your DigitalOcean Droplet** to review routine OS updates and resource usage.

```sh
sudo apt update
apt list --upgradable
df -h /srv/drevan
free -h
sudo journalctl -u drevan --since today -p warning
```

Use `sudo apt upgrade` during a maintenance window and check `/var/run/reboot-required`. After a reboot, repeat the service and phone checks. Update Node through the project pin and a tested release, since a runtime change can require rebuilding native dependencies. Before inviting testers, perform a small, realistic burst of signups and training with disposable accounts and record response times, failures, and disk or memory pressure.

**Verification checklist**

- [ ] Backup cadence, retention, checks, and an alert path are in use, and the off-server restore drill passed.
- [ ] A rehearsal verified failure diagnosis and release recovery. The app recovers after routine SSH reconnects and service or server restarts.
- [ ] Capacity checks are recorded, and you can enroll and remove testers without giving them administrative or deployment access.

Gate 6 is complete when these checks pass. Keep solo staging private until the maintainer chooses to start an invited alpha.

## Future invited alpha

When the maintainer approves invitations after Gate 6, invite testers one at a time through the Tailscale admin console. Add their exact identities to `group:drevan-alpha`, approve their devices, and have them verify private HTTPS and sign in to Drevan. Give testers ordinary tailnet membership with access to TCP 443. To remove access, remove their group entry and revoke membership or devices as appropriate. [Tailscale invitations](https://tailscale.com/docs/features/sharing/how-to/invite-any-user)
