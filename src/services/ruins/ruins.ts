import { hasPendingAquaticEncounter } from "../fishing/encounters";
import { aptitudeRankFields } from "../character/aptitudes";
import type { ItemRarity } from "../../db/schema";
import { and, eq, gt, or } from "drizzle-orm";
import { db } from "../../db";
import { mineralDeposits } from "../../db/ruins-mining-catalog";
import {
  inventory,
  items,
  ruinsBossVictories,
  ruinsFloorUnlocks,
  users,
} from "../../db/schema";
import {
  equipmentPlayerFields,
  getEffectiveStats,
} from "../inventory/equipment";
import { formatNumber } from "../../utils/format-number";
import { getGameDate } from "../../utils/game-date";
import {
  resolvePlayerBattle,
  type PlayerBattleReport,
} from "../combat/player-battle";
import {
  DEPLETED_DEPOSIT,
  generateRuinsDiscoveries,
  getRuinsDiscovery,
  isMineralDeposit,
  MISSING_SHOVEL,
  ownsShovel,
} from "./discoveries";
import { clampCurrentHp } from "../character/stats";
import {
  canMoveInRuins,
  generateRuinsEnemies,
  getRuinsEncounter,
  getRuinsEnemy,
  getRuinsSpecialEncounter,
  RECALL_BEACON,
  type RuinsEnemy,
} from "./map";
import {
  awardNamedItem,
  claimRuinsDiscovery,
  grantRuinsClearBonus,
  grantRuinsLoot,
} from "./rewards";
import {
  addSummaryItem,
  type RuinsFloorSummary,
  emptyRuinsStats,
  levelsGained,
  recallBeaconSummaryItem,
  type RuinsExpeditionOutcome,
} from "./summary";

import {
  floorOne,
  getRuinsFloor,
  getSavedRuinsFloor,
  getRuinsInteraction,
  hasRuinsReturnStair,
  ruinsInteractionDefinitions,
  isRuinsTile,
  ruinsFloors,
  type RuinsFloor,
  type RuinsTravel,
} from "./floors";
import {
  readExpedition,
  unsafeExpeditionAction,
  validRuinsRevision,
  validRuinsStats,
  expeditionFields,
  getRuinsVisit,
  type RuinsFloorState,
} from "./state";

export type RuinsAction =
  | { kind: "move"; destination: number }
  | { kind: "enter"; floorId?: string }
  | { kind: "exit" | "recall" | "interact" | "engage" | "mine" | RuinsTravel };

export type RuinsBattle = PlayerBattleReport & {
  enemyName: string;
  loot: { name: string; quantity: number; rarity?: ItemRarity }[];
};

type ActionResult = {
  message?: string;
  left?: boolean;
  battle?: RuinsBattle;
  revision?: number;
  discoveryAwarded?: boolean;
  unlockedFloor?: boolean;
  revealedEncounter?: boolean;
};

const expeditionPlayerFields = {
  ...equipmentPlayerFields,
  ...aptitudeRankFields,
  name: users.name,
  hp: users.hp,
  gold: users.gold,
  recallDate: users.recallDate,
  ruinsGoldClaimDate: users.ruinsGoldClaimDate,
  ...expeditionFields,
};
type ExpeditionPlayer = Pick<
  typeof users.$inferSelect,
  keyof typeof expeditionPlayerFields
>;
type ExpeditionDatabase = Pick<typeof db, "select" | "insert">;

// Actions with changes advance the revision, including an exit with no extra fields.
type ActionResolution =
  | { message: string }
  | (ActionResult & { changes: Partial<typeof users.$inferInsert> });

const recallBeacon = and(
  eq(items.name, RECALL_BEACON),
  eq(items.type, "utility"),
);
const healingPotion = and(
  eq(items.type, "consumable"),
  eq(items.effect, "heal"),
);

/** Lists potions by HP restored and reports Beacon ownership. */
export function getRuinsSupplies(userId: number) {
  const owned = db
    .select({
      id: items.id,
      name: items.name,
      type: items.type,
      image: items.image,
      rarity: items.rarity,
      effect: items.effect,
      effectValue: items.effectValue,
      quantity: inventory.quantity,
    })
    .from(inventory)
    .innerJoin(items, eq(items.id, inventory.itemId))
    .where(
      and(
        eq(inventory.userId, userId),
        gt(inventory.quantity, 0),
        or(recallBeacon, healingPotion),
      ),
    )
    .orderBy(items.effectValue, items.name)
    .all();

  return {
    hasBeacon: owned.some(({ type }) => type === "utility"),
    potions: owned.filter(({ type }) => type === "consumable"),
  };
}

