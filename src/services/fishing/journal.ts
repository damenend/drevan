import { and, eq, sql } from "drizzle-orm";
import type { db } from "../../db";
import { fishingItems } from "../../db/fishing-catalog";
import { fishingCreatures, fishingHabitats } from "../../db/fishing-content";
import {
  fishingJournalNotes,
  fishingRumors,
} from "../../db/fishing-journal-content";
import {
  fishingCatchObservations,
  fishingObservations,
  type ItemRarity,
} from "../../db/schema";
import { getGameDate } from "../../utils/game-date";
import { fishingKnowledge } from "./discovery";

type Reader = Pick<typeof db, "select" | "selectDistinct">;
type Creature = (typeof fishingCreatures)[number];

export const journalClassifications = {
  ordinary: "Ordinary",
  hostile: "Hostile",
  peaceful: "Peaceful",
} as const satisfies Record<Creature["kind"], string>;

export type JournalFilters = {
  rarity?: ItemRarity;
  classification?: Creature["kind"];
  discovery?: "discovered" | "undiscovered";
};

const creatures = new Map(
  fishingCreatures.map((creature) => [creature.id, creature]),
);
const habitatNames = new Map(fishingHabitats.map(({ id, name }) => [id, name]));
const rarityOrder: readonly ItemRarity[] = [
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
];
const itemNames = new Map(fishingItems.map(({ key, name }) => [key, name]));

type JournalEntry =
  | { discovered: false; rarity: ItemRarity }
  | {
      discovered: true;
      rarity: ItemRarity;
      id: string;
      name: string;
      image: string;
      kind: Creature["kind"];
    };
type Progress = { discovered: number; total: number };

/** Only observed habitat entries carry a creature identity in the collection model. */
export function getFishingJournal(
  database: Reader,
  userId: number,
  filters: JournalFilters = {},
) {
  const catches = database
    .selectDistinct({
      creatureId: fishingCatchObservations.creatureId,
      habitatId: fishingCatchObservations.habitatId,
    })
    .from(fishingCatchObservations)
    .where(eq(fishingCatchObservations.userId, userId))
    .all();
  const encounters = database
    .select({
      creatureId: fishingObservations.creatureId,
      habitatId: fishingObservations.habitatId,
      won: sql<number>`max(${fishingObservations.status} = 'win')`,
    })
    .from(fishingObservations)
    .where(eq(fishingObservations.userId, userId))
    .groupBy(fishingObservations.creatureId, fishingObservations.habitatId)
    .all();

  const discovered = new Map<string, Set<string>>();
  for (const { creatureId, habitatId } of [...catches, ...encounters]) {
    if (!creatures.has(creatureId)) continue;
    const habitats = discovered.get(creatureId) ?? new Set<string>();
    habitats.add(habitatId);
    discovered.set(creatureId, habitats);
  }
  const defeated = new Set(
    encounters
      .filter(
        ({ creatureId, won }) =>
          won && creatures.get(creatureId)?.kind === "hostile",
      )
      .map(({ creatureId }) => creatureId),
  ).size;
  const classifications = { ordinary: 0, hostile: 0, peaceful: 0 };
  for (const creatureId of discovered.keys())
    classifications[creatures.get(creatureId)!.kind]++;
  const habitats = fishingHabitats.map(({ id, name, population }) => {
    const entries: JournalEntry[] = population.map(({ creatureId }) => {
      const { rarity, name, image, kind } = creatures.get(creatureId)!;
      return discovered.get(creatureId)?.has(id)
        ? { discovered: true, id: creatureId, rarity, name, image, kind }
        : { discovered: false, rarity };
    });
    entries.sort(
      (left, right) =>
        Number(right.discovered) - Number(left.discovered) ||
        rarityOrder.indexOf(left.rarity) - rarityOrder.indexOf(right.rarity),
    );
    const progress: Progress = {
      discovered: entries.filter((entry) => entry.discovered).length,
      total: population.length,
    };
    return {
      name,
      progress,
      entries: entries.filter(
        (entry) =>
          (!filters.rarity || entry.rarity === filters.rarity) &&
          (!filters.classification ||
            (entry.discovered && entry.kind === filters.classification)) &&
          (!filters.discovery ||
            entry.discovered === (filters.discovery === "discovered")),
      ),
    };
  });
  return {
    overall: { discovered: discovered.size, total: creatures.size },
    classifications,
    defeated,
    habitats,
    rumors: Object.entries(fishingRumors)
      .filter(([id]) => !discovered.has(id))
      .map(([, rumor]) => rumor),
  };
}

