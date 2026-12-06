# Alpha deployment automation plan

GitHub Actions currently runs [CI checks](../development/releases.md#verify-the-release-in-ci), and the operator [deploys by hand](../development/deployment-updates.md). Deployment automation is deferred. This plan covers Gate 5. Begin implementation after Gate 4 passes and the maintainer approves the work. The deployment workflow, server helper, and credentials are pending.

## Proposed flow

After CI validates a commit on `main`, the proposed deployment job connects through Tailscale and asks the Droplet to prepare and activate that exact SHA. The Droplet verifies the running version and local HTTP health. It builds locally so native dependencies match the server's Node version, operating system, and architecture.

A GitHub environment is a named deployment target, here `alpha`. It can protect deployment settings and secrets such as the SSH private key.

## Setup plan

1. **On GitHub**, open the repository settings. Protect `main` and set up an `alpha` environment under **Settings → Environments**. Restrict deployments to `main` where supported. Store the dedicated deployment SSH private key as an environment secret once it exists; never paste it into a workflow file. The public key belongs on the Droplet. See [GitHub environment controls](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) for availability and [deployment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments).
2. **In Tailscale**, configure a separate CI identity (`tag:drevan-ci`) that can reach only SSH (TCP 22) on the Droplet. Use short-lived GitHub workload identity rather than a reusable Tailscale key. The player group keeps access only to HTTPS (TCP 443). [Tailscale GitHub Action](https://tailscale.com/docs/integrations/github/github-action)
3. **On the Droplet**, implement a restricted deployment login and helper command. The runner must be able to ask for a specific release, not open an unrestricted shell or run arbitrary commands.
4. **In the repository**, add the deployment workflow after the manual gates and maintainer approval. Base deployment on the successful CI result for the exact `main` commit. The deployment workflow uses the `alpha` environment and calls the server helper through SSH.
5. **On GitHub and the Droplet**, verify the connection and restrictions before running a deployment. Then follow [the first automated deployment exercise](#verify-the-first-automated-deployment).

## Implementation requirements

Use these details when writing or reviewing the workflow and server helper. They are requirements for the future implementation, not extra manual setup steps.

- **GitHub:** use a single deploy concurrency group with `cancel-in-progress` disabled; pin third-party actions to full commit SHAs; give jobs minimal token permissions. PRs and failed CI jobs cannot obtain deployment credentials. [Actions security](https://docs.github.com/en/actions/reference/security/secure-use)
- **Tailscale:** restrict tag ownership, workload identity federation's repository/environment or branch subject, and Auth Keys write scope to the CI tag. Give only the deploy job `id-token: write`. Verify the ephemeral runner cannot reach HTTPS and players cannot reach deployment SSH. Keep public SSH restricted to the operator.
- **Server access:** use native OpenSSH with a dedicated key and forced command; disable forwarding, interactive shell and PTY. Pin the verified Droplet host key. Keep the launcher root-owned outside the checkout. Give it only reviewed service operations, not generic sudo. For a private repo, use a separate read-only fetch credential.
- **Release safety:** accept exactly one full SHA as data, never shell text. Fetch and require it to match the protected branch tip; report a superseded candidate rather than deploying a newer unvalidated commit. Use a server-side lock shared with manual maintenance. Build before stopping the service, then back up, verify, switch, restart and check the active SHA and health with bounded retries. Initially refuse migration or seed changes; extend this only with reviewed migration and recovery rules. Hold for operator diagnosis after partial migrations or unknown schema state.
- **Workflow output:** CI checks out the triggering SHA, installs locked dependencies, validates and builds; the deploy job passes that same SHA. Log timestamps, previous/active SHA, backup identifier and health status, never keys, cookies or database contents. Any failure exits nonzero, including a failed health check followed by successful rollback. Keep an enrolled-device browser smoke test.

**Verification checklist**

- [ ] The workflow stages, exact SHA handoff, branch restrictions, and deploy secret scope have been reviewed.
- [ ] The runner can reach only the intended server SSH port via its tag. A player device allowed over the tailnet cannot open deployment SSH.
- [ ] The server accepts only the restricted deploy operation and serializes it with manual updates. Host key verification stays enabled.

## Verify the first automated deployment

1. **On your Mac**, prepare and validate a second visible copy-only change as in the [manual exercise](../development/deployment-updates.md). Record the SHA after it lands on `main` and compare the signed-in player's XP, equipment, gold, and inventory against your baseline.
2. **On GitHub**, open the workflow run for that SHA. Confirm CI succeeded before deployment. Inspect the logged backup identifier, previous and active SHAs, restart and local health result. A green CI job alone says nothing about which release is live. [View workflow run history](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history)
3. **Run on your DigitalOcean Droplet** to cross-check what Actions reported.

   ```sh
   git -C /srv/drevan/current rev-parse HEAD
   readlink -f /srv/drevan/previous
   sudo systemctl is-active drevan
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
   ```

   Expect the merged SHA, the previous release path, `active`, and HTTP 200. **On your Mac or phone**, open Serve and confirm the new copy, existing session, and persistent game state.

4. **On GitHub**, open a test pull request with a harmless failing check on a separate branch and verify the deploy job never runs. Revert that test change or close the branch without merging it. In a disposable environment, also rehearse a bad candidate or failed health probe and verify the workflow reports failure and leaves the operator a clear recovery path. Use the logs, live SHA, and [troubleshooting guide](../development/deployment-recovery.md) if the candidate fails.

**Verification checklist**

- [ ] A validated push deploys the same SHA automatically and the expected game page works from an enrolled device.
- [ ] The server recorded the backup, the prior release, and the health check. Player data is still present.
- [ ] Unvalidated code cannot deploy, and a failed release reports failure.
