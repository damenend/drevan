# R2.8c integrated visual review

**Recommendation.** Keep visual acceptance open. The candidate contains the final battle log within the receipt at enlarged text. Observe how players find actions below the map and compare equipment before making broader layout changes.

Reviewed [`04b96ea`](https://github.com/damenend/drevan/commit/04b96eaf40ced5523fc31ba0d0306a73c1511d6d) on `epic/ruins-v2` after [artwork and worldbuilding](https://github.com/damenend/drevan/pull/128) and [aquatic signature buyback](https://github.com/damenend/drevan/pull/129). This updates the [R2.8a review](r28a-ruins-ux.md#r28b-and-r28c) and [frontend audit](r28a1-frontend-architecture.md). The [roadmap](../planning/ruins-v2-implementation-roadmap.md#r29-gates) keeps release readiness separate.

## 1. Final battle log reflow

**On the reviewed base, opening the final battle log widens the entire defeat receipt.** At 320 CSS px and 200% root text, the document expands from 320 to 584 px in Chromium, Firefox and WebKit. The heading, instructions and table extend off the right edge. Keyboard users also lose the named scroll region for the combat table. Normal text and the active expedition log fit the page in the same test.

1. Reuse the [Hemovore defeat fixture](../../scripts/test-accessibility.mjs) with a final battle on Floor 2. Set the viewport to 320 × 768 and root text to 200%.
2. Compare the document width with the log closed and after pressing Space on **Battle log**. Tab into the table and check its accessible name and scroll behavior.
3. Repeat at 390, 480, 560 and 640 px. At 200% the first three still produced a 584px document. At 640 the document fit. The original automated checks exercised enlarged text at 640 and the expanded ledger at 320 separately.

| Chromium at 320 px                                                    | Document | Table wrapper | Table contents | Keyboard stop                |
| --------------------------------------------------------------------- | -------: | ------------: | -------------: | ---------------------------- |
| [Original receipt](r28c-integrated-review/broken.jpg)                 |      584 |           552 |            552 | Absent                       |
| [Updated receipt](r28c-integrated-review/bounded.jpg)                 |      320 |           256 |            552 | Combat actions               |
| [Updated receipt scrolled right](r28c-integrated-review/scrolled.jpg) |      320 |           256 |            552 | Damage and modifiers visible |

The implicit column in [`.ruins-summary`](../../src/scss/pages/_ruins.scss) grows to the table’s minimum width. The [table wrapper](../../src/scss/components/_table.scss) then has no local overflow for the [keyboard helper](../../src/client/page-accessibility.ts) to detect. The updated receipt uses `grid-template-columns: minmax(0, 1fr)` so the grid column can shrink below the table’s minimum width. The original scroll behavior and focus helper now apply within that column.

**Regression coverage.** The [browser suite](../../scripts/test-accessibility.mjs) checks real table overflow and the named **Combat actions** region at 320 and 390 px with the final log open and 200% root text. It tabs into the table, checks Right Arrow scrolling and verifies removal of the extra Tab stop at 1280 px. The original stylesheet reproduced the page overflow with the expanded test case.

**Recheck on the rebuilt stylesheet.** All 160 layout observations fit the page, including the active battle and expanded receipt. At 320 px, Right Arrow reached the last column in Chromium and Firefox. Playwright WebKit focused the region but required horizontal wheel input to reach that column. With JavaScript disabled, the open receipt fit at 320 and 390 in all three engines and horizontal wheel input reached the right edge at 390. Native Safari keyboard behavior remains open.

## 2. Check with players

- **Finding an action below the map.** [On arrival at 320 × 768](r28c-integrated-review/mining-focus.jpg), the deposit name is visible and Mine deposit starts at y=827. At 390 × 844 Mine starts at 897 and [Engage](r28c-integrated-review/boss-390.jpg) at 921. At 1280 × 768 they start at 255 and 279. The [landscape layout](r28c-integrated-review/mining-844land.jpg) also brings the action into view. In Chromium and Firefox, Tab from the last move reaches Mine. Have a new player locate it without hints before considering another shortcut or changing map scale.
- **Comparing gear at high magnification.** The [expanded Kraken’s Grasp row](r28c-integrated-review/grasp.jpg) shows +4 Attack Power and −5 percentage points of Surge Chance against Surge Conduit. Current and proposed values agree with the changes. The closed row grows from 392 px at 320 wide to 1,465 px with 200% root text in Chromium. The icon and gap leave 136 px for the description, splitting “Requirements” inside the word. Keep the signed changes visible. Try a smaller icon or stacked details only if players lose the connection between gear and actions. No extra comparison heading is needed.
- **Artwork and copy.** The [Locations chapter](r28c-integrated-review/locations.jpg) gives context without delaying entry or treatment. The three illustrations decoded and have scene descriptions. The [calibration note](r28c-integrated-review/note.jpg) appears on examination. The Architect’s portrait URL stayed absent through discovery, and walking away removed Engage. The Resonance Drone and Hemovore portraits accompany their reports. A separate Chromium run stepped through all twelve opponents. Each requested its own 256px portrait only after battle and displayed it at 48px. Navigation from Locations to The Ruins also worked with images and JavaScript disabled. Keep the numbered floors pending any separate naming decision.

## Matched screenshots

Chromium captures start at the top of the document and include content below the initial 768px viewport. Measurements above distinguish what fits initially. The arrival image preserves the actual viewport. Widths are in CSS pixels.

| Journey                     | Narrow                                          | Intermediate                                    | Desktop                                           |
| --------------------------- | ----------------------------------------------- | ----------------------------------------------- | ------------------------------------------------- |
| Entry with Floor 2 unlocked | [320](r28c-integrated-review/entry-320.jpg)     | [640](r28c-integrated-review/entry-640.jpg)     | [1280](r28c-integrated-review/entry-1280.jpg)     |
| Return stairs               | [320](r28c-integrated-review/stairs-320.jpg)    | [640](r28c-integrated-review/stairs-640.jpg)    | [1280](r28c-integrated-review/stairs-1280.jpg)    |
| Primal Cobalt deposit       | [320](r28c-integrated-review/mining-320.jpg)    | [640](r28c-integrated-review/mining-640.jpg)    | [1280](r28c-integrated-review/mining-1280.jpg)    |
| Optional boss               | [320](r28c-integrated-review/boss-320.jpg)      | [640](r28c-integrated-review/boss-640.jpg)      | [1280](r28c-integrated-review/boss-1280.jpg)      |
| Active battle log           | [320](r28c-integrated-review/active-320.jpg)    | [640](r28c-integrated-review/active-640.jpg)    | [1280](r28c-integrated-review/active-1280.jpg)    |
| Defeat and recovery link    | [320](r28c-integrated-review/defeat-320.jpg)    | [640](r28c-integrated-review/defeat-640.jpg)    | [1280](r28c-integrated-review/defeat-1280.jpg)    |
| Final battle log open       | [320](r28c-integrated-review/ledger-320.jpg)    | [640](r28c-integrated-review/ledger-640.jpg)    | [1280](r28c-integrated-review/ledger-1280.jpg)    |
| Sanctum revival             | [320](r28c-integrated-review/revive-320.jpg)    | [640](r28c-integrated-review/revive-640.jpg)    | [1280](r28c-integrated-review/revive-1280.jpg)    |
| Accessory comparison        | [320](r28c-integrated-review/inventory-320.jpg) | [640](r28c-integrated-review/inventory-640.jpg) | [1280](r28c-integrated-review/inventory-1280.jpg) |
| Emporium accessories        | [320](r28c-integrated-review/buy-320.jpg)       | [640](r28c-integrated-review/buy-640.jpg)       | [1280](r28c-integrated-review/buy-1280.jpg)       |

## Baseline evidence and limits

On macOS with Node 26.13.1 and Yarn 4.18.1, `yarn test:a11y` completed 192 Chromium scans and browser checks with zero confirmed axe violations. All 39 inconclusive groups involved contrast on requirement symbols or selects (598 occurrences across 95 states). Sampled Buy marks on #171717 measured 8.62:1 for met and 5.68:1 for unmet. The sampled select text against the flat background measured 12.32:1. These samples leave background images, other states and native high contrast open. [Forced colors simulation](r28c-integrated-review/mining-1280forced.jpg)

The separate journey measured the ten screens above with local copies of Drevan’s Rajdhani and Roboto fonts. Chromium 159, Firefox 159 and Playwright WebKit 27.2 each ran at 320, 640 and 1280 px and at 320 with 200% root text. Chromium added 390 × 844, 844 × 390, increased text spacing at 390, and forced colors at 1280. Of 160 layout observations, only the three enlarged final logs had page overflow. The smallest measured movement button width was 30 px. The WebKit matrix used build 2370. Desktop build 2388 reproduced the keyboard and receipt results. The browser suite and these observations are separate.

For reproduction, seed disposable saves. Use a level 20 Arcanist with 43 HP, Surge Conduit, Sword +7, Armor +7, a Shovel, a Recall Beacon, four potion types and Floor 2 unlocked. Protect Kraken’s Grasp, inspect Buy and Locations, then enter Floor 2 directly. From square 1 move right to a cobalt deposit at 2. Examine the apparatus at 42, approach the boss from 47 and back away, then fight a Resonance Drone at 9. For the defeat receipt, use the test fixture’s 1 HP, 210 XP and Hemovore at 2 from square 1 with equipment and aptitudes cleared and rolls fixed at zero. Use Revive at Sanctum. Positions and encounters were controlled to reach these states. This run does not measure difficulty or unprompted navigation.

## Remaining acceptance

- [ ] Verify final log scrolling in native Safari. In Playwright WebKit, Tab from the last move went to the document body and Tab from the defeat heading reached Battle log. Chromium and Firefox reached Mine and the revival link respectively. Repeat with full keyboard navigation enabled and check visible focus throughout.
- [ ] Check VoiceOver with Safari and a Windows screen reader. Listen for repeated movement, discoveries, modifier units, class and level eligibility, HP and the final outcome.
- [ ] On physical phone and tablet, try walls, low-HP healing, stairs, bypass and scrolling the log in both orientations. Check OS text scaling, pinch zoom, actual desktop zoom through 400% and Windows High Contrast.
- [ ] Observe an unprompted trip, recovery and trade. Ask the player to explain the equipment trade-off and decide whether to engage or retreat. Record hints and review findings with the maintainer before sign-off.

[Manual procedure](../design/accessibility.md#regression-procedure) · [Original open checks](r28a-ruins-ux.md#outstanding-manual-acceptance)
