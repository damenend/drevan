# Drevan documentation

Use this index to find the guide that owns the information you need. The [project README](../README.md) introduces the game. [Repository instructions](../AGENTS.md) govern coding-agent work.

## Develop Drevan

- [Run Drevan locally](development/getting-started.md) for installation, setup, and a first account.
- [Application architecture](development/architecture.md) to find where requests, game rules, rendering, and tests live. The [rendering migration checklist](development/rendering-migration.md) records page contracts and baseline checks.
- [Contributor workflow](development/workflow.md) for coding, formatting, validation, hooks, dependency updates, and documentation maintenance.
- [Testing Drevan](development/testing.md) for test commands, fixtures, troubleshooting, and release checks.
- [Release Drevan](development/releases.md) for versioning, changelog, CI, and the release checklist.
- [Database development](development/database.md) for migrations, catalog changes, inspection, and recovery.
- [Deploy Drevan to DigitalOcean](development/deployment.md) for first server setup, private HTTPS, and verification.
- [Update or roll back Drevan](development/deployment-updates.md) for the manual release switch and verified backups.
- [Troubleshoot and recover Drevan](development/deployment-recovery.md) for diagnosing failures, restoring a backup, and maintaining the server.

## Work on the game

- [Gameplay rules](gameplay/README.md) routes character, combat, economy, and activity changes to the relevant reference.
- [Design system](design/design-system.md) defines visual intent and reusable interface patterns.
- [Accessibility guide](design/accessibility.md) covers requirements, browser checks, and manual verification.
- [Lore](world/lore.md) records the current setting, surviving accounts, deliberate mysteries, and the scope of future creative review.
- [Writing guide](world/writing-guide.md) covers narrative and functional copy. [Terminology](world/terminology.md) records approved names, capitalization, and gameplay vocabulary.

## Plan and verify

- [Gameplay philosophy](planning/gameplay-philosophy.md) defines the durable vision, design principles, and progression pillars.
- [Gameplay roadmap](planning/roadmap.md) owns the release and gameplay sequence, milestone status, and exploratory feature proposals.
- [Character progression and itemization V2](planning/character-progression-and-itemization-v2.md) records the proposed redesign, alternatives, and balance questions.
- [Open design questions](planning/open-questions.md) records unresolved choices and provisional ideas.
- [Gameplay playtesting](planning/playtesting.md) owns the gameplay freeze procedure, the extended solo alpha, and methods for focused gameplay checks.
- [Launch architecture](planning/launch-architecture.md) owns alpha access, service and data design, and the [future public HTTPS cutover](planning/launch-architecture.md#public-https-cutover-plan).
- [Alpha deployment automation plan](planning/deployment-automation.md) owns the proposed delivery workflow and its verification gates.
- [Character statistics and combat mathematics audit, December 5, 2026](audits/2026-12-05-character-and-combat-mathematics.md) evaluates the existing character and combat model.
- [Solo staging baseline, November 30, 2026](audits/2026-11-30-solo-staging.md) records the frozen release checks, current balance measurements, and first manual session plan.
- [Pre-alpha verification, November 28, 2026](audits/2026-11-28-pre-alpha-verification.md) records gameplay and deployment readiness evidence.
- [Accessibility audit, November 24, 2026](audits/2026-11-24-accessibility.md) records the audited revisions, findings, and verification limits.
- [Balance playtest results](audits/balance-playtests.md) preserves previous measurements and their test conditions.

## Information ownership

[Package scripts](../package.json) and tool configuration define commands. The [schema](../src/db/schema.ts) and [migrations](../drizzle/) define storage. Source and tests show what the game implements. Gameplay references record implemented behavior and established rules. Sass defines implemented tokens and styles. The design and accessibility guides define interface expectations. Lore owns the current setting and terminology owns naming. The gameplay philosophy owns durable design direction. The roadmap tracks priorities and the status of commitments and proposals. Open questions and audits record design candidates and evidence, respectively.

When these sources disagree, inspect the implementing code, tests, and documented intent. Record the discrepancy and identify the decision needed before changing an approved requirement.
