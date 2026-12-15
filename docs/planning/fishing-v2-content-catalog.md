# Fishing V2 content catalog

**Status.** Implemented on the Fishing V2 integration branch and awaiting F2.4 maintainer acceptance. The catalog contains four habitats, 15 ordinary creatures, five hostile encounters, and one peaceful sighting. The numerical values are provisional pending F2.8. The live alpha still uses its daily cast allowance and three-species pool. [Implementation roadmap](fishing-v2-implementation-roadmap.md#f24-habitats-and-content-catalog) · [Live alpha rules](../gameplay/activities.md#the-driftwater)

## Habitats

All four habitats have an unbaited starter pool and require no level, achievement, or collection milestone. Nexari Bay remains outside the initial scope. Dedicated habitat art is deferred to the integrated location experience.

| Habitat           | Stable key          | Base bite | Half-depletion catches | Abundance floor |
| ----------------- | ------------------- | --------- | ---------------------- | --------------- |
| Nexaris Spring    | `nexaris-spring`    | 35%       | 40                     | 0.2             |
| Kinetic Reservoir | `kinetic-reservoir` | 30%       | 35                     | 0.2             |
| Desolate Strait   | `desolate-strait`   | 25%       | 30                     | 0.15            |
| Spectral Sea      | `spectral-sea`      | 20%       | 25                     | 0.15            |

Abundance is `minimum + (1 - minimum) / (1 + catches / halfDepletionCatches)`. It multiplies bite chance. The engine filters the pool by eligibility, multiplies eligible weights by affinities and applicable Luck, then divides each weight by the eligible total to obtain the conditional selection chance.

### Nexaris Spring

Small fish gather in calm freshwater pools near Nexaris. Rarer creatures occasionally break the surface.

| Creature             | Base weight |
| -------------------- | ----------- |
| Murkfin              | 64          |
| Glassscale           | 24          |
| Astral Koi           | 5           |
| Celestial Salamander | 3           |
| Supreme Flounder     | 0.5         |
| Emerald Catfish      | 12          |

### Kinetic Reservoir

Industrial runoff and lingering magic sustain both living and mechanical creatures.

| Creature            | Base weight |
| ------------------- | ----------- |
| Bog Shrimp          | 60          |
| Curse Toad          | 22          |
| Plague Shrimp       | 18          |
| Servo Carp          | 6           |
| Decay Spine         | 5           |
| Grave Steel Serpent | 0.3         |

### Desolate Strait

Beneath the bitterly cold surface, hardy creatures compete for scarce prey.

| Creature      | Base weight |
| ------------- | ----------- |
| Bog Shrimp    | 30          |
| Plague Shrimp | 24          |
| Decay Spine   | 6           |
| Frost Goby    | 45          |
| Shade Claw    | 8           |
| Ghost Kraken  | 0.25        |
| Vortex Hydra  | 0.03        |

### Spectral Sea

Unstable magical currents and geothermal vents sustain unusual creatures in the depths.

| Creature          | Base weight |
| ----------------- | ----------- |
| Emerald Catfish   | 45          |
| Frost Goby        | 35          |
| Shade Claw        | 12          |
| Plasma Squid      | 4           |
| Thermal Ray       | 0.6         |
| Ferrite Leviathan | 0.12        |
| Illusion Fang     | 0.15        |
| Vortex Hydra      | 0.03        |
| Aether Whale      | 2.5         |

## Ordinary creatures

| Creature             | Stable key             | Rarity    | XP  | Sell | Buy | Tags                                | Requires              |
| -------------------- | ---------------------- | --------- | --- | ---- | --- | ----------------------------------- | --------------------- |
| Murkfin              | `murkfin`              | Common    | 2   | 1    | 3   | —                                   | —                     |
| Glassscale           | `glassscale`           | Uncommon  | 5   | 3    | 8   | —                                   | —                     |
| Astral Koi           | `astral-koi`           | Rare      | 15  | 10   | —   | `elemental`                         | —                     |
| Celestial Salamander | `celestial-salamander` | Rare      | 15  | 12   | —   | `freshwater-predator`, `elemental`  | —                     |
| Supreme Flounder     | `supreme-flounder`     | Epic      | 40  | 35   | —   | `commercial`                        | —                     |
| Emerald Catfish      | `emerald-catfish`      | Uncommon  | 5   | 5    | —   | `commercial`, `freshwater-predator` | —                     |
| Bog Shrimp           | `bog-shrimp`           | Common    | 2   | 2    | 5   | —                                   | —                     |
| Curse Toad           | `curse-toad`           | Uncommon  | 5   | 4    | —   | `poisonous`                         | —                     |
| Plague Shrimp        | `plague-shrimp`        | Uncommon  | 5   | 5    | —   | `scavenger`                         | —                     |
| Servo Carp           | `servo-carp`           | Rare      | 15  | 18   | —   | `mechanical`                        | Magnetic Transistor   |
| Decay Spine          | `decay-spine`          | Rare      | 15  | 15   | —   | `poisonous`                         | Rot Shrimp            |
| Frost Goby           | `frost-goby`           | Common    | 2   | 3    | 8   | `elemental`                         | —                     |
| Shade Claw           | `shade-claw`           | Rare      | 15  | 20   | —   | `scavenger`, `cold-water-predator`  | —                     |
| Plasma Squid         | `plasma-squid`         | Epic      | 40  | 50   | —   | `commercial`, `elemental`           | Reinforced capability |
| Thermal Ray          | `thermal-ray`          | Legendary | 100 | 125  | —   | `commercial`, `elemental`           | Reinforced capability |

Fish with a buy price are stocked under **Fish** in Curious Emporium. All other fish are catch-only. A purchase adds inventory to the same stack as a catch and grants no XP, cast history, depletion, or discovery. Ordinary catches grant fixed rarity-based character XP through the shared reward cap. Only Rare, Epic, and Legendary ordinary catches gain direct effective Luck weight. Normalization may lower the final share of outcomes whose weights stay fixed.

Fish artwork comes from rarity using `/images/<rarity>-fish.webp`. Rarity is also visible as text. Historical Murkfin, Glassscale, and Astral Koi paths still resolve through the item image helper.

## Encounters

| Creature            | Stable key            | Rarity    | Tags                  | Requires              | Intended role           |
| ------------------- | --------------------- | --------- | --------------------- | --------------------- | ----------------------- |
| Grave Steel Serpent | `grave-steel-serpent` | Rare      | `mechanical-predator` | —                     | Defense-oriented        |
| Ghost Kraken        | `ghost-kraken`        | Epic      | `cold-water-predator` | —                     | Speed-oriented          |
| Ferrite Leviathan   | `ferrite-leviathan`   | Epic      | `mechanical`          | Reinforced capability | Attack-oriented         |
| Illusion Fang       | `illusion-fang`       | Epic      | `predatory`           | —                     | Combat profile deferred |
| Vortex Hydra        | `vortex-hydra`        | Legendary | —                     | —                     | Combat profile deferred |
| Aether Whale        | `aether-whale`        | Legendary | —                     | Amplified Lure        | Peaceful sighting       |

Hostiles use the generic enemy placeholder and the Aether Whale uses the Legendary fish placeholder. These definitions produce cast handoffs with no ordinary item, XP, or abundance reward. Hostile stats, engagement, release, and rewards belong to F2.5. Aether Whale discovery and XP are intended rewards. F2.5 owns XP amount, repeat policy, and the review of its zero direct Luck modifier. F2.6 owns Journal recording.

## Equipment and bait

Curious Emporium stocks the following items on the integration branch. Prices, rarities and numerical effects are provisional. The slots are separate from conventional equipment. All gear is permanent and has no level or class requirement. Rods share the [rod placeholder](../../public/images/fishing-rod.webp), and hooks share the [hook placeholder](../../public/images/fishing-hook.webp).

| Rod                | Rarity   | Price | Buyback | Role and provisional effect                                           |
| ------------------ | -------- | ----: | ------: | --------------------------------------------------------------------- |
| Simple Fishing Rod | Common   |    10 |       — | General-purpose starter gear                                          |
| Merchant's Rod     | Uncommon |    75 |      37 | Multiplies commercial creature weights by 1.5                         |
| Axe Rod            | Uncommon |   100 |      50 | Stores +3 Attack Power for aquatic combat. F2.5 owns its application  |
| Reinforced Rod     | Uncommon |   125 |      62 | Supplies the reinforced capability for explicit creature requirements |

| Hook           | Rarity   | Price | Buyback | Role and provisional effect                             |
| -------------- | -------- | ----: | ------: | ------------------------------------------------------- |
| Iron Hook      | Common   |     5 |       — | General-purpose starter gear                            |
| Barbed Hook    | Uncommon |    40 |      20 | Multiplies bite probability by 1.25 before the bite cap |
| Retention Hook | Uncommon |    60 |      30 | 25% chance to preserve bait                             |

The Simple Fishing Rod and Iron Hook have no buyback in the implemented recovery policy. The initial suggested buybacks were 5 and 2 gold respectively. F2.3 uses a common item stack for purchased and recovered copies. [Starter acquisition and recovery](fishing-v2-implementation-roadmap.md#starter-acquisition-and-recovery)

| Dedicated bait      | Price | Intended relationship and provisional effect               |
| ------------------- | ----: | ---------------------------------------------------------- |
| Bread Ball          |     1 | Doubles bite probability before the cap                    |
| Magnetic Transistor |     4 | Required for Servo Carp                                    |
| Rot Shrimp          |     3 | Required for Decay Spine                                   |
| Elemental Flies     |     5 | Doubles the weights of eligible creatures tagged elemental |
| Amplified Lure      |    15 | Required for Aether Whale                                  |

Dedicated bait stacks and has no merchant buyback. Direct-use bait is a separate permission on four ordinary fish. Each bait has one affinity and multiplies the weight of eligible matches by 1.5.

| Bait       | Affinity              | Reachable targets                                                                                      |
| ---------- | --------------------- | ------------------------------------------------------------------------------------------------------ |
| Murkfin    | `freshwater-predator` | Celestial Salamander and Emerald Catfish in Nexaris Spring                                             |
| Glassscale | `mechanical-predator` | Grave Steel Serpent in Kinetic Reservoir                                                               |
| Bog Shrimp | `scavenger`           | Plague Shrimp in Kinetic Reservoir and Desolate Strait, Shade Claw in Desolate Strait and Spectral Sea |
| Frost Goby | `cold-water-predator` | Shade Claw in Desolate Strait and Spectral Sea, Ghost Kraken in Desolate Strait                        |

Servo Carp requires Magnetic Transistor. Glassscale affects the serpent's weight. Elemental Flies have eligible targets in three habitats. Reinforced gear opens explicit requirements without a bite or weight bonus. Every requirement on a creature must be met before affinities apply. Poisonous creatures stay outside the bait pool.

## Identity and numerical validation

The seed binds unkeyed legacy fish by exact historic name and fish category. It keeps their numeric IDs, so owned inventory and previously saved item references keep pointing to the same rows. Once keyed, the seed refreshes fish by `fishing_key`. Item, XP, and art data originate in the content definitions, while the separate bait registry controls whether a fish can be selected and consumed in that role. The transaction rolls back on conflicting or unknown bindings. F2.4 uses the column and uniqueness constraint introduced by migration 0024. See [database development](../development/database.md#fishing-v2-catalog-refresh) for the seed requirement.

Startup and seed validation check inventory bindings, content references, asset files, starter populations, reachable targets, useful affinities, and half-depletion bite saturation. For every stocked rod, hook, and bait combination, validation uses zero and engine-capped effective Luck and the safe-integer maximum catch count. Each conditional share is monotone in the shared Luck factor, and bite chance falls as the catch count grows.

A valid bite and each positive conditional share must be at least `1e-12`. Actual selection cutoffs must increase by at least that interval and the last cutoff must reach 1. The random source draws on a 53-bit grid with spacing about `1.11e-16`. The safety margin gives the bite and every eligible interval several thousand possible rolls even after rounding. Validation reports the setup and target on failure without clamping weights or inserting artificial probability. This threshold is for numerical reachability. See the [preliminary balance evidence](fishing-v2-balance-plan.md#f24-preliminary-evidence) for practical discovery rates and costs.
