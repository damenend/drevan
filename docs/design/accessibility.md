# Drevan accessibility guide

Build and evaluate player-facing flows against WCAG 2.2 Level AA. Use the [design system](design-system.md) for visual and component patterns. The [November 24 audit](../audits/2026-11-24-accessibility.md) records earlier findings, remediation, and evidence gaps. Automated checks cover part of the target. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Structure, names, and focus

- Use one descriptive page `h1`, a descriptive document title, a main landmark, and the shared skip link to focus main. Name navigation landmarks by purpose when a page has more than one.
- Start with native links, buttons, fields, tables, headings, and disclosures. Use ARIA for missing context and preserve visible action words in accessible names. Label fields and group related choices with a fieldset and legend. Connect instructions and errors using `aria-describedby`.
- Keep DOM order aligned with reading and keyboard order. Check Tab, Shift+Tab, Enter, and Space. Provide visible focus that stays in view. Distinguish states with text, symbols, underlines, or native indicators alongside color.
- Provide meaningful text alternatives for informative images and empty alt text for decorative images or when adjacent text provides the equivalent. Use captions for added context.

Nexaris uses a named destination navigation landmark with group headings and native lists. Keep its visual column order aligned with Tab order and keep each link understandable without its description. Check that narrow reflow preserves the separate main navigation landmark and native logout control.

Use the shared native disclosure styles. Test Enter and Space activation, Tab and Shift+Tab order, focus visibility, decorative chevrons, forced colors, and enlarged summary text. Closed disclosures keep their descendants out of the keyboard order. For nested help, keep names specific to the corresponding control.

## Forms, feedback, tables, and meters

Explain errors in words near the affected control and preserve safe input where the existing flow supports it. Give a recovery action when one exists. Mark a concise server-rendered result with `tabindex="-1"` and `data-result-focus`. The [shared page script](../../src/client/page-accessibility.ts) focuses that result. Use a polite status region for relevant in-page updates, such as live cart validation. Use the [shared Notification component](../../src/views/components/Notification.tsx) for visible semantic feedback. Its label communicates severity alongside color. A notification that receives focus, is described by a focused heading, or has its text echoed by an existing live region needs only that one announcement path. Reserve assertive live announcements for urgent dynamic updates when focus stays elsewhere. Verify repeated updates with a screen reader.

Use native tables with scoped row and column headers for the combat ledger and Registry. Put tables that need horizontal scrolling in a local wrapper with `data-scroll-label`. The shared script gives only overflowing wrappers a named region and a keyboard stop. After inserting a server-rendered fragment, refresh the shared table observer so it releases the previous wrappers and tracks the current tables.

