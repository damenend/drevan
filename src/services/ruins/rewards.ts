import { eq, inArray } from "drizzle-orm";
import type { db } from "../../db";
import { LESSER_POTION } from "../../db/ruins-loot-catalog";
import { items, type users } from "../../db/schema";
import { formatNumber } from "../../utils/format-number";
import { getGameDate } from "../../utils/game-date";
import { grantInventoryItem } from "../inventory/inventory";
import {
  describeRuinsDiscovery,
  discoveryDefinitions,
  getRuinsDiscovery,
  isMineralDeposit,
  type RuinsDiscovery,
} from "./discoveries";
import type { RuinsEnemyId } from "./encounters";
import { rollRuinsLoot } from "./loot";
import type { RuinsClearBonus, RuinsSummaryItem } from "./summary";

type RewardDatabase = Pick<typeof db, "select" | "insert">;
type GoldCacheState = Pick<
  typeof users.$inferSelect,
  "gold" | "ruinsGoldClaimDate"
>;
type DiscoveryPlayer = GoldCacheState & Pick<typeof users.$inferSelect, "id">;
type CacheAward = {
  message: string;
  granted: boolean;
  goldChanges?: GoldCacheState;
  awardedGold?: number;
  awardedItem?: RuinsSummaryItem;
};

function awardGoldCache(player: GoldCacheState, amount: number): CacheAward {
  const today = getGameDate();
  if (player.ruinsGoldClaimDate === today) {
    return {
      granted: false,
      message: "You can claim another gold cache after midnight Central time.",
    };
  }

  const awarded = Math.min(amount, Number.MAX_SAFE_INTEGER - player.gold);
  if (awarded <= 0) {
    return { granted: false, message: "You cannot carry any more gold." };
  }
  return {
    granted: true,
    goldChanges: { gold: player.gold + awarded, ruinsGoldClaimDate: today },
    awardedGold: awarded,
    message: `You collect ${formatNumber(awarded)} gold.`,
  };
}

/** Adds a trusted named reward within the caller’s transaction. */
export function awardNamedItem(
  database: RewardDatabase,
  userId: number,
  definition: { item: string; quantity: number },
): CacheAward {
  const { item: name, quantity } = definition;
  const item = database
    .select({ id: items.id, image: items.image, rarity: items.rarity })
    .from(items)
    .where(eq(items.name, name))
    .get();
  if (!item) {
    return {
      granted: false,
      message: "This discovery is currently unavailable.",
    };
  }
  if (!grantInventoryItem(database, userId, item.id, quantity)) {
    return {
      granted: false,
      message: "You cannot carry any more of this item.",
    };
  }
  return {
    granted: true,
    awardedItem: {
      id: item.id,
      name,
      image: item.image,
      quantity,
      ...(item.rarity && { rarity: item.rarity }),
    },
    message: `You collect ${formatNumber(quantity)} × ${name}.`,
  };
}

/**
 * Resolves the destination's cache. Item grants use the caller's transaction.
 * Save the returned changes with the move. A refused award leaves the cache
 * available for a later visit.
 */
export function claimRuinsDiscovery(
  database: RewardDatabase,
  player: DiscoveryPlayer,
  discoveries: RuinsDiscovery[],
  destination: number,
) {
  const discovery = getRuinsDiscovery(discoveries, destination);
  if (!discovery || isMineralDeposit(discovery.id)) return;
  if (discovery.claimed) return { message: describeRuinsDiscovery(discovery) };

  const definition = discoveryDefinitions[discovery.id];
  const award =
    definition.kind === "gold"
      ? awardGoldCache(player, definition.amount)
      : awardNamedItem(database, player.id, definition);
  const message = `${definition.description} ${award.message}`;
  if (!award.granted) return { message };

  return {
    message,
    changes: award.goldChanges ?? {},
    discoveries: discoveries.map((entry) =>
      entry === discovery ? { ...entry, claimed: true } : entry,
    ),
    awardedGold: award.awardedGold,
    awardedItem: award.awardedItem,
  };
}

/** Awards the Floor 1 bonus using the balances and inventory after the move. */
export function grantRuinsClearBonus(
  database: RewardDatabase,
  player: Pick<typeof users.$inferSelect, "id" | "gold" | "exp">,
): RuinsClearBonus {
  return {
    gold: Math.min(50, Math.max(0, Number.MAX_SAFE_INTEGER - player.gold)),
    xp: Math.min(60, Math.max(0, Number.MAX_SAFE_INTEGER - player.exp)),
    potion: awardNamedItem(database, player.id, {
      item: LESSER_POTION,
      quantity: 1,
    }).awardedItem,
  };
}

/**
 * Rolls victory drops inside the caller's movement/fight transaction. The report lists
 * only catalog items that fit in inventory and were added successfully.
 */
export function grantRuinsLoot(
  database: RewardDatabase,
  userId: number,
  enemyId: RuinsEnemyId,
  luckBonus: number,
) {
  const drops = rollRuinsLoot(enemyId, Math.random, luckBonus);
  const awarded: RuinsSummaryItem[] = [];
  if (drops.length === 0) return awarded;

  const catalog = database
    .select({
      id: items.id,
      name: items.name,
      image: items.image,
      rarity: items.rarity,
    })
    .from(items)
    .where(
      inArray(
        items.name,
        drops.map(({ item }) => item),
      ),
    )
    .all();
  const catalogByName = new Map(catalog.map((item) => [item.name, item]));

  for (const { item, quantity } of drops) {
    const catalogItem = catalogByName.get(item);
    if (
      catalogItem &&
      grantInventoryItem(database, userId, catalogItem.id, quantity)
    ) {
      const { rarity, ...itemDetails } = catalogItem;
      awarded.push({ ...itemDetails, quantity, ...(rarity && { rarity }) });
    }
  }
  return awarded;
}
