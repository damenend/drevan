import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { db } from "../../db";
import { defaultFishingHabitat } from "../../db/fishing-content";
import { fishingAbundance, fishingState, items, users } from "../../db/schema";
import { getGameDate } from "../../utils/game-date";
import { parseFormInteger } from "../../utils/parse-form-integer";
import { getAptitudeEffects } from "../character/aptitude-effects";
import { aptitudeRankFields } from "../character/aptitudes";
import type { BattleModifiers } from "../character/stats";
import {
  equipmentPlayerFields,
  getEquippedAptitudeBonuses,
} from "../inventory/equipment";
import { firstFishingCatchXp, saveCatchDiscovery } from "./discovery";
import {
  resolveFishingCast,
  type CreatureId,
  type FishingCastInput,
  type FishingEcology,
  type HabitatId,
} from "./ecology";
import {
  saveHostileObservation,
  savePeacefulObservation,
  type AquaticProfile,
  type PeacefulProfile,
} from "./encounters";
import type {
  FishingCastDetails,
  FishingCastReceipt,
  FishingSetup,
  StoredFishingCastReceipt,
} from "./receipt";
import {
  consumeInventoryUnit,
  getInventoryQuantity,
  grantInventoryItem,
} from "../inventory/inventory";
import { capReward, getProgression } from "../character/progression";

type GameDatabase = typeof db;

export type FishingGear = {
  itemId: number;
  combat?: BattleModifiers;
  effects: FishingCastInput["rod"];
};

/** Server-owned definitions. Numeric item IDs bind ecological keys to this database. */
export type FishingCastCatalog = {
  ecology: FishingEcology;
  rods: ReadonlyMap<FishingSetup["rodId"], FishingGear>;
  hooks: ReadonlyMap<FishingSetup["hookId"], FishingGear>;
  baitItems: ReadonlyMap<NonNullable<FishingSetup["baitId"]>, number>;
  hostiles?: ReadonlyMap<CreatureId, AquaticProfile>;
  peaceful?: ReadonlyMap<CreatureId, PeacefulProfile>;
  enemyAttackMultipliers?: ReadonlyMap<string, number>;
  catches: ReadonlyMap<CreatureId, { itemId: number; xp: number }>;
};

export type FishingCastRequest = {
  readonly habitatId: HabitatId;
  readonly expectedRevision: number | string;
  readonly day: string;
};

type CastResult =
  | { status: "committed"; receipt: FishingCastReceipt }
  | { status: "replay"; receipt: StoredFishingCastReceipt }
  | { status: "refresh"; reason: "day" | "revision" | "location" }
  | {
      status:
        | "player-missing"
        | "setup-missing"
        | "gear-unowned"
        | "bait-exhausted"
        | "in-expedition"
        | "hostile-pending"
        | "revision-exhausted";
    };

/** Loads a character's setup and latest receipt without rolling or writing. */
export function getFishingCastState(
  database: Pick<GameDatabase, "select">,
  authenticatedUserId: number,
) {
  return database
    .select()
    .from(fishingState)
    .where(eq(fishingState.userId, authenticatedUserId))
    .get();
}

function requireMappedItem(
  database: Pick<GameDatabase, "select">,
  itemId: number | undefined,
  source: string,
) {
  const item =
    itemId !== undefined && Number.isSafeInteger(itemId) && itemId > 0
      ? database
          .select({ id: items.id, type: items.type })
          .from(items)
          .where(eq(items.id, itemId))
          .get()
      : undefined;
  if (!item) throw new Error(`Missing fishing catalog item for ${source}.`);
  return item;
}

function requireCatchReward(
  database: Pick<GameDatabase, "select">,
  catalog: FishingCastCatalog,
  creatureId: CreatureId,
) {
  const reward = catalog.catches.get(creatureId);
  if (!reward)
    throw new Error(`Missing fishing reward mapping for ${creatureId}.`);
  const item = requireMappedItem(database, reward.itemId, creatureId);
  if (
    item.type !== "fish" ||
    !Number.isSafeInteger(reward.xp) ||
    reward.xp < 0
  ) {
    throw new Error(`Invalid fishing reward for ${creatureId}.`);
  }
  return reward;
}

