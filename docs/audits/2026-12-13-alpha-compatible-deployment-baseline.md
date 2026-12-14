# Controlled baseline for compatible gameplay deployments

On December 13, 2026 (Central time), the maintainer installed the expanded coordinator and deployed the reviewed baseline through the controlled update procedure. The [subsequent supervised application-code deployment](2026-12-13-alpha-compatible-gameplay-deployment.md) verified this baseline. [Rollout procedure](../development/deployment-automation.md#roll-out-the-expanded-helper) · [Automation plan](../planning/deployment-automation.md#routine-gameplay-deployment-compatibility)

## Validated release

[PR #50](https://github.com/damenend/drevan/pull/50) merged at `d074dc6a66b96ab9289aeea5a68117ad054f0ae6`. Hosted CI #108 passed validation and skipped automatic deployment. The complete diff from the prior live release, `9c3f20a91af4cc21cc2e7a359812467430bc9ad8`, contained 13 files across documentation, the coordinator, and tests. Application persistence, dependencies, schema, and catalog were untouched. [Hosted CI #108](https://github.com/damenend/drevan/actions/runs/49177800377)

## Coordinator installation

The maintainer held the shared maintenance lock with automation disabled and no persistent hold. The transferred coordinator passed checksum and Node syntax verification.

| File                                                                              | Verified SHA-256                                                   |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Installed `/usr/local/libexec/drevan-deploy.mjs`                                  | `9230cb7a0f7802e90bee4b10609abff225b9c8884abbe562ebc0a8b0d3d89220` |
| Original backup `/var/lib/drevan-deploy/helper-backup.0NhopvnX/drevan-deploy.mjs` | `e8fc92afbce99fbe0c5e17d7fdbf7ffacb335813dc58207e84990feb2c61ac56` |

The installed file's owner, group, and mode were `root root 644`. Both reported digests match the coordinator bytes in their respective Git revisions.

## Build and verified backup

The Droplet had approximately 1.6 GiB available RAM, 4 GiB free swap, 36 GiB free disk, and 6,243,533 free inodes. Immutable dependency installation and the compiled build succeeded. The build identity matched the approved SHA and the candidate worktree remained clean. Yarn reported disabled dependency installation scripts. The native SQLite dependency successfully reported SQLite 3.54.1, and Argon2 hashing and verification passed.

- Local backup directory `/srv/drevan/backups/20261214T022814Z-ctSF2ww6`.
- Off-server restic snapshot `a48a3742fe61b05cb3f1c1de9dfd35b21c65e8dbc95fe5f6d09d0d13bbe8c980`.

Both SQLite integrity checks passed. The restored game database, session database, and release record matched the local originals byte for byte. The update used the existing schema, catalog, and saved data without migrations, catalog refreshes, or data conversions.

## Activation

| Check                      | Result                                     |
| -------------------------- | ------------------------------------------ |
| Active release             | `d074dc6a66b96ab9289aeea5a68117ad054f0ae6` |
| Previous release           | `9c3f20a91af4cc21cc2e7a359812467430bc9ad8` |
| Application version        | `0.1.0-alpha.2`                            |
| Running systemd invocation | `1f0f52133eb9467b8c885f047badaac4`         |

The maintainer verified that the service was active, HTTP returned 200 after two transient startup connection refusals, and the running build identity matched the active SHA. The installed coordinator matched the active release. The server automation flag was absent, there was no persistent maintenance hold, and the maintainer independently verified the shared lock was available after release.
