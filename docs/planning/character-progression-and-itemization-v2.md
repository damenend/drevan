# Character progression and itemization V2

V2 is the design name for Drevan's planned redesign of character growth, class identity, specialization, and equipment. The approved direction sets the roles of the systems below. **Proposed** mechanics and examples are candidates for evaluation. The maintainer approved the first [progression, combat, and save contracts](#hp-and-save-transition-contract) on December 7, 2026. V2.2 owns their implementation. The [V2 implementation roadmap](v2-implementation-roadmap.md) owns execution order, milestone status, and completion criteria. The [gameplay references](../gameplay/README.md) describe the implemented rules.

## Approved direction

- Replace Strength, Agility, Intellect, and Fortitude with level-based power and maximum HP, universal combat stats, and playstyle specialization. Keep Speed as a combat stat and remove manual Speed allocation.
- Retain Vanguard, Ranger, and Arcanist. Express class identity primarily through passives, equipment, weapon categories, presentation, and future abilities. Move class selection earlier, with level 3 as the preferred milestone to test.
- Use **Aptitudes** and **Aptitude Points** for class-independent playstyle specialization.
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

Level establishes ordinary survivability. Equipment can add maximum HP, and class mechanics or exceptional gear can add other ways to survive. Durable and fragile offensive builds should still be possible. The initial growth and HP rules are recorded below. Future equipment bonuses remain open.

The following sources are a proposed starting model for distributing combat stats.

| Combat statistic | Primary source  | Additional sources                  |
| ---------------- | --------------- | ----------------------------------- |
| Attack Power     | Character level | Equipment, class effects            |
| Maximum HP       | Character level | Equipment, exceptional effects      |
| Defense          | Equipment       | Class effects                       |
| Speed            | Shared baseline | Equipment                           |
| Critical Chance  | Shared baseline | Aptitudes, equipment, class effects |

Attack Power is the universal offensive statistic. Melee, ranged, and Vhar-based attacks can use a shared damage calculation and feel different through equipment, narration, passives, and future abilities. Separate physical and magical power, damage types, and resistances would need mechanics that justify their introduction.

