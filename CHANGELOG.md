# Drevan changelog

## Unreleased

## 0.1.0-alpha.4

Activated in private alpha on December 26, 2026. [Deployment and playtest record](docs/audits/2026-12-26-alpha-4-private-playtest.md) · [Hands-on checks](docs/planning/playtesting.md#ruins-v2-private-alpha-follow-up)

### Ruins V2

- Unlock Floor 2 at the stairs, return directly on later trips, mine deposits and choose whether to face special enemies and the Containment Architect. Expedition summaries show the floors visited and the final encounter when a fight ends the trip.
- The Reliquary now collects location artwork. The Ruins has new portraits, map guidance and discovery feedback.

### Combat, equipment and trade

- Compare equipment before buying or equipping it and review purchases and sales before confirming. Recent transactions let you check a receipt after an interrupted response.
- Rangers gain Piercing Shot in place of Precision. It ignores 25% of the target’s Defense before equipment bonuses. Arcanists now have a 20% base chance to trigger Arcane Surge. New equipment can improve class passives and several stats at once.
- Curious Emporium now buys aquatic signature gear. Protect a stack to keep even your last unequipped copy safe. Retry an interrupted confirmation from the same order to avoid repeating the transaction.

### Upgrade and rollback

- Plan downtime for a controlled update from the Fishing V2 baseline. Stop writes and verify matching game and session backups locally and off-server. Run `yarn db:migrate` for migrations 0027–0031, then `yarn db:seed` to refresh the catalog. Retain the session store and signing secret for the upgrade.
- Active Floor 1 expeditions keep their saved maps. Check migrated trips before reopening the game. Stop for investigation if the migration fails or the expedition checker reports unsupported saves. [Save checks](docs/development/deployment-recovery.md#check-saved-expeditions)
- The previous app cannot start on the migrated game. Restore the matching prior game backup and build only after reviewing the loss of all progress since capture. Default to fresh sign-in. [R2.9c rehearsal and remaining checks](docs/audits/r29c-release-readiness.md)

## 0.1.0-alpha.3

Deployed to private alpha on December 17, 2026. [Deployment record](docs/audits/2026-12-17-f2-9b-alpha-deployment.md) · [Release readiness](docs/audits/2026-12-17-f2-9a-release-readiness.md)

### Added

- Cast without a daily limit at Nexaris Spring, Kinetic Reservoir, Desolate Strait, and Spectral Sea. Catches reduce ordinary bite chances in that habitat until abundance replenishes on the next Central calendar day.
- Buy and select rods, hooks, and bait. Tackle and bait affect eligible catches and encounters, and some setups preserve bait.
- Engage or release aquatic hostiles, earn signature equipment, and record peaceful sightings and discoveries in the Fishing Journal.

### Changed

- Common and Uncommon ordinary catches now award 3 and 8 base XP respectively. First-discovery and rarer catch rewards retain their existing values.
- Nexaris, The Quarters, shops, the Journal, recovery, and combat results have clearer navigation and task flows. Fishing includes keyboard and result-focus improvements and a native form path.
- The engineering audit tightened input handling, request and database boundaries, and verification coverage. The local Admin playtest page was retired. [Engineering audit](docs/audits/2026-12-16-engineering-audit.md)

### Upgrade and rollback

- Stop writes and verify paired game and session backups locally and off-server. Apply migrations 0023–0026 in order, then run the required catalog refresh. The refresh binds Murkfin, Glassscale, and Astral Koi in place to preserve their numeric item IDs and owned quantities. Legacy cast counters stay in the save. Fishing V2 starts recording new activity when characters play. [Database upgrade notes](docs/development/database.md#fishing-v2-catalog-refresh)
- Retain the session store and signing secret for the forward update. Plan recovery with the matching prior build and verified pre-upgrade database pair. A paired restore discards progress since the snapshot and requires operator authorization. [Recovery procedure](docs/development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data)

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
