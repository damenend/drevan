# Fishing V2 candidate content catalog

**Status.** Initial catalog foundation supplied by the maintainer during F2.0 review. The names, habitat assignments and broad roles below guide content development. Exact affinities, tags, eligibility conditions, statistics, prices, stock, acquisition, and art assignments remain provisional. This planning record establishes no additional world canon. F2.3 and F2.4 review equipment, bait, and habitat definitions, and F2.5 reviews encounter profiles and rewards. [Fishing V2 design](fishing-v2.md)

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

Keep the existing item identities and owned quantities for Murkfin, Glassscale, and Astral Koi. Their alpha sale prices are 1, 3, and 10 gold respectively, and the alpha Emporium sells none of them. V2 rarity, XP, prices, and stock remain open.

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

| Rod                | Intended role                                        |
| ------------------ | ---------------------------------------------------- |
| Simple Fishing Rod | General-purpose starter rod                          |
| Merchant's Rod     | Commercial fishing                                   |
| Axe Rod            | Aquatic combat                                       |
| Reinforced Rod     | Physical capability for demanding fishing conditions |

| Hook           | Intended role                |
| -------------- | ---------------------------- |
| Iron Hook      | General-purpose starter hook |
| Barbed Hook    | Catch efficiency             |
| Retention Hook | Bait preservation            |

| Dedicated bait      | Intended relationship                                               |
| ------------------- | ------------------------------------------------------------------- |
| Bread Ball          | Introductory bait candidate                                         |
| Magnetic Transistor | Magnetic attraction for Servo Carp                                  |
| Rot Shrimp          | Rotten bait attraction for Decay Spine                              |
| Elemental Flies     | Elemental bait concept                                              |
| Amplified Lure      | Provisional fifth bait with potential for potent magical attraction |

The Servo Carp and Decay Spine bait relationships guide F2.3–F2.4. The milestones decide whether each relationship changes eligibility or adjusts weight. The exact source of attraction for Aether Whale also remains open. Fish and dedicated bait share a modifier model.

The maintainer favors inexpensive, immediately available starter gear at Curious Emporium. F2.3 will evaluate ways to prevent permanent fishing lockout. An automatic, nonsellable starter pair remains an alternative proposal. Exact prices, stock assignments, and item acquisition relationships remain provisional.

## Definition and approval checklist

Each location needs a permanent key, eligible population and per-species base weights, base bite and abundance profile, and player-facing copy. Each creature needs a permanent key, outcome kind, habitats, rarity, tags, clear requirements, Journal description and image, and verified references to any item or enemy definition. Confirm ordinary XP, price and stock, bait modifiers for eligible catches, and special encounter rewards. Each rod, hook and bait item needs an item mapping, acquisition source, visible effect scope, modifier bounds, price and buyback policy. The [balance plan](fishing-v2-balance-plan.md) owns evaluation of these values. Stable key rules and legacy mapping belong to the [roadmap](fishing-v2-implementation-roadmap.md#engineering-contracts).

Initial content excludes treasure, salvage, old boots, reagents, processing recipes, quest or bounty exclusives, and stock that changes with catches or purchases. Also exclude content dependent on weather, environmental damage, travel, shared populations, automation, professions, or separate fishing progression. See the full [scope boundaries](fishing-v2.md#scope-boundaries).
