import cx from "classnames";
import type { CharacterClass, ItemRarity } from "../../db/schema";
import { formatCharacterClass } from "../../presentation/characters";
import { itemRarityLabels } from "../../presentation/items";
import { formatNumber } from "../../utils/format-number";

/** Catalog images are served from the game's own static asset directory. */
export function isCatalogImage(image: string | null): image is string {
  return image !== null && /^\/images\/[\w-]+\.webp$/i.test(image);
}

export function ItemRarityLabel({ rarity }: { rarity?: ItemRarity | null }) {
  if (!rarity || !Object.hasOwn(itemRarityLabels, rarity)) return null;
  return (
    <span className={`item-rarity item-rarity--${rarity}`}>
      {itemRarityLabels[rarity]}
    </span>
  );
}

export function ItemFigure({
  item,
  showDescription = false,
  compact = false,
  itemQuantity,
}: {
  item: {
    image: string | null;
    name: string;
    description?: string | null;
    rarity?: ItemRarity | null;
    requiredClass?: CharacterClass | null;
  };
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
        {item.rarity && (
          <span className="item-description">
            <ItemRarityLabel rarity={item.rarity} />
          </span>
        )}
        {item.requiredClass && (
          <span className="item-description">
            Requires {formatCharacterClass(item.requiredClass)}
          </span>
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
