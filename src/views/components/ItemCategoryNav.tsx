import type { ItemCategory } from "../../presentation/items";

export function ItemCategoryNav({
  label,
  path,
  headingId,
  categories,
  category,
}: {
  label: string;
  path: "/game" | "/game/store";
  headingId: string;
  categories: Partial<Record<ItemCategory, string>>;
  category: ItemCategory;
}) {
  return (
    <nav className="link-nav link-nav--filters" aria-label={label}>
      {Object.entries(categories).map(([key, text]) => (
        <a
          key={key}
          href={`${path}${key === "all" ? "" : `?category=${key}`}#${headingId}`}
          aria-current={category === key ? "page" : undefined}
        >
          {text}
        </a>
      ))}
    </nav>
  );
}
