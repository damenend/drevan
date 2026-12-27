# Drevan design system

Drevan is a text-driven browser RPG with an early-2000s web aesthetic and a high-fantasy science-fiction setting. Its interface uses compact typography, dark surfaces, gold actions, and illustrated locations. Players should be able to read the game state and take the next action quickly, whether they are comparing prices or deciding to retreat from The Ruins.

Use this reference when designing a new screen, extending a component, or briefing an agent. The Sass and TSX files define the shipped implementation. The [writing guide](../world/writing-guide.md) governs player-facing copy, the [lore reference](../world/lore.md) governs setting details, and the [roadmap](../planning/roadmap.md) governs planned gameplay.

## Design principles

- **Put the decision first.** Show the relevant state, cost, and consequence close to the action. A player deciding whether to enter an unexplored Ruins square needs current HP and the risk of a hidden mandatory encounter within easy reach.
- **Use a clear hierarchy.** Let headings, spacing, and plain labels organize the screen. Reserve strong accents for actions, active states, and meaningful feedback.
- **Keep the world visible.** Use location art, item icons, and short observations to express the setting. Use concise language for rules, rewards, and recovery steps.
- **Build on native controls.** Use semantic links, buttons, forms, tables, and headings. Add JavaScript for behavior such as live totals and directional map focus while preserving the underlying forms.

## Foundations

### Color and spacing tokens

Shared design tokens are Sass variables in [`src/scss/abstracts/_vars.scss`](../../src/scss/abstracts/_vars.scss). Use the semantic token for the element’s role. Actions and links use muted gold, player and positive combat values use blue, and errors and critical health use red. The spacing scale below uses quarter-rem steps.

| Token       | Value     | Common application                           |
| ----------- | --------- | -------------------------------------------- |
| `$space-1`  | `0.25rem` | Field labels, notes, and stat breakdowns     |
| `$space-2`  | `0.5rem`  | Control padding and grouped actions          |
| `$space-3`  | `0.75rem` | Heading margins and item figure gaps         |
| `$space-4`  | `1rem`    | Container gutters and form groups            |
| `$space-5`  | `1.25rem` | Authentication navigation spacing            |
| `$space-6`  | `1.5rem`  | Section spacing and stacked activity regions |
| `$space-8`  | `2rem`    | Activity and character column gutters        |
| `$space-10` | `2.5rem`  | Wide homepage column gutter                  |

The shell sets the alignment and gutters for navigation and content. Give each region a measure that fits its task. Prose, a map, and a short transaction may each need a different measure.

