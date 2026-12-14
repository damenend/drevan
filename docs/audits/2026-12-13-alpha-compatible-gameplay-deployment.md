# Supervised compatible gameplay deployment

On December 13, 2026 (Central time), the expanded coordinator successfully deployed an eligible application-code change. The maintainer verified the live release, closed the supervised window, and approved routine compatible deployment. Both controls were paused at closeout. The maintainer will restore them after closeout.

## Reviewed release and hosted validation

| Evidence                              | Result                                                                                                            |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Reviewed pull request                 | [PR #51](https://github.com/damenend/drevan/pull/51)                                                              |
| Previous active baseline              | `d074dc6a66b96ab9289aeea5a68117ad054f0ae6`                                                                        |
| Validated and deployed merge          | `2a02657ebfe34bd513807cdd93599c4777da568e`                                                                        |
| Application version                   | `0.1.0-alpha.2`                                                                                                   |
| PR validation                         | [CI #109](https://github.com/damenend/drevan/actions/runs/49199480105) passed `validate` and `dependency-review`. |
| Merged-main validation and deployment | [CI #110](https://github.com/damenend/drevan/actions/runs/49200011609) passed `validate` and `deploy-alpha`.      |

The complete diff against the [controlled baseline](2026-12-13-alpha-compatible-deployment-baseline.md) contained three Markdown files and one eligible React file, [QuartersPage.tsx](../../src/views/pages/game/QuartersPage.tsx). The only application change was the introduction beneath the welcome message.

> Check your HP, equip gear, and use supplies before heading out.

Persistence contracts, dependencies, migrations, catalog entries, session formats, protected paths, and the persistence compatibility marker were unchanged.

## Automatic activation

The hosted workflow validated the exact merge and authenticated through the restricted Tailscale CI identity and pinned SSH. The installed coordinator passed the baseline and eligibility checks, built the candidate in the isolated build service, stopped the application, and took a paired SQLite backup. It uploaded the snapshot, restored it with verification, activated the candidate, and verified HTTP 200 and the exact running build identity. The workflow completed Tailscale cleanup.

Verified activation completed at `2026-12-14T02:43:12.283Z` (December 13 at 8:43:12 p.m. Central). The remote SSH step took about 52 seconds, with about 10 seconds between candidate preparation and verified activation. The restricted SSH account logged a nonblocking warning about its intentionally unavailable home directory. The workflow completed without manual build, backup, migration, or release-switching commands. [Production workflow](https://github.com/damenend/drevan/actions/runs/49200011609)

- Backup directory `/srv/drevan/backups/20261214T024302Z-8JiX9v`.
- Off-server restic snapshot `6605ab43677db8f4d2f86eae0573c2d2f7d69d06c6beb3171d183b61fa6feb73`.
- Backup release record `d074dc6a66b96ab9289aeea5a68117ad054f0ae6`.

The coordinator's existing SQLite integrity checks passed for the paired snapshots. It restored the exact off-server snapshot and verified that the two database files and the release record matched their local originals byte for byte.

## Independent verification and disposition

The maintainer independently confirmed the service was active, the running build and current pointer identified `2a02657ebfe34bd513807cdd93599c4777da568e`, and the previous pointer identified `d074dc6a66b96ab9289aeea5a68117ad054f0ae6`. The running systemd invocation was `c1763b90fd0e4b1399a0f06667c06b70`. The backup release and snapshot records matched the deployment logs. There was no persistent maintenance hold, and the shared lock was available.

The new Quarters introduction appeared in the existing authenticated browser session. The maintainer confirmed session and character continuity, reported automation paused, and verified removal of the server flag in terminal output. The GitHub enable variable was absent during closeout verification.

The maintainer approved routine eligible deployments on December 13, 2026. The [automation plan](../planning/deployment-automation.md#routine-gameplay-deployment-compatibility) records that approval, the accepted reliability and verification gaps, and the distinction between approval and operational enablement.