Equipment-driven Speed can still dominate if it boosts both opening odds and attack frequency too strongly. Investigate diminishing returns on effective Speed, how it sets attack intervals, and whether initiative should scale separately. Check interactions with Attack Power, critical hits, and effects that trigger per attack. Measure lethal openers and the frequency with which an opponent has a meaningful chance to respond. The first implementation uses the [approved Speed rule](#first-combat-comparison).

Keep XP pacing under playtest review alongside progression content. The first run suggests that milestones and activity variety deserve attention even if the existing XP curve proves suitable. [Current leveling reference](../gameplay/leveling-reference.md)

The December 8 Vanguard experience supports the combination of natural growth and shared combat statistics for early play. The maintainer enjoyed the progression and reported a faster early pace. Comparable timed sessions are still needed to isolate XP pacing from encounter difficulty and activity choice. [Manual progression findings](../audits/2026-12-08-v27-integrated-gameplay.md#early-progression)

### HP and save-transition contract

Keep the current XP thresholds and reward amounts for the first implementation, including lifetime XP accumulation at level 100. Use the same XP-to-level calculation for character stats, gear eligibility, and combat and expedition reports.

Preserve absolute current HP when maximum HP rises and clamp it when the maximum falls. For a living character at 18 of 25 HP, a level or equip action that raises the maximum to 28 leaves them at 18 of 28. Removing gear from a character at 27 of 28 leaves them at 25 of 25 if the new maximum is 25. Defeat stays at 0 HP until an explicit revival. Use the pre-fight stats to resolve the fight, apply encounter XP and any floor-clear XP, then derive the final maximum and clamp current HP before saving. The battle log records the fight's remaining HP. The readiness panel uses the saved current and maximum HP.

Preserve account and item IDs, lifetime XP, class, gear ownership, gold, and active expedition state. Derive level from XP and clamp saved HP to the new maximum. Resume the expedition at its saved revision and keep earlier summaries as historical reports. Carry forward the authenticated session using the same player ID, signing secret, and session database. If a pending one-time report cannot be read by the new release, discard that report after verifying the corresponding action and rewards are already saved.

Retire allocation from play and retain a read-only record of the old base and allocated stats and unspent point balance at upgrade. The balance must reflect XP at the time of upgrade, since later XP would change the old calculation. The first release grants no spendable aptitude points from this record. V2.5 derives entitlement from current level and carries forward the record as historical data.

For the first compatibility test, keep eligible owned weapons and armor in their existing slots with their catalog Attack Power and Defense bonuses. Preserve the catalog names that starter supplies and Ruins rewards look up. Test an owned equipped copy, a spare copy, and a loot grant across an upgrade and a repeat seed run.

Use the same maximum HP calculation for combat, potions, and Sanctum. Healing a living character remains limited to missing HP. Sanctum and the Revival Potion restore exactly 1 HP on revival. In the rehearsal, check a level gained by a Dominion win, a Ruins win, and a floor-clear award. Include a move that earns both Ruins awards. Verify the stats and level immediately after the action and on the next request, with a replay of the same expedition revision.

For the V2.2 upgrade rehearsal, stop game writes, make consistent SQLite backups of both the game and session databases, then apply the game migration and refresh the catalog before starting the matching V2 release. Record the checks for both backups in the V2 release procedure before deployment. Verify sign-in with an existing saved session, resume and finish an active expedition, and open a summary written by the previous release. Rehearse rollback with the matching pre-upgrade release and both pre-upgrade database backups. Check that the restored session and character refer to the same player. [Database development](../development/database.md#review-existing-player-data) · [Update and rollback procedure](../development/deployment-updates.md)

### First combat comparison

In the [archived checkout](../development/simulations.md#archived-simulations) at `4009da5`, run `yarn node --import tsx scripts/playtest-v2-combat.ts` with the pre-V2.2 simulator. The experiment uses the simulator and opponents from `16228319654b30cc286b6efc7fd22564f1370e68`, with 5,000 seeded fights per row and independent roll streams for initiative, hits, and later ties. The growth comparison uses Unaligned characters at full HP except for the explicit 10 HP case. It applies the same Speed curve to both fighters. Enemy stats before that curve, existing gear bonuses, and hit resolution stay fixed across the growth candidates. HP lost includes defeats. These are single-fight results, so recovery and reward pacing still need playtesting. [Reproducible comparison script](https://github.com/damenend/drevan/blob/4009da5940fbce598f2ad354410daccdbd4d8adc/scripts/playtest-v2-combat.ts)

| Matched fight                                  | +1 Attack Power, +2 HP per level | +1 Attack Power, +3 HP per level | +2 Attack Power, +3 HP per level |
| ---------------------------------------------- | -------------------------------- | -------------------------------- | -------------------------------- |
| Level 3 with +2 pair, Warden at full player HP | 100% wins, 12.1 HP lost          | 100% wins, 12.1 HP lost          | 100% wins, 10.9 HP lost          |
| Level 3 with +2 pair, Warden at 10 player HP   | 19.8% wins                       | 19.8% wins                       | 31.1% wins                       |
| Level 10 with +6 pair, Dummy 10                | 99.7% wins, 26.8 HP lost         | 100% wins, 26.8 HP lost          | 100% wins, 18.5 HP lost          |
| Level 50 with +10 pair, Dummy 30               | 53.0% wins                       | 99.4% wins                       | 100% wins                        |
| Level 50 with +10 pair, Dummy 50               | 0% wins                          | 0% wins                          | 1.1% wins                        |

The shared level-1 starter won every sampled Dummy 1 fight. The starter pair increased first-attack knockouts from 11.8% to 23.4%, and reduced average HP lost against Dummy 4 from 13.6 to 10.1. The geared starter still lost some full-HP Warden fights and lost 15.9 HP per fight on average. At level 10 the current Strength Vanguard won 96.4% against Dummy 10, losing 16.9 of its 25 HP on average. The +1 Attack Power and +3 HP candidate won every sampled fight while losing 26.8 of its 52 HP. The additional HP improves survival while leaving a recovery cost.

**Approved growth.** Start level 1 at 10 bare Attack Power, 25 maximum HP, 0 Defense, and 5 raw Speed for every class. Gain 1 Attack Power and 3 maximum HP per level. The bare Attack Power and maximum HP pairs are 10 and 25 at level 1, 12 and 31 at level 3, 19 and 52 at level 10, and 109 and 322 at level 100. The slower Attack Power curve keeps early encounters closer to the current starting damage while leaving room for gear. Record the large gap between Dummy 30 and Dummy 50 as a later training balance question. Those tests model placeholder tiers beyond developed expedition content.

**Approved Speed.** At raw Speed up to 5, use raw Speed with a minimum of 1. Above 5, use `sqrt(5 × raw Speed)`. Use the result for both each fighter's share of opening initiative and the `100 / effective Speed` interval. Both opening attacks are due at time zero, so a surviving opponent gets its first attack next. Resolve later timestamps within the existing floating-point tolerance with an even roll. In a legacy stress case where either Arcanist can win with the first hit, raw Speed 55 against 5 won 91.5% with linear timing, 75.7% with the curve, and 49.2% with the curve and even initiative. The curve reduces the opening advantage while keeping Speed relevant. It still allows lethal openers. Reopen initiative separately if builds of comparable durability regularly lose before acting.

R2.7b.2 supersedes the initial Precision and Arcane Surge values documented in this design record. See [current class rules](../gameplay/character.md#class-passives) and the [R2.7b.2 audit](../audits/r27b2-class-balance.md) for the candidate and evidence.

**Approved damage and bounds.** Add eligible gear bonuses to the shared stats once per slot, then apply class passives during the hit. Keep the current hit range, 5% baseline critical chance, rounded-up 1.5× critical damage, and existing passive values for the first implementation. Apply Arcane Surge after the critical calculation, then Defense using `0.6 × Defense / (Defense + 10)`, then Iron Resolve. Keep the simulator's current rounding after Defense and after Iron Resolve, with a minimum of 1 damage at both steps. Raw damage 45 against Defense 10 currently resolves to 31 without a passive because of floating-point rounding. Retain the 1,000-attack cap, save remaining HP on a draw, and award no fight XP or gold for a loss or draw.

Validate persisted XP, integer stats, and item modifiers before deriving a combatant. Reject malformed or out-of-range input at its source and report invalid legacy rows during the disposable upgrade preflight. Keep the existing safe-integer balance limit and Attack Power cap of half the maximum safe integer, rounded down, which leaves room for critical and Surge multipliers. Check that combined bonuses fit their bounds before use. Derive current HP within zero and the current maximum, keep Defense nonnegative, and allow fractional Speed only in the combat calculation. [Current combat rules](../gameplay/combat.md#resolve-attacks) · [Controlled combat tests](../../tests/battle.test.ts)

The approved growth model removes both the unequal offensive class bases and the use of grandfathered base Speed from older saves. The Speed curve limits the compounding identified in the audit. The first pass preserves the existing Defense rounding breakpoint. Review class identity and passive tuning in V2.3 once the shared model is playable. [Combat audit findings](../audits/2026-12-05-character-and-combat-mathematics.md#address-now)

## Aptitudes

**Approved direction.** Aptitudes let characters of the same level and class specialize in different activities. The Quarters unlocks the system at level 2. Characters earn one Aptitude Point per level after level 1 and spend one point per invested rank, with free distribution within individual caps. Allocations and free, unlimited alpha resets are available outside expeditions. Points earned during an expedition are available on return. Class selection is independent. Equipment can eventually provide temporary ranks or direct effect modifiers without spending points.

| Initial aptitude | Approved gameplay scope                                                                                                 |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Luck             | Improve the odds of eligible rare catches and Ruins victory rewards.                                                    |
| Dexterity        | Improve critical chance in the shared player combat model used by Dominion and The Ruins.                               |
| Endurance        | Improve healing from eligible restorative consumables, up to missing HP. Sanctum and revival keep their existing roles. |

**Approved numerical contract.** On December 8, 2026, the maintainer approved a 40-rank cap per aptitude and the Phase A curves. Effective rank `r` includes eligible equipment ranks up to the same cap. Direct gear effects add in the relevant units after rank scaling. Apply each final ceiling once, and calculate actual potion healing against missing HP.

| Aptitude  | Rank effect                                                                                                                                                                                                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Luck      | Increases eligible base odds by a fraction of `0.75 × r / (r + 5)`. Keep bites at 80%, move the extra Koi share from Murkfin, and cap Koi at 10% of bites. Opt in Aether, Fractured Energy Core, and Voidstone Fragment, each capped at twice its base probability or 10%, whichever is lower. |
| Dexterity | Adds `0.12 × r / (r + 5)` as an absolute probability, on top of base critical chance and Precision, up to 25%.                                                                                                                                                                                 |
| Endurance | Adds `0.30 × r / (r + 6)` as a fraction of the potion's listed capacity. Cap the fraction at 30% after equipment and round the extra HP up once.                                                                                                                                               |

Existing characters start with zero invested ranks and the entitlement of their current level. Legacy points remain historical. See the audit for the alternatives, exact rounding, stacking limits, and transition evidence. [Balance assessment and approved contract](../audits/2026-12-08-v25-aptitude-balance.md#recommended-contract) · [Player rules](../gameplay/character.md#aptitudes)

**Deferred.** Revisit Mastery when class mechanics have more depth. Revisit Perception and Resolve when exploration, hazards, corruption, or resistance give them a distinct role. Long-term reset policy remains open. Observe whether players use alpha resets to test builds or routinely swap before fishing, combat, or healing. [Related questions](open-questions.md#aptitudes)

The manual Vanguard's Dexterity preference illustrates how reagent uses and expedition demands can affect the perceived value of Luck and Endurance. Keep the approved contract while supporting activities develop. [Manual aptitude findings](../audits/2026-12-08-v27-integrated-gameplay.md#aptitude-specialization)

## Class identity

The maintainer approved the level-3 Conclave gate on December 7, 2026. Selection at 210 lifetime XP is optional. Characters can stay Unaligned or choose Vanguard, Ranger, or Arcanist. Existing classes carry forward, and players at or above the gate can switch freely among the three outside expeditions. Choosing or switching replaces the combat passive. Shared Attack Power and maximum HP still come from level. [Class selection](../gameplay/character.md#class-selection) · [V2.3 milestone](v2-implementation-roadmap.md#v23-class-identity-and-earlier-selection)

The manual Vanguard used the early class choice to build around defense in The Ruins. The class weapon stayed useful through level 10, providing qualitative support for class identity and horizontal progression. [Manual equipment findings](../audits/2026-12-08-v27-integrated-gameplay.md#class-identity-and-equipment-longevity)

Use weapon categories, equipment eligibility, item names and descriptions, artwork, battle log descriptions, passives, future abilities, and equipment interactions to make classes recognizable. A staff-wielding Arcanist and a greatsword-wielding Vanguard can both use direct Attack Power while their combat presentation and mechanics establish distinct identities.

The retained passive identities and preferred weapon examples are listed below. Weapon categories and their mechanics remain open.

| Class    | Retained passive identity                    | Preferred weapon categories |
| -------- | -------------------------------------------- | --------------------------- |
| Vanguard | Iron Resolve mitigates incoming damage.      | Greatswords, warhammers     |
| Ranger   | Precision improves critical strikes.         | Longbows, daggers           |
| Arcanist | Arcane Surge adds intermittent bonus damage. | Staves, wands               |

Daggers represent an agile close-range Ranger style. Weapon categories initially provide thematic identity. Distinct patterns of Speed, Attack Power, critical hits, or conditional effects can emerge when they support meaningful choices. Include universal weapons for Unaligned characters and for aligned characters seeking alternatives.

### Level-3 passive comparison

The maintainer approved retaining the current passive values for the earlier unlock. In the [archived checkout](../development/simulations.md#archived-simulations) at `6641012`, run `yarn node --import tsx scripts/playtest-v2-classes.ts` to repeat the 5,000 seeded fights per matchup. The comparison uses the V2.2 simulator from `49da70f`. At level 3 the bare character has 12 Attack Power, 31 maximum HP, 5 raw Speed, and 0 Defense. The +2 pair adds 2 Attack Power and 4 Defense. All builds won every sampled geared fight against Dummy 4 and the three Floor 1 enemies at full HP. Bare Unaligned characters won 99.9% of the sampled Warden fights and lost 17.93 HP per fight on average. [Comparison script](https://github.com/damenend/drevan/blob/6641012f66d211b91f49a41d0d0ebc95c2868b81/scripts/playtest-v2-classes.ts)

| Class with +2 pair against Alloy Warden | Passive logged at full HP | Mean HP lost from full HP | Win rate starting at 10 HP |
| --------------------------------------- | ------------------------: | ------------------------: | -------------------------: |
| Unaligned                               |                        0% |                     12.05 |                      20.4% |
| Vanguard                                |                      7.9% |                     11.97 |                      20.4% |
| Ranger                                  |                     15.9% |                     11.82 |                      22.7% |
| Arcanist                                |                     30.0% |                     11.86 |                      22.0% |

Iron Resolve appeared in 69.8% of bare Warden fights. Armor brought many hits below the rounding threshold where the passive changes damage. In a sensitivity check, increasing mitigation from 10% to 15% raised the geared Vanguard's win rate from 20.4% to 40.3% when starting at 10 HP. Keep 10% for this milestone and revisit how noticeable it feels once equipment and recovery choices are playtested together. The single-fight results leave expedition endurance and class preference to integrated playtesting. [Implemented passive values](../gameplay/character.md#class-passives)

## Equipment slots and eligibility

| Slot      | Usual role                                  |
| --------- | ------------------------------------------- |
| Weapon    | Offense                                     |
| Armor     | Defense                                     |
| Accessory | Specialization, utility, or unusual effects |

Items may cross these roles. A weapon could heal, armor could modify Speed, and an accessory could grant Attack Power. Rings, amulets, belts, capes, charms, and other artifacts share one accessory slot. Equipping any one of them means giving up the benefits of the others, with a compact equipment interface on mobile.

The maintainer approved the V2.4 equipment rules on December 7, 2026. Characters equip one weapon, one armor, and one accessory. Equipping requires an owned copy that fits the slot and any level and class requirement. Class changes and catalog refreshes clear slots that become ineligible and leave the copies in inventory. Slot and current HP changes save together. Increasing maximum HP preserves current HP. Lowering the maximum caps current HP, and zero HP stays zero.

The Wayfarer Band and Warden Seal demonstrate the slot and HP rules through merchant and expedition play. The Wayfarer Band is universal. The Warden Seal requires a level-3 Vanguard. Their costs, bonus amounts, and acquisition rates remain provisional for the early catalog review in V2.6. [Accessory catalog](../gameplay/economy.md#accessories)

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

The manual run showed how loot and ordinary purchases can both matter while a distinctive weapon stays equipped. Floor 1 preparation, loot, and recovery supported this build, and the character could afford upgrades. This supports carrying the existing expedition and economy foundations into deeper content and further spending options. Balance with those additions remains to be evaluated. [Manual gold findings](../audits/2026-12-08-v27-integrated-gameplay.md#gold-and-spending) · [Manual expedition findings](../audits/2026-12-08-v27-integrated-gameplay.md#floor-1-sustainability) · [Manual loot findings](../audits/2026-12-08-v27-integrated-gameplay.md#loot-and-discovery)

### V2.6 early catalog comparison

The alpha catalog keeps the universal weapon and armor progression at levels 1, 2, 4, 6, 8, and 10. The +5 and +6 pairs cost 210 and 300 gold total, down from 240 and 360. Buyback values stay at 60 and 90 per item. That reduces the cost to buy +5 and sell it when upgrading to +6 from 480 to 390 gold across both slots. Keep the early tier prices while collecting full-session evidence about when players can afford upgrades.

The three class weapons cost 55 gold each at the Emporium, between the early universal options and a pair of starter items plus a Wayfarer Band. A character with the 125-gold starting purse can buy a class weapon and Armor +2 at level 3 for 85 gold, with 40 left for a Wayfarer Band or supplies. The class-locked Patrol Longbow offers +3 Attack Power one level before the 50-gold Sword +3. Bulwark Hammer and Resonant Staff exchange that slot's usual offensive bonus for Defense or maximum HP. Salvager Charm gives players who prefer offense a reason to replace the Wayfarer Band.

In the [archived checkout](../development/simulations.md#archived-simulations) at `b10ec95`, run `yarn node --import tsx scripts/playtest-v2-equipment.ts` for 10,000 matched fights per row. Every fixture uses a level-3 character, Armor +2, no aptitude investment, and Wayfarer Band except the Salvager Charm row. Full-health trials assume healing after equipping. Ten-HP trials compare players at the same current HP. Each comparison swaps one item and keeps the class fixed.

| Comparison                               | Warden mean HP left from full | Warden wins from 10 HP | Dummy 4 wins from 10 HP |
| ---------------------------------------- | ----------------------------: | ---------------------: | ----------------------: |
| Vanguard Sword +2 → Bulwark Hammer       |                 24.00 → 24.10 |        19.67% → 15.45% |         76.55% → 82.56% |
| Ranger Sword +2 → Patrol Longbow         |                 24.15 → 25.10 |        21.94% → 30.94% |         77.31% → 82.12% |
| Arcanist Sword +2 → Resonant Staff       |                 24.15 → 28.29 |         22.00% → 9.88% |         77.28% → 64.77% |
| Unaligned Wayfarer Band → Salvager Charm |                 23.91 → 20.18 |        19.66% → 31.52% |         76.03% → 83.10% |

All builds won every sampled full-health Warden fight. Defense rounding made the original +5 Defense hammer candidate lose both low-HP matchups more often than the universal weapon. At +7, the hammer improves the low-HP Dummy 4 result and still gives up low-HP performance against the Warden. The staff's extra maximum HP matters once a player heals into that capacity. The charm and band trade faster wins when injured for more remaining HP when starting at full. These are single-fight fixtures. Use V2.7 to compare repeat purchases and supplies used across a full trip.

The three weapons give Fractured Sentinel an 11.5% chance of at least one class item per victory. Across 12 wins at the current 6/3/1 enemy mix, the new Sentinel and Scavenger drops add about 18.14 gold of expected buyback value if every copy fits in inventory and is sold. Ordinary enemy victory gold averages 420 for that same mix before the 50-gold floor bonus. Drop acquisition and purchase funding are separate paths. The guaranteed shop stock gives a player an available choice while the drop table gives expeditions a chance to provide that choice without a purchase. [Equipment values and prices](../gameplay/economy.md#class-weapons) · [Floor 1 drop odds](../gameplay/ruins.md#victory-loot)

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

The approved rarity tiers are Common, Uncommon, Rare, Epic, and Legendary. They describe the scarcity of a find independently of its level requirement or numerical power. Unique is reserved as a separate classification for future named gear. The first catalog uses Common, Uncommon, and Rare.

| Rarity    | Color direction       |
| --------- | --------------------- |
| Common    | Neutral white or gray |
| Uncommon  | Green                 |
| Rare      | Blue                  |
| Epic      | Purple                |
| Legendary | Gold or amber         |

Inventory, equipment, merchants, and expedition loot show rarity as visible text. Forced colors use the system text color. [Material rarities](../gameplay/economy.md#ruins-materials) · [Item schema](../../src/db/schema.ts) · [Accessibility guidance](../design/accessibility.md#contrast-reflow-and-user-preferences)

## Alternatives considered

These alternatives record the reasoning behind the preferred direction.

| Alternative                                                    | Why V2 favors a different direction                                                                                                                                                                                              |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equal starting primary attributes                              | Corrects unequal class foundations. An all-fives baseline also raises starting unarmed Attack Power from 10 to 15 and needs early encounter checks. The three stats would still give largely interchangeable offensive benefits. |
| Natural HP growth with retained Fortitude                      | Flat, percentage, or diminishing Fortitude bonuses are viable candidates. Level-based HP with equipment customization gives each system a clearer role.                                                                          |
| Primary attributes that grow automatically with level or class | Removes inefficient manual allocation but retains intermediate stats with little mechanical purpose outside Attack Power.                                                                                                        |
| Equipment-driven class-affinity attributes                     | A Ranger-exclusive weapon granting Agility solely to convert it to Attack Power expresses the same capability more directly by granting Attack Power.                                                                            |
| Separate accessory slots                                       | Individual slots for rings, belts, amulets, and capes add management and let players equip several benefits at once. A shared slot makes each choice compete with the others and keeps the interface compact.                    |

Earlier alpha comparisons also considered directly allocated Defense, secondary universal benefits for offensive attributes, and a Speed curve of `5 * sqrt(Speed / 5)` above 5. V2 adopts this Speed curve for its first implementation. [Combat comparison](#first-combat-comparison)

## Questions for analysis and playtesting

Evaluate the approved growth and timing rules in play. Observe when players choose a class and what constitutes a meaningful aptitude investment. Compare the approved curves in a full-length expedition and across repeated activity switches during V2.7.

The questions below guide focused calculations and playtests. Future changes to critical scaling, aptitude effects and equipment scaling, gear stat budgets, effect triggers and stacking, rarity presentation, reward rates, and gold sinks remain open.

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
