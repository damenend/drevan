# Drevan terminology

Use these names and articles in player-facing labels, directory links, and documentation. See [lore](lore.md) for setting details and the [writing guide](writing-guide.md) for voice.

| Name             | Refers to                                           |
| ---------------- | --------------------------------------------------- |
| Drevan           | The game and its world                              |
| Nexaris          | The settlement and signed-in location directory     |
| The Quarters     | The character dashboard                             |
| Dominion         | The arena and training grounds                      |
| The Artificer    | The workshop to track recipes and make gear or bait |
| Curious Emporium | The shop, also called the Emporium in prose         |
| Sanctum          | The healing location                                |
| The Driftwater   | The fishing location                                |
| The Registry     | The player directory                                |
| The Reliquary    | The lore library                                    |
| The Ruins        | The expedition location                             |
| The Conclave     | The hall for choosing or changing class             |
| Recall Beacon    | The item that returns an explorer to Nexaris        |

## Character and actions

| Term                                      | Use                                                                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| HP and Max HP                             | Current health and its upper limit. Use HP for health values and Max HP for a stat or equipment label.                                                 |
| XP                                        | Experience. Use lifetime XP for the accumulated total and XP toward next level for progress within the current level.                                  |
| Attack Power, Defense, Speed              | The other combat stats. Speed affects attack order and frequency. Defense reduces damage taken.                                                        |
| Aptitudes and Aptitude Points             | Luck, Dexterity, and Endurance are the three aptitudes. Players spend Aptitude Points on ranks. Equipment can grant temporary ranks or a direct bonus. |
| Unaligned, Vanguard, Ranger, Arcanist     | The four player-facing class names. Vanguard, Ranger, and Arcanist each have a combat passive, an effect that applies automatically in combat.         |
| Iron Resolve, Piercing Shot, Arcane Surge | The combat passives for Vanguard, Ranger, and Arcanist respectively.                                                                                   |
| Choose class and Change class             | First class selection and switching classes at The Conclave.                                                                                           |
| Floor 1 and Floor 2                       | The playable floors in The Ruins.                                                                                                                      |
| Log in and Log out                        | Actions for signing in and leaving a session.                                                                                                          |

Keep stored class identifiers `unaligned`, `melee`, `ranged`, and `caster` in implementation and technical references. In technical documentation, PvE means player versus environment and PvP means player versus player.

## Equipment modifiers

| Display label                | What changes                                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Luck                         | Flat bonus to Luck ranks.                                                                      |
| Dexterity                    | Flat bonus to Dexterity ranks.                                                                 |
| Endurance                    | Flat bonus to Endurance ranks.                                                                 |
| Max HP                       | Flat bonus to maximum health.                                                                  |
| Attack Power, Defense, Speed | Flat bonuses to the corresponding combat stat.                                                 |
| Critical Chance              | Adds percentage points to critical-hit chance.                                                 |
| Iron Resolve                 | Adds percentage points to damage reduction after Defense for Vanguard.                         |
| Armor Penetration            | Adds percentage points to the share of a target’s Defense ignored by Piercing Shot for Ranger. |
| Surge Chance                 | Adds percentage points to the chance that Arcane Surge activates for Arcanist.                 |
| Rare Find                    | Adds a share of base drop chance or selection weight for eligible rare rewards.                |
| Potion Healing               | Adds a share of a healing potion’s base HP capacity.                                           |

Use a signed number for a flat bonus such as `+4 Luck`. Both kinds of percentage bonus use compact item labels such as `+5% Surge Chance` and `+5% Rare Find`. Supply the unit and what it applies to in keyboard-accessible help and screen-reader text. Display the effective total where players make decisions.

- **Flat.** `+4 Luck` adds four ranks before the rank cap. `+5 Max HP` adds five to the upper limit.
- **Additive.** `+5% Surge Chance` adds five percentage points. A 20% activation chance becomes 25%.
- **Relative.** `+5% Rare Find` increases an eligible 4% base drop chance to 4.2% before caps. For fishing, Rare Find changes an eligible fish’s weight relative to other fish in the catch pool. `+5% Potion Healing` adds 5% of the potion’s base capacity before the healing cap and whole-HP rounding.

In technical explanations, use **percentage points** for an additive change to a rate, and **percent of the base value** for a relative change. Stored percentage modifiers use basis points, with 100 basis points per percentage point. See the [character rules](../gameplay/character.md#aptitudes) and [equipment rules](../gameplay/economy.md#items-and-equipment) for caps, rounding, and examples.

## Setting

Use **Calder**, **Vhar**, and **the Incarnation of the Absolute** for the authorial concepts described in [lore](lore.md#authorial-canon). The Reliquary uses **The Absolute** when naming the intelligence in its surviving account.
