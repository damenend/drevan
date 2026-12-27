import { and, eq, isNotNull } from "drizzle-orm";
import type { db } from "../../db";
import {
  fishingObservations,
  fishingState,
  items,
  users,
  type ItemRarity,
} from "../../db/schema";
import { parseFormInteger } from "../../utils/parse-form-integer";
import type { Combatant } from "../combat/battle";
import { clampCurrentHp, type BattleModifiers } from "../character/stats";
import { aptitudeRankFields } from "../character/aptitudes";
import {
  equipmentPlayerFields,
  getEffectiveStats,
} from "../inventory/equipment";
import { getEncounterDiscovery } from "./discovery";
import type { FishingCastInput, FishingEcology } from "./ecology";
import { getAquaticCombatEffects } from "./combat";
import type { FishingCastCatalog } from "./cast";
import type { FishingCastDetails, PeacefulFishingOutcome } from "./receipt";
import {
  getInventoryQuantity,
  grantInventoryItem,
} from "../inventory/inventory";
import {
  resolvePlayerBattle,
  type PlayerBattleReport,
} from "../combat/player-battle";
import { capReward } from "../character/progression";

type Database = typeof db;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
type Reader = Pick<Database, "select">;

export type AquaticProfile = {
  name: string;
  image: string;
  description: string;
  rarity: ItemRarity;
  level: number;
  enemy: Combatant;
  xp: number;
  gold: number;
  firstWinXp: number;
  drop?: { key: string; chance: number };
};

export type PeacefulProfile = Pick<
  AquaticProfile,
  "name" | "image" | "description" | "rarity"
> & { first: number; repeat: number };

export type AquaticCommitment = AquaticProfile & {
  rodItemId: number;
  hookItemId: number;
  bait: FishingCastDetails["bait"];
  effects: {
    rod: FishingCastInput["rod"];
    hook: FishingCastInput["hook"];
    bait?: FishingEcology["baits"][number];
  };
  playerModifiers: BattleModifiers;
  enemyAttackMultiplier: number;
};

export type AquaticReward = {
  xp: number;
  firstBonusXp: number;
  gold: number;
  drop?: { key: string; granted: boolean };
  battle?: PlayerBattleReport;
};

const history = fishingObservations;

function observationFilter(userId: number, revision: number) {
  return and(eq(history.userId, userId), eq(history.revision, revision));
}

function requireSave(changes: number) {
  if (changes !== 1) throw new Error("Could not save aquatic encounter.");
}

export function hasPendingAquaticEncounter(database: Reader, userId: number) {
  return (
    database
      .select({ userId: fishingState.userId })
      .from(fishingState)
      .where(
        and(
          eq(fishingState.userId, userId),
          isNotNull(fishingState.pendingHostileRevision),
        ),
      )
      .get() !== undefined
  );
}

export function saveHostileObservation(
  tx: Transaction,
  userId: number,
  receipt: FishingCastDetails,
  creatureId: string,
  catalog: FishingCastCatalog,
  createdAt: string | null,
) {
  const { rodId, hookId, baitId } = receipt.setup;
  const profile = catalog.hostiles?.get(creatureId);
  const rod = catalog.rods.get(rodId);
  const hook = catalog.hooks.get(hookId);
  if (!profile || !rod || !hook)
    throw new Error("Missing aquatic encounter definition.");
  const enemyAttackMultiplier =
    catalog.enemyAttackMultipliers?.get(baitId ?? "") ?? 1;
  const discovery = getEncounterDiscovery(
    tx,
    userId,
    creatureId,
    receipt.setup.habitatId,
    profile.rarity,
  );
  requireSave(
    tx
      .insert(history)
      .values({
        userId,
        revision: receipt.revision,
        creatureId,
        habitatId: receipt.setup.habitatId,
        status: "pending",
        createdAt,
        setup: receipt.setup,
        encounter: {
          ...profile,
          ...getAquaticCombatEffects(
            profile.enemy,
            enemyAttackMultiplier,
            rod.combat,
            hook.combat,
          ),
          rodItemId: rod.itemId,
          hookItemId: hook.itemId,
          bait: receipt.bait,
          effects: {
            rod: rod.effects,
            hook: hook.effects,
            bait: catalog.ecology.baits.find(({ id }) => id === baitId),
          },
        },
      })
      .run().changes,
  );
  return discovery;
}

