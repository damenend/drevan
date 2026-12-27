# Ruins V2 design specification

**Complete.** The maintainer accepted the [Ruins V2 implementation](ruins-v2-implementation-roadmap.md#integration-and-approval) in private alpha.

**Design history.** R2.1 was accepted in [PR #80](https://github.com/damenend/drevan/pull/80) at merge commit `caeccf94dade4a06fffcb5eae8c0644b57f56e58`. R2.2 was accepted in [PR #81](https://github.com/damenend/drevan/pull/81) at merge commit `4831d630b3afb608b2b67e0dc9694d050aceff4a`. R2.3 was accepted in [PR #82](https://github.com/damenend/drevan/pull/82) at merge commit `d3749a9941f8cd5ce4029e7e3b7ce0b3deabf309`. R2.4 was accepted in [PR #83](https://github.com/damenend/drevan/pull/83) at `6884a22e3479c6651db26ffe261098aee3d8fbd1`. R2.5 was accepted in [PR #84](https://github.com/damenend/drevan/pull/84) at `b582a3bc366fdee0e1d689f19b7b4acd6bf9daea`. R2.6 was accepted in [PR #85](https://github.com/damenend/drevan/pull/85) at `193d6e615fb2aa938f3d75ccfe50e2ef0d5b77b2`. R2.6a was accepted in [PR #86](https://github.com/damenend/drevan/pull/86) at `a866c19f09983b0da068657456d3e02dc762e2e9`. R2.7a was accepted in [PR #87](https://github.com/damenend/drevan/pull/87) at `59574d189255682be56e7f6dcd179e3b2b2f6dca`. Later proposals still require approval and playtesting. [Implemented Ruins rules](../gameplay/ruins.md) · [Implementation roadmap](ruins-v2-implementation-roadmap.md)

## Established scope and rules

The Ruins remains Drevan's primary PvE exploration activity. Players prepare in Nexaris, move one tile at a time in cardinal directions, and weigh further discoveries against HP, supplies, and the route home. Movement has no stamina, energy, fee, or expedition allowance. Ordinary enemies stay concealed and fight automatically on entry. Earlier floors should remain worth revisiting through exclusive materials, equipment, and encounters.

- **Character progression.** Discovering the Floor 1 staircase permanently unlocks Floor 2 for that character. Earned direct entry is available for previously unlocked floors. Later floors may require a boss victory, key, or other prerequisite. Floor access has no strict character-level requirement. Floor 2 should be manageable for a reasonably equipped level 10 character. A steeper challenge can begin beyond it.
- **Expedition progress.** Players can travel between accessible floors during one expedition. Each floor retains its own exploration, surviving encounters, and claimed discoveries for the duration of the trip. HP, consumables and rewards carry between floors without automatic healing. Unlocks and boss prerequisites survive the trip. Preserve the Recall Beacon, rewards earned before defeat or draw, and optional completion bonuses. Summaries should show floors visited, exploration and completions by floor, and what ended the trip.
- **Maps.** Handcraft the topology and fixed points of interest. Randomize encounters and discoveries across eligible tiles. Support walls, water, branching paths, and optional chambers. Retain fog of war and keep concealed enemies out of markup and movement labels. Completion considers reachable, traversable tiles. Keep movement comfortable on touch and operable by keyboard and screen reader. Procedural maps and larger-map navigation are deferred.
- **Encounters.** Give enemies distinct combat profiles and add rare and elite encounters. Floor 2 has one fixed-location, optional boss with exclusive named equipment and materials. Its first victory records a permanent prerequisite for deeper progression. Later expeditions may offer the boss again without a daily limit. Floor 3 is outside this epic.
- **Discoveries.** Add rewards beyond gold and potion caches, with explicit interaction for selected discoveries. Basic mining uses a shovel and a small set of mineral deposits that deplete within a trip. Distribute materials across floors. Establish inventory protection before materials gain meaningful crafting uses. Advanced tools, professions, extraction efficiency and comprehensive crafting integration are separate work.
- **Equipment.** Handcraft profiles with build tradeoffs for Vanguard, Ranger, and Arcanist. Rare drops reward exploration and remain optional for ordinary progression. Preserve Floor 1 economy and combat values unless a later test establishes a specific reason to change them.

## R2.2 contracts

- Floor keys persist independently of display names. Each visit stores the definition version that interprets its local tile IDs. Floor 1 keeps its 7×7 grid, entry at `(0, 0)`, and stairs at `(2, 0)`. Provisional Floor 2 is also 7×7, with direct entry and exit at `(0, 0)` and paired stairs at `(1, 0)`. The two stair landings and both checkpoints are safe from random population.
- The move onto Floor 1’s stairs saves the permanent unlock. Descent and ascent require separate actions from the corresponding stair. Direct entry checks the selected floor against permanent character unlocks. Each floor allows a walkout from its entrance checkpoint. Recall retains its character-wide Central-day allowance.
- A trip generates each floor on first visit and keeps its population, exploration, claims, and completion until the trip ends. The R2.2 Floor 2 definition generates one Scavenger, with no caches or clear reward. Full exploration and defeating its surviving ordinary enemy records completion.
- The upgrade credits an active save with a valid position or explored tile at the first staircase. New reports store floors in first-visit order, floor completion, deepest floor, and the terminal encounter’s floor. Historical reports retain their saved totals. A return to older code requires its matching game backup. [Migration and recovery](../development/database.md#ruins-multi-floor-migration)

## R2.3 contracts

- Floor 2 version 2 uses the proposed 7×7 topology as drawn, with seven walls, three flooded tiles, and 39 connected walkable squares. The checkpoint and stair positions carry forward from version 1. Blocked terrain is visible from entry. Unvisited walkable tiles conceal their encounters and interactions.
- A sealed supply locker at `(6, 0)` grants one Lesser Potion when opened. A damaged research apparatus at `(0, 6)` provides repeatable examination text. The locker claim persists for the trip. The examination response appears after the action and need not be saved. Either point can be skipped when clearing the floor.
- New visits use the latest floor definition. Active Floor 2 version 1 visits keep their original fully walkable geometry and per-floor summary denominator of 49 through the end of the trip. Direct entry still shows one choice per unlocked floor.

## R2.4 contracts

- Floor 2 version 3 uses the R2.3 topology and generates eight ordinary enemies in 35 eligible squares. Draw each enemy independently from the weighted roster. Saved versions 1 and 2 keep their saved population and terrain. The [gameplay reference](../gameplay/ruins.md#floor-2-ordinary-enemies) owns the current roster and rewards.
- Ordinary encounters stay concealed and resolve automatically on movement. The shared simulator records Frenzy and Regeneration in chronological order, including actual healing. Containment Wraith uses the existing critical rules. See [combat rules](../gameplay/combat.md#enemy-abilities) and [balance evidence](../audits/2026-12-21-r24-floor-2-balance.md).
- Ordinary victories grant provisional gold, XP, and chances at existing common materials. R2.7b.3 reviews equipment and rewards. R2.9 reviews the trip economy and integrated difficulty.

## R2.7a inventory protection

Players can explicitly protect buyback-eligible stacks in Inventory or Equipment. A protected stack is excluded from all Emporium sales, including manual checkout after a stale selection. Equipped copies have their own sale reservation. Newly added copies inherit the stack’s protection. See [implemented inventory rules](../gameplay/economy.md#protect-inventory).

The protected-only filter is deferred. Both Inventory and Equipment expose state and actions, and a dedicated filter would add collection and navigation state while still leaving equipped-only copies in a separate section. Revisit it when larger collections make protected stacks harder to find.

## R2.6 mining contracts

- Curious Emporium stocks one permanent Shovel per character for 30 gold. Mining uses inventory ownership and has no skill, durability, or resource cost.
- New Floor 1 version 2 and Floor 2 version 5 visits each add two concealed, floor-specific deposits after existing population placement. Existing visits retain their definition and recorded population.
- Mining is an explicit action on the current tile. The complete stack grant, depletion, summary accounting, and revision advance save together. Full stacks leave deposits available. Harvests use the existing discovery count and acquired-item list.
- See [implemented rules](../gameplay/ruins.md#mining-deposits), [material values](../gameplay/economy.md#ruins-materials), and [balance evidence](../audits/r26-mining.md).

## R2.5 contracts

- Floor 2 version 4 reserves the Architect's chamber and keeps the eight mandatory ordinary encounters. Rare and elite rolls are independent. The player discovers a special encounter on its square and can fight, heal, move on, or retreat. Completion counts ordinary victories and all 39 walkable squares.
- The boss returns in every new expedition. A unique character and boss record saves the permanent prerequisite in the same transaction as rewards and encounter removal. Later victories still award the usual fight rewards.
- The [gameplay reference](../gameplay/ruins.md#floor-2-special-encounters) owns current rates and profiles. The [R2.5 audit](../audits/r25-special-encounters.md) records the seeded balance evidence.

## Approved R2.7b.2 class direction

- **Vanguard** retains Iron Resolve and gains gear that specializes in damage mitigation.
- **Ranger** replaces Precision with Piercing Shot and gains gear that specializes in armor penetration. The initial proposal ignores 25% of the opponent's Defense.
- **Arcanist** retains Arcane Surge and gains gear that specializes in activation chance. Evaluate a 20% base chance with the proposed 25% additional damage.

The accepted implementation uses those values with provisional specialization caps of 20% mitigation, 50% penetration, and 40% activation chance. The [balance audit](../audits/r27b2-class-balance.md) records the findings behind [PR #89](https://github.com/damenend/drevan/pull/89). Poison, evasion, Last Shot, Suppression, and other unique abilities are future design candidates.

## Working proposals

These proposals informed the original design. Consult the [gameplay guide](../gameplay/ruins.md) for shipped rules.

- Reserve fixed interaction points before distributing ordinary encounters. Validate connectivity from every allowed entry. The optional boss must leave a viable path for exploration and safe retreat without engagement.
- Use merchant stock for reliable progression and dungeon rewards for specialized builds. Test accessibility of the merchant loadout separately from class-specific or rare dungeon drops.
- Test activation, counterplay and reporting before adding abilities beyond Frenzy and Regeneration.
- Build on a former research facility. Magic grows stronger nearer the planet's magically attuned core. Reveal that history through environments, enemies, relics, gear descriptions and discoveries. Working names are **The Outer Complex** for Floor 1, **The Resonance Labs** for Floor 2, and **The Containment Architect** for its boss. Names, exact lore, stats, reward tables and content quantities are provisional.

## Decisions and follow-up

- **R2.7b.3a–b.** The [equipment catalog and economy proposal](../audits/r27b3a-equipment-economy.md) informed the stock, rewards and prices shipped through [PR #91](https://github.com/damenend/drevan/pull/91).
- **R2.8–R2.9.** See the [artwork and worldbuilding](ruins-v2-implementation-roadmap.md#r28b-artwork-and-worldbuilding) and [integrated balance review](../audits/r29a-integrated-balance.md). First-time player and assistive technology observations remain on the [private alpha checklist](playtesting.md#ruins-v2-private-alpha-follow-up).
