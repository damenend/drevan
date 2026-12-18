# F2.9a Fishing V2 release readiness

**December 17, 2026. Recommendation.** The restored-pair rehearsal passed. [Draft PR #76](https://github.com/damenend/drevan/pull/76) is ready for maintainer review and merge into `epic/fishing-v2` after hosted validation. F2.9b requires a fresh verified pair and maintainer approval of the exact validated merge on `main`.

The maintainer accepted F2.0–F2.7 and F2.8a, F2.8b.1 and F2.8b.2. F2.9 is active. Extended F2.8c playtesting moves to private alpha after deployment. Remaining non-blocking F2.8d findings become focused PRs. The epic can close after successful activation and post-activation verification. Timed comparisons, Cinder Minnow and Illusion Fang payouts, signature gear, rare specimens and hands-on accessibility remain open. [Milestones](../planning/fishing-v2-implementation-roadmap.md#f29-release-candidate-and-deployment) · [Playtesting](../planning/playtesting.md#fishing-v2-post-deployment-playtesting)

## Baseline and candidate

- GitHub reported `main` at `450fe26ab8a415f97c030fe433c446a46539614d` and `epic/fishing-v2` at `165593359d4ab16fc88320e74f9a89e996f5088b`. The epic tip is the merged [PR #75](https://github.com/damenend/drevan/pull/75). Its history contains the Fishing V2 implementation, F2.8a baseline, design and accessibility passes in #71–72, engineering audit in #73 and approved balance work in #74–75.
- The [December 15 deployment job](https://github.com/damenend/drevan/actions/runs/49568520178) verified activation of `450fe26ab8a415f97c030fe433c446a46539614d`. On December 17, read-only SSH confirmed the current release pointer, matching compiled identity at `0.1.0-alpha.2`, active service with a main PID, loopback HTTP 200 and no running deployment unit. The privileged running-build and hold checks require operator sudo. The previous pointer is `ba00013ca66b2ea996fd92495fcbdf3aaf853e1a`.
- The release preparation changes add the version, persistence marker and documentation to the epic tip. Approve the exact production merge separately after its hosted validation.

## Cumulative compatibility

Review the full tree with `git diff --name-status ACTIVE_SHA CANDIDATE_SHA` using the two actual full SHAs. The comparison from the live SHA to the epic tip includes schema and seed changes, runtime configuration, saved-state readers, route and view changes, artwork, browser code, tests and documentation. The release preparation adds `package.json` and [the persistence marker](../../deployment-compatibility.txt). The installed classifier protects these paths and the migrations, catalog and schema under `drizzle/` and `src/db/`, the existing equipment and fishing services, and session type declarations. The cumulative diff leaves the Node and Yarn pins, dependency ranges, lockfile, workflow files and installed deployment tooling unchanged. The runtime removes the development-only Admin option. Existing production paths and proxy settings carry forward. [Eligibility policy](../development/deployment-automation.md#deployment-eligibility)

| Migration | Effect                                                                                                                                                      |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0023      | Adds per-character habitat abundance with Central calendar day and ordinary catch count, plus fishing setup, revision and latest cast receipt.              |
| 0024      | Preserves existing fishing state through a table rebuild that allows partial setup selections. Adds a unique nullable item key for fishing catalog entries. |
| 0025      | Adds encounter and sighting observations, frozen setup and reward data, and a single pending encounter per character.                                       |
| 0026      | Adds counted ordinary catch observations by creature, habitat and setup, with a first-caught timestamp.                                                     |

Apply the four migrations in order before the mandatory `yarn db:seed`. The catalog refresh binds the three legacy fish by exact historic name and category, preserves their numeric IDs and inventory references, and installs keyed tackle, bait, fish and signature gear. Seed also reconciles equipment eligibility. Keep the legacy cast counters and any legacy fishing report already in a session. Fishing V2 uses revisioned game receipts and writes abundance and Journal state as the player fishes. Existing fish inventory provides no evidence for historic catch discoveries. Preserve the shared session store and signing secret. Authentication still uses the same user ID and the candidate ignores the former session fishing report. The migration adds fishing tables and an item column without changing the character or Ruins schema. Verify existing rows and eligibility on the restored copy. [Database development](../development/database.md#fishing-v2-catalog-refresh)

The recurring dependency audit reported 22 high and one moderate advisory entries, all for `tar` 7.5.22 through `node-gyp`. The Linux app has no player-facing archive extraction path. Native dependency installation can extract Node headers, so source them through the pinned toolchain and approved distribution source. The candidate does not expand this install-time exposure. Review the residual risk before approving the build and track the upstream dependency fix separately. [Dependency exposure](../development/workflow.md#dependency-exposure-during-installs)

## Rehearsal and verification

Local checks use Node 26.13.1 and Yarn 4.18.1. Fixtures use disposable SQLite paths. They exercise application routes and compiled startup without using player data.

- `yarn install --immutable` and `yarn build` passed. The clean release preparation build recorded version `0.1.0-alpha.3` and full commit `26a6fce1c05a0c15800ab04c8a31c4688a146c08`. The compiled production startup test passed on that build.
- `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts` passed four tests with loopback access. The fixture models HTTPS forwarding, verifies login and isolated saved state across restarts, and exercises a compatible code switch. The switch fixture does not use the live alpha.2 binaries or validate Fishing V2 rollback.
- `yarn check` passed formatting, lint, types and the Node suite with 229 passes, zero failures and one skip. The Fishing V2 regression cases exercise the migration from 0022, saved character and equipment, legacy fish IDs and quantities, activity continuity, bait use, encounters, discovery XP, duplicate submissions and Central midnight.
- Fresh `yarn db:migrate` and `yarn db:seed` applied 27 migrations and produced 90 catalog rows, with integrity `ok` and no foreign-key violations. Rerunning both preserved rows and IDs. The SQL dump differed only in the SQLite item ID sequence, which advanced from 90 to 180 through catalog upserts.
- `yarn test:a11y` passed 104 Chromium and axe scans and browser interaction checks. These include representative mobile gameplay, browser and native fishing flows, and Journal browsing. Hands-on device and assistive technology verification remains open.

### Disposable rollback fixture

An additional local HTTP drill used a compiled archive of live source SHA `450fe26ab8a415f97c030fe433c446a46539614d` and the clean candidate build at `e9e26d05981528c62a60b413c80300a059ac73f6`. A disposable account signed up on alpha.2, made a legacy cast, and carried its session and Murkfin stack into alpha.3. After migration and catalog refresh, account fields and the legacy fish ID and quantity matched. A V2 cast through the application populated an initially empty Journal.

- **Code-only rollback.** Alpha.2 started against a copy of the post-cast V2 pair. The original session and a fresh sign-in worked. A legacy cast still wrote the daily counter and left the V2 Journal untouched. Alpha.3 reopened that pair and read its prior Journal. The old process can make legacy writes without updating the V2 history, so do not approve a code-only switch for this release.
- **Paired restore.** The matching alpha.2 build reopened a separate copy of the pre-upgrade pair. Integrity and foreign keys passed on both files. The fixture session, character and fish stack persisted, and the old fishing route recorded another cast.

The following rehearsal repeated the upgrade and rollback checks on restored alpha data.

### Restored-pair drill and rollback decision

The maintainer approved using the December 15 off-server pair for rehearsal. The complete Git diff from `ba00013ca66b2ea996fd92495fcbdf3aaf853e1a` to live `450fe26ab8a415f97c030fe433c446a46539614d` is one commit, [PR #54](https://github.com/damenend/drevan/pull/54). All nine changed paths are Markdown under `docs/`. Both `git diff --name-status ba00013 450fe26` and the hosted PR file list agreed. The comparison outside `docs/` was empty. The revisions have identical application and session code, SQLite migrations and schema, catalog definitions and seed, runtime and dependency pins, and deployment configuration. This makes the earlier pair suitable for rehearsal without another live maintenance window. Its saved state still represents the December 15 recovery point.

The [December 15 deployment log](https://github.com/damenend/drevan/actions/runs/49568520178) records backup `20261215T145548Z-IPtvsd` and restic snapshot `ae6629954d7834921d57f842c522bb63b26b64f0d5c55a5303f6f30c01884601`. The installed helper verified the initial off-server restore against the local pair and `release.txt` before activation. The operator independently restored and verified the same pair and staged it privately. Read-only checks confirmed the exact `release.txt` SHA, mode 0700 on the containing directory, mode 0600 on the files, integrity `ok` and no foreign-key violations on either database.

### Restore the December 15 pair

Run this on the Droplet as `operator` in an interactive sudo-enabled session, or use the approved independent recovery client to restore the same exact snapshot. The command uses the installed restic environment and a private directory outside the live application. It validates the release record and both SQLite files before handing the pair to the operator. Keep the path private and share only aggregate check results with the PR. The operator can provide the isolated path to continue the drill over SSH.

```bash
(
  set -euo pipefail
  umask 077
  snapshot=ae6629954d7834921d57f842c522bb63b26b64f0d5c55a5303f6f30c01884601
  expected_sha=ba00013ca66b2ea996fd92495fcbdf3aaf853e1a

  scratch=$(sudo -u drevan-deploy mktemp -d /var/lib/drevan-deploy/private/f29a.XXXXXXXX)
  sudo systemd-run --wait --pipe --collect --uid=drevan-deploy \
    --property=EnvironmentFile=/etc/drevan/offsite.env \
    /usr/bin/restic restore --verify --target "$scratch" "$snapshot"

  pair="$scratch/srv/drevan/backups/20261215T145548Z-IPtvsd"
  test "$(sudo -u drevan-deploy cat "$pair/release.txt")" = "$expected_sha"
  for db in game.sqlite sessions.sqlite; do
    integrity=$(sudo -u drevan-deploy sqlite3 -readonly -bail "$pair/$db" 'PRAGMA integrity_check;')
    foreign_keys=$(sudo -u drevan-deploy sqlite3 -readonly -bail "$pair/$db" 'PRAGMA foreign_key_check;')
    test "$integrity" = ok
    test -z "$foreign_keys"
  done

  drill=$(mktemp -d "$HOME/drevan-f29a.XXXXXXXX")
  sudo install -m 0600 -o "$(id -un)" -g "$(id -gn)" \
    "$pair/game.sqlite" "$pair/sessions.sqlite" "$pair/release.txt" "$drill/"
  printf 'Verified restore in %s\n' "$drill"
)
```

Keep the supplied pair as the untouched baseline. Use SQLite backups for each rehearsal run, release builds in private work directories, and a spare loopback listener. [Recovery guide](../development/deployment-recovery.md#rehearse-with-an-off-server-copy)

### Restored-pair results

On December 17, the Droplet rehearsal used the installed alpha.2 build at `ba00013ca66b2ea996fd92495fcbdf3aaf853e1a` and a clean build of alpha.3 at `3b6a07b5895e5351b8ffcd134b55261af76bed1c`. The candidate installed with `yarn install --immutable` using Node 26.13.1 and Yarn 4.18.1. The compiled identity matched the candidate commit. All database and application checks ran in the private operator environment.

| Check                       | Result                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Snapshot and baseline       | Both SQLite integrity checks returned `ok` and both foreign-key checks returned no violations. The snapshot contained three characters with equipment, 36 inventory stacks including six legacy fish stacks, two historical Ruins summaries, no active expeditions and one unexpired authenticated session.                                                                                                                     |
| Upgrade and repeat seed     | `drizzle-kit migrate` applied 0023–0026 in order. The stored migration hashes and timestamps matched the checked-in migrations. `src/db/seed.ts` refreshed the catalog. A second migration and seed run preserved the stored migration and item rows. Both upgraded databases passed integrity and foreign-key checks.                                                                                                          |
| Save and session continuity | All character and inventory rows matched before and after migration and refresh. This covered equipped item IDs, character progression, legacy fish IDs and quantities, and both Ruins summaries. The migration and seed left the restored session rows unchanged. The same unexpired restored session loaded its existing character under both builds on loopback. A new sign-up and sign-in also passed on the upgraded copy. |
| Representative gameplay     | Opened The Quarters, Nexaris, Emporium, Dominion, Ruins, Sanctum, Driftwater and the Fishing Journal. A rehearsal character bought tackle and bait, selected its setup, switched habitats, cast, spent bait and recorded a catch in the Journal. Fishing data started empty and read-only visits left it empty. Repeating the cast submission left character, inventory and fishing state unchanged.                            |
| Code-only rollback          | Alpha.2 started against a copy of the post-cast V2 pair and accepted the restored session. A legacy cast wrote the old daily counter and left all four V2 tables unchanged. Alpha.3 reopened the pair and loaded the existing Journal. Code-only rollback is unsuitable because legacy activity bypasses V2 accounting.                                                                                                         |
| Paired restore              | On a fresh clone of both untouched files, alpha.2 started, loaded the restored session and character, and completed a normal legacy cast on a rehearsal account. All saved character, inventory and session rows matched before startup. Both SQLite integrity and foreign-key checks passed before and after play.                                                                                                             |

The session test used a cookie signed with an ephemeral drill key for the copied, unexpired session ID. This demonstrated reuse of the restored server-side session under both versions. Verification of an existing browser cookie over live private HTTPS remains an F2.9b operator check. Active Ruins expedition preservation, encounter resolution, bait preservation, discovery versus repeat XP, and Central-time replenishment have regression coverage from the fixture suites above. The restored-pair drill did not independently repeat each of those cases. The snapshot contained no active expedition to check.

The supplied game and session files and `release.txt` retained their original SHA-256 hashes. A read-only follow-up confirmed the same live current and previous pointers, an active alpha.2 service and loopback HTTP 200. The drill used no live database paths.

Paired restore with the matching prior build remains the approved recovery strategy. Restoring both live databases discards progress since the snapshot and may reinstate sessions revoked since that point. Obtain explicit operator authorization for that recovery point before restoration.

## F2.9b operator checklist

1. On the Droplet, confirm `readlink -f /srv/drevan/current /srv/drevan/previous`, `systemctl is-active drevan` and `sudo /usr/local/libexec/drevan-running-build`. Compare the identity with hosted activation evidence and check enrolled private HTTPS with an existing signed-in session.
2. Before the production merge, remove GitHub repository variable `DREVAN_ALPHA_ENABLED`. Under the shared maintenance lock, remove the Droplet flag with `sudo rm -f /etc/drevan/automation-enabled`. Verify both controls are off. Check running `drevan-deploy@*.service` units and verify `/var/lib/drevan-deploy/private/interrupted` is absent with operator privileges. Resolve an in-flight operation or hold via the recovery guide before continuing. [Automation controls](../development/deployment-automation.md#everyday-deployment) · [Hold recovery](../development/deployment-recovery.md#recover-an-automated-update)
3. Confirm hosted `validate` succeeded on the exact merged release SHA and obtain maintainer approval. Compare the complete diff to the freshly confirmed live SHA. Reconcile any new changes with the rehearsal.
4. Acquire `flock --nonblock --conflict-exit-code 75 /var/lib/drevan-deploy/deploy.lock /bin/bash` before creating a server worktree or changing service state or data. Keep one operator in the lock shell. Build the approved SHA alongside the serving release with the pinned Node and immutable Yarn install. Verify version and full SHA in the generated identity. [Build procedure](../development/deployment-updates.md#2-build-the-candidate-alongside-the-live-release)
5. Stop Drevan and verify that writes have stopped. Create fresh paired SQLite backups with their prior-release record. Verify integrity, retain private copies off-server and verify the off-server restore before any migration. [Backup commands](../development/deployment-updates.md#3-stop-writes-and-make-a-consistent-backup)
6. In the prepared worktree, use the documented `sudo -u drevan` commands with the shared game path to run `yarn db:migrate` and then `yarn db:seed`. Verify integrity and foreign keys. Keep the existing session path and secret. If a step fails, keep writes stopped and assess recovery before switching links. [Migration and activation](../development/deployment-updates.md#4-apply-required-migrations-and-activate-the-candidate)
7. Verify the current pointer still identifies the backed-up release. Record it as previous, switch current using the documented command, then start Drevan. Confirm service status, loopback HTTP, running version and full SHA, enrolled private HTTPS, signed-in and new sign-in flows, saved character and inventory, and representative fishing, encounter and Journal play.
8. Record the activation, full SHA, hosted validation, paired backup and off-server verification, gameplay results, rollback point and limitations. Confirm the active tree establishes the new persistence baseline. Release the lock. Resume compatible automation only after successful verification and explicit maintainer authorization.
