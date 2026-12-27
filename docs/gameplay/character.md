# Character and progression

The Quarters has four views. Overview shows combat stats, progression, available Aptitude Points and class guidance. Aptitudes is where you review and confirm investments. Equipment shows your equipped gear and fishing tackle, and Inventory holds supplies and spare gear. Every view shows your name, portrait, class, level, HP, gold and XP progress. The Registry derives player levels from the same lifetime XP.

## Signup and starting state

Names have 3–24 ASCII letters, digits, spaces, underscores, or hyphens. Spaces are allowed only inside the name. SQLite enforces case-insensitive uniqueness. Store the submitted spelling and use [`formatPlayerName`](../../src/utils/format-player-name.ts) to display names in title case.

Signup trims and lowercases email addresses for sign-in and uniqueness. Signup stores the selected `male` or `female` avatar model. The default is `male`, including for existing accounts. The Quarters and profiles use the [shared avatar partial](../../src/views/components/PlayerAvatar.tsx). New characters start at level 1 with zero lifetime XP, empty weapon and armor slots, 125 gold, three Lesser Potions, and one Revival Potion. Account creation and the starter inventory grant succeed together using the seeded catalog.

## Natural growth and combat stats

| Stat         | Level 1 | Rule                                                                                                                                        |
| ------------ | ------: | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Attack Power |      10 | Gain 1 per level after level 1. Owned equipped weapons add their catalog bonus.                                                             |
| Max HP       |      25 | Gain 3 per level after level 1. Current HP carries forward and is capped by the new maximum.                                                |
| Speed        |       5 | Shared starting value. The [combat simulator](combat.md#resolve-attacks) uses effective Speed to determine initiative and attack intervals. |
| Defense      |       0 | Owned equipped armor adds its catalog bonus.                                                                                                |

The Quarters shows base and equipment bonuses for Attack Power, Defense, and Speed when gear changes those totals. The Speed total is the raw combat input. [Combat timing](combat.md)

All classes share natural growth. Level 10 gives 19 bare Attack Power and 52 maximum HP. At level 100 these are 109 Attack Power and 322 maximum HP. A character who gains a level with 18 of 25 HP has 18 of 28 HP afterward. A defeated character stays at zero until revival. [Shared stat calculation](../../src/services/character-stats.ts) · [Equipment](economy.md#items-and-equipment)

### Class selection

Characters start Unaligned. The Conclave opens class selection at level 3, which begins at 210 lifetime XP. Players can remain Unaligned or choose Vanguard, Ranger, or Arcanist. The Quarters links to The Conclave once the choice is available. Players can switch among the three classes for free outside expeditions. A class choice changes the combat passive. The Conclave unequips any item that requires a different class and caps current HP if an unequipped item lowered maximum HP. [V2.3 design and evidence](../planning/character-progression-and-itemization-v2.md#class-identity)

The database retains the original `melee`, `ranged`, and `caster` identifiers so existing characters need no migration. Presentation code maps those implementation details to the canonical names before rendering them.

### Class passives

Each specialization grants one automatic combat passive.

| Class    | Passive       | Base effect                                                   | Total with equipment, up to |
| -------- | ------------- | ------------------------------------------------------------- | --------------------------- |
| Vanguard | Iron Resolve  | Reduces incoming attack damage by 10% after Defense.          | 20% mitigation              |
| Ranger   | Piercing Shot | Ignores 25% of the target's Defense on every attack.          | 50% penetration             |
| Arcanist | Arcane Surge  | Gives each attack a 20% chance to deal 25% additional damage. | 40% activation chance       |

These values are provisional. The Quarters, The Conclave, and Registry profiles show the active passive with eligible gear applied. The Conclave previews other classes at their base values. Unaligned characters have no passive. [Combat resolution](combat.md#resolve-attacks) · [Balance audit](../audits/r27b2-class-balance.md)

## Experience and level

Level-up costs follow `15 × (current level) × (current level + 3)` XP through level 100. The early costs are 60 XP for level 2, 150 for level 3, and 270 for level 4. Level 10 begins at 6,300 lifetime XP, level 50 at 661,500, and level 100 at 5,148,000. Excess XP carries forward. Lifetime XP remains visible and continues accumulating at the cap. [Level XP reference](leveling-reference.md)

Level-ups now apply natural stat growth automatically. Existing characters retain a read-only record of their retired attributes and points at the time of upgrade. [Save transition](../development/database.md#v2-progression-migration)

## Aptitudes

At level 2, The Quarters unlocks Aptitudes. You earn one Aptitude Point each time you level up, so a level-10 character has nine to invest. Each rank costs one point. You can invest up to 40 ranks in each aptitude, regardless of class. Changing class leaves your investment in place.

| Aptitude  | Benefit                                                                                     |
| --------- | ------------------------------------------------------------------------------------------- |
| Luck      | Improves your odds of catching Astral Koi and finding eligible Rare materials in The Ruins. |
| Dexterity | Improves critical-hit chance in Dominion, The Ruins, and Driftwater.                        |
| Endurance | Increases the HP your healing potions can restore, up to your missing HP.                   |

In The Quarters, enter the points to add and choose **Review allocation**. Review the resulting ranks, bonuses, and points left before you confirm. Bonuses grow quickly at early ranks and more slowly as you invest. A potion may keep the same capacity for several ranks because healing uses whole HP. **Review free reset** returns every invested point after confirmation. Resets are free and unlimited in alpha.

Aptitude changes are available between expeditions. The points you earn during an expedition are ready when you return. Each aptitude card shows the effect with current gear, including Critical Chance, Rare Find with a sample material drop chance, or Potion Healing with example capacities. For example, 25 Dexterity ranks and no critical-hit gear give any class a 15% total critical-hit chance, including the base chance. Gear that grants a rank or effect bonus uses no points. Its bonus goes away when you remove the piece or no longer meet its requirements. Temporary rank bonuses add to invested ranks up to the same 40-rank limit. Eligible gear can also grant a direct bonus that applies to the derived effect. [Design and exact rules](../planning/character-progression-and-itemization-v2.md#aptitudes)

### Bonus calculations

- **Rare Find.** Add the relative bonus from Luck ranks and the relative bonus from gear. An eligible Ruins material chance is its base chance multiplied by one plus that combined bonus, capped at twice the base chance or 10%, whichever is lower. Base chances at or above 10% stay at their original rate. Fishing applies the multiplier to the weight of eligible creatures that benefit from Luck before dividing each weight by the total eligible weight. The resulting probability depends on the catch pool.
- **Critical Chance.** Add the Dexterity and gear bonuses to the ordinary 5% base critical-hit chance. Cap the ordinary total at 25%. Class-passive bonuses also add percentage points to their own rates, subject to the caps in the [class-passive table](#class-passives).
- **Potion Healing.** Add the relative bonus from Endurance ranks and the relative bonus from gear, then cap the combined multiplier bonus at 30%. Multiply the potion’s base capacity by that combined bonus and round the extra HP up to a whole number. At use, restored HP cannot exceed missing HP.