export function getRuinsEntryFloors(
  userId: number,
  database: ExpeditionDatabase = db,
) {
  const earned = database
    .select({ floorId: ruinsFloorUnlocks.floorId })
    .from(ruinsFloorUnlocks)
    .where(eq(ruinsFloorUnlocks.userId, userId))
    .all();
  return ruinsFloors.filter(
    (floor) =>
      floor.id === floorOne.id ||
      earned.some(({ floorId }) => floorId === floor.id),
  );
}

function createVisit(floor: RuinsFloor, arrival: number): RuinsFloorState {
  const enemies = generateRuinsEnemies(Math.random, floor);
  return {
    floorId: floor.id,
    definitionVersion: floor.version,
    explored: [arrival],
    enemies,
    discoveries: generateRuinsDiscoveries(
      Math.random,
      new Set(enemies.map(({ tile }) => tile)),
      floor,
    ),
    completed: false,
  };
}

function enterRuins(
  database: ExpeditionDatabase,
  player: ExpeditionPlayer,
  floorId: string,
): ActionResolution {
  if (player.ruinsTile !== null) {
    return { message: "Your expedition is already underway." };
  }
  if (player.hp <= 0) {
    return { message: "Visit Sanctum to heal before entering." };
  }

  const floor = getRuinsFloor(floorId);
  if (!floor || !getRuinsEntryFloors(player.id, database).includes(floor)) {
    return { message: "That floor is unavailable for entry." };
  }

  const beacon = database
    .select({ id: items.id })
    .from(items)
    .where(recallBeacon)
    .get();
  if (!beacon) {
    return { message: "Expedition supplies are currently unavailable." };
  }
  const grant = database
    .insert(inventory)
    .values({ userId: player.id, itemId: beacon.id })
    .onConflictDoNothing({ target: [inventory.userId, inventory.itemId] })
    .run();
  return {
    changes: {
      ruinsTile: floor.entrance,
      ruinsState: {
        version: 1,
        currentFloor: floor.id,
        floors: [createVisit(floor, floor.entrance)],
      },
      ruinsStats: emptyRuinsStats(),
      ruinsSummary: null,
    },
    message: grant.changes ? "You receive a Recall Beacon." : undefined,
  };
}

function recallFromRuins(
  database: ExpeditionDatabase,
  player: ExpeditionPlayer,
): ActionResolution {
  const today = getGameDate();
  if (player.recallDate === today) {
    return {
      message: "Your Recall Beacon recharges at midnight Central time.",
    };
  }

  const beacon = database
    .select({ id: items.id, image: items.image })
    .from(inventory)
    .innerJoin(items, eq(items.id, inventory.itemId))
    .where(
      and(
        eq(inventory.userId, player.id),
        gt(inventory.quantity, 0),
        recallBeacon,
      ),
    )
    .get();
  if (!beacon) return { message: "You do not have a Recall Beacon." };

  return {
    changes: {
      recallDate: today,
      ruinsStats: {
        ...(player.ruinsStats ?? emptyRuinsStats()),
        consumablesUsed: addSummaryItem(
          player.ruinsStats?.consumablesUsed ?? [],
          recallBeaconSummaryItem(beacon.id, beacon.image),
        ),
      },
    },
    left: true,
    message: "Your Recall Beacon returns you to Nexaris.",
  };
}

function resolveEncounter(
  database: ExpeditionDatabase,
  player: ExpeditionPlayer,
  enemyInstance: RuinsEnemy,
): ActionResolution {
  const encounter = getRuinsEncounter(enemyInstance.enemyId);
  if (player.hp <= 0) return { message: "You need to heal before fighting." };

  const { min, max } = encounter.goldReward;
  const gold = min + Math.floor(Math.random() * (max - min + 1));
  const { battle, changes, effects } = resolvePlayerBattle(
    player,
    encounter.enemy,
    { gold, xp: encounter.xpReward },
    database,
  );
  const won = battle.outcome === "win";
  if (won && encounter.enemyId === "containment-architect") {
    database
      .insert(ruinsBossVictories)
      .values({ userId: player.id, bossId: encounter.enemyId })
      .onConflictDoNothing()
      .run();
  }
  const loot = won
    ? grantRuinsLoot(
        database,
        player.id,
        encounter.enemyId,
        effects.rareRewardBonus,
      )
    : [];
  const stats = player.ruinsStats ?? emptyRuinsStats();
  const itemsAcquired = loot.reduce(
    (entries, item) => addSummaryItem(entries, item),
    stats.itemsAcquired,
  );
  return {
    changes: {
      ...changes,
      ruinsStats: {
        ...stats,
        goldAcquired: stats.goldAcquired + battle.goldEarned,
        xpGained: stats.xpGained + battle.xpEarned,
        itemsAcquired,
        levelsGained:
          stats.levelsGained + levelsGained(player.exp, battle.xpEarned),
        enemiesEncountered: stats.enemiesEncountered + 1,
        enemiesDefeated: stats.enemiesDefeated + Number(won),
        ...(won &&
          encounter.classification && {
            specialVictories: [
              ...(stats.specialVictories ?? []),
              encounter.enemy.name,
            ],
          }),
        hpLost: stats.hpLost + (battle.startingPlayerHp - battle.playerHp),
      },
    },
    left: !won,
    battle: { ...battle, enemyName: encounter.enemy.name, loot },
  };
}

