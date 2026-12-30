import type { EquipmentModifier } from "../services/inventory/equipment-stats";
import type {
  AquaticCommitment,
  AquaticReward,
} from "../services/fishing/encounters";
import type {
  FishingSetup,
  StoredFishingCastReceipt,
} from "../services/fishing/receipt";
import type { RuinsFloorId } from "../services/ruins/floors";
import type { RuinsState } from "../services/ruins/state";
import type {
  RuinsExpeditionStats,
  RuinsExpeditionSummary,
} from "../services/ruins/summary";
import { sql } from "drizzle-orm";
import {
  sqliteTable,
  check,
  integer,
  index,
  primaryKey,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { APTITUDE_RANK_CAP } from "../services/character/aptitude-effects";
import { STARTING_HP } from "../services/character/stats";

const characterClasses = ["unaligned", "melee", "ranged", "caster"] as const;
export type CharacterClass = (typeof characterClasses)[number];

const equipmentClasses = ["melee", "ranged", "caster"] as const;
const itemRarities = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
] as const;
export type ItemRarity = (typeof itemRarities)[number];

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    avatarModel: text("avatar_model", { enum: ["male", "female"] })
      .notNull()
      .default("male"),
    characterClass: text("character_class", { enum: characterClasses })
      .notNull()
      .default("unaligned"),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    gold: integer("gold").notNull().default(125),
    // Legacy allocation record. Only rows with legacyUnspentPoints came from V1.
    legacyUnspentPoints: integer("legacy_unspent_points"),
    strength: integer("strength").notNull().default(5),
    agility: integer("agility").notNull().default(5),
    speed: integer("speed").notNull().default(5),
    intellect: integer("intellect").notNull().default(0),
    fortitude: integer("fortitude").notNull().default(5),
    hp: integer("hp").notNull().default(STARTING_HP),
    exp: integer("exp").notNull().default(0),
    luck: integer("aptitude_luck").notNull().default(0),
    dexterity: integer("aptitude_dexterity").notNull().default(0),
    endurance: integer("aptitude_endurance").notNull().default(0),
    aptitudeRevision: integer("aptitude_revision").notNull().default(0),
    strengthPoints: integer("strength_points").notNull().default(0),
    agilityPoints: integer("agility_points").notNull().default(0),
    intellectPoints: integer("intellect_points").notNull().default(0),
    fortitudePoints: integer("fortitude_points").notNull().default(0),
    speedPoints: integer("speed_points").notNull().default(0),
    equippedWeaponId: integer("equipped_weapon_id"),
    equippedArmorId: integer("equipped_armor_id"),
    equippedAccessoryId: integer("equipped_accessory_id"),
    defense: integer("defense").notNull().default(0),
    // Legacy alpha fields retained for F2.9 migration and rollback review.
    fishing_casts_used: integer("fishing_casts_used").notNull().default(0),
    fishing_cast_date: text("fishing_cast_date"),
    ruinsTile: integer("ruins_tile"),
    ruinsRevision: integer("ruins_revision").notNull().default(0),
    recallDate: text("recall_date"),
    ruinsGoldClaimDate: text("ruins_gold_claim_date"),
    ruinsState: text("ruins_state", { mode: "json" }).$type<RuinsState>(),
    ruinsStats: text("ruins_stats", {
      mode: "json",
    }).$type<RuinsExpeditionStats>(),
    ruinsSummary: text("ruins_summary", {
      mode: "json",
    }).$type<RuinsExpeditionSummary>(),
  },
  (table) => [
    check(
      "users_character_class_check",
      sql`${table.characterClass} in ('unaligned', 'melee', 'ranged', 'caster')`,
    ),
    check(
      "users_aptitude_luck_check",
      sql`typeof(${table.luck}) = 'integer' and ${table.luck} between 0 and ${sql.raw(String(APTITUDE_RANK_CAP))}`,
    ),
    check(
      "users_aptitude_dexterity_check",
      sql`typeof(${table.dexterity}) = 'integer' and ${table.dexterity} between 0 and ${sql.raw(String(APTITUDE_RANK_CAP))}`,
    ),
    check(
      "users_aptitude_endurance_check",
      sql`typeof(${table.endurance}) = 'integer' and ${table.endurance} between 0 and ${sql.raw(String(APTITUDE_RANK_CAP))}`,
    ),
    check(
      "users_aptitude_revision_check",
      sql`typeof(${table.aptitudeRevision}) = 'integer' and ${table.aptitudeRevision} between 0 and 9007199254740991`,
    ),
    uniqueIndex("users_name_lower_unique").on(sql`lower(${table.name})`),
  ],
);

