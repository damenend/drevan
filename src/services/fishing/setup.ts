import { and, eq, gt, inArray } from "drizzle-orm";
import { db } from "../../db";
import {
  getFishingGearSlot,
  getFishingSetupSlot,
  starterHookKey,
  starterRodKey,
} from "../../db/fishing-catalog";
import {
  defaultFishingHabitat,
  fishingHabitats,
} from "../../db/fishing-content";
import { fishingState, inventory, users } from "../../db/schema";
import { parseFormInteger } from "../../utils/parse-form-integer";
import { getFishingCastState } from "./cast";
import { loadFishingInventoryCatalog } from "./catalog";
import {
  getInventoryQuantity,
  grantInventoryItem,
} from "../inventory/inventory";

type SetupSlot = "rod" | "hook" | "bait";
type FishingStock = ReturnType<typeof loadFishingInventoryCatalog>;
const setupFields = { rod: "rodId", hook: "hookId", bait: "baitId" } as const;

function ownedFishingItems(
  database: Pick<typeof db, "select">,
  userId: number,
  stock: FishingStock,
) {
  if (stock.size === 0) return new Map<number, number>();
  const stacks = database
    .select({ id: inventory.itemId, quantity: inventory.quantity })
    .from(inventory)
    .where(
      and(
        eq(inventory.userId, userId),
        inArray(
          inventory.itemId,
          [...stock.values()].map(({ item }) => item.id),
        ),
        gt(inventory.quantity, 0),
      ),
    )
    .all();
  return new Map(stacks.map(({ id, quantity }) => [id, quantity]));
}

function starterNeeds(stock: FishingStock, owned: ReadonlyMap<number, number>) {
  const hasSlot = (slot: "rod" | "hook") =>
    [...stock.values()].some(
      ({ item }) =>
        getFishingGearSlot(item.type) === slot && owned.has(item.id),
    );
  const missing = [
    ...(!hasSlot("rod") ? [stock.get(starterRodKey)!.item] : []),
    ...(!hasSlot("hook") ? [stock.get(starterHookKey)!.item] : []),
  ];
  return {
    missing,
    cost: missing.reduce((total, item) => total + item.price!, 0),
  };
}

export function getFishingSetupOptions(
  userId: number,
  gold: number,
  database = db,
) {
  const stock = loadFishingInventoryCatalog(database, { allowUnseeded: true });
  if (stock.size === 0) return null;
  const state = getFishingCastState(database, userId);
  const owned = ownedFishingItems(database, userId, stock);
  const { missing, cost } = starterNeeds(stock, owned);
  const choices = (slot: SetupSlot) => {
    const selected = state?.[setupFields[slot]];
    return [...stock.values()]
      .filter(
        ({ item, definition }) =>
          (owned.has(item.id) || definition.key === selected) &&
          getFishingSetupSlot(definition) === slot,
      )
      .map(({ item, definition }) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        key: definition.key,
        quantity: owned.get(item.id) ?? 0,
        selected: definition.key === selected,
      }));
  };
  return {
    revision: state?.revision ?? 0,
    locked: state?.pendingHostileRevision != null,
    rods: choices("rod"),
    hooks: choices("hook"),
    baits: choices("bait"),
    recoveryAvailable: missing.length > 0 && gold < cost,
  };
}

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type SetupChanges = Partial<Record<SetupSlot | "habitat", string | null>>;

