# Engineering Foundations

**The maintainer accepted ENG.6.** The [ENG.6d decision](#eng6d-clearance) sets the condition for lifting the Ruins V2 feature pause. Keep work on `epic/ruins-v2` and check the integration evidence before planning a feature.

The [milestone record](#how-to-close-a-milestone) separates the original integrations from the decisions made at ENG.6d. See the [integrated review](#integrated-review-and-acceptance) for the regression boundary and guide verification.

ENG.5 merged in [PR #106](https://github.com/damenend/drevan/pull/106) at [`9c7c6522dd1d56122f74b7c84e1a6f47bd94ba94`](https://github.com/damenend/drevan/commit/9c7c6522dd1d56122f74b7c84e1a6f47bd94ba94). [CI run #195](https://github.com/damenend/drevan/actions/runs/51481420594) passed on PR head `6f7e2f54a746ce69ae06820b42edbd85471f08ae`.

ENG.4 merged in [PR #105](https://github.com/damenend/drevan/pull/105) at [`2a1167063f29f519c1425dcc5462d8eeebd39120`](https://github.com/damenend/drevan/commit/2a1167063f29f519c1425dcc5462d8eeebd39120). [CI run #194](https://github.com/damenend/drevan/actions/runs/51478128199) passed on PR head `16fdc0804a24fcf367bbc2f02e331073856595cf`.

ENG.3 merged in [PR #104](https://github.com/damenend/drevan/pull/104) at [`3fb9fe0f79e7b87a6da788318880484735461f0d`](https://github.com/damenend/drevan/commit/3fb9fe0f79e7b87a6da788318880484735461f0d). [CI run #193](https://github.com/damenend/drevan/actions/runs/51472105077) ran on PR head `c179b1803c13fc5ee34483451a5171d9767b8840`. Manual accessibility checks and release gates remain open.

ENG.2b merged in [PR #103](https://github.com/damenend/drevan/pull/103) at [`7beb1d28f946c73d1e4a0170e2fd24fff2119d33`](https://github.com/damenend/drevan/commit/7beb1d28f946c73d1e4a0170e2fd24fff2119d33). Its [CI run](https://github.com/damenend/drevan/actions/runs/51463397815) passed `validate` and `dependency-review` on PR head `9cd56395238d7664d1f7386e995bfd95bcc44d4a`. Deployment was skipped. The [representative contrast check](../design/accessibility.md#example-disposition--equipment-requirement-mark) covers one mark. The remaining manual checks stay open.

ENG.2a merged in [PR #102](https://github.com/damenend/drevan/pull/102) at [`f911d0e89180de7e1fe587280e7ba7aa3c3a6cb6`](https://github.com/damenend/drevan/commit/f911d0e89180de7e1fe587280e7ba7aa3c3a6cb6) after its [CI run passed](https://github.com/damenend/drevan/actions/runs/51459747124). ENG.1 merged in [PR #101](https://github.com/damenend/drevan/pull/101) at [`313076dcd4c1b89fbf1041f3cde739d70cee694c`](https://github.com/damenend/drevan/commit/313076dcd4c1b89fbf1041f3cde739d70cee694c) after its [CI run passed](https://github.com/damenend/drevan/actions/runs/51427453416). The [December 23 architecture audit](../audits/2026-12-23-architecture-audit.md) evaluated [the merge of PR #100](https://github.com/damenend/drevan/commit/8a7b46a8831eb0d45241c3720107509e4c32d50e). This roadmap owns the response. The audit preserves the original evidence and recommendations.

Keep the current application stack. Focus on the risks below and leave unrelated cleanup for later.

## How to close a milestone

Use focused PRs targeting `epic/ruins-v2`. Follow the [handoff workflow](../development/workflow.md#planning-implementation-and-review). ChatGPT normally prepares the brief and reviews the resulting diff. Codex implements the agreed scope and reports evidence. The maintainer decides whether to accept, revise or defer the work.

For each milestone, record the PR and tested revision, checks and limitations, unresolved items and maintainer disposition. After the merge, add the verified merge SHA to the record in the next documentation update. Require passing `validate` and `dependency-review` on the current comparison and resolve any failed applicable checks. A local test result cannot establish hosted CI status.

| Milestone                              | Audit findings | Status                  | Evidence for the decision                                                                                        |
| -------------------------------------- | -------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ENG.1 · Contributor workflow           | D6             | Merged in #101          | A contributor can find the correct base, identify the decision owner and choose checks from an actual task.      |
| ENG.2 · CI and accessibility reporting | D3, D4         | Accepted · #102, #103   | CI catches missing or stale Sass outputs and reports unresolved browser checks separately from violations.       |
| ENG.3 · Expedition recovery            | D1             | Accepted · #104         | Supported visits resume. Unsupported visits preserve the save and expose a reachable recovery action.            |
| ENG.4 · Equipment rules                | D2             | Accepted · #105         | Targeted views import without opening SQLite. Equipment eligibility and sale scope stay consistent.              |
| ENG.5 · Tests and readability          | D7, D8         | Accepted · #106         | One complete journey runs independently and in the full suite. A new contributor can trace its rules and writes. |
| ENG.5a · Deployment test isolation     | Publication    | Accepted · #107         | Both deployment fixtures leave the contributor’s branch, refs, index and files intact during a commit.           |
| ENG.6 · Integrated review              | D1–D8, ENG.5a  | Accepted through ENG.6d | A fresh review of a pinned revision accounts for every finding and records the maintainer’s decision.            |

## ENG.1 — Contributor workflow

Keep durable rules in [AGENTS.md](../../AGENTS.md), implementation steps in [the repository skill](../../.agents/skills/drevan-implementation/SKILL.md), and contributor handoffs in [the workflow](../development/workflow.md). Keep model choices outside repository policy. The [documentation index](../README.md#information-ownership) identifies where to record behavior, decisions and historical evidence.

- Walk through a Ruins Sass request, a read-only save-format review and an agent-only change. Verify the integration target, native and enhanced UI checks, recovery evidence and deployment classification respectively.
- Check skill metadata, relative paths and changed anchors. Confirm the workflow can be followed from the repository without this conversation.
- Keep production code, CI configuration, generated assets and stored data unchanged. Under the [current classification rules](../development/deployment-automation.md#deployment-eligibility), agent paths require controlled handling.

## ENG.2 — CI and accessibility reporting

Use separate PRs so the checks can be reviewed and reverted independently.

1. **ENG.2a · Sass output integrity.** After generation, verify that both CSS outputs are tracked and match the commit. Demonstrate a missing file, a stale file and a clean build. Give the contributor the repair command.
2. **ENG.2b · Accessibility reporting.** Preserve failures on axe violations. Retain inconclusive cases by scan, selector and reason. Group repeat controls for manual review and record a representative disposition. Exercise a simulated violation and an unresolved case. Avoid an exact node-count threshold.

Real zoom, assistive technology, physical devices and cross-browser acceptance remain part of the Ruins review gates.

## ENG.3 — Expedition recovery

PR #104 added an [offline compatibility check](../development/deployment-recovery.md#check-saved-expeditions) and a logout action for unsupported visits.

Start with disposable fixtures. Compare explicit saved versions with fresh entry, a missing version, an unknown version, an invalid position and a bad secondary visit. Exercise map reads, stair travel and failed actions. Preserve rewards, inventory, HP, position and revision on rejected input. A player must be able to leave the error screen without returning to the same failure.

Keep unsupported data available for diagnosis. Any proposed conversion, reset or change in persisted meaning needs its own decision. Document the compatibility check and recovery path for operators. Rehearse on copies under the [deployment guidance](../development/deployment-updates.md).

## ENG.4 — Equipment rules

ENG.4 separates [equipment requirements](../../src/services/equipment-rules.ts) and [item categories and buyback](../../src/services/item-rules.ts) from database access. [Fresh-process tests](../../tests/item-view-imports.test.ts) cover the three affected views and Notification. [Route tests](../../tests/game-routes.test.ts) compare preview and checkout for all eleven sale categories and reject a display-only filter.

Use fresh processes to show whether importing ItemFigure, BattleLog and QuartersPage creates a database. Keep slot resolution, eligibility and category membership available without a connection. Keep labels in presentation and writes in transactions. Compare before and after results for class and level limits, legacy and multi-stat gear, protection, equipped copies, unknown categories and bulk sales. Preserve the shared effective-stat calculation. Leave the comparison interface for the later feature.

## ENG.5 — Tests and readability

The [focused journey](../../tests/equipment-journey.test.ts) owns its player, session, database and server. It checks both sword rejections, successful equipment changes and the HP cap. The [request walkthrough](../development/architecture.md#follow-an-equip-request) connects the form to the saved row and feedback. The [connected route test](../../tests/game-routes.test.ts) still exercises Quarters, Emporium, healing, combat, legacy gear and reseeding.

The [browser runner](../../scripts/test-accessibility.mjs) keeps the native boss fight and ensures one Architect’s Signet for subsequent scans. The maintainer accepted ENG.5 at ENG.6d. Manual accessibility review remains open. Keep transactional checks and require measurements before removing repeated reads.

## ENG.5a — Deployment test isolation

During ENG.3 and ENG.5 publication, fixture commits landed on the contributor’s branch. ENG.5 also moved the local tracking ref for `origin/main`. Git passes repository paths to hooks, so changing directories alone can still direct writes to the contributor’s index (the staged changes) and history.

The [deployment tests](../../tests/deployment.test.ts) clear those settings for the classification repository, the bundle source and the Bash process that checks out the build. The [linked worktree regression](../../tests/deployment-isolation.test.ts) runs both cases against a disposable parent. Verify both checkouts after success and forced failure, then repeat the normal pre-commit checks in a disposable linked worktree. Keep hooks and secret scanning enabled.

[PR #107](https://github.com/damenend/drevan/pull/107) merged at [`d1b9e0b8f31cfd8b24e5d7682760b4f074a8cdba`](https://github.com/damenend/drevan/commit/d1b9e0b8f31cfd8b24e5d7682760b4f074a8cdba). PR head `afa25085392744fd8929fb82363d54eb531a8ab5` triggered [CI #196](https://github.com/damenend/drevan/actions/runs/51485681489). Validation tested the temporary merge `5b720655ccade646ee500a09f35c32625576bdb5`. Both `validate` and `dependency-review` passed. GitHub skipped `deploy-alpha`.

## ENG.6 — Integrated review

ENG.6a completed verification and evidence collection at #107. ENG.6b completed the independent review of the seven PRs after [#100](https://github.com/damenend/drevan/pull/100) (`8a7b46a8831eb0d45241c3720107509e4c32d50e`) through #107. The sequence below records the follow-up work and its disposition.

| Milestone                                                  | Outcome                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ENG.6b.1 · Expedition save integrity                       | Accepted and merged in #108. Reject conflicting awards without writes and preserve supported visits.                                                                                                                                                                      |
| ENG.6b.2 · Historical receipt recovery                     | Independently reviewed, accepted and integrated in [#112](#historical-receipt-recovery). Isolate unreadable expedition summaries.                                                                                                                                         |
| ENG.6b.3a · Commerce design                                | Approved and merged in #113. Use the [commerce decisions](#commerce-decisions) for the three checkout milestones.                                                                                                                                                         |
| ENG.6b.3b · Retry-safe purchases                           | Accepted and merged in [#114](#commerce-decisions). Shared order persistence, reviewed purchases and receipt recovery (D5).                                                                                                                                               |
| ENG.6b.3c · Reviewed bulk sales                            | Accepted and integrated via [PR #115](https://github.com/damenend/drevan/pull/115).                                                                                                                                                                                       |
| ENG.6b.3d · Reviewed manual sales                          | Independently reviewed, accepted and integrated via [PR #116](https://github.com/damenend/drevan/pull/116).                                                                                                                                                               |
| ENG.6b.4 · Equipment reads and calculations                | Independently reviewed, accepted and integrated via [PR #117](https://github.com/damenend/drevan/pull/117). Equipment comparison was outside this change.                                                                                                                 |
| ENG.6b.5 · Analysis tooling                                | Independently re-reviewed, accepted and integrated via [PR #118](https://github.com/damenend/drevan/pull/118).                                                                                                                                                            |
| ENG.6b.6a · Controlled deployment simplification           | Assessment integrated via [PR #119](https://github.com/damenend/drevan/pull/119). Execution integrated via [PR #120](https://github.com/damenend/drevan/pull/120). Recovery integrated via [PR #121](https://github.com/damenend/drevan/pull/121). Accepted and complete. |
| ENG.6b.6b · Documentation and workflow reconciliation      | Accepted and integrated via [PR #122](https://github.com/damenend/drevan/pull/122). Contributor guidance covers ownership, onboarding, independent tests, hooks, CI enforcement and agent handoffs.                                                                       |
| ENG.6b.7 · Integrated regression and independent re-review | Accepted and integrated via [PR #123](https://github.com/damenend/drevan/pull/123). [Integrated evidence](#integrated-review-and-acceptance) covers D1–D8 and ENG.5a.                                                                                                     |
| ENG.6c · Junior-friendly change guide                      | Accepted and integrated in [PR #124](https://github.com/damenend/drevan/pull/124). [Engineering Foundations for returning developers](../development/engineering-foundations.md) connects gameplay, tests and recovery.                                                   |
| ENG.6d · Maintainer disposition                            | ENG.6 accepted. [Feature clearance](#eng6d-clearance) takes effect upon verified integration of the closeout into `epic/ruins-v2`.                                                                                                                                        |

### Accepted expedition correction

[PR #108](https://github.com/damenend/drevan/pull/108) passed independent review and received maintainer acceptance. It merged at [`36d77078ddf9cbcc0c02db11454a16e778eb1f56`](https://github.com/damenend/drevan/commit/36d77078ddf9cbcc0c02db11454a16e778eb1f56). A recorded clear bonus requires a completed visit and a [saved floor version that awards a bonus](../development/database.md#ruins-topology-save-compatibility), even on a floor the player has left. Missing bonuses remain supported. Stop rollout for [review of flagged saves](../development/deployment-recovery.md#check-saved-expeditions) because the previous reader can still pay a contradictory visit again.

Local checks covered the reader, routes and offline checker. No UI changed. PR head `357d6888e4e9b8a13d79efe18b917cf0571fdcda` triggered [CI #197](https://github.com/damenend/drevan/actions/runs/51495110558). Validation tested the temporary merge `5e580cc4907890b5b4d9a72c22dc78de976d7fcb`. Both `validate` and `dependency-review` passed. GitHub skipped `deploy-alpha`. The hosted browser run recorded 178 axe scans with no confirmed violations and 39 groups for manual review.

### Historical receipt recovery

ENG.6b.2 passed independent review and received maintainer acceptance. [PR #112](https://github.com/damenend/drevan/pull/112) merged into the epic at `71ae1fd0e63921d63402a00527e1dabd936c7de1`. Supported expedition summaries remain readable. Recovery stays local to the affected summary, preserving damaged records without replaying rewards or blocking unrelated play. This work covers expedition history only.

PR head `b16f726c557b12be613379d7041e2cbe54cba3b9` triggered [CI #202](https://github.com/damenend/drevan/actions/runs/51522109579). [Validation](https://github.com/damenend/drevan/actions/runs/51522109579/job/159228128416) checked out temporary merge `d94c0f541e2cc0400fb3fe6b9331b02d7c3b464d`. Both `validate` and `dependency-review` passed. GitHub skipped `deploy-alpha`. This hosted run passed 332 tests and four compiled checks. Its 178 axe scans found no confirmed violations and left 39 groups for manual review. Manual accessibility and actual release-pair verification remain open.

**Separate dependency remediation.** [PR #110](https://github.com/damenend/drevan/pull/110) merged into `main` at `065876f5f53749f3a32b627709389937bf4605f7`. [PR #111](https://github.com/damenend/drevan/pull/111) backported the fix to the epic at `b24cfdabac560c2df8fe0833a6f1ac9f3f5d39cf`. The maintainer confirms deployment and verification of the main-branch fix and restoration of routine automation. This report does not cover deployment of the epic or #112.

### Commerce decisions

The maintainer approved [Curious Emporium checkout](commerce-design.md) at ENG.6b.3a. [PR #113](https://github.com/damenend/drevan/pull/113) merged into the epic at `e589a3553c72cac9e24374143df7f00d565cd08e`. [CI #203](https://github.com/damenend/drevan/actions/runs/51621395184) ran from documentation head `2aaa6d2eba810be1ec4ee3cedfacdaf8294d1add`. [Validation](https://github.com/damenend/drevan/actions/runs/51621395184/job/159557850517) tested temporary merge `a87ac73e54e903101cb45aa10bf7f284abaa5fd9`. Both `validate` and `dependency-review` passed. GitHub skipped `deploy-alpha`.

ENG.6b.3b was independently reviewed and accepted. [PR #114](https://github.com/damenend/drevan/pull/114) squash-merged into the epic as `11ca4f87f8f12174c5f1d0312e082a4ac266d35e`. [CI #205](https://github.com/damenend/drevan/actions/runs/51644602644) tested temporary merge `a755e3a9b0620d5c169cd07f86f70483f43aac30` from head `f918b365bedc7515bb8d2f5900ed31e96470ce99`. Validation and dependency review passed. Deployment was skipped. The tested and merged trees matched. No separate epic push run occurred.

That purchase run passed 343 tests, four compiled checks and 180 accessibility scans with zero confirmed violations and 39 manual-review groups. At 320 CSS pixels the corrected purchase history link passed the 24 × 24 minimum. Exact hosted dimensions were not recorded. Publication ran the project pre-commit check directly and Vault Radar reported clean commit and push scans. Keep hook reconciliation in ENG.6b.6b.

ENG.6b.3c passed independent review and received maintainer acceptance under the [approved bulk decisions](commerce-design.md#bulk-sale-decisions). [PR #115](https://github.com/damenend/drevan/pull/115) squash-merged into the epic at `53bca86deb56b0ad0100dfa1d9b4078698254fc6`. [CI #206](https://github.com/damenend/drevan/actions/runs/51651125534) tested temporary merge `d3312345a12e1457c2ee6bd52d669e4149340bcd` from head `1b07ba1fb2f4c20ddfe1b4bf9ca59d57f5d9ee79`. Validation and dependency review passed. Deployment was skipped. All 365 repository tests and four compiled checks passed with zero skips. The 184 accessibility scans found zero confirmed violations and 39 manual-review groups. No separate epic push run occurred.

ENG.6b.3d passed independent re-review and received maintainer acceptance under the [approved manual decisions](commerce-design.md#manual-sale-decisions). [PR #116](https://github.com/damenend/drevan/pull/116) squash-merged into the epic at `196cd12fd76506276e8db3ad99d8f99a256175a9`. It includes both draft corrections and the [PR #115](https://github.com/damenend/drevan/pull/115) follow-up. Reopened rejected sales show neutral feedback when the reason is missing or unknown.

[CI #207](https://github.com/damenend/drevan/actions/runs/51658924496) tested temporary merge `98571621bdc19b9dc3077f680de68f526c286465` from head `893ba3ec72a2407a6309b4fe9a3bee53eb1826a0` and base `53bca86deb56b0ad0100dfa1d9b4078698254fc6`. Validation and dependency review passed. Deployment was skipped. All 376 repository tests and four compiled checks passed with zero skips. The 191 accessibility scans found zero confirmed violations and 39 human-review groups across 94 states. No separate epic push run occurred. These results cover ENG.6b.3d only. Human accessibility review and controlled release-pair verification remain open.

ENG.6b.4 passed independent review and received maintainer acceptance. [PR #117](https://github.com/damenend/drevan/pull/117) squash-merged into the epic at [`8764e8e78ea442c8a5b01c7012677facd68e5843`](https://github.com/damenend/drevan/commit/8764e8e78ea442c8a5b01c7012677facd68e5843). Buy, active Ruins supplies and the signed-in player's Registry profile each went from two equipment lookups to one. Viewing another equipped character still reads both owners separately. Gameplay actions retain fresh transactional reads. The equipment service still requires a controlled update.

[CI #208](https://github.com/damenend/drevan/actions/runs/51664925527) tested temporary merge `a33b4cd58d3182eb67508e42d2ca47a7d4494164` from head `6d5321f0a7e6440b4b1ac0824e2c275ad9a217c8` and base `196cd12fd76506276e8db3ad99d8f99a256175a9`. Validation and dependency review passed. Deployment was skipped. All 377 repository tests and four compiled checks passed with zero skips. The 191 accessibility scans found zero confirmed violations and 39 human-review groups across 94 states. No separate epic push run occurred. This evidence covers ENG.6b.4 only.

ENG.6b.5 was independently re-reviewed after corrections, accepted and integrated through [PR #118](https://github.com/damenend/drevan/pull/118) at `374cb481b98ba5b218e7bbcfbabc664af43f4563`. The [simulation reference](../development/simulations.md) contributes to the mandatory ENG.6c guide. Human accessibility review and verification of the actual release pair remain open.

Historical ENG.6b.5 evidence only. [CI #209](https://github.com/damenend/drevan/actions/runs/51675710131) tested temporary merge `fd632100f4c485018420ed0bd7469d97473f2496` from head `74f91d92f7670f9749401af3d203f6e8ce6ea76b` and base `8764e8e78ea442c8a5b01c7012677facd68e5843`. Validation and dependency review passed. Deployment was skipped. All 381 repository tests and four compiled checks passed with zero skips. Across 94 states, 191 accessibility scans found zero confirmed violations and 39 human-review groups. No separate epic push workflow ran.

### Controlled deployment simplification

The approved hybrid approach keeps restricted routine deployment in GitHub. The integrated local operator interface requests separately authorized controlled operations managed by the server. Keep existing enforcement, controlled rollout and independent manual recovery.

1. **ENG.6b.6a.1 — Deployment assessment and eligibility.** Independently reviewed, accepted and integrated via [PR #119](https://github.com/damenend/drevan/pull/119) at `b9704df4ee52029f02144a7b96a35763b1914f42`. The [read-only local assessment](../development/deployment-automation.md#assess-two-commits-on-your-mac) and screenshot proposal remain advisory.
2. **ENG.6b.6a.2 — Controlled deployment execution and rehearsal.** Accepted and integrated via [PR #120](https://github.com/damenend/drevan/pull/120) at `864d2c97cee611f64cf0fad0e71eb073b96dcee1`. [Operator tools](../development/deployment-automation.md#controlled-operations) require explicit plan approval, shared verified backups, controlled migrations and catalog actions, server-managed execution, locking, interruption safeguards and disposable rehearsals.
3. **ENG.6b.6a.3 — Recovery, operational verification and documentation.** Accepted and integrated via [PR #121](https://github.com/damenend/drevan/pull/121) at `eef7a727a9490e0f917eb0ea78bbf21c8b978de8`. This closes ENG.6b.6a. Follow the [hourly preflight and monitoring precautions](../development/deployment-automation.md#hourly-protection-and-activation-plan). Installation, activation, release and restoration remain separate decisions.

Historical ENG.6b.6a.3 evidence only. [CI #212](https://github.com/damenend/drevan/actions/runs/51820386581) tested `2aef50083ae3b2974ec5ebf8a4cd5efea0217a59` with ordered parents `864d2c97cee611f64cf0fad0e71eb073b96dcee1` and `98fc90ba8b9f7cea7e2c18cfdc20dd4b066c8951`. Its tree matched the squash. Validation and dependency review passed. All 407 repository tests and four compiled checks passed with zero skips. The 191 accessibility scans found zero confirmed violations and 39 human-review groups across 94 states. Deployment skipped. No separate epic push run was observed.

Historical ENG.6b.6a.2 evidence only. [CI #211](https://github.com/damenend/drevan/actions/runs/51714120414) tested `9739466d9a2f4807a342a239e8f224711c6b50e8` with parents `b9704df4ee52029f02144a7b96a35763b1914f42` and `602cde8c594e6c56b74d2da20fed4db1c3b474b6` in order. The tree matched the squash. Validation and dependency review passed, deployment skipped. All 399 tests including both Linux locks and four compiled checks passed without skips. The 191 scans found zero confirmed violations and 39 human-review groups across 94 states. No separate epic push run was observed.

Historical ENG.6b.6a.1 evidence only. [CI #210](https://github.com/damenend/drevan/actions/runs/51684166086) tested temporary merge `c0c7143057693af1428406148b874abc69ce20d7` from base `374cb481b98ba5b218e7bbcfbabc664af43f4563` and head `499a2376d05ec8419e275d635c49f140bbfa6aa8`. Its tree matched the integrated tree. Validation and dependency review passed. Deployment was skipped. All 385 repository tests, including the Linux lock test, and four compiled checks passed without skips. The 191 accessibility scans found zero confirmed violations and 39 human-review groups across 94 states. No separate epic push workflow ran.

The maintainer accepted ENG.6b.6b. [PR #122](https://github.com/damenend/drevan/pull/122) integrated the [contributor workflow](../development/workflow.md) and hook changes at `1b2af721b02fa0923d95aa95525fffcfc6da96e4`. [Epic protection](../development/workflow.md#branches-pull-requests-and-ci) was configured separately. See the [first real PR observation](#integrated-review-and-acceptance) below. At #122, equipment comparison and Ruins feature work were still paused.

### Integrated review and acceptance

**ENG.6b.7 accepted and integrated.** The maintainer accepted the independent re-review of D1–D8 and ENG.5a. [PR #123](https://github.com/damenend/drevan/pull/123) merged on December 25, 2026 at 20:03:03 UTC as [`abface6b989f5ef35962c78a62c5a815e973ea78`](https://github.com/damenend/drevan/commit/abface6b989f5ef35962c78a62c5a815e973ea78). Its sole parent was the #122 squash `1b2af721b02fa0923d95aa95525fffcfc6da96e4`.

The integrated regression ended at #122. From #100 it covered 21 first-parent commits and 142 changed paths, and from #107 it covered 14 commits and 114 paths. A clean build, focused failure cases, repository and compiled checks, browser journeys and linked-worktree checks accompanied one continuous character through a restart. Independent review also held two sales across an expedition and restart. New loot invalidated the bulk review, while the unchanged manual sale paid once. #123 changed three existing documentation paths, bringing the corresponding counts to 22 and 15 commits with the same net path totals.

[CI #214](https://github.com/damenend/drevan/actions/runs/51839317901) tested temporary merge `2207921969837f2660282e3b1fe2a68eb154e140` with the #122 base and published head `02f9ad741312b9b93a79419091926c017e814ced` in that order. The tree matched the squash, `d5eb14c9709eee8352763cc6dc70f10177c2df18`. Validation and dependency review passed. All 409 repository tests and four compiled checks passed without skips. The 191 axe scans found zero confirmed violations and 593 occurrences in 39 manual-review groups across 94 states. Deployment skipped. No separate workflow run or check was observed on the epic squash.

**Historical protection observation.** GitHub’s API reported `BLOCKED` on #123 while validation ran and `CLEAN` after both required checks passed. Dependency review had already finished when the two jobs were first visible individually. [Ruleset 30514972](https://github.com/damenend/drevan/settings/rules/30514972) required an up-to-date comparison with `validate` and `dependency-review` from GitHub Actions app 15368 and zero approving reviews. The [workflow](../development/workflow.md#branches-pull-requests-and-ci) still requires explicit maintainer merge approval. Recheck live settings before relying on them.

**ENG.6c accepted and integrated.** After independent review the maintainer accepted the [guide](../development/engineering-foundations.md) and its [milestone reference](../development/engineering-foundations.md#milestone-reference). [PR #124](https://github.com/damenend/drevan/pull/124) merged on December 26, 2026 at 02:57:46 UTC as [`ee148bd32471ccf7d889c11ef49d6f8ead5b7c6c`](https://github.com/damenend/drevan/commit/ee148bd32471ccf7d889c11ef49d6f8ead5b7c6c). Both #123 and #124 changed documentation only. The range from #100 through #124 totals 23 first-parent commits and 143 net paths. The regression endpoint remains #122. Comprehension by a junior reader remains untested.

Both CI #215 attempts tested `c84129fa2ebc6ecfe62c1b28a68bca7fb585d295` with the squash’s sole parent `abface6b989f5ef35962c78a62c5a815e973ea78` followed by reviewed head `26f71bd3f1c5d87421971df54a5ad48313bcfcde`. Head, tested merge and squash shared tree `3b76d688f3e6e8d058f9e645de287686b1c68712`. No separate workflow or check run was observed on the squash.

- [Attempt 1](https://github.com/damenend/drevan/actions/runs/51885289862/attempts/1) stopped at `page.goBack()` in the enhanced manual-sale journey. Its partial report cannot establish completion. The cause remains unknown. Investigate any recurrence and keep the journey and enforcement intact.
- [Attempt 2](https://github.com/damenend/drevan/actions/runs/51885289862/attempts/2) passed once on unchanged content, including the interrupted journey, 409 repository tests and four compiled checks with no skips. Dependency review retained its success and deployment skipped. The [complete report](https://github.com/damenend/drevan/actions/runs/51885289862/artifacts/17887852576) recorded 191 scans, zero confirmed violations and 593 inconclusive occurrences in 39 manual-review groups across 94 states.

## ENG.6d clearance

The maintainer accepted ENG.6 and cleared the Engineering Foundations blockers to Ruins V2 development. **Clearance takes effect upon verified integration of this ENG.6d closeout into `epic/ruins-v2`.** Until then the pause holds through drafting, review, publication and green CI. Check the merge verification report for the effective revision. First reconsider [equipment comparison](ruins-v2-implementation-roadmap.md#r28a-follow-up-order) as a separately scoped and reviewed R2.8a PR. The epic stays off alpha pending the release gates and explicit approval.

The maintainer made these individual acceptance decisions at ENG.6d. The PR references identify the original integrations.

- **ENG.2a and ENG.2b accepted** (#102, #103). Keep tracked Sass checks and report confirmed violations separately from inconclusive findings. Human review remains open.
- **ENG.3 accepted** (#104). Preserve unsupported expeditions and reachable recovery, including the later [award](#accepted-expedition-correction) and [historical summary](#historical-receipt-recovery) fixes in #108 and #112. No live save reset or conversion is authorized.
- **ENG.4 accepted** (#105). Keep equipment eligibility and sale categories independent of database access. The shared effective-stat calculation remains authoritative.
- **ENG.5 accepted** (#106). Maintain independent equipment tests, readable request tracing and stable browser inventory as code changes.
- **ENG.5a accepted separately** (#107). Deployment fixtures must protect contributor Git state in linked worktrees and on failed builds.

The accepted ENG.6b.7 review and ENG.6c guide support the integrated disposition of D1–D8 and ENG.5a. The decisions above cover D1–D4, D7, D8 and fixture isolation. [Reviewed commerce](#commerce-decisions) addresses D5 through explicit confirmation and retry safety. The [contributor workflow](../development/workflow.md) and deployment guidance align responsibilities for D6. No identified engineering defect requires extending the feature pause.

Keep managed secret scanning enabled. If automatic project checks are uncertain, follow the [direct hook fallback](../development/workflow.md#git-hooks-and-commits) before committing. Require both hosted checks on the current comparison and separate maintainer merge approval.

### Gates that remain open

Use the [Ruins release gates](ruins-v2-implementation-roadmap.md#r29-gates) to evaluate the eventual candidate.

- **R2.8c and R2.9b.** Review integrated presentation and first-time journeys. Resolve contrast questions manually and test real devices, touch, zoom, keyboard, forced colors, assistive technology and browser differences. Keep the [Floor 1 assessment](roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium) separate.
- **R2.9a.** Repeat balance and integrated regression checks across classes, supply policies, both floors, bosses, rewards and progression.
- **R2.9c.** The accumulated epic requires controlled rollout. Verify [compatibility](../development/workflow.md#review-application-deployment-compatibility) and ancestry for the actual installed and proposed releases, clean build and fresh install, migration and catalog refresh, trips, sessions and historical reports. Rehearse rollback and [matched-backup recovery](../development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data). Document which progress a restore would lose.
- **Operations.** Qualify infrastructure, provider permissions, off-server recovery, schedules and real notification delivery. Preserve genuine incidents and follow the [monitoring precautions](../development/deployment-automation.md#monitor-outside-the-game-host) without importing unpublished prototype state. Installation, activation, restore and alpha release each require separate authorization.