export const ruinsFloorUnlocks = sqliteTable(
  "ruins_floor_unlocks",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    floorId: text("floor_id").notNull().$type<RuinsFloorId>(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.floorId] })],
);

export const ruinsBossVictories = sqliteTable(
  "ruins_boss_victories",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bossId: text("boss_id").notNull().$type<"containment-architect">(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.bossId] })],
);

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  description: text("description").notNull(),
  price: integer("price"),
  sellPrice: integer("sell_price"),
  type: text("type").notNull().default("consumable"),
  effect: text("effect"),
  effectValue: integer("effect_value"),
  equipmentModifiers: text("equipment_modifiers", { mode: "json" }).$type<
    EquipmentModifier[]
  >(),
  image: text("image"),
  level: integer("level"),
  requiredClass: text("required_class", { enum: equipmentClasses }),
  rarity: text("rarity", { enum: itemRarities }),
  fishingKey: text("fishing_key").unique(),
});

export const inventory = sqliteTable(
  "inventory",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    quantity: integer("quantity").notNull().default(1),
    protected: integer("protected", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => [
    uniqueIndex("inventory_user_item_unique").on(table.userId, table.itemId),
  ],
);

export const fishingState = sqliteTable(
  "fishing_state",
  {
    userId: integer("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    habitatId: text("habitat_id"),
    rodId: text("rod_id"),
    hookId: text("hook_id"),
    baitId: text("bait_id"),
    revision: integer("revision").notNull().default(0),
    latestReceipt: text("latest_receipt", {
      mode: "json",
    }).$type<StoredFishingCastReceipt>(),
    pendingHostileRevision: integer("pending_hostile_revision"),
  },
  (table) => [
    check(
      "fishing_state_revision_check",
      sql`typeof(${table.revision}) = 'integer' and ${table.revision} between 0 and 9007199254740991`,
    ),
    check(
      "fishing_state_receipt_check",
      sql`${table.latestReceipt} is null or (length(${table.latestReceipt}) <= 2048 and json_valid(${table.latestReceipt}))`,
    ),
    check(
      "fishing_state_pending_hostile_check",
      sql`${table.pendingHostileRevision} is null or (${table.pendingHostileRevision} = ${table.revision} and json_extract(${table.latestReceipt}, '$.outcome.kind') is 'hostile')`,
    ),
  ],
);

export const fishingAbundance = sqliteTable(
  "fishing_abundance",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    habitatId: text("habitat_id").notNull(),
    day: text("day").notNull(),
    ordinaryCatches: integer("ordinary_catches").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.habitatId] }),
    check(
      "fishing_abundance_count_check",
      sql`typeof(${table.ordinaryCatches}) = 'integer' and ${table.ordinaryCatches} between 0 and 9007199254740991`,
    ),
  ],
);

export const fishingObservations = sqliteTable(
  "fishing_observations",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull(),
    creatureId: text("creature_id").notNull(),
    habitatId: text("habitat_id").notNull(),
    status: text("status", {
      enum: ["pending", "released", "win", "loss", "draw", "sighted"],
    }).notNull(),
    createdAt: text("created_at"),
    resolvedAt: text("resolved_at"),
    setup: text("setup", { mode: "json" }).$type<FishingSetup>().notNull(),
    encounter: text("encounter", { mode: "json" }).$type<AquaticCommitment>(),
    reward: text("reward", { mode: "json" }).$type<AquaticReward>(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.revision] }),
    index("fishing_observation_species_status").on(
      table.userId,
      table.creatureId,
      table.status,
    ),
    uniqueIndex("fishing_observation_pending_user")
      .on(table.userId)
      .where(sql`${table.status} = 'pending'`),
    check(
      "fishing_observation_revision_check",
      sql`typeof(${table.revision}) = 'integer' and ${table.revision} between 1 and 9007199254740991`,
    ),
    check(
      "fishing_observation_status_check",
      sql`(${table.status} = 'pending' and ${table.encounter} is not null and ${table.resolvedAt} is null and ${table.reward} is null)
        or (${table.status} in ('released','win','loss','draw') and ${table.encounter} is not null and ${table.resolvedAt} is not null and ${table.reward} is not null)
        or (${table.status} = 'sighted' and ${table.encounter} is null and ${table.resolvedAt} is not null and ${table.reward} is not null)`,
    ),
  ],
);