Use unordered lists for item collections, with an explicit list role where hidden markers can remove list semantics in Safari. Keep item information before its contextual values and controls in the DOM. Give quantity inputs item-specific labels. Provide a visible check or cross and accessible status text for each gear requirement. Check list navigation, long item names, large values, reflow, and focus at narrow widths. Verify requirement symbols and rarity labels in forced colors. [Item presentation](design-system.md#character-management)

For paged item collections, label workflow, category, and page navigation distinctly. Below the collection breakpoint, use a labeled native category select and its GET submit button. The responsive link row and form share one navigation landmark. Keep the hidden variant out of the focus order. Mark the current view, category, and page in markup. Give filter and pager links a heading destination and check focus after a redirect, an empty result, and a page correction. In Emporium, check that the selected-items bar leaves focused elements and the last content reachable. Test its flow layout when the viewport shrinks, and check focus after opening review, removing its last line, and returning to checkout. Check buy and sell totals with keyboard and screen reader while changing quantities and views.

Use the [native resource meter](../../src/views/components/ResourceMeter.tsx) for bounded values. Supply a visible label and exact count, and use native value and maximum attributes. Show low HP with a Critical label alongside the changed fill.

The Driftwater uses a qualitative native abundance meter with a text label and a reset description. An in-place ordinary cast keeps keyboard focus on **Cast line** and announces a short result in a polite status region. When a hostile decision replaces the cast button or encounter resolution or dismissal removes the focused button, move focus to the result heading and let that heading announce the change. Exhausted bait is described from the focused result heading, with the switch to unbaited fishing next in the Tab order. Tackle selectors use short effect descriptions and native disclosures for comparison lists. Put the pending player HP meter just before the encounter actions. The Journal keeps the count in the habitat summary and expands habitats with matching results after a filter submission. After a network failure, focus the recovery message with its refresh link. [Driftwater module](../../src/client/driftwater.ts)

## Maps and combat reports

In The Ruins, focus the player square on entry, after stair travel, and after ordinary movement. On the move that first unlocks Floor 2, focus the unlock message beside the new descent button. The entry-floor selector and staircase actions use native forms. It describes the current tile and feedback. Arrow keys focus destinations relative to that square. Enter or Space submits the focused move. All legal moves stay in the native Tab order, and without JavaScript the adjacent buttons remain usable directly. The Map markers disclosure lists known landmarks and the coordinates and types of visible obstacles. Walls and flooded squares use distinct symbols alongside their color and have no movement button. Fixed interactions appear in Surroundings on arrival. Focus the result after an explicit interaction so the player can read the outcome and retry a refused award. Cache and enemy data stay out of unexplored tile markup and accessible names. Arriving at a cache adds its result to the focused tile's feedback; arriving at an enemy resolves combat and focuses the existing battle summary. When an expedition ends, focus its text-labeled outcome and keep exact reward, exploration, HP, and consumption values available in the completed summary. Its exploration progress element supplements the visible numeric fraction. [Ruins view](../../src/views/pages/game/ruins/RuinsPage.tsx) · [Summary view](../../src/views/pages/game/ruins/RuinsSummaryPage.tsx) · [Map script](../../src/client/ruins-map.ts)

Show outcome, current HP, and earned rewards before the expandable battle log. Name the combat ledger and use scoped headers for its columns and action numbers. Identify actors and critical hits in text, and keep the full attack sequence available in order. [Battle log](../../src/views/components/BattleLog.tsx)

## Contrast, reflow, and user preferences

- Check 4.5:1 contrast for normal text, 3:1 for large text, and 3:1 for required control and state indicators, subject to the WCAG exceptions. Test actual color pairs in each relevant state. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Check 24 × 24 CSS pixel target size or the applicable spacing and other exceptions. Keep page content usable at 320 CSS pixels, 200% text size, and 400% browser zoom. Wide tables can scroll locally. [Target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)
- Check custom text spacing, forced colors, reduced motion, and touch in both orientations. Keep boundaries, focus, and selected states visible when user preferences override the palette.

For future rarity displays, check visible text labels alongside recognizable colors, applicable contrast in each interface, and readable labels in forced colors. Check item details, equipment, merchants, inventory, and loot summaries. [V2 rarity direction](../planning/character-progression-and-itemization-v2.md#rarity-presentation)

## Regression procedure

1. From the repository root, select the pinned Node with `nvm use`, install dependencies, and run `yarn build` and `yarn check`.
2. Run `yarn playwright-core install chromium` once, then `yarn test:a11y`. To use an installed Chromium-based browser, set `DREVAN_CHROMIUM` to its executable. The tests open a loopback server and use a temporary database. The suite fails for detected axe violations, unexpected response statuses, document overflow, or a failed interaction assertion. At 320 CSS pixels it checks defeat summary focus, the keyboard-operated final battle log, back navigation from Sanctum, and initial focus on shared error headings. It also checks the active map and Recall summary at a 1280 CSS pixel viewport.
3. To validate raw server HTML, set `DREVAN_A11Y_HTML_DIR` to an empty output directory when running the suite. Pass the captured files to a local Nu installation.

   ```sh
   DREVAN_A11Y_HTML_DIR=/tmp/drevan-html yarn test:a11y
   java -jar /path/to/vnu.jar --errors-only /tmp/drevan-html/*.html
   ```

4. Verify complete flows on a disposable local game. With keyboard alone, register, log in, correct an error, choose a class, equip and consume items, buy and sell, heal, train, change fishing habitats and tackle, cast repeatedly, exhaust bait, and resolve a hostile catch, and explore through a discovery, fight, and recall or exit. Confirm the expedition summary receives focus, reports the final values, and offers an appropriate next action. Check both focus direction and whether each result explains the next step.
5. Repeat with NVDA/Firefox on Windows and VoiceOver/Safari on macOS. Use heading, landmark, forms, and table navigation. In The Ruins, start in reading mode, find current position and its tile feedback, open Map markers, Tab to a direction, and move. Compare discoveries, available moves, hidden-enemy behavior, and battle feedback with the rendered map. Check status announcements for repeated casts, cart validation, battle rewards, and error focus.
6. At 200% text sizing and 400% browser zoom, check that ordinary content fits the viewport. Verify local table scrolling and focus indicators. Apply line height 1.5, paragraph spacing 2em, letter spacing 0.12em, and word spacing 0.16em. Repeat with Windows High Contrast, reduced motion, and a touch device in both orientations. Confirm selected states, move boundaries, target spacing, and meter values remain distinguishable. Add VoiceOver/iOS or TalkBack/Chrome for touch screen reader coverage.

Record any untested platforms or flows. The November 24 audit left native screen reader output (including map feedback and meter values), Windows High Contrast, real browser zoom, touch, and cross-browser checks open. Include these when checking the affected flow.
