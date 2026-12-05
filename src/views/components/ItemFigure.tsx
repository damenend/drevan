import cx from "classnames";
import { formatNumber } from "../../utils/format-number";

/** Catalog images are served from the game's own static asset directory. */
export function isCatalogImage(image: string | null): image is string {
  return image !== null && /^\/images\/[\w-]+\.webp$/i.test(image);
}

export function ItemFigure({
  item,
  showDescription = false,
  compact = false,
  itemQuantity,
}: {
  item: { image: string | null; name: string; description?: string | null };
  showDescription?: boolean;
  compact?: boolean;
  itemQuantity?: number;
}) {
  const iconBlockClass = "item-icon";
  return (
    <figure className="item-group">
      {isCatalogImage(item.image) && (
        <img
          src={item.image}
          alt=""
          width={48}
          height={48}
          className={cx(iconBlockClass, {
            [`${iconBlockClass}--compact`]: compact,
          })}
        />
      )}
      <figcaption>
        {showDescription ? (
          <>
            <strong>{item.name}</strong>
            {item.description && (
              <span className="item-description">{item.description}</span>
            )}
          </>
        ) : (
          item.name
        )}
        {itemQuantity !== undefined && (
          <span className="item-group__quantity">
            Quantity: {formatNumber(itemQuantity)}
          </span>
        )}
      </figcaption>
    </figure>
  );
}