/** Restores the F2.4 handoff using its stored creature and gear. F2.4 saved no timestamp or combat profile. */
export function backfillPendingAquaticEncounters(
  tx: Transaction,
  catalog: FishingCastCatalog,
) {
  for (const state of tx
    .select()
    .from(fishingState)
    .where(isNotNull(fishingState.pendingHostileRevision))
    .all()) {
    const receipt = state.latestReceipt;
    if (
      receipt?.version !== 1 ||
      receipt.revision !== state.pendingHostileRevision ||
      receipt.outcome.kind !== "hostile" ||
      receipt.setup.rodId !== state.rodId ||
      receipt.setup.hookId !== state.hookId ||
      receipt.setup.habitatId !== state.habitatId ||
      receipt.setup.baitId !== state.baitId
    )
      throw new Error("Invalid legacy aquatic encounter receipt.");
    if (
      !tx
        .select({ revision: history.revision })
        .from(history)
        .where(observationFilter(state.userId, receipt.revision))
        .get()
    ) {
      saveHostileObservation(
        tx,
        state.userId,
        receipt,
        receipt.outcome.creatureId,
        catalog,
        null,
      );
    }
  }
}

/** Returns the player-safe pending encounter contract for the authenticated character. */
export function getPendingAquaticEncounter(database: Reader, userId: number) {
  const row = database
    .select()
    .from(history)
    .where(and(eq(history.userId, userId), eq(history.status, "pending")))
    .get();
  if (!row?.encounter) return null;
  const {
    name,
    rarity,
    description,
    image,
    level,
    enemy,
    enemyAttackMultiplier,
  } = row.encounter;
  return {
    revision: row.revision,
    creatureId: row.creatureId,
    habitatId: row.habitatId,
    name,
    rarity,
    description,
    image,
    level,
    maxHp: enemy.hp,
    message:
      enemyAttackMultiplier > 1
        ? "Hunter’s Scent has driven this creature into a frenzy, increasing its Attack Power."
        : "A hostile creature is pulling on your line.",
    actions: ["engage", "release"] as const,
  };
}

/** Reads the persisted outcome for the latest hostile cast. */
export function getAquaticResolution(
  database: Reader,
  userId: number,
  revision: number,
) {
  const row = database
    .select({
      status: history.status,
      reward: history.reward,
    })
    .from(history)
    .where(observationFilter(userId, revision))
    .get();
  return row?.status === "pending" ? null : row;
}

export function savePeacefulObservation(
  tx: Transaction,
  player: { id: number; exp: number },
  receipt: FishingCastDetails,
  creatureId: string,
  definition: PeacefulProfile,
  timestamp: string,
): PeacefulFishingOutcome {
  const discovery = getEncounterDiscovery(
    tx,
    player.id,
    creatureId,
    receipt.setup.habitatId,
    definition.rarity,
  );
  const first = discovery.firstSpecies;
  const xp = capReward(
    player.exp,
    first ? definition.first : definition.repeat,
  );
  if (xp)
    requireSave(
      tx
        .update(users)
        .set({ exp: player.exp + xp })
        .where(eq(users.id, player.id))
        .run().changes,
    );
  requireSave(
    tx
      .insert(history)
      .values({
        userId: player.id,
        revision: receipt.revision,
        creatureId,
        habitatId: receipt.setup.habitatId,
        status: "sighted",
        createdAt: timestamp,
        resolvedAt: timestamp,
        setup: receipt.setup,
        reward: {
          xp,
          firstBonusXp: first ? Math.max(0, xp - definition.repeat) : 0,
          gold: 0,
        },
      })
      .run().changes,
  );
  const { name, image, description, rarity } = definition;
  return {
    kind: "peaceful",
    creatureId,
    name,
    image,
    description,
    rarity,
    firstSighting: first,
    discovery,
    xpEarned: xp,
  };
}

