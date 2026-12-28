# Drevan documentation

The [project README](../README.md) introduces the game. [Repository instructions](../AGENTS.md) cover contributor and coding-agent work.

## Develop and operate Drevan

**Returning to the project?** [Engineering Foundations for returning developers](development/engineering-foundations.md) follows one Ranger through checkout, combat and recovery. Use the [milestone reference](development/engineering-foundations.md#milestone-reference) to find the code and tests behind a change.

| I want to…                                     | Start here                                                                                                                                                    |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run Drevan locally                             | [Local setup](development/getting-started.md)                                                                                                                 |
| Follow a request through the server            | [Application architecture](development/architecture.md)                                                                                                       |
| Change tables, migrations, or the item catalog | [Database development](development/database.md)                                                                                                               |
| Format, validate, or submit work               | [Contributor workflow](development/workflow.md)                                                                                                               |
| Choose a test or investigate a failure         | [Testing Drevan](development/testing.md) · [Independent journeys](development/testing.md#independent-journeys) · [Analysis tools](development/simulations.md) |
| Assess or rehearse an update                   | [Deployment automation](development/deployment-automation.md) · [Emergency card](development/deployment-recovery.md#emergency-card)                           |
| Prepare and identify a release                 | [Release Drevan](development/releases.md)                                                                                                                     |
| Set up a private server                        | [Deploy Drevan to DigitalOcean](development/deployment.md)                                                                                                    |
| Update, roll back, or recover a server         | [Manual updates and rollback](development/deployment-updates.md) · [Troubleshooting and recovery](development/deployment-recovery.md)                         |

## Work on the game

- To modify a gameplay rule, start with the [implemented gameplay references](gameplay/README.md) for character, combat, economy, fishing, and expeditions.
- To build a component or check an interaction, use the [design system](design/design-system.md) and [accessibility guide](design/accessibility.md).
- To write about the world, check [lore and authorial canon](world/lore.md), [approved terminology](world/terminology.md), and the [writing guide](world/writing-guide.md).

## Plan and playtest

- [Engineering Foundations](planning/engineering-foundations-roadmap.md) records the completed engineering work and [maintainer decision](planning/engineering-foundations-roadmap.md#eng6d-clearance). The [Ruins V2 integration history](planning/ruins-v2-implementation-roadmap.md) records the verified ENG.6d merge.
- [Curious Emporium checkout](planning/commerce-design.md) records the integrated design and review examples. See [current trading rules](gameplay/economy.md#buy-and-sell) for player behavior.

- [Design refinement roadmap](planning/design-refinement-roadmap.md) tracks the approved UX changes and review gates.

- [Gameplay philosophy](planning/gameplay-philosophy.md) records the durable design principles and direction for major activities.
- [Character progression and itemization V2](planning/character-progression-and-itemization-v2.md) records the approved conceptual direction, mechanics under consideration, and design rationale.
- [Fishing V2](planning/fishing-v2.md) records approved direction, foundational rules, and open decisions. Follow the [implementation roadmap](planning/fishing-v2-implementation-roadmap.md) for milestone gates, the [content catalog](planning/fishing-v2-content-catalog.md) for implemented provisional content, and the [balance plan](planning/fishing-v2-balance-plan.md) for evaluation.
- [Ruins V2](planning/ruins-v2.md) records the Floor 2 design scope and open decisions. Follow the [implementation roadmap](planning/ruins-v2-implementation-roadmap.md) for milestone gates and the [R2.1 audit](audits/2026-12-21-r21-ruins-baseline.md) for architecture, Floor 1 regression and balance evidence.
- [Crafting V1 design and scope](planning/crafting-v1.md) records the approved C1.0 player experience and scope. The [approved C1.1 catalog](planning/crafting-v1-catalog.md) gives the six recipes and compares their costs and performance. Follow the [C1.2 developer guide](planning/crafting-v1-implementation-guide.md) to build and verify one recipe at a time.
- [Open design questions](planning/open-questions.md) tracks unresolved alpha and future content choices.
- [Gameplay roadmap](planning/roadmap.md) tracks gameplay expansion and deployment gates.
- [V2 implementation roadmap](planning/v2-implementation-roadmap.md) preserves completed V2 milestones, their dependencies, and final disposition.
- [Gameplay playtesting](planning/playtesting.md) records alpha observations and freeze decisions and describes methods for future checks.
- [Launch architecture](planning/launch-architecture.md) records the private access design and future public HTTPS cutover. The [deployment automation plan](planning/deployment-automation.md) records Gate 5, the supervised application-code deployment, and routine automation approval.

## Read decisions and historical evidence

- [December 26 Ruins V2 private alpha](audits/2026-12-26-alpha-4-private-playtest.md) records the controlled upgrade, saved progress checks and keyboard testing on the deployed revision.

- [December 23 architecture audit](audits/2026-12-23-architecture-audit.md) records the post-PR #100 baseline, reproduction evidence and findings D1–D8.

- [R2.8a.1 frontend architecture and design audit](audits/r28a1-frontend-architecture.md) records the PR #92 baseline, browser captures and proposed implementation sequence.

- [December 16 engineering audit](audits/2026-12-16-engineering-audit.md) records the repository assessment, engineering changes, and verification against the DA.9 baseline.
- [December 16 design refinement closeout](audits/2026-12-16-design-refinement-closeout.md) records the implemented changes, comparisons and outstanding verification.
- [December 16 design audit](audits/2026-12-16-design-audit.md) records the screenshot baseline and findings.

- [December 15 Fishing V2 baseline audit](audits/2026-12-15-f20-fishing-baseline.md) records the implemented alpha behavior, its consumers, and verification at the start of F2.0.
- [ADR 0001](development/decisions/0001-typed-server-rendering.md) explains the move to React-rendered HTML. The [migration checklist](development/rendering-migration.md) records the completed conversion and its verification.
- [ADR 0002](development/decisions/0002-driftwater-line-casts.md) explains the Driftwater line-cast enhancement and its native form fallback.
- [ADR 0003](development/decisions/0003-item-collection-navigation.md) records collection navigation, shared item layout, and Emporium draft ownership.
- [ADR 0004](development/decisions/0004-aptitude-allocations.md) records how level-derived Aptitude Points and persistent investments work together.
- [ADR 0005](development/decisions/0005-alpha-deployment-automation.md) records the alpha deployment, compatibility, and recovery decisions. See the [automation setup and operating guide](development/deployment-automation.md) for the maintainer checklist.
- [December 13 supervised compatible gameplay deployment](audits/2026-12-13-alpha-compatible-gameplay-deployment.md) records the automated Quarters update, verified backup and live continuity, and routine automation approval.
- [December 13 compatible gameplay deployment baseline](audits/2026-12-13-alpha-compatible-deployment-baseline.md) records the installed coordinator, verified backup, and controlled activation.
- [December 13 Gate 5 first automated deployment](audits/2026-12-13-alpha-automated-deployment.md) records the production controls, directory ACL correction, live activation and accepted limitations.
- [December 13 Gate 5 installed-helper rehearsal](audits/2026-12-13-alpha-installed-helper.md) records the disposable activation and recovery exercises, independent restores, and build reliability limits.
- [December 13 Gate 4 rehearsal](audits/2026-12-13-alpha-manual-update.md) records the compatible manual update and rollback, paired backup, and running release identities.
- [December 13 V2.8 final verification and balance audit](audits/2026-12-13-v28-final-verification.md) records release checks, seeded gameplay measurements, and the maintainer’s accepted completion disposition.
- [December 8 V2.8 upgrade and rollback rehearsal](audits/2026-12-08-v28-upgrade-rollback-rehearsal.md) records off-server snapshot compatibility, the verified rollback strategy, and deployment gates.
- [December 8 V2.7 integrated gameplay verification](audits/2026-12-08-v27-integrated-gameplay.md) records the seeded Ranger and manual Vanguard playthroughs, activity comparisons, finding dispositions, and remaining verification.
- [December 8 V2.7 Dominion training audit](audits/2026-12-08-v27-dominion-training.md) compares dummy difficulty, combat effort, payouts, and estimated recovery costs across early builds.
- [December 8 V2.5 aptitude balance assessment](audits/2026-12-08-v25-aptitude-balance.md) records the formulas, projections, and seeded activity comparisons.
- [December 5 character and combat mathematics](audits/2026-12-05-character-and-combat-mathematics.md) evaluates the alpha progression and combat rules.
- [November 30 solo staging baseline](audits/2026-11-30-solo-staging.md) records checks and measurements for an earlier candidate.
- [November 28 pre-alpha verification](audits/2026-11-28-pre-alpha-verification.md) records gameplay and deployment readiness evidence.
- [November 24 accessibility audit](audits/2026-11-24-accessibility.md) records audited revisions, findings, and verification limits.
- [Balance playtest results](audits/balance-playtests.md) preserves previous measurements and test conditions.

## Information ownership

| Reference                                                                                         | Owns                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [README](../README.md), [repository instructions](../AGENTS.md), and [changelog](../CHANGELOG.md) | Onboarding, persistent contributor instructions, and release history, respectively.                                  |
| Development                                                                                       | Architecture, commands, testing, storage, and server operations.                                                     |
| Gameplay                                                                                          | Implemented rules, including provisional alpha balance values.                                                       |
| Design                                                                                            | Interface patterns and accessibility requirements.                                                                   |
| Planning                                                                                          | Gameplay principles, design decisions and proposals, unresolved questions, execution roadmaps, and playtest records. |
| World                                                                                             | Canon, in-world accounts, what players have seen, and writing conventions.                                           |
| Audits and decision records                                                                       | Historical findings and measurements, and the rationale for recorded technical decisions.                            |

**Implemented** behavior is present in the checkout. **Approved direction** records an agreed design without settling every mechanic or release detail. **Proposed** mechanics are candidates. **Open** decisions need resolution. **Deferred** work is intentionally postponed. **Historical** records apply to their original revision, conditions, or decision.

Verify behavior against source and tests, commands against [package scripts](../package.json) and configuration, and storage against the [schema](../src/db/schema.ts) and [migrations](../drizzle/). When an approved requirement and the implementation differ, document both and identify the decision needed. See the [editorial conventions](development/workflow.md#maintain-documentation).
