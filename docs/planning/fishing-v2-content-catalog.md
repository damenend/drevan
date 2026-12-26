# Fishing V2 content catalog

**Status.** F2.4, F2.5, and F2.6 are accepted. The catalog contains four habitats and 24 creatures, including 15 ordinary creatures, eight hostiles and one peaceful sighting. F2.8b.2 implements the approved Common and Uncommon XP adjustments. The wider balance assessment continues in F2.8c. The live alpha uses this catalog as of `0.1.0-alpha.3`. [Activation record](../audits/2026-12-17-f2-9b-alpha-deployment.md) [Implementation roadmap](fishing-v2-implementation-roadmap.md#f24-habitats-and-content-catalog) · [Pre-Fishing V2 alpha baseline](../audits/2026-12-15-f20-fishing-baseline.md#implemented-behavior)

## Habitats

All four habitats have an unbaited starter pool and require no level, achievement, or collection milestone. Nexari Bay remains outside the initial scope. Each habitat has a dedicated landscape. The shared Driftwater illustration is the fallback for habitats without dedicated art.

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
| Cinder Minnow        | 2           |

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
| Atomic Crab         | 1.5         |

### Desolate Strait

Beneath the bitterly cold surface, hardy creatures compete for scarce prey.

| Creature       | Base weight |
| -------------- | ----------- |
| Bog Shrimp     | 30          |
| Plague Shrimp  | 24          |
| Decay Spine    | 6           |
| Frost Goby     | 45          |
| Shade Claw     | 8           |
| Ghost Kraken   | 0.25        |
| Sawfish Wraith | 0.8         |
| Vortex Hydra   | 0.03        |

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
| Aether Whale      | 3.5         |

## Ordinary creatures

| Creature             | Stable key             | Rarity    | XP  | Sell | Buy | Tags                                | Requires              |
| -------------------- | ---------------------- | --------- | --- | ---- | --- | ----------------------------------- | --------------------- |
| Murkfin              | `murkfin`              | Common    | 3   | 1    | 3   | —                                   | —                     |
| Glassscale           | `glassscale`           | Uncommon  | 8   | 3    | 8   | —                                   | —                     |
| Astral Koi           | `astral-koi`           | Rare      | 15  | 10   | —   | `elemental`                         | —                     |
| Celestial Salamander | `celestial-salamander` | Rare      | 15  | 12   | —   | `freshwater-predator`, `elemental`  | —                     |
| Supreme Flounder     | `supreme-flounder`     | Epic      | 40  | 35   | —   | `commercial`                        | —                     |
| Emerald Catfish      | `emerald-catfish`      | Uncommon  | 8   | 5    | —   | `commercial`, `freshwater-predator` | —                     |
| Bog Shrimp           | `bog-shrimp`           | Common    | 3   | 2    | 5   | —                                   | —                     |
| Curse Toad           | `curse-toad`           | Uncommon  | 8   | 4    | —   | `poisonous`                         | —                     |
| Plague Shrimp        | `plague-shrimp`        | Uncommon  | 8   | 5    | —   | `scavenger`                         | —                     |
| Servo Carp           | `servo-carp`           | Rare      | 15  | 18   | —   | `mechanical`                        | Magnetic Transistor   |
| Decay Spine          | `decay-spine`          | Rare      | 15  | 15   | —   | `poisonous`                         | Rot Shrimp            |
| Frost Goby           | `frost-goby`           | Common    | 3   | 3    | 8   | `elemental`                         | —                     |
| Shade Claw           | `shade-claw`           | Rare      | 15  | 20   | —   | `scavenger`, `cold-water-predator`  | —                     |
| Plasma Squid         | `plasma-squid`         | Epic      | 40  | 50   | —   | `commercial`, `elemental`           | Reinforced capability |
| Thermal Ray          | `thermal-ray`          | Legendary | 100 | 125  | —   | `commercial`, `elemental`           | Reinforced capability |

Fish with a buy price are stocked under **Fish** in Curious Emporium. All other fish are catch-only. A purchase adds inventory to the same stack as a catch and grants no XP, cast history, depletion, or discovery. Every successful ordinary catch uses the base XP in this table, including the first catch of a species. The [discovery bonus](#fishing-journal-content) is additional and subject to the shared cap. Only Rare, Epic, and Legendary ordinary catches gain direct effective Luck weight. Normalization may lower the final share of outcomes whose weights stay fixed.

Fish artwork comes from rarity using `/images/<rarity>-fish.webp`. Rarity is also visible as text. Historical Murkfin, Glassscale, and Astral Koi paths still resolve through the item image helper.

## Encounters

| Creature            | Stable key            | Habitat             | Rarity    | Level |  HP | Attack | Defense | Speed | Extra crit | XP / gold | First win XP | Fresh mean target |
| ------------------- | --------------------- | ------------------- | --------- | ----: | --: | -----: | ------: | ----: | ---------: | --------: | -----------: | ----------------: |
| Cinder Minnow       | `cinder-minnow`       | Nexaris             | Common    |     3 |  20 |      5 |       0 |     5 |          0 |   42 / 33 |           15 |               3–8 |
| Atomic Crab         | `atomic-crab`         | Kinetic             | Common    |     5 |  25 |      6 |       9 |     4 |          0 |   70 / 57 |           25 |              5–12 |
| Sawfish Wraith      | `sawfish-wraith`      | Desolate            | Uncommon  |     8 |  33 |     10 |       3 |     7 |          0 |  115 / 98 |           35 |             10–20 |
| Grave Steel Serpent | `grave-steel-serpent` | Kinetic             | Rare      |    10 |  40 |     12 |      16 |     5 |          0 | 155 / 130 |           45 |             15–30 |
| Ghost Kraken        | `ghost-kraken`        | Desolate            | Epic      |    20 |  64 |     20 |       5 |    10 |          0 | 310 / 240 |           80 |             25–50 |
| Illusion Fang       | `illusion-fang`       | Spectral            | Epic      |    30 |  89 |     29 |       8 |     7 |        17% | 485 / 380 |          120 |             40–75 |
| Ferrite Leviathan   | `ferrite-leviathan`   | Spectral            | Epic      |    40 | 140 |     38 |      10 |     5 |          0 | 675 / 520 |          160 |            60–125 |
| Vortex Hydra        | `vortex-hydra`        | Desolate / Spectral | Legendary |    50 | 159 |     47 |      13 |     8 |         8% | 950 / 650 |          200 |           100–250 |

Grave Steel Serpent is organic and protected by metallic armor. Ferrite Leviathan is mechanical and requires Reinforced capability. Vortex Hydra is blamed for the loss of sailors and fishers. Hostiles use the generic enemy placeholder. Their ordinary base weights remain independent of player level and Luck. Ember Scraps targets Cinder Minnow and Atomic Crab. Abyssal Chum targets the serpent, leviathan and hydra.

**Aether Whale** (`aether-whale`) is a Legendary peaceful encounter in Spectral Sea. It requires Amplified Lure and has a fresh optimized mean target of 75–150 casts. Its dedicated illustration appears in the sighting and discovered Journal entry. The first lifetime sighting grants 500 XP, capped by the existing XP balance limit. Repeats grant 100 XP under the same cap. A sighting grants zero gold and items and leaves abundance unchanged.

### Signature equipment

These provisional rewards use standard inventory stacks and equipment restrictions. All three classes may equip them at the specified level. The associated creature drops each item only on a win. The Fangblade trades weapon damage for survivability, while the Hydra Helm trades armor Defense for offense. Curious Emporium buys spare copies for the gold amounts below. Players can obtain these items only from victories. [Stack protection and sales](../gameplay/economy.md#protect-inventory)

| Creature            | Item and stable key                             | Slot      | Level | Effect          | Drop chance | Buyback |
| ------------------- | ----------------------------------------------- | --------- | ----: | --------------- | ----------: | ------: |
| Grave Steel Serpent | Grave Steel Gauntlets (`grave-steel-gauntlets`) | Accessory |    10 | +5 Defense      |         35% |      50 |
| Ghost Kraken        | Kraken’s Grasp (`krakens-grasp`)                | Accessory |    20 | +5 Attack Power |         42% |     100 |
| Illusion Fang       | Illusion Fangblade (`illusion-fangblade`)       | Weapon    |    30 | +30 maximum HP  |         52% |     125 |
| Ferrite Leviathan   | Ferrite Carapace (`ferrite-carapace`)           | Armor     |    40 | +24 maximum HP  |         62% |     150 |
| Vortex Hydra        | Vortex Hydra Helm (`vortex-hydra-helm`)         | Armor     |    50 | +8 Attack Power |         75% |     175 |

## Equipment and bait

Curious Emporium stocks the following items on the integration branch. Prices, rarities and numerical effects are provisional. The slots are separate from conventional equipment. All gear is permanent and has no level or class requirement. Rods share the [rod placeholder](../../public/images/fishing-rod.webp), and hooks share the [hook placeholder](../../public/images/fishing-hook.webp).

| Rod                | Rarity   | Price | Buyback | Role and provisional effect                                           |
| ------------------ | -------- | ----: | ------: | --------------------------------------------------------------------- |
| Simple Fishing Rod | Common   |    10 |       — | General-purpose starter gear                                          |
| Merchant's Rod     | Uncommon |    75 |      37 | Multiplies commercial creature weights by 1.5                         |
| Axe Rod            | Uncommon |   100 |      50 | Adds +3 Attack Power during aquatic combat                            |
| Reinforced Rod     | Uncommon |   125 |      62 | Supplies the reinforced capability for explicit creature requirements |
| Stalker Rod        | Common   |    20 |      10 | Triples hostile weights                                               |

| Hook           | Rarity   | Price | Buyback | Role and provisional effect                             |
| -------------- | -------- | ----: | ------: | ------------------------------------------------------- |
| Iron Hook      | Common   |     5 |       — | General-purpose starter gear                            |
| Barbed Hook    | Uncommon |    40 |      20 | Multiplies bite probability by 1.25 before the bite cap |
| Retention Hook | Uncommon |    60 |      30 | 25% chance to preserve bait                             |
| Grapnel Hook   | Common   |    15 |       7 | Triples hostile weights                                 |

The Simple Fishing Rod and Iron Hook have no buyback in the implemented recovery policy. The initial suggested buybacks were 5 and 2 gold respectively. F2.3 uses a common item stack for purchased and recovered copies. [Starter acquisition and recovery](fishing-v2-implementation-roadmap.md#starter-acquisition-and-recovery)

| Dedicated bait      | Price | Intended relationship and provisional effect                  |
| ------------------- | ----: | ------------------------------------------------------------- |
| Bread Ball          |     1 | Doubles bite probability before the cap                       |
| Magnetic Transistor |     4 | Required for Servo Carp                                       |
| Rot Shrimp          |     3 | Required for Decay Spine                                      |
| Elemental Flies     |     5 | Doubles the weights of eligible creatures tagged elemental    |
| Amplified Lure      |     5 | Required for Aether Whale                                     |
| Hunter’s Scent      |     3 | 9× hostile weight and 20% more enemy Attack Power, rounded up |
| Ember Scraps        |     2 | 14× Cinder Minnow and Atomic Crab weights                     |
| Abyssal Chum        |     6 | 12× deep-water hostile weights                                |

Dedicated bait stacks and has no merchant buyback. Direct-use bait is a separate permission on four ordinary fish. Each bait has one affinity and multiplies the weight of eligible matches by 1.5.

| Bait       | Affinity              | Reachable targets                                                                                      |
| ---------- | --------------------- | ------------------------------------------------------------------------------------------------------ |
| Murkfin    | `freshwater-predator` | Celestial Salamander and Emerald Catfish in Nexaris Spring                                             |
| Glassscale | `mechanical-predator` | Grave Steel Serpent in Kinetic Reservoir                                                               |
| Bog Shrimp | `scavenger`           | Plague Shrimp in Kinetic Reservoir and Desolate Strait, Shade Claw in Desolate Strait and Spectral Sea |
| Frost Goby | `cold-water-predator` | Shade Claw in Desolate Strait and Spectral Sea, Ghost Kraken in Desolate Strait                        |

Servo Carp requires Magnetic Transistor. Glassscale affects the serpent's weight. Elemental Flies have eligible targets in three habitats. Reinforced gear opens explicit requirements without a bite or weight bonus. Every requirement on a creature must be met before affinities apply. Poisonous creatures stay outside the bait pool.

## Identity and numerical validation

The seed binds unkeyed legacy fish by exact historic name and fish category. It keeps their numeric IDs, so owned inventory and previously saved item references keep pointing to the same rows. Once keyed, the seed refreshes fish by `fishing_key`. Item and art data originate in the content definitions, while the separate bait registry controls whether a fish can be selected and consumed in that role. The transaction rolls back on conflicting or unknown bindings. The seed uses the stable key and uniqueness constraint from migration 0024 for fishing stock and signature equipment. Migration 0025 adds encounter history. Run migration before the catalog refresh. See [database development](../development/database.md#fishing-v2-catalog-refresh) for the seed requirement. The app binds ordinary XP from the compiled content definitions at runtime, so F2.8b.2 needs no catalog refresh on a seeded Fishing V2 save.

Startup and seed validation check inventory bindings, content references, asset files, starter populations, reachable targets, useful affinities, and half-depletion bite saturation. For every stocked rod, hook, and bait combination, validation uses zero and engine-capped effective Luck and the safe-integer maximum catch count. Each conditional share is monotone in the shared Luck factor, and bite chance falls as the catch count grows.

A valid bite and each positive conditional share must be at least `1e-12`. Actual selection cutoffs must increase by at least that interval and the last cutoff must reach 1. The random source draws on a 53-bit grid with spacing about `1.11e-16`. The safety margin gives the bite and every eligible interval several thousand possible rolls even after rounding. Validation reports the setup and target on failure without clamping weights or inserting artificial probability. This threshold is for numerical reachability. See the [preliminary balance evidence](fishing-v2-balance-plan.md#f24-preliminary-evidence) for practical discovery rates and costs.

## Fishing Journal content

Every creature has authored ecological notes and targeting clues. These use the shipped traits, requirements and affinities. For example, repeated Shade Claw observations unlock notes on scavenging and later suggest Bog Shrimp or Frost Goby. A first Legendary observation can reveal both notes and clues immediately. Ferrite Leviathan notes describe its armored mechanical hull, and its later clue suggests reinforced gear and Abyssal Chum. Clues are qualitative and independent of the player’s recorded configurations. The Journal never identifies an unobserved habitat for a species. General rumors appear in the collection overview while their corresponding species remain unknown to the character.

| Rarity    | Identification | Ecological notes | Targeting clues | First ordinary catch bonus |
| --------- | -------------: | ---------------: | --------------: | -------------------------: |
| Common    |              1 |                3 |               5 |                       5 XP |
| Uncommon  |              1 |                2 |               4 |                      15 XP |
| Rare      |              1 |                2 |               3 |                      40 XP |
| Epic      |              1 |                2 |               2 |                     100 XP |
| Legendary |              1 |                1 |               1 |                     250 XP |

Thresholds use the lifetime species count and remain provisional. The bonus applies once to a successful ordinary catch and is added after the capped base catch XP. An ordinary release grants neither discovery nor XP. Hostile encounter and Whale reward policies remain as recorded above. [Authored notes](../../src/db/fishing-journal-content.ts)