function engageAquaticEncounter(
  tx: Transaction,
  userId: number,
  creatureId: string,
  encounter: AquaticCommitment,
  random: () => number,
) {
  const playerFilter = eq(users.id, userId);
  const player = tx
    .select({
      ...equipmentPlayerFields,
      ...aptitudeRankFields,
      name: users.name,
      hp: users.hp,
      gold: users.gold,
      ruinsTile: users.ruinsTile,
    })
    .from(users)
    .where(playerFilter)
    .get();
  if (!player) return { status: "stale" } as const;
  if (player.ruinsTile !== null) return { status: "in-expedition" } as const;
  if (player.hp <= 0) return { status: "zero-hp" } as const;
  const {
    rodItemId,
    hookItemId,
    enemy,
    playerModifiers,
    xp,
    gold,
    firstWinXp,
    drop,
  } = encounter;
  if (
    getInventoryQuantity(tx, userId, rodItemId) < 1 ||
    getInventoryQuantity(tx, userId, hookItemId) < 1
  )
    return { status: "gear-unowned" } as const;
  const { battle, changes } = resolvePlayerBattle(
    player,
    enemy,
    { xp, gold },
    tx,
    { modifiers: playerModifiers, random },
  );
  const outcome = battle.outcome;
  const reward: AquaticReward = {
    xp: 0,
    firstBonusXp: 0,
    gold: battle.goldEarned,
    battle,
  };
  if (outcome === "win") {
    const alreadyWon = tx
      .select({ revision: history.revision })
      .from(history)
      .where(
        and(
          eq(history.userId, userId),
          eq(history.creatureId, creatureId),
          eq(history.status, "win"),
        ),
      )
      .get();
    if (!alreadyWon) {
      reward.firstBonusXp = capReward(changes.exp, firstWinXp);
      changes.exp += reward.firstBonusXp;
    }
    if (drop && random() < drop.chance) {
      const item = tx
        .select({ id: items.id })
        .from(items)
        .where(eq(items.fishingKey, drop.key))
        .get();
      if (!item) throw new Error("Missing aquatic signature equipment.");
      const granted =
        getInventoryQuantity(tx, userId, item.id) < Number.MAX_SAFE_INTEGER;
      if (granted && !grantInventoryItem(tx, userId, item.id))
        throw new Error("Could not grant aquatic signature equipment.");
      reward.drop = { key: drop.key, granted };
    }
  }
  reward.xp = changes.exp - player.exp;
  const { maxHp } = getEffectiveStats({ ...player, exp: changes.exp }, tx);
  requireSave(
    tx
      .update(users)
      .set({ ...changes, hp: clampCurrentHp(changes.hp, maxHp) })
      .where(playerFilter)
      .run().changes,
  );
  return { outcome, reward };
}

/** Resolves one optional encounter. The authenticated user and revision jointly identify it. */
export function resolveAquaticEncounter(
  database: Database,
  userId: number,
  submittedRevision: unknown,
  action: unknown,
  { now = () => new Date(), random = Math.random } = {},
) {
  const revision = parseFormInteger(submittedRevision);
  if (!revision || (action !== "release" && action !== "engage"))
    return { status: "invalid" } as const;
  return database.transaction(
    (tx) => {
      const filter = observationFilter(userId, revision);
      const row = tx.select().from(history).where(filter).get();
      if (!row?.encounter) return { status: "stale" } as const;
      if (row.status !== "pending")
        return {
          status: "replay",
          outcome: row.status,
          reward: row.reward,
        } as const;
      const stateFilter = and(
        eq(fishingState.userId, userId),
        eq(fishingState.pendingHostileRevision, revision),
      );
      const state = tx.select().from(fishingState).where(stateFilter).get();
      if (
        !state ||
        state.latestReceipt?.outcome.kind !== "hostile" ||
        state.latestReceipt.outcome.creatureId !== row.creatureId ||
        state.rodId !== row.setup.rodId ||
        state.hookId !== row.setup.hookId
      ) {
        throw new Error("Aquatic encounter does not match the pending cast.");
      }

      const releaseReward: AquaticReward = { xp: 0, firstBonusXp: 0, gold: 0 };
      const resolution =
        action === "engage"
          ? engageAquaticEncounter(
              tx,
              userId,
              row.creatureId,
              row.encounter,
              random,
            )
          : { outcome: "released" as const, reward: releaseReward };
      if ("status" in resolution) return resolution;
      const { outcome, reward } = resolution;

      requireSave(
        tx
          .update(history)
          .set({ status: outcome, resolvedAt: now().toISOString(), reward })
          .where(filter)
          .run().changes,
      );
      requireSave(
        tx
          .update(fishingState)
          .set({ pendingHostileRevision: null })
          .where(stateFilter)
          .run().changes,
      );
      return { status: "resolved", outcome, reward } as const;
    },
    { behavior: "immediate" },
  );
}
