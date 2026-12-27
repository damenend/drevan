# Release Drevan

Drevan uses version numbers for the player-facing changes, save and session compatibility, and operator setup a release delivers. Check the actual migrations and release notes before deploying a build or rolling it back.

## Choose a version

Check the manifest for the current build version and the changelog for its rollout notes. Version publication is a separate maintainer decision. The old `game@1.0.0` value came from the initial project scaffold.

- Finish the `0.1.0` target through successive prereleases such as `0.1.0-alpha.2`. Reserve `0.1.0` for the completed target.
- In later `0.x` releases, increase the patch for compatible fixes and the minor version for meaningful features or deliberately incompatible changes. Describe any changes to saves, sessions, and configuration in the changelog. Choose `1.0.0` when the game is ready for its stable release.
- Update the version in [package.json](../../package.json) when preparing a release. Move the relevant entries from **Unreleased** into the version's section in the [changelog](../../CHANGELOG.md). Call out any migration, downtime, new setup step, or rollback constraint. Use Conventional Commits to make changes easier to group.

## Identify the build

`yarn build` writes the manifest version and full Git commit to `dist/build-identity.json` after compilation. The startup log prints both values. A dirty checkout or source export prints the version with `commit unavailable`. Source-mode development logs `Drevan (source mode)`. Keep the metadata with the compiled output and use a clean checkout for deployment.

A package version describes what players and operators receive. An annotated tag such as `v0.1.0-alpha.1` names one exact commit. A GitHub Release publishes notes attached to that tag. Deployment installs the approved commit on the server. An approved development build may use its full SHA alone. The V2 design name identifies a design effort and carries no application version or release-date commitment.

## Prepare and publish an approved release

