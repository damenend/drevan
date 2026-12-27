# R2.9b player and accessibility review

**Keep acceptance open.** The automated journeys passed with the discovery feedback correction below. The next priority is native Safari keyboard access to the combat log. First-time player observation, assistive technology and physical devices still need hands-on checks.

Base [#131](https://github.com/damenend/drevan/pull/131) at `a5018903f6b05d9df60cb332c1628a1d546ab89e` on `epic/ruins-v2`. This review covers the [R2.9b gate](../planning/ruins-v2-implementation-roadmap.md#r29-gates). The repository had no open GitHub issues when checked on December 26, 2026. The [R2.8c manual checks](r28c-integrated-review.md#remaining-acceptance) and [independent Floor 1 milestone 6b](../planning/roadmap.md#6b-verify-floor-1-exploration-and-reduced-markers-medium) remain open.

## Incorrect discovery feedback

Open the same Primal Cobalt deposit in two tabs. Mine it in one, then submit the old Mine deposit button in the other. The server rejects the repeat and focuses the updated surroundings. The old page prefixed the rejection with **Success. Discovery.** Chromium also included those words in the accessible description of the player square. A blocked move and healing on a deposit had the same problem.

The [action service](../../src/services/ruins/ruins.ts) now marks successful cache and mining awards. The [route](../../src/routes/game/ruins.tsx) carries the award revision through the redirect. It displays the discovery label for that revision on the claimed square and drops an outdated award message when the expedition advances. A rejected action keeps its instructions under **Information**. The revision in the URL affects presentation only. Inventory, gold, progression and save formats are unchanged.

Three [HTTP cases](../../tests/game-routes.test.ts) reproduced the problem before the fix. They cover a cache, a refused award and competing mining submissions. The [Chromium runner](../../scripts/test-accessibility.mjs) checks that the outdated tab focuses the correction, shows depletion, removes Mine, preserves expedition state and inventory and still supports keyboard movement. It also follows the Recall Beacon shortcut with four potion types and verifies that Tab reaches its action.

## Repeatable checks

Use Node 26.13.1, Yarn 4.18.1 and the [browser setup](../design/accessibility.md#regression-procedure). Run on disposable data. The browser runner starts its own loopback server. Use a fresh directory for each report.

```sh
out=$(mktemp -d)
export NODE_ENV=test DATABASE_URL="$out/test.sqlite" SESSION_DB_PATH="" DOTENV_CONFIG_PATH="$out/absent"
yarn build
yarn node --import tsx --test tests/game-routes.test.ts tests/ruins-*.test.ts
DREVAN_A11Y_REPORT="$out/axe.json" DREVAN_A11Y_HTML_DIR="$out/html" yarn test:a11y
```

All 181 focused tests passed, including locked entry, independent floor visits, hidden encounters, invalid moves, repeat rewards, Recall, exit, draw and defeat. Chromium 159.0.8154.6 and axe-core 4.14.1 completed 195 scans with zero confirmed violations. The runner covers native forms without scripts, focus with scripts, missing images, text spacing, reduced motion, forced colors and enlarged logs.

### Inconclusive contrast results

Axe requested review of 612 occurrences across 97 scan states in 53 groups. Replaying the captured HTML in Chromium with the built stylesheet gave the following computed text and nearest opaque background colors. These ratios describe the underlying colors. Replay cannot establish contrast under every native control, image or interaction state.

| Controls               | Groups | Occurrences | Replay observation                                                                                                                                                                                                        |
| ---------------------- | -----: | ----------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirement symbols    |     20 |         521 | 305 met marks at 8.62:1 and 216 unmet at 5.68:1 against #171717. Check the status text as well as the symbols.                                                                                                            |
| Selects                |     19 |          77 | #e5e5e5 on #242424 gives 12.32:1. Native popup, background arrow and high contrast still need observation.                                                                                                                |
| Expanded defeat ledger |     14 |          14 | At 320 and 390 CSS px and 200% root text, ten cells were partially obscured and four contained short numbers. Scrolling exposed the columns. Text on #171717 measured 14.23:1 for ordinary text and 5.77:1 for modifiers. |

## Cross-browser observations

The following were separate controlled checks on macOS. They used synthetic saves and do not measure how a new player finds the controls.

1. Start a level 10 Vanguard at 34 HP with Sword +6, Armor +6, Wayfarer Band, a Shovel and Lesser Potions. On Floor 1 place a gold cache at square 1 and clear random enemies. Open two maps. Move east, replay the old move in the second tab, then move east again and descend.
2. On Floor 2, place a cobalt deposit at 2 and clear random enemies. Move east. Try Right toward wall 3 and separately submit 3 as an invalid destination. Mine, heal, ascend and descend. Check that failed requests preserve player state and supplies.
3. Set 57 HP and place the character at 47 with the Architect at 48. Verify concealment, approach, back away, return and engage with rolls fixed at zero. Open Battle log at 320 CSS px with 200% root text. Recall after victory. Confirm the receipt records a win with an incomplete Floor 2, then enter Floor 2 directly, check cooldown and walk out.

Chromium 159, Firefox 159 and Playwright WebKit 27.2 each completed the trip. All 69 recorded checkpoints fit horizontally at the tested portrait and landscape sizes. The smallest measured move target dimension was 30 CSS px. Chromium and WebKit used synthetic taps for selected actions. Firefox used clicks. Chromium’s accessibility tree exposed the cache award, correction, deposit, boss heading and battle HP changes. The forced-colors boss view retained the heading and focus border. These checks cannot establish actual speech, touch accuracy or system color behavior.

A separate Chromium profile used browser zoom at 100%, 200%, 300% and 400% on twelve captured states including entry, mining, stale feedback, boss, expanded logs, receipts and equipment. All 48 document widths fit. At 400% the 1280 × 960 viewport provided 320 × 240 CSS px. Local copies of Rajdhani and Roboto loaded. This checks reflow separately from enlarged root text.

### Keyboard difference to verify in Safari

- Chromium and Firefox reached Descend, Mine, Engage, Activate Recall Beacon and Heal at Sanctum from their respective preceding focus points. Playwright WebKit skipped these stops with plain Tab. Option+Tab reached them in a separate probe.
- With the defeat ledger expanded at 200% root text, Tab reached **Combat actions** in all three engines. In a desktop replay, twelve Right Arrow presses reached the far edge in Chromium and Firefox. In WebKit the horizontal offset stayed at zero at both 320 and 390 px. Horizontal wheel input reached the far edge in all three. The active victory log also stayed at zero in WebKit with arrow keys.
- Check native Safari with full keyboard navigation enabled. Record how focus enters and leaves the log and whether Damage and Modifiers can be read without a pointer. Keep the [previous WebKit finding](r28c-integrated-review.md#remaining-acceptance) open until verified.

## Hands-on acceptance record

Use a fresh disposable account for the first observation. Keep the route, controls and expected encounters out of the introduction. Offer only this prompt.

> Prepare for a trip into the Ruins. Explore as far as you feel comfortable, then get home and tell me what changed.

Record what the player tries first, pauses, any hint and the result before offering targeted checks. If a state never occurs, mark it unobserved and use a separate prepared save afterward. Keep guided results separate. For each session record the revision, input method, OS, browser, device, settings, actual behavior and remaining issue.

- [ ] Observe a first trip without hints. Ask what influenced preparation, how the player distinguished explored squares, when they chose to turn back and what they retained. Follow up on equipment trade-offs and recovery.
- [ ] With VoiceOver and Safari, then NVDA and Firefox on Windows, listen for position after consecutive moves, landmarks, discoveries, rejected actions, HP, equipment requirements, battle outcome, receipt and next action. Record missing or duplicate announcements.
- [ ] Repeat the Safari keyboard check above, including Shift+Tab and a visible route back to the map or receipt.
- [ ] On a physical phone and tablet in both orientations, check taps by walls, low-HP healing, stairs, optional fights, log scrolling, retreat, pinch zoom and OS text scaling.
- [ ] Check Windows High Contrast, real browser zoom and text sizing in the remaining browsers. Verify focus outlines, controls, select arrows, symbols and clipped columns.
- [ ] Review outstanding findings and the maintainer’s observations before sign-off. R2.9c release verification and activation are separate decisions.
