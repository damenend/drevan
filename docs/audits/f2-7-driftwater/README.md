# F2.7 Driftwater integration review

This review covers the Fishing V2 integration branch. The deployed alpha baseline remains documented at its original revision. [F2.0 baseline](../2026-12-15-f20-fishing-baseline.md)

## Baseline consumer dispositions

| Consumer                                       | F2.7 disposition                                                                                                                                                                                                                                     |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Driftwater route, templates and browser module | The authenticated route now casts with the V2 transaction. Native POSTs redirect to saved results. Enhanced casts and encounter actions read the same state in an HTML fragment. Cast net, its report, and the daily allowance controls are retired. |
| Save and session state                         | The V2 setup row stores habitat and the latest receipt, and encounter observations store terminal results. The two legacy daily-count columns remain readable for migration and rollback review. Old one-read session reports are ignored.           |
| Quarters Aptitudes and Ruins                   | The Luck preview describes the weight of eligible, Luck-sensitive ordinary catches. Ruins reward and Recall formulas are preserved.                                                                                                                  |
| Dev Admin                                      | The self-editing form exposes XP and gold. The production guard still denies access.                                                                                                                                                                 |
| Inventory and reservations                     | The existing shared reservation logic protects an equipped rod or hook. Explicit unequip makes the copy available again. Selected bait is unreserved and can become exhausted. Conventional equipment uses its existing slots.                       |
| Curious Emporium                               | V2 stock and buyback rules are preserved. The reserved-copy link points to setup at The Driftwater.                                                                                                                                                  |
| Initialization and protected paths             | The existing migration and seed checks preserve legacy inventory and validate V2 bindings. The release still requires the F2.9 application compatibility and deployment review.                                                                      |
| Navigation and access                          | Nexaris and The Reliquary keep their Driftwater entry points. The Driftwater links to the Journal, Emporium, and recovery during encounters. The game and expedition guards still apply.                                                             |
| Character progression and combat               | Fishing awards the saved catch, discovery, sighting, and combat XP. Hostile encounters use the shared battle report and current combat gear. Fishing tackle effects keep their aquatic scope.                                                        |
| Fixtures and historical analysis               | Current HTTP, browser, and compiled tests use V2 requests and storage. The historical V2 integrated playtests and v2.8 balance journeys still describe the former alpha rules. Run those against their recorded revisions.                           |

## Screenshots

Chromium captured these pages using the actual cast and encounter services with deterministic draws.

- [Ordinary catch at 1280 px](ordinary-desktop.png)
- [Ordinary catch at 320 px](ordinary-320.png)
- [Pending hostile encounter at 320 px](hostile-320.png)
- [Peaceful sighting at 320 px](peaceful-320.png)

The screenshots show the dedicated habitat and Aether Whale illustrations. Hostile encounters use the shared enemy artwork.

## Verification

- `yarn check` passed formatting, lint, types, and 225 tests. macOS skipped the Linux-only installed deployment-lock test. The fishing tests exercise fresh and upgraded saves, repeat seed, duplicate submissions across connections, rollback, full stacks, first discoveries, ecological knowledge, and terminal encounter rewards. The route tests also exercise retired forms, stale setup requests, session changes, the exact abundance threshold, atomic changes, unequip, and firsthand Journal configuration application.
- `yarn build` passed, including the tracked Sass and source map build. The compiled production suite passed all four tests. It restored a queued hostile encounter and the selected habitat after switching builds and restarting, then verified its persisted release and the SQLite integrity checks.
- `yarn test:a11y` passed 103 Chromium and axe scans plus interaction checks. Driftwater coverage includes 320 px, 390 px portrait, 844 × 390 px landscape, and desktop. Keyboard actions, focus, status text, system-color controls, disabled states, exhausted bait focus and recovery, concise tackle descriptions, JavaScript-disabled forms, back navigation, expired sessions, and interrupted responses were exercised by automation.
- Native screen-reader output, physical touch devices, and hands-on keyboard testing remain unverified. The saved screenshots and automated checks cover Chromium's rendering and browser interactions.

F2.8 owns timed playtests and tuning. It inherits the F2.5 combat and encounter findings and the F2.6 discovery pacing questions. F2.9 owns compatibility against the deployed alpha, its rollback rehearsal, and the controlled activation review. [Balance plan](../../planning/fishing-v2-balance-plan.md) · [Release gates](../../planning/fishing-v2-implementation-roadmap.md#f29-release-candidate-and-deployment)
