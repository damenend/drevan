# Character progression and itemization V2

V2 is the design name for Drevan's planned redesign of character growth, class identity, specialization, and equipment. The approved direction sets the roles of the systems below. **Proposed** mechanics and examples are candidates for evaluation. **Open** decisions include formulas, values, and save-transition policy. The [V2 implementation roadmap](v2-implementation-roadmap.md) owns execution order, milestone status, and completion criteria. The [gameplay references](../gameplay/README.md) describe the implemented rules.

## Approved direction

- Replace Strength, Agility, Intellect, and Fortitude with level-based power and maximum HP, universal combat stats, and playstyle specialization. Keep Speed as a combat stat and remove manual Speed allocation.
- Retain Vanguard, Ranger, and Arcanist. Express class identity primarily through passives, equipment, weapon categories, presentation, and future abilities. Move class selection earlier, with level 3 as the preferred milestone to test.
- Use **Aptitudes** and **Aptitude Points** as working terms for specialization choices with distinct purposes.
- Favor one weapon, one armor, and one accessory slot, with handcrafted equipment and fixed modifiers. Keep most gear broadly useful and give some items class synergies or class-exclusive roles. Support both direct upgrades and alternatives that serve different builds.
- Keep Gravewhisper as a favored universal weapon concept. Present rarity with visible text and recognizable color distinctions.

## Evidence from the solo alpha

