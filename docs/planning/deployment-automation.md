# Alpha deployment automation plan

Gate 5 covers automated deployment of the exact compatible `main` commit after successful CI. The repository implementation uses a disabled-by-default GitHub job and a separately installed Droplet helper. [Architecture decision](../development/decisions/0005-alpha-deployment-automation.md) · [Setup and everyday deployment](../development/deployment-automation.md)

## Prerequisites and verification status

The V2.8 private rollout confirms a successful manual update, verified paired off-server backups, catalog and migration checks, and persistent game and session state after restart and reboot. The V2 rehearsal confirmed restore-based rollback in isolation. Code-only rollback across that persistence change failed. The repository does not record the separate Gate 4 compatible switch and switch-back on the Droplet. Find that evidence or complete the manual exercise before enablement. [V2.8 rollout record](../audits/2026-12-08-v28-upgrade-rollback-rehearsal.md#private-droplet-rollout) · [Gate 4 procedure](../development/deployment-updates.md)

## Gate 5 completion

- [ ] Confirm protected-branch and environment rules, pinned SSH, and the workload identity's repository, workflow, event and network policy.
- [ ] Verify the server helper, the shared maintenance lock, sufficient build capacity and a private off-server backup read-back and restore.
- [ ] Rehearse a first eligible update and verify the CI SHA, prior and active releases, backup and application health on the Droplet, and save and session continuity on an enrolled device.
- [ ] Rehearse failed validation and a failed deploy with compatible rollback in the appropriate environments. Record the results and maintainer approval before leaving routine automation enabled.

[Gates and status](roadmap.md#alpha-deployment-gates) · [First automated deployment and recovery exercises](../development/deployment-automation.md#6-verify-restrictions-and-rehearse-the-first-automated-update)