/** Validates every submitted slot before saving any part of the setup. */
export function changeFishingSetup(
  userId: number,
  submittedRevision: unknown,
  requested: (tx: Transaction, stock: FishingStock) => SetupChanges | null,
  database = db,
) {
  const revision = parseFormInteger(submittedRevision);
  if (revision === null) return "invalid";
  return database.transaction(
    (tx) => {
      const player = tx
        .select({ ruinsTile: users.ruinsTile })
        .from(users)
        .where(eq(users.id, userId))
        .get();
      if (!player) return "invalid";
      if (player.ruinsTile !== null) return "in-expedition";
      const state = getFishingCastState(tx, userId);
      if ((state?.revision ?? 0) !== revision) return "stale";
      if (state?.pendingHostileRevision != null) return "hostile-pending";

      const stock = loadFishingInventoryCatalog(tx, { allowUnseeded: true });
      const selection = requested(tx, stock);
      if (!selection) return "invalid";
      const changes: Partial<typeof fishingState.$inferInsert> = {};
      if (selection.habitat !== undefined) {
        if (!fishingHabitats.some(({ id }) => id === selection.habitat))
          return "invalid";
        if (selection.habitat !== (state?.habitatId ?? defaultFishingHabitat)) {
          changes.habitatId = selection.habitat;
        }
      }
      for (const slot of Object.keys(setupFields) as SetupSlot[]) {
        const key = selection[slot];
        if (key === undefined) continue;
        if (key !== null) {
          const bound = stock.get(key);
          if (!bound || getFishingSetupSlot(bound.definition) !== slot)
            return "invalid";
          if (getInventoryQuantity(tx, userId, bound.item.id) < 1)
            return slot === "bait" ? "bait-exhausted" : "unowned";
        }
        changes[setupFields[slot]] = key;
      }
      if (
        Object.entries(changes).every(
          ([field, key]) =>
            (state?.[field as keyof typeof state] ?? null) === key,
        )
      )
        return "unchanged";
      if (revision === Number.MAX_SAFE_INTEGER) return "stale";
      changes.revision = revision + 1;
      const saved = state
        ? tx
            .update(fishingState)
            .set(changes)
            .where(eq(fishingState.userId, userId))
            .run()
        : tx
            .insert(fishingState)
            .values({ userId, ...changes })
            .run();
      if (saved.changes !== 1) throw new Error("Could not save fishing setup.");
      return "selected";
    },
    { behavior: "immediate" },
  );
}

function itemKey(stock: FishingStock, value: unknown) {
  const itemId = parseFormInteger(value);
  if (itemId === 0) return null;
  return [...stock.values()].find(({ item }) => item.id === itemId)?.definition
    .key;
}

export function setFishingTackle(
  userId: number,
  revision: unknown,
  form: Record<SetupSlot, unknown>,
) {
  return changeFishingSetup(userId, revision, (_tx, stock) => {
    const rod = itemKey(stock, form.rod);
    const hook = itemKey(stock, form.hook);
    const bait = itemKey(stock, form.bait);
    if (rod === undefined || hook === undefined || bait === undefined)
      return null;
    return { rod, hook, bait };
  });
}

/** Compatibility for the previous single-slot setup form. */
export function setFishingSelection(
  userId: number,
  slot: unknown,
  submittedItemId: unknown,
  submittedRevision: unknown,
  database = db,
) {
  if (slot !== "rod" && slot !== "hook" && slot !== "bait") return "invalid";
  // Explicit rod and hook removal is available through the integrated form.
  if (slot !== "bait" && parseFormInteger(submittedItemId) === 0)
    return "invalid";
  const result = changeFishingSetup(
    userId,
    submittedRevision,
    (_tx, stock) => {
      const key = itemKey(stock, submittedItemId);
      return key === undefined ? null : { [slot]: key };
    },
    database,
  );
  return result === "bait-exhausted" ? "unowned" : result;
}

/** Grants missing starter pieces only when the character cannot buy the missing set. */
export function recoverStarterFishingGear(userId: number, database = db) {
  return database.transaction(
    (tx) => {
      const player = tx
        .select({ gold: users.gold, ruinsTile: users.ruinsTile })
        .from(users)
        .where(eq(users.id, userId))
        .get();
      if (!player) return "invalid";
      if (player.ruinsTile !== null) return "in-expedition";
      if (getFishingCastState(tx, userId)?.pendingHostileRevision != null)
        return "hostile-pending";
      const stock = loadFishingInventoryCatalog(tx, { allowUnseeded: true });
      if (stock.size === 0) return "invalid";
      const owned = ownedFishingItems(tx, userId, stock);
      const { missing, cost } = starterNeeds(stock, owned);
      if (missing.length === 0) return "already-owned";
      if (player.gold >= cost) return "affordable";
      for (const item of missing) {
        if (!grantInventoryItem(tx, userId, item.id))
          throw new Error("Could not grant starter fishing gear.");
      }
      return "recovered";
    },
    { behavior: "immediate" },
  );
}