type ConfigurationCount = {
  habitatId: string;
  rodId: string;
  hookId: string;
  baitId: string | null;
  firstAt: string | null;
  count: number;
  victories: number;
};

function ordinaryConfigurations(
  database: Reader,
  userId: number,
  creatureId: string,
): ConfigurationCount[] {
  const table = fishingCatchObservations;
  return database
    .select()
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.creatureId, creatureId)))
    .all()
    .map(
      ({ habitatId, rodId, hookId, baitKey, firstCaughtAt, catchCount }) => ({
        habitatId,
        rodId,
        hookId,
        baitId: baitKey || null,
        firstAt: firstCaughtAt,
        count: catchCount,
        victories: 0,
      }),
    );
}

function encounterConfigurations(
  database: Reader,
  userId: number,
  creatureId: string,
) {
  const table = fishingObservations;
  const rodId = sql<string>`json_extract(${table.setup}, '$.rodId')`;
  const hookId = sql<string>`json_extract(${table.setup}, '$.hookId')`;
  const baitId = sql<string | null>`json_extract(${table.setup}, '$.baitId')`;
  return database
    .select({
      habitatId: table.habitatId,
      rodId,
      hookId,
      baitId,
      // An older undated handoff makes the first date unknown.
      firstAt: sql<
        string | null
      >`case when count(*) = count(${table.createdAt}) then min(${table.createdAt}) end`,
      count: sql<number>`count(*)`,
      victories: sql<number>`sum(${table.status} = 'win')`,
      defeats: sql<number>`sum(${table.status} = 'loss')`,
      draws: sql<number>`sum(${table.status} = 'draw')`,
      releases: sql<number>`sum(${table.status} = 'released')`,
    })
    .from(table)
    .where(and(eq(table.userId, userId), eq(table.creatureId, creatureId)))
    .groupBy(table.habitatId, rodId, hookId, baitId)
    .all();
}

export function getFishingJournalEntry(
  database: Reader,
  userId: number,
  creatureId: string,
) {
  const creature = creatures.get(creatureId);
  if (!creature) return null;
  const encounters =
    creature.kind === "ordinary"
      ? []
      : encounterConfigurations(database, userId, creatureId);
  const groups =
    creature.kind === "ordinary"
      ? ordinaryConfigurations(database, userId, creatureId)
      : encounters;
  if (!groups.length) return null;

  const observations = groups.reduce(
    (sum, group) => Math.min(sum + group.count, Number.MAX_SAFE_INTEGER),
    0,
  );
  const earliest = groups.reduce<string | null>(
    (first, { firstAt }) =>
      first === null || firstAt === null
        ? null
        : first < firstAt
          ? first
          : firstAt,
    groups[0].firstAt,
  );
  const firstDay = earliest ? getGameDate(new Date(earliest)) : null;
  const knowledge = fishingKnowledge(creature.rarity, observations);
  const notes = fishingJournalNotes[creature.id];
  const { id, name, image, kind, rarity, description } = creature;
  return {
    id,
    name,
    image,
    kind,
    rarity,
    description,
    observations,
    firstDay,
    ecology: knowledge.includes("ecology") ? notes.ecology : null,
    targeting: knowledge.includes("targeting") ? notes.targeting : null,
    knowledgePending:
      !knowledge.includes("targeting") || !knowledge.includes("ecology"),
    outcomes: encounters.reduce(
      (totals, { victories, defeats, draws, releases }) => ({
        victories: totals.victories + victories,
        defeats: totals.defeats + defeats,
        draws: totals.draws + draws,
        releases: totals.releases + releases,
      }),
      { victories: 0, defeats: 0, draws: 0, releases: 0 },
    ),
    habitats: [
      ...new Set(
        groups.map(
          ({ habitatId }) => habitatNames.get(habitatId) ?? "Unknown habitat",
        ),
      ),
    ],
    configurations: groups
      .map(({ habitatId, rodId, hookId, baitId, count, victories }) => ({
        keys: { habitat: habitatId, rod: rodId, hook: hookId, bait: baitId },
        habitat: habitatNames.get(habitatId) ?? "Unknown habitat",
        rod: itemNames.get(rodId) ?? "Unknown rod",
        hook: itemNames.get(hookId) ?? "Unknown hook",
        bait:
          baitId === null
            ? "Unbaited"
            : (itemNames.get(baitId) ?? "Unknown bait"),
        count,
        victories,
      }))
      .sort(
        (left, right) =>
          left.habitat.localeCompare(right.habitat) ||
          left.rod.localeCompare(right.rod) ||
          left.hook.localeCompare(right.hook) ||
          left.bait.localeCompare(right.bait),
      ),
  };
}