The page shell uses a centered `1320px` container with `1rem` inline padding. The activity grid caps at `60rem` with location and map columns up to `30rem` and `28rem`. Tables that need horizontal scrolling use local wrappers. Inventory and Emporium use the shared `60rem` collection measure for their content and controls. Item rows wrap according to available space. Check reflow in both layouts. The default stat grid fits as many columns as it can at a `140px` minimum. Compact grids opt into explicit column variants. [Item list accessibility](accessibility.md#forms-feedback-tables-and-meters)

| Breakpoint                         | Layout transition                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `$breakpoint-equipment` at `36rem` | Equipment slots and the Quarters resource summary gain columns                  |
| `$breakpoint-columns` at `44rem`   | Collection category links replace the select form, and Nexaris gains columns    |
| `$breakpoint-wide` at `60rem`      | Homepage and Driftwater gain columns, and the equipment grid fits three columns |

Use range syntax such as `@media (width >= vars.$breakpoint-columns)`. Keep component geometry, such as the map tile aspect ratio and meter track height, separate from ordinary spacing.

Use `$radius-small` (`3px`) for controls, portraits, battle summaries, and map tiles. Use `$radius-panel` (`4px`) for location images and stat groups. The standard border is 1px, and selection and heading rules use 2px. Notices use a 3px leading rule. Standard keyboard focus uses a light 2px outline at a 2px offset. The Ruins uses inset outlines with different colors for available moves and the player tile. Available moves have a brighter border for contrast against the tinted tile, with dedicated borders for map markers.

### Typography

Use Roboto for body text and Rajdhani for headings and buttons. Follow the shared type styles for size, weight, and heading hierarchy. [Typography styles](../../src/scss/base/_typography.scss)

### Imagery

Location images are generally WebP, displayed in a figure with a caption. The standard illustration is capped at `30rem` and a banner can span its container. Location artwork normally follows the page heading. The Locations chapter in The Reliquary uses lazy-loaded banners within the reading measure for The Ruins and Sanctum. Keep the entrance, active map and treatment controls free of these large illustrations. Item icons are `3 × 3rem` and sit beside the item name. Player portraits display at `10rem` wide with a `2:3` crop. Provide meaningful alt text when the image conveys information. Use empty alt text when the image is decorative or the adjacent text supplies its identity. [Image styles](../../src/scss/components/_images.scss)

Ruins encounter portraits use the square `3 × 3rem` item icon size. Assign each opponent a separate 256 × 256 WebP in the [encounter definitions](../../src/services/ruins/encounters.ts). Only a battle report requests the portrait. Retain the [fallback](../../public/images/enemy-placeholder.webp) for unrecognized names in older reports.

## Components

| Component                       | Structure and states                                                                                                                                                                                                                 | Implementation                                                                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site navigation                 | A wrapping row of links with current-page, hover, and keyboard-focus states. The current page uses gold, heavier type, and `aria-current="page"`. Log out is a form button styled as a link.                                         | [Site layout](../../src/views/layouts/MainLayout.tsx) and [navigation styles](../../src/scss/components/_navigation.scss)                                                                           |
| Link                            | Navigates to a location or next step. Inline links are underlined. Use the location name in directories and an action plus destination when guiding recovery, such as **Revive at Sanctum**.                                         | [Typography styles](../../src/scss/base/_typography.scss)                                                                                                                                           |
| Button                          | Submits a form or performs an action. Default treatment is gold with dark text. Hover lightens the background, keyboard focus adds an outline, and disabled controls use reduced opacity. Name the action in sentence case.          | [Form styles](../../src/scss/components/_forms.scss)                                                                                                                                                |
| Form field                      | Inputs are full width by default. Use compact `5rem` quantity controls in item lists. Keep instructions and validation feedback near the field.                                                                                      | [Signup example](../../src/views/pages/auth/SignupForm.tsx) and [Emporium example](../../src/views/pages/game/EmporiumPage.tsx)                                                                     |
| Choice card                     | Wrap a native radio in `.choice-card` when the full illustrated or descriptive surface should select it. Checked, focused, and disabled states remain visible; `.choice-card--compact` reduces padding and radius for small choices. | [Choice card styles](../../src/scss/components/_choice-card.scss), [signup avatars](../../src/views/pages/auth/SignupForm.tsx), and [Conclave classes](../../src/views/pages/game/ConclavePage.tsx) |
| Choice group                    | Resets a fieldset and arranges related choices in a consistent grid. Use the prominent group variant for a section-sized legend and responsive column variants for known option counts.                                              | [Choice group styles](../../src/scss/components/_choice-group.scss) and [Conclave classes](../../src/views/pages/game/ConclavePage.tsx)                                                             |
| Panel                           | Provides the shared padded surface used for status, results, and grouped content. Border, compact-padding, outlined, and small-radius modifiers compose without introducing feature-specific appearance rules.                       | [Panel styles](../../src/scss/components/_panel.scss)                                                                                                                                               |
| Callout                         | Uses a leading rule to distinguish contextual feedback and outcomes. Surface and semantic color modifiers may be combined; the message text must still communicate its meaning without color.                                        | [Callout styles](../../src/scss/components/_callout.scss) and [Ruins feedback](../../src/views/pages/game/ruins/RuinsPage.tsx)                                                                      |
| Data list                       | Displays compact label/value pairs with tabular numbers. The cards variant presents a small set of prominent values while retaining description-list semantics.                                                                      | [Data-list styles](../../src/scss/components/_data-list.scss) and [expedition statistics](../../src/views/pages/game/ruins/RuinsSummaryPage.tsx)                                                    |
| Data table                      | Put `.table` inside `.table-responsive`. The table uses gold headers, striped rows, and a hover treatment.                                                                                                                           | [Table styles](../../src/scss/components/_table.scss)                                                                                                                                               |
| Location figure                 | Renders an image and caption, with a banner variant for wide location artwork.                                                                                                                                                       | [Location image partial](../../src/views/components/LocationImage.tsx)                                                                                                                              |
| Item figure and player portrait | Item figures keep the item name visible even when an image is absent. Player portraits use the selected avatar model and an accessible description.                                                                                  | [Item figure](../../src/views/components/ItemFigure.tsx) and [player avatar](../../src/views/components/PlayerAvatar.tsx)                                                                           |
| Character stats and gold        | Use a description list for label and value pairs. Show the effective stat first and add the base value and signed modifier when it differs. Reuse the shared gold display.                                                           | [The Quarters](../../src/views/pages/game/QuartersPage.tsx), [stat total](../../src/views/pages/game/QuartersPage.tsx), and [player gold](../../src/views/components/PlayerGold.tsx)                |
| Combat readiness                | Keep current level, HP, XP toward the next level, and effective combat stats together before a combat action. Give HP more prominence than XP and use exact values alongside both meters.                                            | [Player status](../../src/views/pages/game/DominionPage.tsx) and [Dominion](../../src/views/pages/game/DominionPage.tsx)                                                                            |
| Battle report                   | Summarizes outcome, HP change, and rewards before the expandable log. See the [combat ledger pattern](#combat-ledger).                                                                                                               | [Battle log](../../src/views/components/BattleLog.tsx) and [battle styles](../../src/scss/components/_battle.scss)                                                                                  |
| Status message and error page   | Use green success, amber warning, red error, and blue information notifications with a visible severity label. Place feedback near the action and include a safe recovery link when available.                                       | [Notification](../../src/views/components/Notification.tsx) and [error page](../../src/views/pages/ErrorPage.tsx)                                                                                   |

## Interaction patterns

### Shared error recovery

Label the recovery link with the destination the player can open. The default leads to the homepage for guests and when player context is unavailable, to The Quarters for a signed-in character in Nexaris, and directly to The Ruins during an expedition. Keep a specific recovery destination when it is accessible in that context. Replace a destination blocked by the expedition guard with **Return to The Ruins**. [Shared error renderer](../../src/middleware/errors.tsx)

### Compact transactions

Use the shell for page alignment and gutters. Apply the compact transaction measure to the content when a player needs to read a short quote and take one action. It caps at the shared 28rem compact measure and shrinks with the available width. The measure comes from layout Sass. Shared components own the panel surface, meter, currency, and button appearance. The page owns the local sequence and spacing of those elements. Authentication uses the same width token within the homepage grid. [Layout composition](../../src/scss/layout/_composition.scss) · [Sanctum layout](../../src/scss/pages/_sanctum.scss)

Sanctum shows current and maximum HP first, followed by the treatment quote, available gold, and projected balance when treatment is affordable. Pair long labels and values vertically when the panel gets narrow relative to the text. Give the button an action name and use the quoted cost as its description. Explain full health or insufficient gold where treatment is unavailable. Put the Driftwater return link after the treatment decision. Keep repeat treatment focused on recovery and reserve environmental art for locations where it adds context. [Sanctum page](../../src/views/pages/game/SanctumPage.tsx)

### Expedition receipts

Lead with the outcome and historical HP. Add current HP when it differs, then place the next valid action before the recorded rewards and statistics. Use the filled primary action treatment for recovery and resume links. Group the entry floor and submission in one compact native form. For injured characters, put the filled Sanctum link before the outlined re-entry action. Keep the Nexaris return as a text link.

Show earned currency, XP, level gains, clear bonuses, and compact item figures in one reward section. Use a short empty state when nothing was earned. Give the statistics description list and exploration bar the same compact measure. Let populated item rewards and statistics share a row when both have room, with rewards first in the reading order. Keep multi-floor exploration records and the complete final combat ledger below the totals in native disclosures. Keep final battle loot in a compact labeled list populated from the saved report. [Expedition receipt](../../src/views/pages/game/ruins/RuinsSummaryPage.tsx)

### Location pages and navigation

Nexaris is the directory for signed-in gameplay destinations. The main navigation outside an expedition shows The Quarters, Nexaris, and Log out. Inside The Ruins it shows The Ruins and Log out. Keep destination links on the directory and place gameplay actions on their location pages.

The authenticated shell keeps the wordmark and primary links in one compact flex layout that wraps on small screens. The tagline stays on the public shell. Log out uses a subdued treatment and retains the native POST form. The active game location keeps the current-page marker.

Use a **standard introduction** for directories, reading destinations and first-entry locations. Pair the page heading with brief setting text and a captioned location figure. Nexaris places the destination lists before its illustration on narrow screens, with the artwork beside the lists on wide screens. Directory group headings and links keep the same order at every width.

Use a **compact introduction** for frequently repeated activities. Keep the title and immediate status near the first decision. Where the setting needs a cue, use the compact location figure and a short caption or description. Artwork and secondary setting text can follow the primary activity when their earlier placement would push controls out of view. [Location figure](../../src/views/components/LocationImage.tsx)

The Driftwater leads with Journal progress, character level, XP and gold. The active habitat, qualitative abundance and cast or encounter decision stay together. Use readiness guidance for a neutral result. Keep a saved outcome’s heading when current tackle or bait prevents another cast. Place the compact illustrated habitat caption after controls in the reading order, beside them only when the controls have comfortable width. In pending encounters, show current and maximum HP next to Engage and Release. Use the native setup disclosure and give each tackle selector a short summary and optional comparison list. [Driftwater page](../../src/views/pages/game/FishingPage.tsx) · [Driftwater styles](../../src/scss/pages/_driftwater.scss)

In the Fishing Journal, habitat disclosures summarize discoveries before listing species. Open groups with matches when a filter is active and give filters and empty results clear reset links. Keep unidentified entries behind an optional rarity-hint disclosure and use only the public fields from the collection model. Use a narrower reading measure on species detail pages. [Fishing Journal](../../src/views/pages/game/FishingJournalPage.tsx)

### Progressive disclosure

Use native `details` with a labeled `summary` and the shared `.disclosure` class for optional information. The full-width summary uses a bordered surface and a decorative trailing chevron in the same visual family as native select controls. The open border and flipped chevron indicate expansion. Hover underlines the text, and keyboard focus uses the shared outline. The summary wraps beside the chevron at narrow widths.

Use `.disclosure--compact` for an optional comparison inside a larger disclosure or for brief secondary information such as Ruins map markers. Reserve nested disclosures for information with a clear purpose of its own, and keep the immediate action visible outside them. Include meaningful counts or state in the visible summary text. Native controls provide the expanded state and keyboard behavior. [Disclosure styles](../../src/scss/components/_disclosure.scss)

### Reading and directory locations

Cap long-form text such as Reliquary accounts at a readable line length. Use ordinary links to focus named chapter headings when a page contains separate long accounts. Preserve the full setting text and meaningful artwork. The Registry keeps names and levels in a semantic table, followed by its location figure. Profiles keep the portrait alongside public identity details. Keep native choice-card controls first at The Conclave and place the setting figure after the choices.

### Public homepage and authentication

The homepage pairs the world illustration and introduction with a form capped at `28rem`. Below `60rem`, account access comes first, followed by the introduction and artwork. Avatar choices can reduce their image height at narrow widths while keeping the radio and label available. Use ordinary links with `aria-current="page"` for the authentication choices. The URL selects the form, so registration can be linked directly and browser history can switch between views. [Homepage](../../src/views/pages/auth/AuthPage.tsx) · [Homepage styles](../../src/scss/pages/_homepage.scss)

Use a labeled fieldset for illustrated radio choices. The portrait and visible label share a click target, and the radio indicator shows the selection alongside the gold border. Keep muted instructions next to the input and associate them and any field error with `aria-describedby`. Signup links from its error notice to the relevant input and restores the player name, email, and valid avatar selection. [Signup form](../../src/views/pages/auth/SignupForm.tsx)

### Character management

Use ordinary links and `aria-current="page"` for server-rendered sections. The Quarters defaults to Overview at `/game`. Its other views use `?view=aptitudes`, `?view=equipment` and `?view=inventory`. One summary keeps identity and current resources above the links. Overview uses the full portrait. Management views use a smaller portrait and tighter spacing, with name and level/class sharing a line when space allows. The exact HP values, equipment bonus, gold, and XP keep their labels and can wrap. Form results return to the relevant view. Legacy category, eligibility and page queries still open Inventory. Legacy fragment-only links land on matching section shortcuts in Overview, because the browser keeps the fragment and sends the server only the path and query.

The Quarters and The Ruins share a labeled HP meter with a red fill and a Critical label below 25%, alongside exact current and maximum HP. On Overview, use the compact location figure below character decisions. Equipment shows a read-only summary of fishing tackle and a link to manage it at The Driftwater. [Quarters page](../../src/views/pages/game/QuartersPage.tsx) · [Health meter](../../src/views/components/HealthMeter.tsx)

Show equipment modifiers alongside the stats they affect. Use muted text for the base value and the established blue bonus treatment for positive modifiers, with a visible sign so color is optional. For a resource such as maximum HP, use the existing meter and right-align the base and total bonus directly beneath it. Show the breakdown only when the modifier is nonzero.

Use a named unordered list for collections in The Quarters and Curious Emporium. Show a lock with visible **Protected** text in Inventory and Equipment. Use native **Protect** or **Unprotect** buttons beside the affected stack or equipped item. Return the player to the same section and filters with the shared result notification. Each entry groups one item and its optional properties, with a subtle separator between entries. Use semantic tables for data players read by column, such as the combat ledger and Registry directory.

Category navigation uses a native GET select and Apply category button below `44rem`, with a link row at wider widths. The narrower control retains the active workflow and eligibility filter. A category change starts on the first page, and each category, filter and pagination state can still be linked directly. Keep only the visible variant in the keyboard and accessibility trees.

Curious Emporium leads with the Buy and Sell views, current gold, collection controls and selected-item actions. Keep prices, available copies and quantity inputs together within each item entry. A purchase review repeats available gold alongside the selected transaction. The location art and introduction follow the collection, and both workflows retain the fixed cart's short-viewport fallback. Each page holds up to 15 entries.

Show the thumbnail and name first, followed by visible rarity, muted description, formatted effects, and equipment requirements. Skip missing values and leave the name visible when the catalog has no usable image. Use compact item figures for equipment slots, Ruins supplies, and expedition summaries. A compact figure can show an effect when its data is available. Historical summaries render the fields already saved with the expedition. Equipment keeps its weapon, armor, and accessory slots, effects, and Unequip controls.

Group level and class requirements under Requirements and evaluate each independently using the equipment service. Use a check or cross with the shared positive or error color, and include equivalent text for assistive technology. Keep the symbols and visible rarity labels readable in forced colors with system text color. Eligibility controls Equip. Merchants can trade in ineligible gear.

Use the shared collection measure for the heading, feedback, controls, pagination, and list. The item list owns the gap and wrap between the item figure and its context. Give the figure more room for descriptions and requirements. When both regions cannot fit, put the context below the figure in reading order. Inventory supplies availability and immediate item actions. Emporium supplies transaction values and compact quantity inputs labeled by item. [Item list](../../src/views/components/ItemList.tsx) · [Item figure](../../src/views/components/ItemFigure.tsx) · [Item styles](../../src/scss/components/_items.scss)

For [equipment comparisons](../gameplay/economy.md#compare-equipment), keep the item on the left, the replacement and signed changes beside a gold rule in the middle, and the actions on the right. Stack those regions in reading order when space runs out. Keep actual HP loss visible even while totals are collapsed. Reserve blue and red for direction and use words for unchanged values. Keep each native disclosure independent. When the totals table has less than `15rem` of space, stack the values under each stat and label them **Current** and **If equipped**. Keep each number and its unit together.

Keep primary task links and collection controls before the first row so they stay reachable as stock grows. Use named navigation, visible current states, and wrapping controls that work without horizontal scrolling. Filter using the catalog’s existing categories and reset to the first page on a filter change. Show the result count and visible range, and distinguish a truly empty collection from an empty filter result. Offer a way to clear filters. Keep eligibility optional and reuse the equipment service for its decisions. Apply these patterns to future crafting, item rewards, equipment comparisons, and merchants where they fit the player’s task. [Collection controls](../../src/views/components/ItemCollectionControls.tsx)

Batch transactions need access to their total and action while players browse. Keep the bar visible for an active selection and align its contents with the collection measure while fixed. Allow its controls to wrap and reserve space so focused fields stay visible. Keep the in-flow bar usable on short viewports. Offer review and correction for selections outside the current list. Use immediate item actions in places like The Quarters. [Emporium](../../src/views/pages/game/EmporiumPage.tsx) · [Decision record](../development/decisions/0003-item-collection-navigation.md)

### Forms and results

Native single-select dropdowns use a gold caret with space reserved beside the selected label. Forced-colors mode uses the browser's indicator. [Form styles](../../src/scss/components/_forms.scss)

- **Before submission.** Put the current balance, limits, and expected units beside the decision. The Emporium shows the number of selected units and the total alongside the checkout action. Cart updates use a polite status region after quantity edits settle.
- **On submission.** The server validates eligibility, prices, and rewards. Browser validation and live calculation help the player make a choice.
- **After submission.** Show what changed. Training, native fishing, Emporium, and Ruins actions redirect after saving so a refresh repeats only the GET. Enhanced Driftwater actions update the latest result and current fishing state. Render outcome and reward text from the saved result. [Browser behavior](../development/architecture.md#rendering-and-browser-behavior)
- **Unavailable actions.** Give the reason and a way forward when one exists. At zero HP, Dominion and The Ruins link to revival at Sanctum. The Emporium directs players to unequip gear when the equipped copy is all they have available.
- **Empty states.** State what is absent in context, such as “You have no healing potions.” Give the next action when the player can take one.

### Combat ledger

Place the chronological ledger in a native disclosure with the action count in its summary. Use a named table with columns for the action number, attacker, target, final damage, and modifiers. The encounter and outcome frame the table outside its counted actions.

Place one small enemy portrait next to the Ruins encounter introduction immediately above the battle summary. Let the introduction and actor names wrap beside the fixed square. Use empty alt text because the introduction already identifies both actors.

Use the compact `.table--ledger` variant for plain rows with subtle separators. Color attackers by side and keep targets neutral. Use tabular numbers and align damage at the end of its column. Group critical hits and named effects in one accent-colored cell, with a muted em dash when there are none. The damage column already includes the contributions shown under Modifiers.

Keep body-sized text and wrap names and modifier text. If the table exceeds the available width, use the standard local horizontal scroll wrapper. Keep vertical scrolling in normal page flow. [Battle log](../../src/views/components/BattleLog.tsx) · [Table styles](../../src/scss/components/_table.scss) · [Battle styles](../../src/scss/components/_battle.scss)

### Ruins map

Use the compact transaction measure for the entry HP, floor field and action. Keep the entrance banner beneath that group at its existing measure. During an expedition, group floor, position, progress, completion, HP, Map markers and the movement grid in one exploration region. Put Surroundings, the current-square action, Recall and Consumables in the interaction region. When both regions can fit, align their first headings. Stack them in the same reading order when space is limited. The map-help disclosure precedes movement so the next Tab after the last legal move reaches the current-square action when one is present.

Keep Recall status and activation before the potion list. Show each potion’s identity, healing capacity and quantity beside its Use control. Links next to the HP meter can jump past the map to available supplies. Keep expedition rewards and level changes in their action feedback and receipts. The active expedition leaves the character totals and environmental artwork to other views.

The expedition summary leads with the outcome, remaining HP at expedition end, and next actions. On wide screens, put rewards and acquired items in the first column and expedition statistics and resource consumption in the second. Present both groups before the optional final battle ledger.

Put discovery feedback and exit or stair actions in Surroundings. Mandatory encounters resolve on movement; place their victory report after the tile actions. Give unexplored squares a dark surface and explored or cleared squares a subtle blue tint without encoding enemy information. Keep HP, potions in strength order, and Recall status easy to find. Use an outlined Recall action. The entrance pairs a small archway icon with a warning about combat, HP and supplies. At zero HP, guide the player to Sanctum.

The outcome heading carries its meaning alongside the semantic border color. Show gold and XP, grouped item figures, and compact description lists for exploration and resource statistics. At narrow widths the summary reads as one column. The native progress element supplements the exact explored-tile fraction.

The Map markers disclosure gives both the illustrated key and the known coordinates. Tile symbols keep the player, entrance and exit, discovered stairs, and available moves recognizable if the artwork fails. A player standing on a checkpoint or stair shows both symbols. Stair arrows include the destination floor. Surroundings pairs square artwork with the existing text for discoveries and optional encounters. Encounter emblems identify the classification, while the battle introduction continues to use the enemy portrait.

See [The Ruins](../gameplay/ruins.md) for event visibility and [keyboard and reporting requirements](accessibility.md#maps-and-combat-reports) for accessible interaction.

## Accessibility

Use the [accessibility guide](accessibility.md) for semantics, focus, contrast, reflow, and verification requirements.

## Sass architecture and naming

`main.scss` loads base, layout, components, pages, and utilities in that order. All modules access shared tokens directly through `@use "../abstracts/vars"`. Base defines box sizing, focus, and typography. Layout owns the shell, shared activity grid, and small composition primitives such as `.cluster`. Components own reusable controls and semantic presentation roles such as `.support-text` and `.currency`. Pages own location-specific composition and sizing. Utilities apply one small, explicit treatment, such as `.text-muted`, `.text-error`, or `.visually-hidden`.

Use descriptive kebab-case for new classes, `__element` for a named component part, and `--modifier` for a variant. Apply a modifier alongside the class it modifies, as in `.battle-actor.battle-actor--player`. An element class can style a child on its own. Native elements with globally shared base styles, such as `button`, may use the established `.button--secondary` convention without an additional `.button` class. Keep established names when they remain clear. Use page prefixes such as `.quarters-` for local composition; these local names do not imply a reusable component API. Prefer native states such as `:disabled`, `:checked`, `[open]`, and `[aria-current="page"]`. Use a stable ID or data attribute for behavior, such as `data-ruins-map`, and keep styling independent of accessible names. Group declarations by layout, dimensions, spacing, typography, appearance, and interaction when that order preserves the cascade.

Use the default import `cx` from `classnames` to compose dynamic class names in TSX and presentation helpers. Put conditional classes in a `cx` object argument so each class sits beside the condition that enables it. Pass typed variant names and optional class props as separate arguments. Define a block name once when a view repeats it or renders several related elements or modifiers. Derive `__element` and `--modifier` names from that constant. Keep it inside the component when the component owns every use. Move it to module scope for sibling components, and export it from the owning module when another view renders the same markup pattern. Use role-specific names when more than one block is involved. Keep one-off fixed class lists and ordinary utility classes as literals. If a component repeats the same fixed class list for the same role, give that list a local name.

```ts
import cx from "classnames";

const blockClass = "location-image";
const className = cx(blockClass, {
  [`${blockClass}--flush`]: flush,
});
```

In Sass, nest related selectors under their block with `&__element` and `&--modifier`. Sass emits each as a standalone class selector. For example, `.panel { &--compact { … } }` emits `.panel--compact`. Use a local selector variable when related rules need to stay apart to preserve stylesheet order.

### Shared variants

- Apply `.button--secondary` for an outlined action, `.button--link` for a form action shown as a link, and `.button--full` for a full-width action. Use `.form-group` for ordinary label and field spacing and `.form-note` for nearby instructions or validation.
- Use `.panel` for a padded surface and compose its bordered, outlined, compact, or small-radius modifiers as needed. Use `.callout` with a semantic color modifier for contextual feedback and add `.callout--surface` when the message needs a filled background.
- Use `.data-list` for compact label/value pairs and `.data-list--cards` for a small row of prominent values. Use `.choice-group` and `.choice-grid` around related choice cards rather than recreating fieldset resets or option grids in a page module.
- Use `.cluster` for a wrapping row of controls or headings. Its modifiers handle common alignment, distribution, and smaller gaps; feature classes should continue to own margins and content-specific sizing.
- Use `.link-nav` with its site, auth, or filter modifier. Selection remains tied to the current URL with `aria-current="page"`.
- Pass an ID, visible label, value, and maximum to the resource meter. Optional arguments cover critical fill, value units, associated instructions, and custom visible or accessible value text for states that a numeric fraction cannot explain. The health meter supplies the existing critical threshold. The meter uses one CSS custom property to change the fill in both native browser treatments. [Resource meter](../../src/views/components/ResourceMeter.tsx)
- Use the location figure’s banner, flush, and compact options for wide artwork, parent-owned spacing, and the compact introduction. Item icons support compact and featured variants. Use `.equipment-slot` to group an equipment heading, item, modifier, and action or empty state.
- Use the `.text-error` and `.text-muted` utilities for color-only changes. Use `.support-text` for supporting copy at the shared smaller type size. Use `GoldAmount` for styled, server-rendered gold amounts and `PlayerGold` for a labeled balance. Keep a native element for client-updated values such as the Emporium cart total. Use `StatChange` for signed stat values and `ItemEffect` for equipment and consumable labels that may need expanded units for assistive technology. Keep result and availability text close to the relevant controls. Use the battle partials for reports and their actor and critical-hit treatments.

## Implementation and handoff

1. Identify the nearest existing page or component pattern and adapt it. Reuse the nearest component and token first. Add a variant for a recurring difference with the same semantic structure. Keep one-off geometry local and explain it if its purpose is unclear.
2. Extract a typed component for shared TSX markup with a clear input contract.
3. Keep local composition in the page module. Check heading order, existing type and spacing roles, color meaning, keyboard focus, disabled and empty states, and narrow reflow before adding CSS.
4. Review the rendered screen at narrow and wide widths. Follow the [contributor workflow](../development/workflow.md#validate-and-build) for validation and generated assets.
5. Update this reference when shared tokens or component conventions change. Use the roadmap for proposed gameplay and [The Ruins](../gameplay/ruins.md) for expedition rules.

The [Sass entry point](../../src/scss/main.scss) imports the style modules. The [TSX layout](../../src/views/layouts/MainLayout.tsx) provides the page shell.
