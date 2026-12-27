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
  action,
  view,
}: {
  label: string;
  categories: ItemCategories;
  query: ItemCollectionQuery;
  href: ItemCollectionLink;
  action: string;
  view?: "buy" | "sell" | "inventory";
}) {
  const blockClass = "item-category-nav";
  const choices = Object.entries(categories);
  return (
    <nav aria-label={label} className={blockClass}>
      <div className={`link-nav link-nav--filters ${blockClass}__links`}>
        {choices.map(([key, text]) => (
          <a
            key={key}
            href={href({ ...query, category: key as ItemCategory, page: 1 })}
            aria-current={query.category === key ? "page" : undefined}
          >
            {text}
          </a>
        ))}
      </div>
      <form action={action} method="get" className={`${blockClass}__form`}>
        {view && <input type="hidden" name="view" value={view} />}
        {query.eligible && <input type="hidden" name="eligible" value="1" />}
        <label>
          Category
          <select name="category" defaultValue={query.category}>
            {choices.map(([key, text]) => (
              <option key={key} value={key}>
                {text}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button--secondary">
          Apply category
        </button>
      </form>
    </nav>
  );
}
