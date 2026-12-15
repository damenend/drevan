# Fishing V2 candidate content catalog

**Status.** Initial catalog foundation supplied by the maintainer during F2.0 review. The names, habitat assignments and broad roles below guide content development. F2.3 implements the approved rod, hook and dedicated bait identities with provisional effects, prices and rarities. Exact creature tags, eligibility conditions, rewards and art assignments remain open. This planning record establishes no additional world canon. F2.3 and F2.4 review equipment, bait, and habitat definitions, and F2.5 reviews encounter profiles and rewards. [Fishing V2 design](fishing-v2.md)

## Environments

| Environment       | Initial identity                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------- |
| Nexaris Spring    | Accessible, peaceful introductory fishing and bait acquisition                              |
| Kinetic Reservoir | Industrial runoff and magically enhanced machinery                                          |
| Desolate Strait   | Dark, icy, dangerous waters containing rare creatures                                       |
| Spectral Sea      | Magical interference, large commercial game, deep-water creatures, and geothermal phenomena |

Nexari Bay is geographically relevant and outside the initial playable locations. Environmental hazards can inform lore and proposed eligibility requirements. Environmental damage remains deferred. Each playable habitat should support a viable unbaited starter setup.

## Ordinary creatures

| Creature             | Initial habitats                   | Direct-use bait candidate |
| -------------------- | ---------------------------------- | ------------------------- |
| Murkfin              | Nexaris Spring                     | Yes                       |
| Glassscale           | Nexaris Spring                     | Yes                       |
| Astral Koi           | Nexaris Spring                     |                           |
| Celestial Salamander | Nexaris Spring                     |                           |
| Supreme Flounder     | Nexaris Spring                     |                           |
| Emerald Catfish      | Nexaris Spring, Spectral Sea       |                           |
| Bog Shrimp           | Kinetic Reservoir, Desolate Strait | Yes                       |
| Curse Toad           | Kinetic Reservoir                  | Excluded as poisonous     |
| Plague Shrimp        | Kinetic Reservoir, Desolate Strait |                           |
| Servo Carp           | Kinetic Reservoir                  |                           |
| Decay Spine          | Kinetic Reservoir, Desolate Strait | Excluded as poisonous     |
| Frost Goby           | Desolate Strait, Spectral Sea      | Yes                       |
| Shade Claw           | Desolate Strait, Spectral Sea      |                           |
| Plasma Squid         | Spectral Sea                       |                           |
| Thermal Ray          | Spectral Sea                       |                           |

These 15 creatures meet the initial target. Add a creature only when content review identifies a specific ecological or economic gap. The four small bait candidates are provisional. Confirm what attracts their targets, how players acquire them, and their sale value before assigning affinities.

Keep the existing item identities and owned quantities for Murkfin, Glassscale, and Astral Koi. Their alpha sale prices are 1, 3, and 10 gold respectively, and the alpha Emporium sells none of them. V2 rarity, XP, prices, and stock remain open. Fish placeholder filenames follow `<rarity>-fish.webp`. Murkfin, Glassscale, and Astral Koi use the common, uncommon, and rare icons respectively as artwork tiers.

## Aquatic encounters

| Creature            | Kind             | Initial habitats              | Intended role                                |
| ------------------- | ---------------- | ----------------------------- | -------------------------------------------- |
| Grave Steel Serpent | Hostile          | Kinetic Reservoir             | Defense-oriented miniboss                    |
| Ghost Kraken        | Hostile          | Desolate Strait               | Speed-oriented miniboss                      |
| Ferrite Leviathan   | Hostile          | Spectral Sea                  | Attack-oriented miniboss                     |
| Illusion Fang       | Hostile          | Spectral Sea                  | Combat profile open                          |
| Vortex Hydra        | Hostile          | Desolate Strait, Spectral Sea | Combat profile open                          |
| Aether Whale        | Peaceful special | Spectral Sea                  | Firsthand Journal discovery and character XP |

Hostile rarity, frequency, numerical statistics, detailed combat profiles, and reward values remain provisional. Emphasize character XP for victories. F2.5 can consider additional existing reward types within the initial scope.

Aether Whale requires potent magical attraction. The qualifying setup, other eligibility conditions, frequency, XP amount, and repeat reward policy remain open. Resolve the sighting through the peaceful cast path outside the combat system.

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

| Dedicated bait      | Price | Intended relationship and provisional effect                       |
| ------------------- | ----: | ------------------------------------------------------------------ |
| Bread Ball          |     1 | Doubles bite probability before the cap                            |
| Magnetic Transistor |     4 | Magnetic bait requirement for Servo Carp, exercised with a fixture |
| Rot Shrimp          |     3 | Rotten bait requirement for Decay Spine, exercised with a fixture  |
| Elemental Flies     |     5 | Doubles the weights of eligible creatures tagged elemental         |
| Amplified Lure      |    15 | Potent magical attraction. Aether Whale qualification remains open |

Dedicated bait stacks and has no merchant buyback. Murkfin, Glassscale, Bog Shrimp and Frost Goby use the same bait model, with provisional 1.5× affinity for freshwater predators, mechanical predators, scavengers and cold-water predators respectively. Murkfin and Glassscale retain their existing inventory IDs and sale values. Bog Shrimp and Frost Goby can be bound in disposable fixtures until F2.4 supplies their catalog entries. Curse Toad and Decay Spine are excluded from direct-use bait. F2.4 owns the complete ecological assignments, fish merchant stock and eventual retail markup.

## Definition and approval checklist

Each location needs a permanent key, eligible population and per-species base weights, base bite and abundance profile, and player-facing copy. Each creature needs a permanent key, outcome kind, habitats, rarity, tags, clear requirements, Journal description and image, and verified references to any item or enemy definition. Confirm ordinary XP, price and stock, bait modifiers for eligible catches, and special encounter rewards. Each rod, hook and bait item needs an item mapping, acquisition source, visible effect scope, modifier bounds, price and buyback policy. The [balance plan](fishing-v2-balance-plan.md) owns evaluation of these values. Stable key rules and legacy mapping belong to the [roadmap](fishing-v2-implementation-roadmap.md#engineering-contracts).

Initial content excludes treasure, salvage, old boots, reagents, processing recipes, quest or bounty exclusives, and stock that changes with catches or purchases. Also exclude content dependent on weather, environmental damage, travel, shared populations, automation, professions, or separate fishing progression. See the full [scope boundaries](fishing-v2.md#scope-boundaries).