function resolveAction(
  database: ExpeditionDatabase,
  player: ExpeditionPlayer,
  action: RuinsAction,
): ActionResolution {
  if (action.kind === "enter")
    return enterRuins(database, player, action.floorId ?? floorOne.id);

  const position = player.ruinsTile;
  const state = player.ruinsState;
  if (position === null || !state) {
    return { message: "Enter The Ruins to begin exploring." };
  }
  const current = getRuinsVisit(state);
  if (!current || !isRuinsTile(current.floor, position)) {
    return { message: "Your saved position is unavailable." };
  }
  const { floor, visit } = current;

  switch (action.kind) {
    case "ascend":
    case "descend": {
      const stairs = floor.stairs.find(
        (link) => link.tile === position && link.action === action.kind,
      );
      if (!stairs) return { message: "Reach the staircase before travelling." };
      const saved = state.floors.find(
        ({ floorId }) => floorId === stairs.destination,
      );
      const destination = saved
        ? getSavedRuinsFloor(saved.floorId, saved.definitionVersion)
        : getRuinsFloor(stairs.destination);
      const available = getRuinsEntryFloors(player.id, database).some(
        ({ id }) => id === stairs.destination,
      );
      if (
        !available ||
        !destination ||
        !isRuinsTile(destination, stairs.arrival) ||
        !destination.reserved.has(stairs.arrival) ||
        !hasRuinsReturnStair(floor, stairs, destination)
      ) {
        return { message: "That staircase is unavailable." };
      }
      const arrival = saved ?? createVisit(destination, stairs.arrival);
      if (!arrival.explored.includes(stairs.arrival))
        arrival.explored.push(stairs.arrival);
      if (!saved) state.floors.push(arrival);
      state.currentFloor = destination.id;
      return { changes: { ruinsTile: stairs.arrival, ruinsState: state } };
    }
    case "engage": {
      const special = getRuinsSpecialEncounter(floor, visit.enemies, position);
      if (!special) return { message: "There is no encounter to engage here." };
      const result = resolveEncounter(database, player, special.instance);
      if (!("changes" in result) || result.left) return result;
      visit.enemies = visit.enemies.filter(
        (entry) => entry !== special.instance,
      );
      result.changes.ruinsState = state;
      return result;
    }
    case "move": {
      const { destination } = action;
      if (!canMoveInRuins(position, destination, floor)) {
        return { message: "Choose a walkable square directly beside you." };
      }
      const enemy = getRuinsEnemy(visit.enemies, destination);
      const discovery = claimRuinsDiscovery(
        database,
        player,
        visit.discoveries,
        destination,
      );
      let result: ActionResolution = {
        changes: {},
        message: discovery?.message,
      };
      if (enemy && getRuinsEncounter(enemy.enemyId).classification) {
        result.revealedEncounter = Boolean(
          getRuinsSpecialEncounter(floor, visit.enemies, destination),
        );
      } else if (enemy) {
        result = resolveEncounter(database, player, enemy);
        if (!("changes" in result)) return result;
        if (!result.left)
          visit.enemies = visit.enemies.filter((entry) => entry !== enemy);
      } else if (discovery?.changes) {
        const stats = player.ruinsStats ?? emptyRuinsStats();
        result.discoveryAwarded = true;
        visit.discoveries = discovery.discoveries;
        result.changes = {
          ...discovery.changes,
          ruinsStats: {
            ...stats,
            goldAcquired: stats.goldAcquired + (discovery.awardedGold ?? 0),
            itemsAcquired: discovery.awardedItem
              ? addSummaryItem(stats.itemsAcquired, discovery.awardedItem)
              : stats.itemsAcquired,
            discoveriesMade: stats.discoveriesMade + 1,
          },
        };
      }

      if (!visit.explored.includes(destination))
        visit.explored.push(destination);
      const stairs = floor.stairs.find(
        (link) => link.tile === destination && link.unlockOnArrival,
      );
      if (stairs) {
        const unlock = database
          .insert(ruinsFloorUnlocks)
          .values({ userId: player.id, floorId: stairs.destination })
          .onConflictDoNothing()
          .run();
        const unlockedFloor = getRuinsFloor(stairs.destination);
        if (unlock.changes && unlockedFloor) {
          result.unlockedFloor = true;
          result.message = `${unlockedFloor.name} permanently unlocked. You can descend here or start your next expedition there.`;
        }
      }
      result.changes.ruinsTile = destination;
      result.changes.ruinsState = state;
      if (!result.left)
        completeFloor(database, player, floor, visit, result.changes);
      return result;
    }
    case "mine": {
      if (player.hp <= 0) return { message: "Recover HP before mining." };
      const deposit = getRuinsDiscovery(visit.discoveries, position);
      if (
        !deposit ||
        !isMineralDeposit(deposit.id) ||
        !floor.population.discoveries.includes(deposit.id)
      ) {
        return { message: "There is no mineral deposit here." };
      }
      if (deposit.claimed) return { message: DEPLETED_DEPOSIT };
      if (!ownsShovel(database, player.id)) return { message: MISSING_SHOVEL };

      const { material, quantity } = mineralDeposits[deposit.id];
      const award = awardNamedItem(database, player.id, {
        item: material.name,
        quantity,
      });
      if (!award.awardedItem) return { message: award.message };

      deposit.claimed = true;
      const stats = player.ruinsStats ?? emptyRuinsStats();
      return {
        changes: {
          ruinsState: state,
          ruinsStats: {
            ...stats,
            discoveriesMade: stats.discoveriesMade + 1,
            itemsAcquired: addSummaryItem(
              stats.itemsAcquired,
              award.awardedItem,
            ),
          },
        },
        discoveryAwarded: true,
        message: `You recover ${formatNumber(quantity)} × ${material.name}.`,
      };
    }
    case "interact": {
      const interaction = getRuinsInteraction(floor, position);
      if (!interaction)
        return { message: "There is nothing to interact with here." };
      const { id } = interaction;
      const definition = ruinsInteractionDefinitions[id];
      if ("feedback" in definition) {
        return { changes: {}, message: definition.feedback };
      }
      if (visit.claimedInteractions?.includes(id)) {
        return { message: definition.claimedDescription };
      }
      const award = awardNamedItem(database, player.id, definition.reward);
      if (!award.awardedItem) return { message: award.message };
      visit.claimedInteractions = [...(visit.claimedInteractions ?? []), id];
      const stats = player.ruinsStats ?? emptyRuinsStats();
      return {
        changes: {
          ruinsState: state,
          ruinsStats: {
            ...stats,
            discoveriesMade: stats.discoveriesMade + 1,
            itemsAcquired: addSummaryItem(
              stats.itemsAcquired,
              award.awardedItem,
            ),
          },
        },
        message: award.message,
      };
    }
    case "exit":
      return floor.exits.includes(position)
        ? { changes: {}, left: true }
        : { message: "Return to this floor’s entrance checkpoint to exit." };
    case "recall":
      return recallFromRuins(database, player);
  }
}

