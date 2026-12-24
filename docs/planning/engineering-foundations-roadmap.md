# Engineering Foundations

**ENG.5a is the current candidate.** Separate maintainer decisions on ENG.2, ENG.3, ENG.4 and ENG.5 acceptance remain unrecorded.

ENG.5 merged in [PR #106](https://github.com/damenend/drevan/pull/106) at [`9c7c6522dd1d56122f74b7c84e1a6f47bd94ba94`](https://github.com/damenend/drevan/commit/9c7c6522dd1d56122f74b7c84e1a6f47bd94ba94). [CI run #195](https://github.com/damenend/drevan/actions/runs/51481420594) passed on PR head `6f7e2f54a746ce69ae06820b42edbd85471f08ae`.

ENG.4 merged in [PR #105](https://github.com/damenend/drevan/pull/105) at [`2a1167063f29f519c1425dcc5462d8eeebd39120`](https://github.com/damenend/drevan/commit/2a1167063f29f519c1425dcc5462d8eeebd39120). [CI run #194](https://github.com/damenend/drevan/actions/runs/51478128199) passed on PR head `16fdc0804a24fcf367bbc2f02e331073856595cf`.

ENG.3 merged in [PR #104](https://github.com/damenend/drevan/pull/104) at [`3fb9fe0f79e7b87a6da788318880484735461f0d`](https://github.com/damenend/drevan/commit/3fb9fe0f79e7b87a6da788318880484735461f0d). [CI run #193](https://github.com/damenend/drevan/actions/runs/51472105077) ran on PR head `c179b1803c13fc5ee34483451a5171d9767b8840`. Manual accessibility checks and release gates remain open.

ENG.2b merged in [PR #103](https://github.com/damenend/drevan/pull/103) at [`7beb1d28f946c73d1e4a0170e2fd24fff2119d33`](https://github.com/damenend/drevan/commit/7beb1d28f946c73d1e4a0170e2fd24fff2119d33). Its [CI run](https://github.com/damenend/drevan/actions/runs/51463397815) passed `validate` and `dependency-review` on PR head `9cd56395238d7664d1f7386e995bfd95bcc44d4a`. Deployment was skipped. The [representative contrast check](../design/accessibility.md#example-disposition--equipment-requirement-mark) covers one mark. The remaining manual checks stay open.

ENG.2a merged in [PR #102](https://github.com/damenend/drevan/pull/102) at [`f911d0e89180de7e1fe587280e7ba7aa3c3a6cb6`](https://github.com/damenend/drevan/commit/f911d0e89180de7e1fe587280e7ba7aa3c3a6cb6) after its [CI run passed](https://github.com/damenend/drevan/actions/runs/51459747124). ENG.1 merged in [PR #101](https://github.com/damenend/drevan/pull/101) at [`313076dcd4c1b89fbf1041f3cde739d70cee694c`](https://github.com/damenend/drevan/commit/313076dcd4c1b89fbf1041f3cde739d70cee694c) after its [CI run passed](https://github.com/damenend/drevan/actions/runs/51427453416). The [December 23 architecture audit](../audits/2026-12-23-architecture-audit.md) evaluated [the merge of PR #100](https://github.com/damenend/drevan/commit/8a7b46a8831eb0d45241c3720107509e4c32d50e). This roadmap owns the response. The audit preserves the original evidence and recommendations.

Pause Ruins V2 feature work through maintainer acceptance of ENG.6. Keep the current application stack. Focus on the risks below and leave unrelated cleanup for later. Equipment comparison is the first feature to reconsider when work resumes.

## How to close a milestone

Use focused PRs targeting `epic/ruins-v2`. Follow the [handoff workflow](../development/workflow.md#planning-implementation-and-review). ChatGPT normally prepares the brief and reviews the resulting diff. Codex implements the agreed scope and reports evidence. The maintainer decides whether to accept, revise or defer the work.

For each milestone, record the PR and tested revision, checks and limitations, unresolved items and maintainer disposition. After the merge, add the verified merge SHA to the record in the next documentation update. Require passing `validate` and resolve any failed applicable checks. A local test result cannot establish hosted CI status.

| Milestone                              | Audit findings | Status                  | Evidence for the decision                                                                                        |
| -------------------------------------- | -------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| ENG.1 · Contributor workflow           | D6             | Merged in #101          | A contributor can find the correct base, identify the decision owner and choose checks from an actual task.      |
| ENG.2 · CI and accessibility reporting | D3, D4         | Merged in #102 and #103 | CI catches missing or stale Sass outputs and reports unresolved browser checks separately from violations.       |
| ENG.3 · Expedition recovery            | D1             | Merged in #104          | Supported visits resume. Unsupported visits preserve the save and expose a reachable recovery action.            |
| ENG.4 · Equipment rules                | D2             | Merged in #105          | Targeted views import without opening SQLite. Equipment eligibility and sale scope stay consistent.              |
| ENG.5 · Tests and readability          | D7, D8         | Merged in #106          | One complete journey runs independently and in the full suite. A new contributor can trace its rules and writes. |
| ENG.5a · Deployment test isolation     | Publication    | Candidate               | Both deployment fixtures leave the contributor’s branch, refs, index and files intact during a commit.           |
| ENG.6 · Integrated review              | D1–D8          | Planned                 | A fresh review of a pinned revision accounts for every finding and records the maintainer’s decision.            |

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

The [browser runner](../../scripts/test-accessibility.mjs) keeps the native boss fight and ensures one Architect’s Signet for subsequent scans. Manual accessibility review and maintainer acceptance remain open. Keep transactional checks and require measurements before removing repeated reads.

## ENG.5a — Deployment test isolation

During ENG.3 and ENG.5 publication, fixture commits landed on the contributor’s branch. ENG.5 also moved the local tracking ref for `origin/main`. Git passes repository paths to hooks, so changing directories alone can still direct writes to the contributor’s index (the staged changes) and history.

The [deployment tests](../../tests/deployment.test.ts) clear those settings for the classification repository, the bundle source and the Bash process that checks out the build. The [linked worktree regression](../../tests/deployment-isolation.test.ts) runs both cases against a disposable parent. Verify both checkouts after success and forced failure, then repeat the normal pre-commit checks in a disposable linked worktree. Keep hooks and secret scanning enabled. Independent review, hosted CI and maintainer acceptance remain open.

## ENG.6 — Integrated review

Before requesting maintainer acceptance, publish a junior-friendly Engineering Foundations change guide covering ENG.1 through ENG.6, including ENG.5a’s correction for inherited Git settings and the other submilestones. Explain what changed, why, how it affects players or contributors, where the relevant code or documentation lives, and how the result was checked. Reconcile the guide with the actual integration-branch changes and link it from the roadmap and documentation index. Separate completed work from remaining risks, deferred decisions and release checks.

Pin the epic SHA and compare it with the audit baseline. Rebuild, run repository, compiled-runtime and browser checks, and revisit the focused fixtures from ENG.2–5. Rerun the ENG.5a linked worktree regression and confirm the normal pre-commit checks preserve both disposable checkouts. Record remaining manual coverage and distinguish historical evidence from fresh results. Request a fresh independent review of the actual diff.

Record every D1–D8 item as verified, still blocking, or explicitly deferred with a reason, owner and next review point. For D5, ask the maintainer whether repeated affordable purchases represent distinct orders or retries. Preserve current behavior until a decision. Any checkout change belongs in a separate brief.

Only resume [Ruins V2](ruins-v2-implementation-roadmap.md#r28a-follow-up-order) after the maintainer accepts the disposition and clears feature blockers. ENG.6 leaves R2.8c and [R2.9 release gates](ruins-v2-implementation-roadmap.md#r29-gates) intact. No milestone here authorizes alpha activation.
