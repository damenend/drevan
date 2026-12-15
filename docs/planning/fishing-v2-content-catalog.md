# Fishing V2 candidate content catalog

**Status.** Candidate matrix for review. The four environment names, scope counts, three existing species, and peaceful Aether Whale follow the [approved design](fishing-v2.md). All new creature and item names, habitats, tags, capabilities, stock assignments, and art directions below are working proposals unless identified as existing alpha behavior. They establish no world canon or balance values. F2.3 and F2.4 review the equipment, bait, and habitat definitions, and F2.5 reviews encounter profiles.

## Environments

| Environment       | Proposed identity                                       | Proposed ecological relationships                                                                        |
| ----------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Nexaris Spring    | Shallow freshwater with calm margins                    | Starter casts, a rare shallow-water target, and bait fish used in other waters                           |
| Kinetic Reservoir | Industrial water with still pockets and strong currents | Shared freshwater species and mechanical affinities                                                      |
| Desolate Strait   | Brackish channel with shoals and a deep current         | Shared coastal species, scavengers, and a hostile ambush                                                 |
| Spectral Sea      | Offshore waters with shallow margins and deep reaches   | Arcane and abyssal affinities, a depth requirement for selected creatures, and a possible whale sighting |

Each habitat should support a viable unbaited starter setup. The candidate requirements below apply to particular creatures. Players can visit all four locations in the initial design.

## Ordinary creatures

All entries are candidates for item grants and sale. The rarity column gives a qualitative starting hypothesis. A dash indicates no special requirement or use proposed.

| Creature              | Proposed habitats         | Proposed rarity and affinity | Capability or use                                |
| --------------------- | ------------------------- | ---------------------------- | ------------------------------------------------ |
| Murkfin (existing)    | Spring, Reservoir         | Common freshwater            | Bait for current predators                       |
| Glassscale (existing) | Spring, Reservoir, Strait | Uncommon shoal               | Bait for coastal and mechanical predators        |
| Astral Koi (existing) | Spring                    | Rare arcane                  | Shallow-water specimen                           |
| Reed Darter           | Spring                    | Common freshwater            | Inexpensive starter catch                        |
| Pearl Minnow          | Spring                    | Uncommon shoal               | Bait for coastal fish                            |
| Cinder Loach          | Spring, Reservoir         | Uncommon benthic             | —                                                |
| Rivet Perch           | Reservoir                 | Common mechanical            | —                                                |
| Silt Eel              | Reservoir, Strait         | Uncommon scavenger           | Bait for deep predators                          |
| Coil Ray              | Reservoir                 | Rare mechanical              | —                                                |
| Turbine Sturgeon      | Reservoir                 | Rare current                 | Candidate strong-current capability              |
| Brine Herring         | Strait, Sea               | Common shoal                 | Bait for sea predators                           |
| Saltback Sole         | Strait                    | Common benthic               | —                                                |
| Bonejaw Gar           | Strait                    | Uncommon predatory           | —                                                |
| Pale Mullet           | Strait, Sea               | Uncommon coastal             | —                                                |
| Veilfin               | Sea                       | Common arcane                | Starter catch in the Sea                         |
| Lantern Squid         | Sea                       | Uncommon abyssal             | Candidate deep reach capability                  |
| Midnight Jellyfish    | Sea                       | Rare abyssal                 | Candidate deep reach capability                  |
| Starwake Skate        | Sea                       | Rare arcane                  | Exceptional bait requirement under consideration |

The three legacy fish keep their existing item rows and owned quantities. Their alpha sale prices are 1, 3, and 10 gold respectively, and the alpha merchant sells none of them. V2 habitat placement, rarity, XP, and stock remain proposals even for these species. Candidate retail trials can start with Murkfin or Glassscale and keep rare specimens catch-only.

## Aquatic encounters

| Creature          | Kind             | Proposed habitat | Proposed role                                                                                 |
| ----------------- | ---------------- | ---------------- | --------------------------------------------------------------------------------------------- |
| Reedsnapper       | Hostile          | Spring           | Entry opponent, attracted to shoaling prey                                                    |
| Coilmaw           | Hostile          | Reservoir        | Mechanical predator                                                                           |
| Wreckjaw          | Hostile          | Strait           | Shoal ambush                                                                                  |
| Gloam Stalker     | Hostile          | Sea              | Deep-water threat                                                                             |
| Ferrite Leviathan | Hostile          | Reservoir or Sea | Rare high-threat target, final placement open                                                 |
| Aether Whale      | Peaceful special | Sea              | Sighting and Journal discovery, with separate creative review of eligibility and presentation |

Confirm whether Ferrite Leviathan fits the Reservoir's industrial identity or the Sea's deep-water identity. Pick the canonical placement during content review. Hostile fights need reviewed enemy stats, resistance or affinity rationale where applicable, encounter frequency, recovery costs, and existing reward types. No ordinary inventory or merchant row is assumed for an encounter creature.

## Equipment and bait

| Candidate rod | Intended role             | Proposed effect or capability                |
| ------------- | ------------------------- | -------------------------------------------- |
| Reed Rod      | Starter                   | Valid basic setup for all locations          |
| Current Rod   | Industrial specialization | Strong-current reach and mechanical affinity |
| Sounding Rod  | Offshore specialization   | Deep reach                                   |
| Bulwark Rod   | Encounter hunting         | Aquatic-only Defense                         |

| Candidate hook | Intended role                  | Proposed effect                                              |
| -------------- | ------------------------------ | ------------------------------------------------------------ |
| Plain Hook     | Starter                        | Valid basic setup                                            |
| Fine Hook      | Specimen or commercial fishing | Candidate small-creature affinity or bait preservation       |
| Serrated Hook  | Aquatic hunting                | Predator affinity and candidate aquatic-only critical chance |

| Dedicated bait candidate | Proposed affinities or acquisition                        |
| ------------------------ | --------------------------------------------------------- |
| Spring Grubs             | Inexpensive Emporium stock, improves starter fishing      |
| Shoal Paste              | Shoaling creatures across freshwater and coastal habitats |
| Ferrite Lure Bait        | Mechanical creatures in the Reservoir, consumable         |
| Glow Larvae              | Arcane or deep-water affinity                             |
| Brine Chunks             | Coastal and sea predators, including some hostiles        |

Five direct-use bait candidates appear in the ordinary table. For example, Murkfin from the Spring can target Reservoir predators and Brine Herring from the Strait can target Sea predators. Fish and dedicated bait use the same effect fields. Review whether five dedicated choices and all five bait fish earn distinct roles. Consider basic gear availability and markup before pricing specialized equipment.

## Definition and approval checklist

Each location needs a permanent key, eligible population and per-species base weights, base bite and abundance profile, and player-facing copy. Each creature needs a permanent key, outcome kind, habitats, rarity, tags, clear requirements, Journal description and image, and verified references to any item or enemy definition. Confirm ordinary XP, price and stock, bait modifiers for eligible catches, and any special observation effects. Each rod, hook and bait item needs an item mapping, acquisition source, visible effect scope, modifier bounds, price and buyback policy. The [balance plan](fishing-v2-balance-plan.md) owns evaluation of these values. Stable key rules and legacy mapping belong to the [roadmap](fishing-v2-implementation-roadmap.md#engineering-contracts).

Initial content excludes treasure, salvage, old boots, reagents, processing recipes, quest or bounty exclusives, and stock that changes with catches or purchases. Also exclude content dependent on weather, environmental damage, travel, shared populations, automation, professions, or separate fishing progression. See the full [scope boundaries](fishing-v2.md#scope-boundaries).