/** Ordinary observations are compacted by the exact configuration that landed the catch. */
export const fishingCatchObservations = sqliteTable(
  "fishing_catch_observations",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    creatureId: text("creature_id").notNull(),
    habitatId: text("habitat_id").notNull(),
    rodId: text("rod_id").notNull(),
    hookId: text("hook_id").notNull(),
    // The empty string is the unbaited key. A primary key cannot contain SQL NULL.
    baitKey: text("bait_key").notNull(),
    catchCount: integer("catch_count").notNull(),
    firstCaughtAt: text("first_caught_at").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [
        table.userId,
        table.creatureId,
        table.habitatId,
        table.rodId,
        table.hookId,
        table.baitKey,
      ],
    }),
    check(
      "fishing_catch_observation_count_check",
      sql`typeof(${table.catchCount}) = 'integer' and ${table.catchCount} between 1 and 9007199254740991`,
    ),
  ],
);

export const commerceOrders = sqliteTable(
  "commerce_orders",
  {
    id: text("id").primaryKey().notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    operation: text("operation").notNull(),
    signIn: text("sign_in").notNull(),
    status: text("status", {
      enum: ["pending", "completed", "cancelled", "rejected"],
    }).notNull(),
    reviewedAt: integer("reviewed_at").notNull(),
    completedAt: integer("completed_at"),
    expiresAt: integer("expires_at").notNull(),
    snapshot: text("snapshot").notNull(),
    isolated: integer("isolated", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    index("commerce_history").on(
      t.userId,
      t.operation,
      t.status,
      t.completedAt,
      t.id,
    ),
    index("commerce_expiry").on(t.isolated, t.expiresAt),
    check(
      "commerce_identity",
      sql`length(${t.id}) = 32 AND length(${t.signIn}) = 64 AND length(${t.operation}) > 0`,
    ),
    check(
      "commerce_state",
      sql`${t.status} IN ('pending','completed','cancelled','rejected') AND (${t.status} = 'completed') = (${t.completedAt} IS NOT NULL) AND ${t.expiresAt} > ${t.reviewedAt} AND ${t.isolated} IN (0,1)`,
    ),
    check(
      "commerce_size",
      sql`length(cast(${t.snapshot} as blob)) BETWEEN 1 AND 65536`,
    ),
  ],
);

export const craftingGoals = sqliteTable("crafting_goals", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  recipeKey: text("recipe_key").notNull(),
});

export const craftingReviews = sqliteTable(
  "crafting_reviews",
  {
    id: text("id").primaryKey().notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    signIn: text("sign_in").notNull(),
    status: text("status", {
      enum: ["pending", "completed", "cancelled", "rejected"],
    }).notNull(),
    reviewedAt: integer("reviewed_at").notNull(),
    completedAt: integer("completed_at"),
    expiresAt: integer("expires_at").notNull(),
    snapshot: text("snapshot").notNull(),
  },
  (t) => [
    index("crafting_reviews_expiry").on(t.expiresAt),
    check(
      "crafting_reviews_identity",
      sql`length(${t.id}) = 32 AND length(${t.signIn}) = 64`,
    ),
    check(
      "crafting_reviews_state",
      sql`${t.status} IN ('pending','completed','cancelled','rejected') AND (${t.status} = 'completed') = (${t.completedAt} IS NOT NULL) AND ${t.expiresAt} > ${t.reviewedAt}`,
    ),
    check(
      "crafting_reviews_size",
      sql`length(cast(${t.snapshot} as blob)) BETWEEN 1 AND 65536`,
    ),
  ],
);
