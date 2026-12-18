# Fishing V2 controlled private alpha deployment

The maintainer approved the exact `0.1.0-alpha.3` commit `e5785fe7339a19b7b575f40bbe854f2774dfc294` for controlled deployment on December 17, 2026 (Central time). The merge tree matched the Fishing V2 integration head. Only the readiness audit differed from the restored-data rehearsal build. Hosted validation and the build identity check passed on the approved `main` commit. [Integration PR #77](https://github.com/damenend/drevan/pull/77) · [Hosted CI](https://github.com/damenend/drevan/actions/runs/50222018948) · [Rehearsal](2026-12-17-f2-9a-release-readiness.md#restored-pair-results)

## Backup and migration

- The pre-update build was `0.1.0-alpha.2` at `450fe26ab8a415f97c030fe433c446a46539614d`. The repository variable and the Droplet enablement flag were absent, the maintenance hold was absent, and the shared deployment lock serialized the update.
- With Drevan stopped, the operator created fresh backup `20261218T041720Z-rp8HLn0D`, including both SQLite files and the matching prior release record. Both databases passed integrity and foreign-key checks.
- Off-server snapshot `c4e98359cb040a88038cec919d265d8a840452f2c00c21754c5b432d52ed1217` restored with restic verification. The two restored database files and release record matched the originals byte for byte before migration.
- Migrations 0023–0026 applied in order, with hashes and timestamps verified against the release. Catalog refresh completed. Integrity and foreign-key checks passed again. The migration checkpoint verified that character rows, inventory, legacy fish IDs and the session file were preserved.

## Activation and verification

The operator activated the approved full SHA in the shared lock shell at 22:20 Central on December 17, 2026 (04:20 UTC on December 18). The service reached loopback HTTP 200 after two transient startup connection refusals. The running version and SHA matched the approved build, under systemd invocation `d44eb6b8b5cf48c49f4c1e9ee3a444da`. A read-only operator check independently confirmed the current and previous pointers, active service, invocation and HTTP 200. The previous pointer identifies the backed-up alpha.2 release.

The maintainer reported that everything worked as intended after the private HTTPS smoke checklist. That checklist covered the existing browser session, saved character and inventory, a fresh sign-in, and a Fishing V2 catch and Journal entry. The maintainer provided an overall result. Extended gameplay and manual accessibility verification continue in the [post-deployment playtest plan](../planning/playtesting.md#fishing-v2-post-deployment-playtesting).

The verified alpha.3 tree is the active compatibility baseline. Both automation controls remain paused pending explicit maintainer authorization.

## Recovery

Use the verified fresh pair with the matching alpha.2 build if the operator authorizes recovery. The rehearsal established that alpha.2 fishing writes bypass the V2 Journal. Paired restoration discards writes since the snapshot. Keep the session signing secret and the backup files private. [Recovery procedure](../development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data)
