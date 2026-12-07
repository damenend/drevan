import type { CharacterClass } from "../db/schema";
import { getEquipmentRequirements } from "../services/equipment";
import { parseFormInteger } from "../utils/parse-form-integer";
import {
  getInventoryCategory,
  inventoryCategories,
  matchesItemCategory,
  type ItemCategory,
} from "./items";

export const itemPageSize = 15;
export type ItemCategories = Partial<Record<ItemCategory, string>>;
export type ItemCollectionQuery = {
  category: ItemCategory;
  eligible: boolean;
  page: number;
};

export function readItemCollectionQuery(
  query: Record<string, unknown>,
  categories: ItemCategories = inventoryCategories,
  allowEligibility = true,
): ItemCollectionQuery {
  return {
    category: getInventoryCategory(query.category, categories),
    eligible: allowEligibility && query.eligible === "1",
    page: Math.max(1, parseFormInteger(query.page) ?? 1),
  };
}

export function itemCollectionSearch(
  { category, eligible, page }: ItemCollectionQuery,
  context?: Record<string, string>,
) {
  const query = new URLSearchParams(context);
  if (category !== "all") query.set("category", category);
  if (eligible) query.set("eligible", "1");
  if (page > 1) query.set("page", String(page));
  return query.size ? `?${query}` : "";
}

type Requirements = ReturnType<typeof getEquipmentRequirements>;

export type ItemCollectionPage = {
  query: ItemCollectionQuery;
  unfilteredCount: number;
  total: number;
  start: number;
  end: number;
  pages: number;
};

export type ItemCollection<T> = ItemCollectionPage & {
  rows: (T & { requirements: Requirements })[];
};

/** Evaluates requirements once per matching row and clamps a page after filtering. */
export function getItemCollection<
  T extends Parameters<typeof getEquipmentRequirements>[0],
>(
  items: readonly T[],
  query: ItemCollectionQuery,
  level: number,
  characterClass: CharacterClass,
): ItemCollection<T> {
  const matches = items
    .filter(({ type }) => matchesItemCategory(type, query.category))
    .map((item): T & { requirements: Requirements } => ({
      ...item,
      requirements: getEquipmentRequirements(item, level, characterClass),
    }))
    .filter(
      ({ requirements }) =>
        !query.eligible || requirements.every(({ met }) => met),
    );
  const pages = Math.max(1, Math.ceil(matches.length / itemPageSize));
  const page = Math.min(query.page, pages);
  const offset = (page - 1) * itemPageSize;
  const end = Math.min(offset + itemPageSize, matches.length);

  return {
    query: { ...query, page },
    rows: matches.slice(offset, end),
    unfilteredCount: items.length,
    total: matches.length,
    start: matches.length ? offset + 1 : 0,
    end,
    pages,
  };
}

export type ItemCollectionLink = (query: ItemCollectionQuery) => string;
