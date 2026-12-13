# Gate 4 manual deployment and rollback

**Complete on December 13, 2026.** The maintainer rehearsed a manual update and a compatible code rollback on the private alpha Droplet.

| Pointer  | Before the rehearsal                                         | After the rehearsal                                          |
| -------- | ------------------------------------------------------------ | ------------------------------------------------------------ |
| Active   | `5d045f62d41d8f095890c1c7bc5306bcb680cd7e` (`0.1.0-alpha.2`) | `d12c114bf0b5ee57ee95c3b4f85974b156d21f1c` (`0.1.0-alpha.2`) |
| Previous | `bc21919ebacac92683c8fbd9bd777ab6a0bf99ea` (`0.1.0-alpha.1`) | `5d045f62d41d8f095890c1c7bc5306bcb680cd7e` (`0.1.0-alpha.2`) |

## Preflight and backup

- Drevan and Tailscale were active. The running build identity independently matched the approved original SHA and the initial HTTP probe returned 200. The server automation flag was off, no persistent maintenance hold was present, and the operator acquired the shared maintenance lock.
- The Droplet had about 1.5 GiB available RAM, 4 GiB free swap, 39 GiB free disk space, and 6,275,294 free inodes. The operator fetched the merged candidate from `origin/main`. Immutable dependency installation and the compiled build passed with reduced concurrency. The build identity matched the merged SHA. The native SQLite dependency opened an in-memory database and reported SQLite 3.54.1. Argon2 hashing and verification passed.
- Off-server restic connectivity, upload, and restore with verification passed. Both SQLite integrity checks returned `ok`. The restored `game.sqlite`, `sessions.sqlite`, and `release.txt` matched their local originals byte for byte.

Backup directory `/srv/drevan/backups/20261213T211749Z-mOwe4UmM`. Restic snapshot `64cec725290e3aa641b55ec4ab902b0f7ff3c3181e0779026e265e07c0eb479f`.

## Activation and rollback

1. Activated `d12c114` and verified the active service, HTTP 200, the release pointers, and the running build identity.
2. Switched back to `5d045f6` and verified the active service, HTTP 200, and the running build identity.
3. Reactivated `d12c114` and verified the active service, HTTP 200, the running build identity, and the final release pointers. The final systemd invocation ID was `c75afd3835734788a9af15a0d066c215`.

The configured health retries handled initial connection refusals immediately after service startup. The existing browser session and character data survived, and the maintenance lock was released. The release switches reused the same live database and session files. No migrations, catalog refreshes, destructive transitions, or database restores were needed. [Manual update procedure](../development/deployment-updates.md)

## Hosted CI and the disabled server safeguard

PR #47 and the merged `d12c114` commit passed hosted `validate`. The post-merge run enrolled in Tailscale and reached the server through SSH. The request failed with `Alpha automation is disabled on the Droplet.` The Gate 4 activation was manual. First automated activation is tracked under Gate 5. [PR checks](https://github.com/damenend/drevan/pull/47/checks) · [Merged CI run](https://github.com/damenend/drevan/actions/runs/49163813397) · [Gate 5 checklist](../planning/deployment-automation.md#gate-5-requirements-and-evidence)
