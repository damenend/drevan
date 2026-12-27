import type { CharacterClass } from "../db/schema";
import { getEquipmentRequirements } from "../services/inventory/equipment-rules";
import { matchesItemCategory } from "../services/inventory/item-rules";
import { parseFormInteger } from "../utils/parse-form-integer";
import {
  getInventoryCategory,
  inventoryCategories,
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

/** Clamps after filtering and evaluates off-page requirements only for eligibility. */
export function getItemCollection<
  T extends Parameters<typeof getEquipmentRequirements>[0],
>(
  items: readonly T[],
  query: ItemCollectionQuery,
  level: number,
  characterClass: CharacterClass,
): ItemCollection<T> {
  const withRequirements = (item: T): T & { requirements: Requirements } => ({
    ...item,
    requirements: getEquipmentRequirements(item, level, characterClass),
  });
  const categoryMatches = items.filter(({ type }) =>
    matchesItemCategory(type, query.category),
  );
  const eligibleMatches = query.eligible
    ? categoryMatches
        .map(withRequirements)
        .filter(({ requirements }) => requirements.every(({ met }) => met))
    : undefined;
  const total = eligibleMatches?.length ?? categoryMatches.length;
  const pages = Math.max(1, Math.ceil(total / itemPageSize));
  const page = Math.min(query.page, pages);
  const offset = (page - 1) * itemPageSize;
  const end = Math.min(offset + itemPageSize, total);

  return {
    query: { ...query, page },
    rows:
      eligibleMatches?.slice(offset, end) ??
      categoryMatches.slice(offset, end).map(withRequirements),
    unfilteredCount: items.length,
    total,
    start: total ? offset + 1 : 0,
    end,
    pages,
  };
}

export type ItemCollectionLink = (query: ItemCollectionQuery) => string;
