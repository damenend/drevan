# Compact Quarters header verification

The baseline is epic tip `5a061062095a7875b8bc9f932a01d196bf29d549`, which includes PR #99. Phase B step 5b covers the compact header portion of A6. [Shared collection PR](https://github.com/damenend/drevan/pull/99) · [Phase A findings](r28a1-frontend-architecture.md#prioritized-findings)

## Matched captures

Headless Chromium 159.0.8154.6 on macOS used cached Roboto and Rajdhani, with both font families confirmed loaded. Each capture begins at scroll position zero. Both revisions use the same disposable catalog and level 2 Unaligned character with 60 lifetime XP, 12,345 gold, starter supplies and an equipped Wayfarer Band. The band adds 5 maximum HP. All measurements are rounded CSS pixels from the top of the viewport. The control needs scrolling if any part sits below the viewport. All section links and headings fit in both revisions.

| Viewport and view    | Captures                                                                                                            | Section links | Section heading | First control                    | Control needs scroll |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------: | --------------: | -------------------------------- | -------------------- |
| 390 × 844 Overview   | [Before](r28a1-quarters-header/overview-390-before.png) · [After](r28a1-quarters-header/overview-390-after.png)     |     296 → 296 |       351 → 351 | 477 → 477 (Aptitudes shortcut)   | No → No              |
| 390 × 844 Inventory  | [Before](r28a1-quarters-header/inventory-390-before.png) · [After](r28a1-quarters-header/inventory-390-after.png)   |     296 → 264 |       351 → 319 | 419 → 387 (Category select)      | No → No              |
| 390 × 844 Equipment  | [Before](r28a1-quarters-header/equipment-390-before.png) · [After](r28a1-quarters-header/equipment-390-after.png)   |     296 → 264 |       351 → 319 | 395 → 363 (equipment bonus help) | No → No              |
| 390 × 844 Aptitudes  | [Before](r28a1-quarters-header/aptitudes-390-before.png) · [After](r28a1-quarters-header/aptitudes-390-after.png)   |     296 → 264 |       351 → 319 | 832 → 800 (Luck input)           | Yes → No             |
| 1440 × 900 Overview  | [Before](r28a1-quarters-header/overview-1440-before.png) · [After](r28a1-quarters-header/overview-1440-after.png)   |     208 → 208 |       263 → 263 | 389 → 389 (Aptitudes shortcut)   | No → No              |
| 1440 × 900 Inventory | [Before](r28a1-quarters-header/inventory-1440-before.png) · [After](r28a1-quarters-header/inventory-1440-after.png) |     208 → 208 |       263 → 263 | 307 → 307 (All category link)    | No → No              |
| 1440 × 900 Equipment | [Before](r28a1-quarters-header/equipment-1440-before.png) · [After](r28a1-quarters-header/equipment-1440-after.png) |     208 → 208 |       263 → 263 | 307 → 307 (equipment bonus help) | No → No              |
| 1440 × 900 Aptitudes | [Before](r28a1-quarters-header/aptitudes-1440-before.png) · [After](r28a1-quarters-header/aptitudes-1440-after.png) |     208 → 208 |       263 → 263 | 672 → 672 (Luck input)           | No → No              |

The narrower management views gain 32px before the first control. On desktop the resource column with the maximum HP breakdown already sets the summary height. The smaller identity fits within that height. The comparison keeps the meter and its full description.

![Baseline Aptitudes at 390 by 844 with the Luck input cut off at the fold](r28a1-quarters-header/aptitudes-390-before.png)
![Compact Aptitudes at the same size with the Luck input fully visible](r28a1-quarters-header/aptitudes-390-after.png)

## Verification

The server chooses the summary class from the active Quarters view. Local Sass reduces the portrait width, gaps and wrapping overhead. The HP meter, maximum HP description, URL handling, navigation order and form markup keep their existing contracts. Inventory still supplies the resources players need when using a potion, Equipment shows current and maximum HP alongside the gear bonus, and Aptitudes keeps level and progression visible beside its point allocation flow.

The route regression checks one summary and one HP meter on each section, current-page links and the selected panel. The browser regression checks the equipped HP breakdown with simulated 200% root text and under forced colors. [Route tests](../../tests/game-routes.test.ts) · [Browser suite](../../scripts/test-accessibility.mjs)

With the same local fonts, a separate disposable browser run checked 320px, 844 × 390 landscape, and widths of 575–577px around the summary’s column transition. It combined 320px, 200% root text and emulated forced colors. The fixture used a 40-character unbroken name, 987,654,321 gold, capped XP, low HP and a maximum HP bonus. The summary reflowed without horizontal page overflow, and the meter kept both description targets. Inventory showed both the filtered empty state with a clear link and the empty inventory state.

Keyboard checks covered Tab and Shift+Tab through the section links, visible focus, Enter to open Equipment, unequipping and equipping the band, using a potion while injured, and reviewing and confirming an aptitude allocation. Focus landed on each returned result. The repository browser suite also exercises native Inventory forms with JavaScript disabled. These checks used desktop headless Chromium. Real browser zoom, physical touch devices, system high contrast, cross-browser rendering and screen reader announcements remain manual checks.