export function exploredWalkableTiles(
  floor: RuinsFloor,
  visit: RuinsFloorState,
) {
  return new Set(visit.explored.filter((tile) => isRuinsTile(floor, tile)))
    .size;
}

function completeFloor(
  database: ExpeditionDatabase,
  player: ExpeditionPlayer,
  floor: RuinsFloor,
  visit: RuinsFloorState,
  changes: Partial<typeof users.$inferInsert>,
) {
  if (
    visit.completed ||
    visit.enemies.some(
      ({ enemyId }) => !getRuinsEncounter(enemyId).classification,
    ) ||
    exploredWalkableTiles(floor, visit) !== floor.walkable.size
  )
    return;
  visit.completed = true;
  if (!floor.completionReward) return;

  const stats = changes.ruinsStats ?? player.ruinsStats ?? emptyRuinsStats();
  const gold = changes.gold ?? player.gold;
  const exp = changes.exp ?? player.exp;
  const clearBonus = grantRuinsClearBonus(database, {
    id: player.id,
    gold,
    exp,
  });
  visit.clearBonus = clearBonus;
  changes.gold = gold + clearBonus.gold;
  changes.exp = exp + clearBonus.xp;
  changes.ruinsStats = {
    ...stats,
    goldAcquired: stats.goldAcquired + clearBonus.gold,
    xpGained: stats.xpGained + clearBonus.xp,
    levelsGained: stats.levelsGained + levelsGained(exp, clearBonus.xp),
    itemsAcquired: clearBonus.potion
      ? addSummaryItem(stats.itemsAcquired, clearBonus.potion)
      : stats.itemsAcquired,
  };
}