function ownedQuantity(
  database: Pick<GameDatabase, "select">,
  userId: number,
  itemId: number,
) {
  const quantity = getInventoryQuantity(database, userId, itemId);
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new Error("Invalid fishing inventory quantity.");
  }
  return quantity;
}

function fishingRandom() {
  // Every integer on the 53-bit grid is equally likely, including zero.
  return Number(randomBytes(8).readBigUInt64BE() >> 11n) / 2 ** 53;
}

/**
 * Resolves one cast under an immediate transaction. The caller supplies the
 * authenticated character ID and trusted catalog, plus only the form's location,
 * revision and day. Clock and random overrides are for server-side fixtures.
 * Expected conflicts return without mutations. Failed writes throw and roll back.
 */
export function castFishingLine(
  database: GameDatabase,
  authenticatedUserId: number,
  request: FishingCastRequest,
  catalogSource:
    | FishingCastCatalog
    | ((database: Pick<GameDatabase, "select">) => FishingCastCatalog),
  {
    now = () => new Date(),
    random = fishingRandom,
  }: { now?: () => Date; random?: () => number } = {},
): CastResult {
  return database.transaction(
    (tx): CastResult => {
      const castTime = now();
      const day = getGameDate(castTime);
      const playerFilter = eq(users.id, authenticatedUserId);
      const player = tx
        .select({
          ...equipmentPlayerFields,
          ...aptitudeRankFields,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(playerFilter)
        .get();
      if (!player) return { status: "player-missing" };

      const state = getFishingCastState(tx, player.id);
      if (!state) return { status: "setup-missing" };
      if (request.day !== day) return { status: "refresh", reason: "day" };

      const expectedRevision = parseFormInteger(request.expectedRevision);
      const previous = state.latestReceipt;
      if (expectedRevision !== state.revision) {
        if (
          previous?.revision === state.revision &&
          expectedRevision === previous.revision - 1 &&
          previous.day === day &&
          previous.setup.habitatId === request.habitatId
        ) {
          return { status: "replay", receipt: previous };
        }
        return { status: "refresh", reason: "revision" };
      }
      const habitatId = state.habitatId ?? defaultFishingHabitat;
      if (request.habitatId !== habitatId)
        return { status: "refresh", reason: "location" };
      if (player.ruinsTile !== null) return { status: "in-expedition" };
      if (state.pendingHostileRevision !== null)
        return { status: "hostile-pending" };
      if (state.revision === Number.MAX_SAFE_INTEGER)
        return { status: "revision-exhausted" };

      const { rodId, hookId, baitId } = state;
      if (rodId === null || hookId === null) return { status: "setup-missing" };
      const catalog =
        typeof catalogSource === "function" ? catalogSource(tx) : catalogSource;
      const rod = catalog.rods.get(rodId);
      const hook = catalog.hooks.get(hookId);
      if (!rod || !hook) throw new Error("Missing fishing gear definition.");
      const rodItem = requireMappedItem(tx, rod.itemId, rodId);
      const hookItem = requireMappedItem(tx, hook.itemId, hookId);
      if (
        ownedQuantity(tx, player.id, rodItem.id) === 0 ||
        ownedQuantity(tx, player.id, hookItem.id) === 0
      ) {
        return { status: "gear-unowned" };
      }
      const baitItem =
        baitId === null
          ? null
          : requireMappedItem(tx, catalog.baitItems.get(baitId), baitId);
      if (baitItem && ownedQuantity(tx, player.id, baitItem.id) === 0) {
        return { status: "bait-exhausted" };
      }

      const abundance = tx
        .select({
          day: fishingAbundance.day,
          ordinaryCatches: fishingAbundance.ordinaryCatches,
        })
        .from(fishingAbundance)
        .where(
          and(
            eq(fishingAbundance.userId, player.id),
            eq(fishingAbundance.habitatId, habitatId),
          ),
        )
        .get();
      const ordinaryCatches =
        abundance?.day === day ? abundance.ordinaryCatches : 0;
      const { rareRewardBonus } = getAptitudeEffects(
        player,
        getEquippedAptitudeBonuses(player, tx),
      );
      const { bait, ...roll } = resolveFishingCast(
        catalog.ecology,
        {
          habitatId,
          rod: rod.effects,
          hook: hook.effects,
          baitId,
          ordinaryCatches,
          luckBonus: rareRewardBonus,
        },
        random,
      );

      // Resolve a required reward mapping before spending bait, but check stack
      // capacity after bait use. The bait may be the same item as the catch.
      const resolved =
        roll.kind === "ordinary"
          ? { ...roll, ...requireCatchReward(tx, catalog, roll.creatureId) }
          : roll;
      if (
        bait === "consume" &&
        (!baitItem || !consumeInventoryUnit(tx, player.id, baitItem.id))
      ) {
        throw new Error("Could not consume the selected fishing bait.");
      }

      const revision = state.revision + 1;
      const details: FishingCastDetails = {
        version: 1,
        revision,
        day,
        setup: { habitatId, rodId, hookId, baitId },
        bait,
      };
      let outcome: FishingCastReceipt["outcome"];
      if (resolved.kind === "peaceful") {
        const definition = catalog.peaceful?.get(resolved.creatureId);
        if (!definition)
          throw new Error("Missing peaceful encounter definition.");
        outcome = savePeacefulObservation(
          tx,
          player,
          details,
          resolved.creatureId,
          definition,
          castTime.toISOString(),
        );
      } else if (resolved.kind === "hostile") {
        outcome = {
          ...resolved,
          discovery: saveHostileObservation(
            tx,
            player.id,
            details,
            resolved.creatureId,
            catalog,
            castTime.toISOString(),
          ),
        };
      } else if (resolved.kind !== "ordinary") {
        outcome = resolved;
      } else {
        const { creatureId, itemId, xp } = resolved;
        if (ownedQuantity(tx, player.id, itemId) === Number.MAX_SAFE_INTEGER) {
          outcome = { kind: "released", creatureId };
        } else {
          if (!grantInventoryItem(tx, player.id, itemId)) {
            throw new Error("Could not grant the fishing catch.");
          }
          const oldLevel = getProgression(player.exp).level;
          const rarity = catalog.ecology.creatures.find(
            ({ id }) => id === creatureId,
          )!.rarity;
          const discovery = saveCatchDiscovery(
            tx,
            player.id,
            creatureId,
            details.setup,
            rarity,
            castTime.toISOString(),
          );
          const catchXpEarned = capReward(player.exp, xp);
          const discoveryBonusXp = discovery.firstSpecies
            ? capReward(player.exp + catchXpEarned, firstFishingCatchXp[rarity])
            : 0;
          const xpEarned = catchXpEarned + discoveryBonusXp;
          const exp = player.exp + xpEarned;
          if (
            xpEarned > 0 &&
            tx.update(users).set({ exp }).where(playerFilter).run().changes !==
              1
          ) {
            throw new Error("Could not save fishing experience.");
          }

          const count =
            ordinaryCatches < Number.MAX_SAFE_INTEGER
              ? ordinaryCatches + 1
              : ordinaryCatches;
          const saved = tx
            .insert(fishingAbundance)
            .values({
              userId: player.id,
              habitatId,
              day,
              ordinaryCatches: count,
            })
            .onConflictDoUpdate({
              target: [fishingAbundance.userId, fishingAbundance.habitatId],
              set: { day, ordinaryCatches: count },
            })
            .run();
          if (saved.changes !== 1)
            throw new Error("Could not save fishing abundance.");
          outcome = {
            kind: "caught",
            creatureId,
            itemId,
            quantity: 1,
            xpEarned,
            catchXpEarned,
            discoveryBonusXp,
            discovery,
            levelsGained: getProgression(exp).level - oldLevel,
          };
        }
      }

      const receipt: FishingCastReceipt = { ...details, outcome };
      const saved = tx
        .update(fishingState)
        .set({
          revision,
          latestReceipt: receipt,
          pendingHostileRevision: outcome.kind === "hostile" ? revision : null,
        })
        .where(
          and(
            eq(fishingState.userId, player.id),
            eq(fishingState.revision, state.revision),
          ),
        )
        .run();
      if (saved.changes !== 1)
        throw new Error("Could not save the fishing receipt.");
      return { status: "committed", receipt };
    },
    { behavior: "immediate" },
  );
}
