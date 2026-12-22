import cx from "classnames";
import { Fragment } from "react";
import { alphaFishImages } from "../../db/fishing-v2-catalog";
import type { ItemRarity } from "../../db/schema";
import {
  describeItemEffects,
  itemRarityLabels,
} from "../../presentation/items";
import { ItemEffect } from "./ItemEffect";
import { ItemRequirements, type ItemRequirement } from "./ItemRequirements";

/** Resolves catalog artwork, including paths saved before the fish icon refresh. */
export function getCatalogImage(image: string | null) {
  switch (image) {
    case "/images/murkfin.webp":
      return alphaFishImages.murkfin;
    case "/images/glassscale.webp":
      return alphaFishImages.glassscale;
    case "/images/astral-koi.webp":
      return alphaFishImages.astralKoi;
    default:
      return image !== null && /^\/images\/[\w-]+\.webp$/i.test(image)
        ? image
        : null;
  }
}

export function ItemRarityLabel({ rarity }: { rarity?: ItemRarity | null }) {
  if (!rarity || !Object.hasOwn(itemRarityLabels, rarity)) return null;
  const blockClass = "item-rarity";
  return (
    <span className={cx(blockClass, `${blockClass}--${rarity}`)}>
      {itemRarityLabels[rarity]}
    </span>
  );
}

export function ItemFigure({
  item,
  compact = false,
  effectId,
  requirements = [],
}: {
  item: {
    image: string | null;
    name: string;
    description?: string | null;
    rarity?: ItemRarity | null;
    type?: string;
    equipmentModifiers?: unknown;
    effect?: string | null;
    effectValue?: number | null;
    healingCapacity?: number;
  };
  compact?: boolean;
  effectId?: string;
  requirements?: readonly ItemRequirement[];
}) {
  const effects = describeItemEffects(item);
  const image = getCatalogImage(item.image);
  const iconBlockClass = "item-icon";
  return (
    <div className="item-group">
      {image && (
        <img
          src={image}
          alt=""
          width={48}
          height={48}
          className={cx(iconBlockClass, {
            [`${iconBlockClass}--compact`]: compact,
          })}
        />
      )}
      <div className="item-group__details">
        <strong>{item.name}</strong>
        <ItemRarityLabel rarity={item.rarity} />
        {!compact && item.description?.trim() && (
          <span className="item-description">{item.description}</span>
        )}
        {effects.length > 0 && (
          <div className="item-group__effects" id={effectId}>
            {effects.map((effect, index) => (
              <Fragment key={effect.text}>
                {index > 0 && <br />}
                <ItemEffect effect={effect} />
              </Fragment>
            ))}
          </div>
        )}
        <ItemRequirements requirements={requirements} />
      </div>
    </div>
  );
}
