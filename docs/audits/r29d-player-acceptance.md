# R2.9d Ruins V2 player acceptance

**December 26, 2026 · Ready for release preparation.** The maintainer reported playing Ruins V2 and finding no blockers. The maintainer moved the remaining hands-on checks to [private alpha follow-up](../planning/playtesting.md#ruins-v2-private-alpha-follow-up). The playtest report did not specify a build, device or route. It supplies no first-time player or assistive technology observations.

The [R2.8c presentation review](r28c-integrated-review.md#remaining-acceptance) and [R2.9b player review](r29b-player-accessibility.md#hands-on-acceptance-record) retain their original checklists. Use the private alpha list to track the deferred work. The [R2.9a balance comparison](r29a-integrated-balance.md) and the playtest report give no reason to change gameplay in this step. No application code changed.

## What the keyboard test showed

[Earlier WebKit tests](r29b-player-accessibility.md#keyboard-difference-to-verify-in-safari) found that the focused combat table stayed at its left edge. A repeat on the [PR #133 merge](https://github.com/damenend/drevan/pull/133) at `2870b579ca482bfb6c1c335befaafd9008d4852f` found that the time between keydown and keyup affected scrolling. Each result below counts the cases that reached the right edge and returned to the left edge. Each column covers three logs at two widths per browser.

| Browser on macOS        | No added delay | 110 ms per press |
| ----------------------- | -------------: | ---------------: |
| Chromium 159.0.8154.113 |         6 of 6 |           6 of 6 |
| Firefox 159.0           |         6 of 6 |           6 of 6 |
| Playwright WebKit 27.2  |         0 of 6 |           6 of 6 |

In the six rapid WebKit trials, five stayed at zero and one moved 40 of 316 CSS pixels. With 110 ms presses, the defeat receipt scrolled the full 316 pixels at 320 px and 246 pixels at 390 px. In all 36 trials the table region kept focus during scrolling, the document fit its width and Shift+Tab returned to the disclosure.

**Keep native Safari first on the follow-up list.** The replay shows the columns can be reached in WebKit under one timing condition. It leaves ordinary Safari key presses and the separate skipped Tab stops unresolved. Safari remote automation was disabled and stayed disabled. No keyboard override was added.

## Reproduce the comparison

Use Node 26.13.1 and Yarn 4.18.1 on a clean checkout of the revision above. Use only synthetic fixtures and keep the captured HTML local. Follow the [browser setup](../design/accessibility.md#regression-procedure).

```sh
out=$(mktemp -d)
yarn install --immutable
yarn build
DREVAN_A11Y_REPORT="$out/axe.json" DREVAN_A11Y_HTML_DIR="$out/html" yarn test:a11y
```

1. Replay the captured `victory-battle-log` (one action), `expedition-final-log-enlarged-320` or `-390` (three actions) and `expedition-long-combat-ledger` (57 actions). Serve the built stylesheet, page accessibility module, applicable Ruins map module and local images. Block external requests.
2. Use 320 × 768 and 390 × 768 CSS pixels, 200% root text and reduced motion. Reload before each trial. Focus the battle disclosure, press Enter, wait for the named region to become focusable and press Tab.
3. Use Playwright to press Right Arrow 12 times, wait 650 ms and measure the region's horizontal scroll offset. Repeat with Left Arrow. Check both edges within one CSS pixel, document width and focus. Press Shift+Tab to check the return path. Repeat with `delay: 110` on each arrow press.

The Chromium run completed 195 scans and interactions with no confirmed axe violations. Its JSON matched the R2.9b report byte for byte. The same 53 groups require manual contrast review across 97 states and 612 occurrences. They cover 20 groups of requirement symbols, 19 groups of selects and 14 groups of combat cells. The [earlier contrast measurements](r29b-player-accessibility.md#inconclusive-contrast-results) describe sampled colors. Native controls and real high contrast remain unverified.

## Release boundary

The hands-on deferral resolves the scheduling decision for player review. The [R2.9c release checks](r29c-release-readiness.md#before-any-release) for the actual running and integrated builds, verified off-server recovery and controlled deployment still apply. The previous application cannot open the upgraded game. A restore requires the matching backup and build and loses all later progress. Follow the [integration procedure](../planning/fishing-v2-implementation-roadmap.md#integration-and-activation) to pause both automation controls before a production merge. Version selection, merging into `main` and activation each remain separate maintainer decisions.
