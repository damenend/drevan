# Ruins V2 private alpha deployment and playtesting

**December 26, 2026 · Private playtesting active.** The maintainer confirmed that the existing browser session, saved progress and a fresh sign-in worked after activation. The first general feedback was positive, with no issue reported. The report did not identify a route, device or play duration. The [hands-on checklist](../planning/playtesting.md#ruins-v2-private-alpha-follow-up) tracks the remaining observations.

## Release evidence

[PR #136](https://github.com/damenend/drevan/pull/136) integrated Ruins V2 and Engineering Foundations. Its squash has the previous main tip as its only parent and the same tree as the tested merge. [Push CI](https://github.com/damenend/drevan/actions/runs/52048063480) passed validation and skipped deployment. The maintainer separately approved the rehearsal and controlled upgrade.

| Build                    | Commit                                     |
| ------------------------ | ------------------------------------------ |
| Previous `0.1.0-alpha.3` | `065876f5f53749f3a32b627709389937bf4605f7` |
| Deployed `0.1.0-alpha.4` | `dc347d568a58fd27d9a15ea3ee06222881343a3e` |

The clean build used Node 26.13.1 and Yarn 4.18.1. The [release checks](../development/testing.md#before-a-release) passed with 416 local test passes, two macOS lock skips and four compiled production passes. Disposable saves exercised a live Floor 1 trip, historical defeat, two-floor receipt, trade retries, session continuity and restoration.

The first encrypted backup belonged to an earlier alpha.3 build. The rehearsal started that matching build and checked the upgrade from the current alpha.3 build using isolated data and disposable sessions. Under the maintenance lock, the operator then stopped writes, captured a fresh game and session pair with the exact previous commit, and verified all three files byte for byte after an encrypted off-server restore. The second rehearsal used this fresh copy.

Migrations 0027–0031 and the catalog refresh passed. The live game matched the rehearsal, including equipment, inventory, reports, commerce and fishing. All four accounts and three historical reports were preserved. The fresh pair had zero active expeditions. The checker found zero unsupported saves. Session records and schema matched, and integrity and foreign keys passed. The service reported the deployed commit, loopback and private HTTPS returned 200, and the maintainer checked the game from an enrolled device. Both automation controls were paused at closeout.

**Recovery requires the matching prior game backup and build.** The old app refused the upgraded schema in rehearsal. Keep the backup location and encrypted snapshot ID in the private operator record. Obtain approval before restoring, explain the loss of writes since capture and use fresh sign-in by default. [Recovery procedure](../development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data)

## Automated observations on the deployed revision

These local checks used synthetic characters on macOS 26.7.3. No automated journey used an alpha account.

- The [Chromium suite](../development/testing.md) completed 195 scans and interactions with zero confirmed axe violations. Its report matched [R2.9d](r29d-player-acceptance.md) byte for byte. The same 53 contrast groups across 97 states and 612 occurrences need human review.
- The [two-floor journey](r29b-player-accessibility.md#cross-browser-observations) passed in Chromium 159, Firefox 159 and Playwright WebKit 27.2. Stale movement and a wall submission left player state and inventory unchanged. The journey mined, healed, changed floors, walked away from the Architect, returned to win, recalled, checked the receipt and re-entered Floor 2. All 69 primary checkpoints fit horizontally. The smallest movement target dimension was 30 CSS pixels.
- The Chromium browser zoom replay covered twelve captured states at 100%, 200%, 300% and 400%. All 48 fit the document width. At 400% the viewport was 320 × 240 CSS pixels. This measurement leaves visual contrast and individual controls for inspection.

### Keyboard follow-up

Use the [R2.9d keyboard procedure](r29d-player-acceptance.md#reproduce-the-comparison) on the deployed commit. At 200% root text, test three combat logs at 320 and 390 CSS pixels. Count a success when twelve Right Arrow presses reach the far edge and twelve Left Arrow presses return to the start, within one pixel.

| Engine                  | No added delay | 110 ms per press |
| ----------------------- | -------------: | ---------------: |
| Chromium 159.0.8154.113 |         6 of 6 |           6 of 6 |
| Firefox 159.0           |         6 of 6 |           6 of 6 |
| Playwright WebKit 27.2  |         0 of 6 |           6 of 6 |

Every trial kept focus on Combat actions during scrolling and returned to the disclosure with Shift+Tab. Plain Tab reached Descend, Mine, Engage, Activate Recall Beacon and Heal at Sanctum in Chromium and Firefox. WebKit skipped all five. Repeating with Option+Tab reached them. The journey activated controls directly after checking focus, so its completion alone cannot establish keyboard access.

### Native Safari practice

Use full keyboard navigation in Safari and the same revision on the Mac. In the guided practice, start on the unlock feedback, the final movement button beside the deposit, the boss heading, the Recall heading and the extraction result in turn. Press Tab once at each stop. Record the destination before trying Option+Tab. For the active and final logs, open the disclosure, Tab into Combat actions, compare short taps with a held arrow and check the return path at both widths.

The exercise uses offline snapshots with inactive forms. It tests focus and scrolling only. Keep the native result open until observed.