1. Prepare the manifest and changelog. From a clean candidate checkout, use the pinned Node and Yarn versions and follow the [release checks](testing.md#before-a-release).
2. Follow the [branch and pull request workflow](workflow.md#branches-pull-requests-and-ci) and wait for CI before merging. After merge, verify the successful **CI** run on the exact `main` commit you plan to release.
3. Once the maintainer approves the version, SHA, and publication, confirm the manifest at that SHA matches the intended tag. Create and push the annotated tag. Use a fresh tag for each published version.

   ```sh
   release_sha='<approved full commit SHA>'
   release_tag=v0.1.0-alpha.2
   git fetch origin &&
     test "$(git rev-parse --verify "$release_sha^{commit}")" = "$release_sha" &&
     git merge-base --is-ancestor "$release_sha" origin/main &&
     test "$(git show "$release_sha:package.json" | node -pe 'JSON.parse(require("node:fs").readFileSync(0)).version')" = "${release_tag#v}" &&
     git tag -a "$release_tag" "$release_sha" -m "Drevan ${release_tag#v}" &&
     git push origin "refs/tags/$release_tag"
   ```

   Stop before tagging if the ancestry check fails or the manifest version differs. Leave an existing published tag in place.

4. On GitHub, draft the release from the existing tag, attach the changelog notes, and mark an alpha as a prerelease. [GitHub release instructions](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)
5. Before starting a manual update, follow [everyday deployment](deployment-automation.md#everyday-deployment). Check **deploy-alpha** for the exact release SHA on `main` and confirm the running build's full SHA and version. Publishing a version grants no authority to deploy or recover a release.

   - **Already active and verified.** Record the tag, version, SHA, CI run, paired backup ID, startup identity and smoke-test results. Avoid a second deployment.
   - **Pending, interrupted or uncertain.** If the job is unfinished or its result disagrees with the running build, stop. Reconcile the job, active release and operation state using [troubleshooting and recovery](deployment-recovery.md) before retrying. Obtain separate approval for recovery.
   - **Protected change.** For migrations and other protected updates, obtain deployment approval and follow the [controlled update procedure](deployment-updates.md). Verify the stopped game and session backup, compatibility and rollback plan before activation. Record the same evidence after verification.

   For a new installation, use the [first deployment guide](deployment.md#performing-your-first-deployment) with separate authorization.

## Ruins V2 private alpha release

The maintainer activated [`0.1.0-alpha.4`](../../CHANGELOG.md#010-alpha4) on December 26, 2026. The [deployment record](../audits/2026-12-26-alpha-4-private-playtest.md) identifies the exact builds, checks and recovery requirements. Both automation controls were paused at verification. Continue [private playtesting](../planning/playtesting.md#ruins-v2-private-alpha-follow-up).

The checklist below records the gates for this transition from Fishing V2. The [R2.9c rehearsal](../audits/r29c-release-readiness.md) used two builds labeled `0.1.0-alpha.3`. Use full commit IDs to distinguish them from the live builds.

### Before merging into main

- Record the running SHA, the current `main` SHA and the proposed integration tree. The dependency fix in [PR #110](https://github.com/damenend/drevan/pull/110) reached the epic through [a backport](https://github.com/damenend/drevan/pull/111). Verify ancestry separately from file equality. Bring the integration branch up to date with `main` and [compare the full candidate](deployment-automation.md#assess-two-commits-on-your-mac) against the running release. Review workflow and installed helper changes separately.
- Require [both PR checks on the current comparison](workflow.md#branches-pull-requests-and-ci) and explicit maintainer merge approval. Before merging, [pause both automation controls](deployment-automation.md#everyday-deployment), verify the GitHub variable and Droplet flag are absent and reconcile any in-flight deployment. Keep automation paused through verification of the new baseline.

### Before activating the merged build

- Verify push CI, the [clean release checks](testing.md#before-a-release) and the compiled build identity on the exact merged SHA. Rehearse with an authorized [off-server copy](deployment-recovery.md#check-a-candidate-against-restored-data) and the matching prior build. Compare character counts, equipment, active expeditions, historical reports, commerce and fishing state, sessions and the rollback outcome.
- Obtain separate activation approval. Follow the [controlled update procedure](deployment-updates.md) under the maintenance lock. Stop writers, verify a fresh paired backup and its off-server read-back, then run migrations 0027–0031 and the [catalog refresh](database.md#ruins-named-equipment-refresh) for an upgrade from the Fishing V2 baseline. Preserve the session store and signing secret. Require integrity and foreign key checks, matching account counts and zero [unsupported expeditions](deployment-recovery.md#check-saved-expeditions). Verify the running build, private HTTPS, sign-in and saved progress before reopening.
- The previous build requires columns removed by migration 0027. A code-only rollback failed in rehearsal. Preserve incident files and obtain approval for the [matching game backup and build](deployment-recovery.md#decide-whether-to-switch-code-or-restore-data). A restore loses all writes after capture. Use fresh sign-in by default. Restoring sessions requires separate approval because it can restore revoked access. Resume routine automation only after verification and authorization.

## Fishing V2 private alpha release

The maintainer activated `0.1.0-alpha.3` through a controlled update on December 17, 2026. The [F2.9b deployment record](../audits/2026-12-17-f2-9b-alpha-deployment.md) identifies the deployed SHA, paired rollback point and post-activation checks. See the [F2.9a rehearsal](../audits/2026-12-17-f2-9a-release-readiness.md) for the migration and catalog requirements. Automation was paused at that closeout. See [routine deployment status](deployment-automation.md#everyday-deployment) for the later maintainer report and verification steps.

## Verify the release in CI

Continuous integration (CI) runs repository checks in a clean GitHub-hosted environment. The [CI workflow](../../.github/workflows/ci.yml) checks pull requests and pushes to `main`. It verifies that the generated build identity matches the commit, starts the compiled app against disposable SQLite files, and runs the accessibility suite in Chromium.

1. On GitHub, open **Actions**, select **CI**, and open the run for the approved SHA on `main`.
2. Open the **validate** job. Expect a successful job and the intended version and full commit in **Verify build identity**.
3. If a step fails, open its log and start with the first reported error. Use the [testing guide](testing.md) to reproduce it locally. Resume release preparation with a successful run on the fixed SHA.

A green **validate** job establishes that the build passed checks. Only **deploy-alpha** can activate an eligible update through this workflow. Check its outcome, reported SHA and backup ID against the running release as described in [everyday deployment](deployment-automation.md#everyday-deployment). A skipped job grants no deployment authority. Follow step 5 before any manual update.
