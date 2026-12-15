# Activities in Nexaris

Nexaris at `/game/nexaris` is the signed-in location directory. Start at [The Quarters](character.md) to prepare, then choose [Dominion](combat.md), [the Emporium or Sanctum](economy.md), The Driftwater, or [The Ruins](ruins.md). [The Reliquary](../../src/views/pages/game/ReliquaryPage.tsx) preserves Drevan's lore.

## The Registry

The Registry currently stands on its own at `/game/users`, where signed-in players can browse the directory and open profiles. [Directory route](../../src/routes/game/users.tsx) · [Planned Dominion integration](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

## The Driftwater

In the current alpha, players can cast 50 times per day and fishing awards no character XP. The allowance resets at midnight in `America/Chicago`, the same calendar used by the Recall Beacon. Empty casts count. **Cast line** uses one cast. **Cast net** uses every remaining cast and rolls each one independently. [Planned fishing expansion](../planning/roadmap.md#2a-expand-driftwater-progression)

Each cast has an 80% chance of a bite. On a bite, a second roll picks Murkfin (70%), Glassscale (25%), or Astral Koi (5%). Luck shifts part of the Murkfin chance toward Astral Koi. The cast allowance, bite odds, and Glassscale share stay fixed. The Quarters shows your Koi chance per cast. A catch adds one owned fish and saves the spent cast in the same transaction. A full stack releases the fish and still spends the cast. Fishing and Ruins discoveries respect the same stack limit. A full stack leaves a Ruins item cache available to retry.

When JavaScript is available, a line cast updates the report and remaining casts on the page. Net casts and line casts without JavaScript show their report once after redirect. If an in-place cast could not be confirmed, refresh The Driftwater before casting again. The net report totals catches and releases by species and counts empty casts. Owned fish can be sold at Curious Emporium when they have a positive catalog sell price.

[Fishing rules](../../src/services/fishing.ts) · [Cast transaction](../../src/services/fishing-cast.ts) · [Central date helper](../../src/utils/game-date.ts) · [Roll tests](../../tests/fishing.test.ts) · [Route tests](../../tests/game-routes.test.ts)

The Fishing V2 integration branch defines four habitats and uses weighted, eligible populations in disposable service fixtures. The live Driftwater controls continue to use the alpha rules above. [Fishing V2 catalog](../planning/fishing-v2-content-catalog.md)