class UnsafeExpeditionTotals extends Error {}

/**
 * Checks the submitted revision and applies one expedition action atomically.
 * Advancing the revision prevents replay even after returning to the same tile.
 */
export function actInRuins(
  userId: number,
  revision: number,
  action: RuinsAction,
  database = db,
): ActionResult {
  try {
    return commitRuinsAction(userId, revision, action, database);
  } catch (error) {
    if (error instanceof UnsafeExpeditionTotals)
      return { message: unsafeExpeditionAction };
    throw error;
  }
}

function commitRuinsAction(
  userId: number,
  revision: number,
  action: RuinsAction,
  database: typeof db,
): ActionResult {
  return database.transaction(
    (tx) => {
      const playerFilter = eq(users.id, userId);
      const row = tx
        .select(expeditionPlayerFields)
        .from(users)
        .where(playerFilter)
        .get();
      if (!row || row.ruinsRevision !== revision) {
        return {
          message:
            "Your expedition has moved on. Choose an action from the current map.",
        };
      }

      const expedition = readExpedition(row);
      if (expedition.kind === "unsupported") return {};
      const nextRevision = revision + 1;
      if (!validRuinsRevision(nextRevision))
        return { message: unsafeExpeditionAction };
      const player = { ...row, ...expedition };

      if (
        action.kind === "enter" &&
        player.ruinsTile === null &&
        hasPendingAquaticEncounter(tx, userId)
      ) {
        return {
          message: "Resolve your fishing encounter before entering The Ruins.",
        };
      }

      const resolution = resolveAction(tx, player, action);
      if (!("changes" in resolution)) return resolution;

      const { changes, ...result } = resolution;
      // Check combined awards before exit moves the totals into the receipt.
      // Throw so SQLite rolls back grants, unlocks and victories made during resolution.
      if (changes.ruinsStats && !validRuinsStats(changes.ruinsStats))
        throw new UnsafeExpeditionTotals();

      if (
        action.kind !== "ascend" &&
        action.kind !== "descend" &&
        action.kind !== "interact" &&
        action.kind !== "mine"
      ) {
        const { maxHp } = getEffectiveStats(
          { ...player, exp: changes.exp ?? player.exp },
          tx,
        );
        const finalHp = clampCurrentHp(changes.hp ?? player.hp, maxHp);
        changes.hp = finalHp;
        if (result.left) {
          const state = (changes.ruinsState ?? player.ruinsState)!;
          let deepest = floorOne;
          const floors = state.floors.map(({ floorId }): RuinsFloorSummary => {
            const saved = getRuinsVisit(state, floorId);
            if (!saved)
              throw new Error("Unknown floor definition in active expedition");
            const { floor, visit } = saved;
            if (floor.depth > deepest.depth) deepest = floor;
            return {
              floorId,
              name: floor.name,
              tilesExplored: exploredWalkableTiles(floor, visit),
              totalTiles: floor.walkable.size,
              completed: visit.completed,
              clearBonus: visit.clearBonus,
            };
          });
          const outcome: RuinsExpeditionOutcome =
            action.kind === "recall"
              ? "recall"
              : result.battle?.outcome === "draw"
                ? "draw"
                : result.battle?.outcome === "loss"
                  ? "defeat"
                  : "exit";
          changes.ruinsSummary = {
            ...(changes.ruinsStats ?? player.ruinsStats ?? emptyRuinsStats()),
            version: 2,
            outcome,
            floors,
            deepestFloor: deepest.id,
            clearBonus: floors.find(({ floorId }) => floorId === floorOne.id)
              ?.clearBonus,
            tilesExplored: floors.reduce(
              (sum, floor) => sum + floor.tilesExplored,
              0,
            ),
            totalTiles: floors.reduce(
              (sum, floor) => sum + floor.totalTiles,
              0,
            ),
            remainingHp: finalHp,
            maximumHp: maxHp,
            terminalBattle: result.battle,
            terminalFloor: result.battle ? state.currentFloor : undefined,
          };
          changes.ruinsTile = null;
          changes.ruinsState = null;
          changes.ruinsStats = null;
        }
      }
      const saved = tx
        .update(users)
        .set({ ...changes, ruinsRevision: nextRevision })
        .where(playerFilter)
        .run();
      if (saved.changes !== 1)
        throw new Error("Expedition action could not be saved");
      return { ...result, revision: nextRevision };
    },
    { behavior: "immediate" },
  );
}
