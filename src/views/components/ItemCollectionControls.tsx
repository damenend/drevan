import type {
  ItemCategories,
  ItemCollectionPage,
  ItemCollectionLink,
} from "../../presentation/item-collections";
import { formatNumber } from "../../utils/format-number";
import { ItemCategoryNav } from "./ItemCategoryNav";

export function ItemCollectionControls({
  collection,
  label,
  categories,
  href,
  categoryAction,
  categoryView,
  eligibilityFilter = false,
}: {
  collection: ItemCollectionPage;
  label: string;
  categories: ItemCategories;
  href: ItemCollectionLink;
  categoryAction: string;
  categoryView?: "buy" | "sell" | "inventory";
  eligibilityFilter?: boolean;
}) {
  const filterNavClass = "link-nav link-nav--filters";
  const { query, total, start, end, pages } = collection;
  return (
    <>
      <ItemCategoryNav
        label={`${label} categories`}
        categories={categories}
        query={query}
        href={href}
        action={categoryAction}
        view={categoryView}
      />
      {eligibilityFilter && (
        <p className={filterNavClass}>
          <a href={href({ ...query, eligible: !query.eligible, page: 1 })}>
            {query.eligible
              ? "Show all equipment"
              : "Only show equipment I can use"}
          </a>
          {query.eligible && (
            <span>Showing usable equipment and other items.</span>
          )}
        </p>
      )}
      {total > 0 && (
        <p>
          Showing {formatNumber(start)}
          {start !== end && `–${formatNumber(end)}`} of {formatNumber(total)}{" "}
          {total === 1 ? "item" : "items"}
        </p>
      )}
      {pages > 1 && (
        <nav className={filterNavClass} aria-label={`${label} pages`}>
          {query.page > 2 && <a href={href({ ...query, page: 1 })}>First</a>}
          {query.page > 1 && (
            <a href={href({ ...query, page: query.page - 1 })}>Previous</a>
          )}
          <span aria-current="page">
            Page {formatNumber(query.page)} of {formatNumber(pages)}
          </span>
          {query.page < pages && (
            <a href={href({ ...query, page: query.page + 1 })}>Next</a>
          )}
          {query.page < pages - 1 && (
            <a href={href({ ...query, page: pages })}>Last</a>
          )}
        </nav>
      )}
    </>
  );
}

export function ItemCollectionEmpty({
  collection,
  href,
  emptyMessage,
}: {
  collection: ItemCollectionPage;
  href: ItemCollectionLink;
  emptyMessage: string;
}) {
  if (collection.unfilteredCount === 0) return <p>{emptyMessage}</p>;
  if (collection.total > 0) return null;
  return (
    <p>
      No items match these filters.{" "}
      <a href={href({ category: "all", eligible: false, page: 1 })}>
        Clear filters
      </a>
    </p>
  );
}
