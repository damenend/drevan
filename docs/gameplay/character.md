# Character and progression

The Quarters shows a player's character, equipment, HP, lifetime XP, and unspent Attribute Points. The Registry derives player levels from that same lifetime XP.

## Signup and starting state

Names have 3–24 ASCII letters, digits, spaces, underscores, or hyphens. Spaces are allowed only inside the name. SQLite enforces case-insensitive uniqueness. Store the submitted spelling and use [`formatPlayerName`](../../src/utils/format-player-name.ts) to display names in title case.

Signup trims and lowercases email addresses for sign-in and uniqueness. Signup stores the selected `male` or `female` avatar model. The default is `male`, including for existing accounts. The Quarters and profiles use the [shared avatar partial](../../src/views/components/PlayerAvatar.tsx). New characters start at level 1 with zero lifetime XP, zero allocations, empty weapon and armor slots, 125 gold, three Lesser Potions, and one Revival Potion. Account creation and the starter inventory grant succeed together using the seeded catalog.

## Attributes and combat stats

| Value                        | Starting value | Rule                                                                                                                                                                                     |
| ---------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Strength, Agility, Intellect | 5, 5, 0        | Each point in any of the three adds one base Attack Power. A class's primary attribute adds two additional Attack Power per point, for three total.                                      |
| Fortitude                    | 5              | Maximum HP is `10 + 3 * total Fortitude`. Starting current HP is 25.                                                                                                                     |
| Attack Power                 | 10             | Add applicable equipment bonuses to the base sum. Base and effective Attack Power each cap at half the maximum safe JavaScript integer, rounded down, to leave room for critical damage. |
| Speed                        | 5              | Stored independently of Agility. Sets opening initiative and attack frequency.                                                                                                           |
| Base Defense                 | 0              | Owned equipped gear can increase effective Defense.                                                                                                                                      |

Total attributes and Speed include allocated points. Use the [shared maximum HP expression](../../src/services/character-stats.ts) when validating or healing. Effective combat stats use [equipment calculations](../../src/services/equipment.ts).

### Class selection

Characters start Unaligned. In the current alpha, class selection opens at level 10. Visit The Conclave to choose Vanguard, Ranger, or Arcanist and change freely between them while preserving spent and unspent Attribute Points. The server derives eligibility from lifetime XP and accepts only those three choices. Vanguard gains three Attack Power per Strength, Ranger gains three per Agility, and Arcanist gains three per Intellect. Their other offensive attributes remain worth one Attack Power per point. Unaligned characters receive one Attack Power per offensive attribute point. [Planned early progression](../planning/roadmap.md#early-progression-and-class-selection) · [Open reset policy](../planning/character-progression-and-itemization-v2.md#class-identity)

The database retains the original `melee`, `ranged`, and `caster` identifiers so existing characters need no migration. Presentation code maps those implementation details to the canonical names before rendering them.

### Class passives

Each specialization grants one automatic combat passive in addition to its preferred-attribute scaling.

| Class    | Passive      | Provisional effect                                         |
| -------- | ------------ | ---------------------------------------------------------- |
| Vanguard | Iron Resolve | Reduces incoming attack damage by 10% after Defense.       |
| Ranger   | Precision    | Adds 5 percentage points to critical strike chance.        |
| Arcanist | Arcane Surge | Gives each hit a 10% chance to deal 25% additional damage. |

The Conclave previews each passive before selection. The Registry profile shows the player's current passive. Changing class replaces the passive, and Unaligned characters have none. See [combat resolution](combat.md#resolve-attacks) for rounding and battle log behavior.

## XP and Attribute Points

Level-up costs follow `15 × (current level) × (current level + 3)` XP through level 100. The early costs remain 60 XP for level 2, 150 for level 3, and 270 for level 4. Level 10 begins at 6,300 lifetime XP, level 50 at 661,500, and level 100 at 5,148,000. Excess XP carries forward. Lifetime XP remains visible and continues accumulating at the cap. The [level XP reference](leveling-reference.md) lists every incremental cost and lifetime threshold.

Each level-up grants one Attribute Point, up to 99. Allocate points to Strength, Agility, Intellect, Fortitude, or Speed at +1 each. In The Quarters, enter amounts for any of these stats and save them together. The form shows how many points are left as you type. Unspent points remain available for later. In The Ruins, allocate one point at a time. Speed is a separately allocatable combat stat. Allocations are saved separately from base values. Raising maximum HP by allocating Fortitude preserves current HP. [Progression rules](../../src/services/progression.ts) · [Progression tests](../../tests/progression.test.ts)

## Reset attributes

Visit The Conclave outside an expedition to recover all spent Attribute Points for free. Resetting is available before class selection opens. The page shows the spent total and, when maximum HP would fall, the projected HP change. Check the confirmation box to submit. If allocations or HP change in another tab, review the refreshed preview before confirming again. Unspent points stay available, and refunded points can be allocated again in The Quarters or The Ruins. The server derives the available balance from lifetime XP and the allocations still on the character.

Resetting clears all five allocations while preserving class and passive, XP and level, base values and permanent gains, gold, equipment, inventory, and gameplay records. Equipment eligibility depends on level, which stays the same. Derived combat stats reflect the remaining base values, specialization, and equipment. Current HP stays at its prior value or the new maximum, whichever is lower. For example, with a new maximum of 40, 75 current HP drops to 40, 20 stays at 20, and 0 stays at 0.

[Reset service](../../src/services/attribute-reset.ts)

## Admin playtest controls

In local development, set `ENABLE_DEV_ADMIN=true` before starting the app. The tool is unavailable in production. On an opted-in local instance, signed-in players can edit their own base attributes, Speed, gold, base Defense, and casts used on the current Central day. The fishing limit also caps that input. Current and maximum HP, class, and effective Attack Power are read-only. Changing base Fortitude refills HP to the new cap including allocated points. Other changes preserve HP. [Admin route](../../src/routes/game/admin.tsx) · [Route tests](../../tests/game-routes.test.ts)
