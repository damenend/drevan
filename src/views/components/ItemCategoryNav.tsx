import type {
  ItemCategories,
  ItemCollectionLink,
  ItemCollectionQuery,
} from "../../presentation/item-collections";
import type { ItemCategory } from "../../presentation/items";

export function ItemCategoryNav({
  label,
  categories,
  query,
  href,
}: {
  label: string;
  categories: ItemCategories;
  query: ItemCollectionQuery;
  href: ItemCollectionLink;
}) {
  return (
    <nav className="link-nav link-nav--filters" aria-label={label}>
      {Object.entries(categories).map(([key, text]) => (
        <a
          key={key}
          href={href({ ...query, category: key as ItemCategory, page: 1 })}
          aria-current={query.category === key ? "page" : undefined}
        >
          {text}
        </a>
      ))}
    </nav>
  );
}
