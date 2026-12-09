# Drevan changelog

## Unreleased

## 0.1.0-alpha.2

Prepared for the next private alpha. The V2.7 gameplay and usability review is complete. Candidate selection and publication are separate maintainer decisions. [Readiness assessment](docs/audits/2026-12-08-v27-integrated-gameplay.md#v28-candidate-readiness)

### Added

- Natural Attack Power and maximum HP growth. Current HP carries across level gains and is capped by the current maximum.
- Luck, Dexterity, and Endurance. Earn one Aptitude Point per level after level 1, preview allocations in The Quarters, and reset them for free between expeditions.
- New weapon and armor tiers, class weapons, accessories, and visible rarity labels. Pick up early gear in The Ruins or buy it at Curious Emporium. The catalog also includes equipment through level 100 and two higher-capacity healing potions.

### Changed

- Class selection unlocks at level 3. Natural progression and aptitudes replace the former attribute allocation system.
- Numbered equipment names, separate Emporium Buy and Sell views, responsive inventory and shop lists, and transaction drafts that persist while browsing categories and pages.
- Potion listings in The Quarters, Curious Emporium, and The Ruins show effective capacity and the Endurance bonus. Potion use reports actual HP restored, limited to missing HP.
- Dominion and The Ruins share the V2 combat calculations. Expedition reports and summaries reflect saved HP, level gains, rewards, and equipment drops.
- Production checks startup schema and required catalog entries. The compiled runtime and browser suites exercise startup, persistence, and player flows.

### Security

- Public homepage and sign-in rate limits. [Authentication reference](docs/development/architecture.md#requests-authentication-and-sessions)

### Upgrade and rollback

- Record the running SHA and stop writes during the maintenance window. Verify consistent game and session backups locally and off-server. Compare the running revision with the approved release to identify pending migrations. A pre-V2 save may need the equipment rename (0019), natural progression (0020), equipment and rarity (0021), and aptitudes (0022). Run pending migrations before the catalog seed. The seed preserves matching item IDs and can clear ineligible equipment slots. [Database upgrade notes](docs/development/database.md#review-existing-player-data) · [Update procedure](docs/development/deployment-updates.md)
- Keep the current session store and signing secret for successful upgrades. Where the old release cannot use the upgraded data, roll back to the matching earlier release and verified pre-upgrade snapshot. A restore discards progress since that snapshot. [Recovery procedure](docs/development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data)

## 0.1.0-alpha.1

Initial solo staging baseline. The server renders typed pages, shows build identity in compiled startup logs, supports enhanced and native Driftwater forms, and runs the production and accessibility checks in CI. [Solo staging record](docs/audits/2026-11-30-solo-staging.md#release-verification)
