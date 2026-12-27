# V2.5 aptitude balance assessment

**Status.** The maintainer approved the numerical contract on December 8, 2026. The checkpoint and balance results describe the approved V2.4 fixtures. The experiment uses V2.4 gameplay at `6de4a836d3b09b6256f7b402c8c03fabba1dc06f`. The [V2 design record](../planning/character-progression-and-itemization-v2.md#aptitudes) owns the approved scope. Balance remains subject to V2.7 playtesting.

**Integration points.** Dominion and The Ruins already share player battle resolution. Fishing uses one cast transaction for both line and net, and the Ruins movement transaction grants victory loot. Inventory already applies the missing-HP cap and consumes the potion under the same write lock. The game router keeps The Quarters unavailable during an expedition and permits the guarded potion action. The older roadmap's reference to Conclave resets described the retired attribute system. The current Conclave handles class choice. [Player battle](../../src/services/combat/player-battle.ts) · [Fishing casts](https://github.com/damenend/drevan/blob/6de4a836d3b09b6256f7b402c8c03fabba1dc06f/src/services/fishing-cast.ts) · [Ruins rewards](../../src/services/ruins/rewards.ts) · [Inventory](../../src/services/inventory/inventory.ts) · [Game router](../../src/routes/game/index.tsx)

## Recommended contract

Unlock Aptitudes at level 2. Earn one Aptitude Point per level after level 1, and spend one point per rank. Cap each aptitude at **40 invested ranks**. With 99 points at level 100 and 120 ranks available, every point can be spent. A player can max the first aptitude at level 41 and the second at level 81. A level-100 generalist can invest 33 in each. Leave excess points available when a player chooses to specialize in fewer aptitudes.

In the table, `r` is the effective rank after equipment and `H` is the item's listed healing capacity. Evaluate probabilities as fractions and round only for display. `pp` means percentage points, so adding 2 pp to a 5% chance gives 7%.

| Aptitude  | Rank bonus           | Application and final bounds                                                                                                                                                                 |
| --------- | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Luck      | `0.75 × r / (r + 5)` | Multiply eligible base odds by `1 + bonus`. Astral Koi is capped at 10% **of bites**. Each eligible Ruins entry is capped at the lower of twice its base chance and 10%.                     |
| Dexterity | `0.12 × r / (r + 5)` | Add the bonus to the attacker's 5% base critical chance. Ranger's Precision adds its existing 5 pp. Cap the final critical chance at 25%, including equipment and Precision.                 |
| Endurance | `0.30 × r / (r + 6)` | Add `ceil(H × bonus)` whole HP to an eligible healing potion's capacity. Cap the fractional bonus, including equipment, at 30% before rounding once. Actual healing is capped by missing HP. |

**Luck eligibility.** In fishing, shift the Koi increase entirely out of Murkfin. For Koi chance `q` on a bite, the species cutoffs become `0.75 − q` and `1 − q`, so Glassscale keeps its 25% share and the odds sum to 100%. The bite chance stays at 80%, with the same two rolls when a bite occurs. In The Ruins, opt in the existing independent victory rolls for Crystallized Aether, Fractured Energy Core, and Voidstone Fragment. They are the three Rare materials in the catalog. Explicit eligibility keeps the cap tied to deliberate loot design if a later catalog changes rarity labels. Keep each roll's existing quantity, order, and strict `roll < chance` boundary. Gear, including the 12% Warden Seal, is outside the initial eligibility, as are potion drops, caches, XP, kill gold, and floor-clear rewards.

**Dexterity resolution.** Apply the extra chance only to the attacking player character. Dominion and The Ruins should use the same calculation. Keep the current critical damage, Surge, Defense, Iron Resolve, and turn timing. Give Precision the interval from the non-class critical threshold to the final threshold so the ledger can still identify when Precision changes a hit. Clamp both thresholds to the ceiling. Keep the same random draw and let Arcane Surge roll independently as it does today.

**Endurance resolution.** Use the existing owned inventory and positive-HP checks. Apply the bonus only for restorative consumables with the healing effect. For rank-only healing, calculate the integer bonus as `ceil(3 × H × r / (10 × (r + 6)))` to handle exact integer boundaries such as a 2 HP bonus on a Lesser Potion at rank 12. A full-HP attempt still leaves the potion in inventory. Calculate and persist consumption, actual HP restored, and any expedition report entry together. Revival remains 1 HP, and Sanctum keeps its existing fees and effects.

**Equipment stacking.** Proposed effective rank is `min(40, invested rank + eligible equipped ranks)` in each aptitude. Equipment ranks use no points. Resolve owned and eligible gear with the existing equipment service. Future direct bonuses add once in the affected effect's units after rank scaling, then apply the final effect bounds above. For example, direct Dexterity-related bonuses add percentage points to critical chance, while a direct potion bonus adds a fraction of the capacity. A future Luck modifier can add to the relative multiplier for explicitly eligible rewards. Aggregate in one calculation and round healing once. At invested Dexterity 9, an eligible +2-rank fixture would raise the bonus from 7.71 to 8.25 pp. A Ranger with rank 40 and a hypothetical +6 pp direct modifier would reach the 25% ceiling. Removing a piece removes its contribution while leaving the saved rank intact. V2.5 should verify this contract with fixtures and existing gear, without adding aptitude bonuses to live catalog items.

## Compare the curves

Each alternative below reaches the same bonus at rank 40. Linear uses `peak × r / 40`. Exponential uses `peak × (1 − exp(−r/k)) / (1 − exp(−40/k))`, with `k = 7` for Luck and Dexterity and `k = 8` for Endurance. Each cell lists rational, linear, then exponential, before rounding or class bonuses.

| Effect                   |                Rank 1 |                 Rank 9 |                Rank 24 |  Rank 40 |
| ------------------------ | --------------------: | ---------------------: | ---------------------: | -------: |
| Luck relative bonus      |  12.50 / 1.67 / 8.90% | 48.21 / 15.00 / 48.40% | 62.07 / 40.00 / 64.72% |   66.67% |
| Dexterity critical bonus | 2.00 / 0.27 / 1.42 pp |  7.71 / 2.40 / 7.74 pp | 9.93 / 6.40 / 10.35 pp | 10.67 pp |
| Endurance relative bonus |   4.29 / 0.65 / 3.09% |  18.00 / 5.87 / 17.74% | 24.00 / 15.65 / 24.96% |   26.09% |

Choose the rational curves. The linear model gives rank 1 roughly seven to eight times less bonus for the same maximum. The exponential alternatives give less at rank 1 and leave less to gain after rank 24, when Dexterity's exponential bonus is already within 0.32 pp of its cap. For rational scaling `A × r / (r + k)`, the gain from rank `r` to `r + 1` is `A × k / ((r + k) × (r + k + 1))`. It stays positive and shrinks at every step through the cap. Whole-HP healing creates plateaus for specific potions. For a Lesser Potion, ranks 1–3 give 11 HP, 4–12 give 12 HP, and 13–40 give 13 HP. A 50 HP Potion gets 53, 54, 55, and 56 HP at ranks 1–4. Show the next rank's actual capacity in the preview, including when a rank leaves a frequently used potion at the same capacity.

| Level | Points | Max in one aptitude | Luck relative bonus at max | Dexterity bonus at max | Endurance capacity at max for 10 / 50 HP items |
| ----: | -----: | ------------------: | -------------------------: | ---------------------: | ---------------------------------------------: |
|     2 |      1 |                   1 |                     12.50% |                2.00 pp |                                        11 / 53 |
|     3 |      2 |                   2 |                     21.43% |                3.43 pp |                                        11 / 54 |
|     5 |      4 |                   4 |                     33.33% |                5.33 pp |                                        12 / 56 |
|    10 |      9 |                   9 |                     48.21% |                7.71 pp |                                        12 / 59 |
|    25 |     24 |                  24 |                     62.07% |                9.93 pp |                                        13 / 62 |
|    50 |     49 |                  40 |                     66.67% |               10.67 pp |                                        13 / 64 |
|   100 |     99 |                  40 |                     66.67% |               10.67 pp |                                        13 / 64 |

Levels 25–100 are mathematical projections. A level-100 balanced build with 33 ranks in each has a 65.13% relative Luck bonus, 10.42 pp critical chance bonus, and 13 / 63 HP capacity on those two potions. High-level specialization differences compress under these curves. Before filling out later content, verify that future aptitudes or effect contexts create enough reasons to move points rather than raising these ceilings.

## Expected activity outcomes

### Luck and acquisition

The expected sale value assumes all catches or eligible drops fit in inventory and are sold at current prices. Item counts are expectations over repeated attempts. With independent Warden entries, there can be more than one Rare material per victory. The mean number of Warden victories per copy of a particular material is the reciprocal of that item's probability.

| Luck rank | Koi chance per cast | Koi per 50 casts | Fish gold per 50 casts | Aether per Scavenger win | Warden Aether / Core / Fragment | Warden Rare items / sale gold per win |
| --------: | ------------------: | ---------------: | ---------------------: | -----------------------: | ------------------------------: | ------------------------------------: |
|         0 |               4.00% |             2.00 |                  78.00 |                    1.00% |             3.00 / 2.00 / 1.00% |                          0.060 / 1.95 |
|         1 |               4.50% |             2.25 |                  80.25 |                    1.13% |             3.38 / 2.25 / 1.13% |                          0.068 / 2.19 |
|         9 |               5.93% |             2.96 |                  86.68 |                    1.48% |             4.45 / 2.96 / 1.48% |                          0.089 / 2.89 |
|        40 |               6.67% |             3.33 |                  90.00 |                    1.67% |             5.00 / 3.33 / 1.67% |                          0.100 / 3.25 |

A Koi takes 25 casts on average at baseline, about 22 at rank 1, and 15 at rank 40. Warden Aether moves from roughly 33 wins per copy to 22 at rank 9 and 20 at rank 40. Scavenger Rare sale value goes from 0.25 to 0.42 gold per win at the cap. With the current enemy mix and assuming 12 wins with every eligible drop retained, rank 40 adds 2.76 gold-equivalent per completed floor. Rank 9 adds 8.68 gold per full day of fishing, about 260 gold over 30 full fishing days. Rank 40 adds 12 per day, or 360 over 30 days. Track how rare materials build up before crafting exists and whether players routinely reset into Luck for net casts. Free alpha resets make that available to every player who is willing to switch at The Quarters. Expedition builds stay committed from entry to exit.

### Dexterity and combat

The following fixtures use existing weapons and armor. At levels 2 and 3 that is the +2 pair, at level 5 the +3 pair, and at level 10 the +6 pair. Vanguard uses Warden Seal at level 3 and above, and other rows use Wayfarer Band. Later fixed fixtures use the best provisional merchant tier available at the chosen level. The synthetic Speed rows give the same level-10 Ranger raw Speed 10 and 20 to isolate attack frequency. The current gear in the ordinary fixtures leaves raw Speed at 5.

| Fixture, baseline → max available Dexterity | Win / loss / draw (%)               | Damage per player attack | Mean fight clock | Mean remaining HP, all attempts | Mean full recovery gold |
| ------------------------------------------- | ----------------------------------- | ------------------------ | ---------------- | ------------------------------- | ----------------------- |
| Level 2 Unaligned, Dummy 2                  | 100 / 0 / 0 → 100 / 0 / 0           | 10.27 → 10.37            | 19.76 → 19.51    | 30.95 → 30.97                   | 2.05 → 2.03             |
| Level 10 Ranger, Dummy 10                   | 100 / 0 / 0 → 100 / 0 / 0           | 18.11 → 18.80            | 50.82 → 48.72    | 31.13 → 32.39                   | 25.87 → 24.61           |
| Level 25 Ranger, Dummy 25                   | 3.31 / 96.69 / 0 → 8.07 / 91.93 / 0 | 26.53 → 27.84            | 59.11 → 58.97    | 0.29 → 0.69                     | 110.41 → 109.58         |
| Level 50 Ranger, Dummy 50                   | 0 / 100 / 0 → 0 / 100 / 0           | 40.99 → 43.08            | 41.42 → 41.42    | 0 → 0                           | 186 → 186               |
| Level 100 Ranger, Dummy 100                 | 0 / 100 / 0 → 0 / 100 / 0           | 63.99 → 67.33            | 30.76 → 30.76    | 0 → 0                           | 336 → 336               |

At level 10 the Ranger's chance moves from 10% to 17.71%. Mean damage per hit rises 3.8% at each tested Speed, to rounding. At raw Speed 20 the clock moves from 25.35 to 24.31, compared with 50.82 to 48.72 at raw Speed 5. Attack frequency still multiplies damage per hit. Holding Speed fixed isolates the much smaller Dexterity change, and the simulator's Speed curve and initiative remain in force. At rank 40 the critical chance reaches 15.67% without Precision and 20.67% with it. In a simplified comparison with no integer rounding or procs, rank 40 adds about 5.2% to expected damage per hit from the non-Ranger baseline. The same rank adds about 5.1% from the Ranger baseline. In level-10 Arcanist fights, damage per hit moves from 18.12 to 18.81 with Surge still active. Level-25 Ranger wins rise by 4.76 ± 0.42 pp in the paired sample, but remain infrequent. The level 50 and 100 results show the limits of these placeholder opponents as balance fixtures for future play.

### Endurance and build choice

At full utilization, the 5-gold Lesser Potion goes from 2.0 HP per gold at baseline to 2.2 at rank 1 and 2.6 at the cap. Recovering 22 missing HP with only Lesser Potions takes three at baseline for 15 gold, or two at rank 1 for 10 gold. Recovering 30 needs three at either investment. With 55 missing HP, the 25-gold Potion covers the full deficit alone from rank 3. Baseline can cover it for 30 gold with one Potion and one Lesser. At high levels, a 320 HP deficit takes one Supreme Potion and another dose at baseline. A rank-2 Supreme covers the full 320 HP for 150 gold. These are dose breakpoints at current prices. Sanctum still charges one gold per healed HP, and which potion is cheapest depends on the deficit and what the player carries.

In the level-3 Warden stress test, each character starts at 1 HP and uses one Lesser Potion first. Rank 2 Endurance heals to 12 instead of 11, and the win rate is sensitive to that single point near the defeat threshold.

| Class     | Baseline win | 2 Dexterity win | 2 Endurance win |
| --------- | -----------: | --------------: | --------------: |
| Unaligned |       31.05% |          32.88% |          44.59% |
| Vanguard  |       31.28% |          33.11% |          45.26% |
| Ranger    |       33.71% |          35.61% |          47.56% |
| Arcanist  |       34.47% |          36.28% |          48.51% |

For the Ranger those two changes are +1.90 ± 0.27 pp and +13.85 ± 0.68 pp against the matched baseline. All remaining outcomes in this fixture are losses. The Ranger with Endurance ends with 1.25 HP on average across all attempts, versus 0.77 at baseline, and still loses more than half. In the full-health sequence of Scavenger, Sentinel, and Warden, all four classes at levels 3, 5, and 10 completed all sampled sequences with this gear and potion policy. At level 5 the Ranger baseline averages 17.28 gold for supplies plus return to full HP, compared with 16.97 for either full specialization in Dexterity or Endurance and 16.89 for their hybrid. At level 10 mean potion use rounds to 0.00 per sequence for each class. A three-fight sample illustrates carryover, while route length, potion availability, and when to retreat determine how useful Endurance feels in a full expedition.

Existing HP gear interacts only through missing HP. For example, a level-8 Vanguard at 35 current HP has 11 missing HP bare, 16 with Wayfarer Band, or 19 with Warden Seal. A rank-9 Lesser Potion has 12 HP capacity in all three cases and restores 11, 12, or 12 HP respectively. This gear gives the player room to use the bonus. It does not multiply the bonus.

| Level-10 build (Luck / Dexterity / Endurance) | Expected Koi per 50 casts | Ranger crit chance | Lesser / Potion capacity |
| --------------------------------------------- | ------------------------: | -----------------: | -----------------------: |
| 0 / 0 / 0                                     |                      2.00 |             10.00% |                  10 / 50 |
| 9 / 0 / 0                                     |                      2.96 |             10.00% |                  10 / 50 |
| 0 / 9 / 0                                     |                      2.00 |             17.71% |                  10 / 50 |
| 0 / 0 / 9                                     |                      2.00 |             10.00% |                  12 / 59 |
| 3 / 3 / 3                                     |                      2.56 |             14.50% |                  11 / 55 |
| 0 / 5 / 4                                     |                      2.00 |             16.00% |                  12 / 56 |
| 5 / 0 / 4                                     |                      2.75 |             10.00% |                  12 / 56 |

The balanced build reaches the 55 HP Potion breakpoint and improves ordinary critical odds and collection. The Dexterity and Endurance hybrid matches the dedicated healer's Lesser capacity at this level, while giving up three HP on a 50 HP Potion. Try mixed supply sizes, starter gear, and longer low-HP routes before treating any of the full-floor economics as settled.

## Proposed save transition and runtime approach

- Derive total entitlement from current lifetime XP through `getProgression`. For example, every level-10 save starts with 9 available points, including a character on an active expedition. The old `legacy_unspent_points` and retired allocations remain historical. Migration 0020 and the approved save contract promise preservation of that record and grant no spendable credit. XP crosses the same thresholds for Dominion, victory, and floor-clear awards, so no per-activity point ledger is needed.
- Add three nonnegative integer rank fields with zero defaults, per-rank constraints, and one aptitude revision on the user row. A normalized allocation table could make frequent aptitude additions easier. For three fixed ranks per character, columns fit the current user-row transaction pattern and allow the read, budget check, mutation, and revision change to share a write lock. A future migration can add another aptitude when its activity exists. Do not persist available points or computed bonuses.
- Expose an explicit staged confirmation and a separate confirmed reset at The Quarters, with a native form flow and enhanced previews. Validate proposed increments, rank caps, total spend, revision, and expedition state using a fresh authenticated character row under the write lock. An accepted spend or reset with changes advances the revision. Replayed revisions cannot apply a second change. If the development-only Admin lowers XP below invested spend, clear and refund the build against the new entitlement and advance the revision in the same transaction. Class switching leaves the build in place.
- Start existing and fresh characters at zero ranks. The migration should add fields without recalculating HP, replacing inventories, changing equipped IDs, or rewriting reports. Validate a disposable upgrade and rollback from 0021, including an active expedition, prior summary, and a separate saved session. Verify zero-rank behavior at exact probability boundaries and with controlled rolls. Use the existing release-matched game and session backup procedure. [Database migration practice](../development/database.md#v2-progression-migration)
- After contract approval, verify the level-1 and level-2 states, on-page feedback, preview and confirmation focus, narrow layout, and forced colors in the existing Chromium suite. For V2.7, observe physical-phone play, assistive-technology announcements, repeated reset behavior between activities, and full Floor 1 potion use and retreat decisions. Deliberately test a player who earns points mid-expedition and returns to spend them.

## Reproduce the assessment

For a replay with the integrated V2.5 script, use the [archived snapshot](../development/simulations.md#archived-simulations) at `04e61f1` with Node 26.13.1 and Yarn 4.18.1. The original Phase A assessment used the V2.4 baseline described above.

```sh
yarn node --import tsx scripts/playtest-v2-aptitudes.ts
```

The [analysis script](https://github.com/damenend/drevan/blob/04e61f1270096263560b9f4be6264997b1c7e9d6/scripts/playtest-v2-aptitudes.ts) probes the live fishing boundaries and the eligible independent loot thresholds, then evaluates probabilities, sales, and potion capacities analytically. Combat uses 10,000 matched seeds per row, an independent tie stream, and separate streams per fight in the three-encounter sequence. Phase A loaded the simulator in memory with a player-only threshold adjustment. The current script passes that modifier through the released combatant model and checks zero-bonus parity for each class. No gameplay source or save is changed by the run. Clock values use the simulator's time units. Recovery assumes enough gold for the 10-gold revival fee on defeat and full healing at Sanctum. Expedition supply cost uses a 5-gold Lesser Potion after either of the first two wins if HP is below 75%, with no potions found along the way. Reports give approximate paired 95% sampling intervals for changes in wins. These intervals describe seed-to-seed variation for the fixture. They cannot establish a result for different gear, routing, healing policies, economy, or actual play time.

### Phase A verification

The assessment ran on Node 26.13.1 and Yarn 4.18.1. The repeatable experiment and standalone TypeScript check for the analysis script passed. `yarn check` passed all 114 tests with loopback enabled. The current-game Chromium baseline passed 78 accessibility scans and browser interaction checks using Chromium 159.0.8154.6 and axe-core 4.14.1. The browser suite exercised the existing game. That baseline predates the Aptitude screens and the save migration.

### Runtime verification

The V2.5 script reproduced the Phase A output exactly after it switched to the runtime per-combatant bonus. `yarn check` passed 126 tests. `yarn build` and the compiled production test passed, including a saved aptitude rank and session surviving a restart and catalog refresh. `yarn test:a11y` passed 82 scans in Chromium 159.0.8154.6 with axe-core 4.14.1. Browser interaction checks covered the allocation and reset review, focus on success and errors, native keyboard controls, a 320-pixel viewport, and system text in forced colors.

The disposable upgrade rehearsal started the V2.4 app at `6de4a83` against migration 0021. It created signed-in sessions for two characters and captured consistent backups of game and session files. After applying migration 0022 twice, the character rows differed only by the four zeroed aptitude fields. The inventory and its gear IDs matched. The new app accepted both cookies, rendered an existing summary, resumed the active expedition at its earlier position, and completed Recall. The previous app started with the matching backups and accepted both sessions at their pre-upgrade state. The rehearsal did not use live alpha data.
