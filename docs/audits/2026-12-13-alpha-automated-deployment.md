# Gate 5 first automated alpha deployment

Gate 5 completed on December 13, 2026, after a supervised production deployment of PR #48 at version `0.1.0-alpha.2`. The maintainer verified the live release and browser continuity, accepted the remaining evidence gaps, and paused both automation controls. The maintainer later approved routine compatible automation after the [supervised application-code deployment](2026-12-13-alpha-compatible-gameplay-deployment.md). [Gate 5 checklist](../planning/deployment-automation.md) · [PR #48](https://github.com/damenend/drevan/pull/48)

## Production administrative review

- **GitHub branch rules.** An active ruleset targets `main` and requires pull requests, up-to-date branches, and successful `validate` and `dependency-review` checks. It restricts force pushes and deletion. Its bypass list is empty. The maintainer accepted zero required independent reviewer approvals for the solo-maintainer workflow.
- **GitHub environment.** The `alpha` environment allows only the `main` branch, with no deployment tag rules. The dedicated `ALPHA_SSH_PRIVATE_KEY` is scoped to that environment. The environment variables were present and verified. The pinned ED25519 host key matched the public key read directly through the trusted operator SSH session. The maintainer accepted no required environment reviewer for this supervised exercise.
- **Tailscale workload identity.** The OpenID Connect issuer is `https://token.actions.githubusercontent.com` and the exact immutable subject is `repo:damenend@190546597/drevan@1465649162:environment:alpha`. Claims require `event_name=push`, `ref=refs/heads/main`, and `workflow_ref=damenend/drevan/.github/workflows/ci.yml@refs/heads/main`. The federation client ID and audience matched GitHub's environment variables. The identity had Auth Keys write scope for `tag:drevan-ci` only and no unrelated administrative permissions.
- **Tailnet policy.** The maintainer owns both Drevan tags. The reviewed policy grants the player group TCP 443 to the alpha Droplet and the CI tag TCP 22 to the alpha Droplet, with no wildcard or overlapping grants. The supervised run verified successful CI enrollment and pinned native SSH. Independent negative network connectivity tests were not run.

## Preflight and initial refusal

| Release pointer | Before the exercise                        | After activation                           |
| --------------- | ------------------------------------------ | ------------------------------------------ |
| Active          | `d12c114bf0b5ee57ee95c3b4f85974b156d21f1c` | `9c3f20a91af4cc21cc2e7a359812467430bc9ad8` |
| Previous        | `5d045f62d41d8f095890c1c7bc5306bcb680cd7e` | `d12c114bf0b5ee57ee95c3b4f85974b156d21f1c` |

The starting previous release is identified by the [Gate 4 record](2026-12-13-alpha-manual-update.md) and its full Git commit ID. The maintainer verified active Drevan and Tailscale services, loopback HTTP 200, and a running identity matching the starting active SHA. The Droplet had approximately 1.6 GiB available RAM, 4 GiB free swap, 38 GiB free disk, and 6,264,944 free inodes. Automation was initially disabled, the maintenance lock was available, and there was no persistent hold. The installed scripts, systemd units, and sudoers configuration matched the reviewed repository files.

Validation, Tailscale enrollment, and pinned SSH passed on the first attempt against merged SHA `9c3f20a91af4cc21cc2e7a359812467430bc9ad8`. The coordinator returned `Alpha automation is disabled on the Droplet.` The root-owned enable flag existed, but the root-owned `0700` parent directory `/etc/drevan` prevented the unprivileged `drevan-deploy` account from traversing the path to check it. The active app stayed healthy on `d12c114`, with no activation or database transition. [CI attempt 1](https://github.com/damenend/drevan/actions/runs/49173488829/attempts/1)

The maintainer installed Ubuntu's `acl` package and, under the shared maintenance lock, ran `sudo setfacl -m u:drevan-deploy:--x /etc/drevan`. The verified directory ACL was

```text
user::rwx
user:drevan-deploy:--x
group::---
mask::--x
other::---
```

The deployment user could then discover the flag by its known path. Permission checks confirmed it could neither list nor modify the directory nor read `/etc/drevan/offsite.env`. The directory and protected files retained their ownership. [Installation and permission checks](../development/deployment-automation.md#4-on-the-droplet-install-the-reviewed-helper)

## Successful retry and live verification

After the ACL correction, the maintainer reenabled both controls and retried CI against the same merged SHA. Validation, tailnet enrollment, and pinned SSH succeeded. The helper completed candidate preparation and build, created the paired SQLite backup, uploaded it and restored the off-server snapshot with verification, activated the candidate, and verified HTTP 200 and the exact running identity. The shared maintenance lock was released. Activation was recorded at approximately 22:45:06 UTC on December 13, 2026. [CI attempt 2](https://github.com/damenend/drevan/actions/runs/49173488829/attempts/2)

- Backup directory `/srv/drevan/backups/20261213T224455Z-3K0clG`.
- Off-server restic snapshot `44473ab3a70c3ba68c04b30e62aa8aeba3d6cdad78a5b1f071607e81e5a21c48`.
- Final running systemd invocation `41d63a73279243eba7e45678011197a3`.

After CI completed, the maintainer independently checked that Drevan was active, HTTP returned 200, both pointers were correct, and the running identity matched `9c3f20a`. The shared lock was available and there was no persistent hold. The existing browser session, character progress, equipment, and inventory survived. The signed-out homepage showed the brighter illustration border.

The maintainer removed the GitHub repository variable `DREVAN_ALPHA_ENABLED` and removed `/etc/drevan/automation-enabled` under the shared lock. The server verification returned `Automation paused: OK`. Both controls were disabled at the end of this exercise.

## Accepted limitations

- Cold-cache dependency fetch completion is still inconsistent, and the disposable VM saw intermittent compiler thread exhaustion under `TasksMax=64`. The successful production build adds evidence for current Droplet viability. General build reliability remains unestablished. [Installed-helper rehearsal](2026-12-13-alpha-installed-helper.md#reliability-gaps-and-cleanup)
- An independent failed-validation case on an otherwise deployment-eligible `main` push remains untested.
- The access review verified policy and positive connectivity. Independent negative network connectivity remains untested.
- The allowlist at the time of this deployment excluded ordinary application-code and gameplay changes. The expanded policy was later verified in the [supervised application-code deployment](2026-12-13-alpha-compatible-gameplay-deployment.md).