The first manual run followed one character from level 1 to 10 on mobile. Early combat became repetitive, meaningful build decisions arrived late, and the time to level 10 itself felt reasonable. The Ruins offered a more engaging loop than Dominion training through exploration, discovery, encounters, and supply decisions. The character could outgrow Floor 1 and still collect useful rewards. Equipment upgrades gave the player little to look forward to, and gold accumulated with few appealing uses. Choosing Arcanist exposed an unequal starting distribution of offensive attributes. These observations came from one playthrough. [First alpha playtest findings](playtesting.md#first-alpha-playtest-findings)

| Finding                                                                                                                                                                                    | Implication for V2                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| New characters have 5 Strength, 5 Agility, and 0 Intellect. Vanguard and Ranger gain 10 Attack Power from their starting preferred attribute on specialization, while Arcanist gains zero. | Equal starting values address the initial gap. The preferred V2 direction removes the underlying dependency on class-affinity attributes.             |
| Before class selection, the three offensive attributes each grant one Attack Power per point. The preferred attribute gives three per point after alignment.                               | The options offer the same benefit before class selection and strongly favor one investment afterward. Give players tradeoffs with distinct purposes. |
| Speed improves both opening odds and sustained attack frequency. Attack Power and attack frequency multiply in sustained damage.                                                           | Evaluate initiative and attack frequency together with incoming damage, recovery costs, PvE efficiency, and future asynchronous PvP.                  |
| Maximum HP follows Fortitude, so a character can keep starting maximum HP while leveling and increasing damage.                                                                            | Add natural HP growth and check whether opponents survive an opener long enough to reply.                                                             |
| The weapon and armor ladder gives progressively more Attack Power and Defense in two slots.                                                                                                | Keep reliable upgrades, then add items that stay useful because of their role or tradeoffs.                                                           |

The audit verified ordinary point accounting, XP accounting, and route validation with deterministic checks and 111 passing automated tests at the audited revision. V2 responds to design and scaling concerns. Projected later-level builds describe possible outcomes under stated assumptions. The audit ran no manual sessions or randomized balance trials, and its reward comparisons do not establish which activity pays more per minute. Its historical Speed migration behavior and floating-point damage breakpoints remain independent audit findings. [Character statistics and combat mathematics audit](../audits/2026-12-05-character-and-combat-mathematics.md)

## Four responsibilities

| System          | Responsibility                                                       |
| --------------- | -------------------------------------------------------------------- |
| Character level | Guarantees fundamental character power.                              |
| Class           | Establishes combat identity.                                         |
| Aptitudes       | Specialize the character for preferred activities and playstyles.    |
| Equipment       | Refines the build with upgrades, tradeoffs, and distinctive effects. |

Players should gain meaningful power through ordinary leveling. Both specialized and hybrid builds should be viable, with advantages that depend on the activity and player objective. Introduce statistics when a mechanic needs them. Evaluate build choices alongside encounter design, equipment availability, and the economy. Keep systems approachable in a lightweight browser RPG, especially on mobile. [Gameplay philosophy](gameplay-philosophy.md)

## Natural progression and combat statistics

Retire Strength, Agility, Intellect, and Fortitude as character statistics. Remove Speed from manual allocation while retaining it as a combat statistic. Level determines at least base Attack Power and base maximum HP through documented formulas that can be evaluated from the character's level at any time. Initially, Vanguard, Ranger, and Arcanist share natural growth. Revisit class-specific growth if a concrete mechanic calls for it.

Level establishes ordinary survivability. Equipment can add maximum HP, and class mechanics or exceptional gear can add other ways to survive. Durable and fragile offensive builds should still be possible. Exact growth curves, gear bonuses, healing behavior, and what happens to current HP when maximum HP changes are open.

The following sources are a proposed starting model for distributing combat stats.

| Combat statistic | Primary source  | Additional sources                  |
| ---------------- | --------------- | ----------------------------------- |
| Attack Power     | Character level | Equipment, class effects            |
| Maximum HP       | Character level | Equipment, exceptional effects      |
| Defense          | Equipment       | Class effects                       |
| Speed            | Shared baseline | Equipment                           |
| Critical Chance  | Shared baseline | Aptitudes, equipment, class effects |

Attack Power is the universal offensive statistic. Melee, ranged, and Vhar-based attacks can use a shared damage calculation and feel different through equipment, narration, passives, and future abilities. Separate physical and magical power, damage types, and resistances would need mechanics that justify their introduction.

Equipment-driven Speed can still dominate if it boosts both opening odds and attack frequency too strongly. Investigate diminishing returns on effective Speed, how it sets attack intervals, and whether initiative should scale separately. Check interactions with Attack Power, critical hits, and effects that trigger per attack. Measure lethal openers and the frequency with which an opponent has a meaningful chance to respond. The replacement Speed formula is open.

Keep XP pacing under playtest review alongside progression content. The first run suggests that milestones and activity variety deserve attention even if the existing XP curve proves suitable. [Current leveling reference](../gameplay/leveling-reference.md)

### Initial HP and save-transition proposals

These proposals are open for V2.1 review. Keep the current XP thresholds and reward amounts in the first matched combat comparison so changes in fight outcomes can be attributed to the stat model. Start the comparison at the current bare level-1 values of 10 Attack Power, 25 maximum HP, 5 Speed, and 0 Defense. Run the same opponents and controlled rolls with and without the starter gear. Compare at levels 1, 3, and 10 and with a later build before settling growth or combat coefficients.

Preserve absolute current HP when maximum HP rises and clamp it when the maximum falls. For a living character at 18 of 25 HP, a level or equip action that raises the maximum to 28 leaves them at 18 of 28. Removing gear from a character at 27 of 28 leaves them at 25 of 25 if the new maximum is 25. Defeat stays at 0 HP until an explicit revival. Use the pre-fight stats to resolve the fight, apply encounter XP and any floor-clear XP, then derive the final maximum and clamp current HP before saving. The battle log records the fight's remaining HP. The readiness panel uses the saved current and maximum HP.

Preserve account and item IDs, lifetime XP, class, gear ownership, gold, and active expedition state. Derive level from XP and clamp saved HP to the new maximum. Resume the expedition at its saved revision and keep earlier summaries as historical reports. Retain the old base and allocation values through the transition rehearsal, including the fields needed to reconstruct the old unspent point balance. Decide whether those values yield future aptitude credits before removing the storage. Require a disposable upgrade and restore rehearsal with the game and session databases together before approving the deployment order.

For the first compatibility test, keep eligible owned weapons and armor in their existing slots with their catalog Attack Power and Defense bonuses. Preserve the catalog names that starter supplies and Ruins rewards look up. Test an owned equipped copy, a spare copy, and a loot grant across an upgrade and a repeat seed run.

## Aptitudes

Replace Attribute Points with a playstyle specialization system. **Aptitudes** and **Aptitude Points** are working terms for the characteristics and the resource earned and invested in them. Characters of the same level and class should be able to pursue distinct goals in combat, exploration, collecting, fishing, and expedition sustainability.

| Candidate | Possible benefit                                       | Example specialization | Balance question                                                             |
| --------- | ------------------------------------------------------ | ---------------------- | ---------------------------------------------------------------------------- |
| Luck      | Rare loot, fishing outcomes, or treasure discoveries   | Treasure hunter        | Could faster equipment acquisition and wealth make it the default choice?    |
| Dexterity | Critical-hit probability or more consistent damage     | Duelist                | Could critical scaling make it the strongest general combat investment?      |
| Endurance | Healing effectiveness, recovery, or longer expeditions | Expedition specialist  | Could inexpensive or unlimited recovery remove supply and retreat decisions? |
| Mastery   | Class passive effectiveness or another class mechanic  | Class-focused build    | Would one class gain substantially more from each point than another?        |

The candidates, exact effects, earning and unlock rules, percentages, caps, and scaling curves remain open. Defer Perception and Resolve until systems such as deeper exploration, corruption, or resistance give them a clear role. Compare opportunity cost, combat effectiveness, economic value, progression efficiency, and long-term player behavior. Check multiplicative stacking between aptitude investments and equipment. Diminishing returns, bounded bonuses, and contextual effects are candidates where a benefit would otherwise dominate.

Free and accessible point resets are a candidate for alpha experimentation. For the longer term, consider how to let players try builds while preserving the value of committing to a specialization. If players can switch to Luck before fishing, Dexterity before fighting, and Endurance before healing as a routine, the activity determines how to spend points for the moment. Reset cost, cooldown, and restrictions remain open.

## Class identity

Retain Vanguard, Ranger, and Arcanist. The planned level 3 class milestone fits V2. The implemented Conclave gate is level 10. Characters currently keep spent and unspent Attribute Points when choosing or changing class, and can reset allocations separately for free. The earlier audit brief expected an automatic refund. Whether to carry forward the implemented behavior or change it when revisiting class selection is a separate policy decision. [Current class selection](../gameplay/character.md#class-selection) · [Roadmap milestone](roadmap.md#early-progression-and-class-selection) · [Audit finding](../audits/2026-12-05-character-and-combat-mathematics.md#address-now)

Use weapon categories, equipment eligibility, item names and descriptions, artwork, battle log descriptions, passives, future abilities, and equipment interactions to make classes recognizable. A staff-wielding Arcanist and a greatsword-wielding Vanguard can both use direct Attack Power while their combat presentation and mechanics establish distinct identities.

The retained passive identities and preferred weapon examples are listed below. Weapon categories and their mechanics remain open.

| Class    | Retained passive identity                    | Preferred weapon categories |
| -------- | -------------------------------------------- | --------------------------- |
| Vanguard | Iron Resolve mitigates incoming damage.      | Greatswords, warhammers     |
| Ranger   | Precision improves critical strikes.         | Longbows, daggers           |
| Arcanist | Arcane Surge adds intermittent bonus damage. | Staves, wands               |

The passive identities carry forward. Evaluate their effectiveness and scaling under V2 before proposing adjustments. Daggers represent an agile close-range Ranger style. Weapon categories initially provide thematic identity. Distinct patterns of Speed, Attack Power, critical hits, or conditional effects can emerge when they support meaningful choices. Include universal weapons for Unaligned characters and for aligned characters seeking alternatives. [Current passive effects and values](../gameplay/character.md#class-passives)

## Equipment slots and eligibility

| Slot      | Usual role                                  |
| --------- | ------------------------------------------- |
| Weapon    | Offense                                     |
| Armor     | Defense                                     |
| Accessory | Specialization, utility, or unusual effects |

Items may cross these roles. A weapon could heal, armor could modify Speed, and an accessory could grant Attack Power. Rings, amulets, belts, capes, charms, and other artifacts share one accessory slot. Equipping any one of them means giving up the benefits of the others, with a compact equipment interface on mobile.

Level remains the preferred baseline for equipment eligibility. Class requirements can reinforce identity. Exact eligibility rules remain open. Exceptional items could eventually have achievement or other contextual requirements. Use direct combat modifiers instead of requirements based on the retired attributes. Consider the risk of making an optional aptitude effectively mandatory when it gates desirable gear.

| Eligibility       | Role                                                                                                            | Example                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Universal         | Broadly useful across classes, with room for general-purpose weapons, armor, accessories, and aptitude bonuses. | Armor that adds maximum HP.                                                              |
| Class-synergistic | Available to multiple or all classes, with a natural fit for particular builds.                                 | A critical-damage accessory that complements Precision and also helps other classes.     |
| Class-exclusive   | Reserved for a class where theme or mechanics justify it.                                                       | An Apprentice Longbow for Rangers or an exceptional weapon that changes a class passive. |

Keep most of the catalog broadly useful, with class-specific weapons and occasional class-specific armor or accessories. A straightforward class-exclusive item can establish early identity on its own.

## Itemization philosophy

Diablo II's Stone of Jordan and Enigma illustrate the appeal of memorable drops that can interest players across classes, enable different builds, or remain relevant through distinctive capabilities. Drevan can pursue that appeal with a curated catalog of handcrafted items and fixed modifiers. Keep equipment tier, rarity, named identity, and the quality of an individual copy distinct. [Equipment philosophy](gameplay-philosophy.md#character-and-itemization-direction)

**Vertical progression** gives players straightforward upgrades to fundamental capabilities. Merchant equipment can provide a dependable baseline while play yields desirable alternatives. **Horizontal progression** gives players reasons to choose between items or keep an older piece. Examples include higher Attack Power at lower Speed, lower Defense for more maximum HP, greater critical chance for lower ordinary damage, and less combat power in exchange for exploration rewards or expedition sustainability.

| Stage             | Typical equipment                                           |
| ----------------- | ----------------------------------------------------------- |
| Early play        | Simple bonuses, recognizable items, and class identity.     |
| Intermediate play | Multiple modifiers and clear tradeoffs.                     |
| Later play        | Aptitude bonuses, class synergies, and conditional effects. |
| Exceptional finds | Distinctive effects that may change what a build can do.    |

These are tendencies. An unusual low-level find can be exciting, and ordinary items should remain useful as the catalog grows.

### Exceptional effects

Possible broadly useful effects include healing after a victory, conditional healing during combat, temporary damage absorption, extra opening damage, greater critical-hit damage, additional material recovery, improved fishing outcomes, consumable preservation, and bonuses against particular enemies. Mitigation and retaliation could suit Vanguard, critical modifiers could suit Ranger, and bonus damage could suit Arcanist while still benefiting other classes.

Class-exclusive items could strengthen a passive, add behavior when it triggers, change when it activates, give it a different purpose, or replace it. These ideas illustrate the design space and are open for future review.

| Class    | Illustrative exclusive effects                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------------------------ |
| Vanguard | Turn some prevented damage into damage on the next hit, or survive one otherwise lethal attack per battle.         |
| Ranger   | Build critical chance after consecutive noncritical attacks, or deal greater critical damage to wounded opponents. |
| Arcanist | Let Arcane Surge empower a subsequent hit, or turn its bonus damage into healing.                                  |

Let concrete item mechanics define what shared effect handling is needed. Resolve triggers, stacking, and interactions when evaluating actual effects.

### Gravewhisper

Gravewhisper is a favored future weapon concept available to all classes. Its identity is recovering HP after defeating an enemy in exchange for lower raw offense than a comparable damage-focused weapon. It could help sustain a long expedition through The Ruins and stay useful after its acquisition level, while a harder-hitting weapon may be preferable for an individual encounter.

| Concept detail | Illustrative value                    |
| -------------- | ------------------------------------- |
| Classification | Unique                                |
| Required level | 20                                    |
| Attack Power   | +12                                   |
| Effect         | Recover 5 HP upon defeating an enemy. |

> The dead have little use for what remains of their life.

Retain the name and general mechanical identity. Level requirement, stats, healing amount, classification, weapon subtype, and triggering rules are open.

### Rarity presentation

The current materials reference uses Common, Uncommon, and Rare as provisional design labels. The item schema has no rarity field. Review that taxonomy before adopting the illustrative palette. Decide which labels are needed and whether Unique is a distinct classification. Rarity can signal the nature or scarcity of a find independently of numerical power.

| Illustrative label | Color direction       |
| ------------------ | --------------------- |
| Common             | Neutral white or gray |
| Uncommon           | Green                 |
| Rare               | Blue                  |
| Epic               | Purple                |
| Legendary          | Orange                |
| Unique             | Gold or amber         |

Pair color with visible rarity text and apply it consistently in inventory, equipment, merchants, loot summaries, and item details. Check contrast with the actual background and ensure the text is readable in forced colors. Exact colors and presentation are open. [Material rarities](../gameplay/economy.md#ruins-materials) · [Item schema](../../src/db/schema.ts) · [Accessibility guidance](../design/accessibility.md#contrast-reflow-and-user-preferences)

## Alternatives considered

These alternatives record the reasoning behind the preferred direction.

| Alternative                                                    | Why V2 favors a different direction                                                                                                                                                                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equal starting primary attributes                              | Corrects unequal class foundations. An all-fives baseline also raises starting unarmed Attack Power from 10 to 15 and needs early encounter checks. The three stats would still give largely interchangeable offensive benefits. |
| Natural HP growth with retained Fortitude                      | Flat, percentage, or diminishing Fortitude bonuses are viable candidates. Level-based HP with equipment customization gives each system a clearer role.                                                                          |
| Primary attributes that grow automatically with level or class | Removes inefficient manual allocation but retains intermediate stats with little mechanical purpose outside Attack Power.                                                                                                        |
| Equipment-driven class-affinity attributes                     | A Ranger-exclusive weapon granting Agility solely to convert it to Attack Power expresses the same capability more directly by granting Attack Power.                                                                            |
| Separate accessory slots                                       | Individual slots for rings, belts, amulets, and capes add management and let players equip several benefits at once. A shared slot makes each choice compete with the others and keeps the interface compact.                    |

Earlier alpha comparisons also considered directly allocated Defense, secondary universal benefits for offensive attributes, and a Speed curve of `5 * sqrt(Speed / 5)` above 5. These are historical candidates. The V2 Speed model remains open.

## Questions for analysis and playtesting

Foundational decisions include the level growth model, how Speed controls initiative and attack frequency, and what constitutes a meaningful Aptitude investment. Decide how existing XP, allocations, classes, HP, gear, and inventory carry forward once the replacement systems are defined. Confirm how earlier class selection and any reset policy work for characters using either progression model.

The questions below guide focused calculations and playtests. Exact critical chance and damage scaling, Aptitude names and point rules, stat budgets, effect triggers and stacking, rarity taxonomy and colors, reward rates, and gold sinks remain open.

| Area                         | Question to resolve                                                                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Level growth and equipment   | How should base Attack Power and maximum HP scale at early and later levels? How much power should ordinary gear add, and when should an upgrade or level change an encounter outcome? |
| Fight pacing and response    | How should attack intervals, initiative, and damage relative to HP affect fight duration and lethal openers? How often does the opponent get a meaningful reply?                       |
| Class and critical hits      | How do critical scaling and existing passives compare across classes, damage ranges, and encounters?                                                                                   |
| Aptitudes and economy        | How much does each candidate contribute relative to another investment? How do loot, fishing, and recovery modifiers affect supplies, income, and equipment acquisition over time?     |
| Builds and triggered effects | How do offensive, defensive, and utility builds perform? How do multiple triggers interact with each other, attack frequency, and critical hits?                                       |
| Encounter modes              | Do candidate formulas work across PvE encounters and future asynchronous PvP, where opening attacks and the ability to respond matter for both players?                                |

Use exact calculations where practical and focused deterministic tests with justified encounter choices, including early-game characters and theoretical later-game builds. Compare results at relevant thresholds and record assumptions. Use manual play to evaluate whether the resulting choices, pacing, and encounters feel worthwhile. [Playtesting methods](playtesting.md#repeatable-simulations) · [Related open design questions](open-questions.md)

## Development sequencing

The [second solo alpha playthrough](playtesting.md#second-solo-alpha-playthrough) closed the freeze. Use the [V2 implementation roadmap](v2-implementation-roadmap.md) to identify which decisions need to be resolved before each milestone. Record approved mechanics and the evidence behind them here as decisions are made.
