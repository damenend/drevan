import cx from "classnames";
import { alphaFishImages } from "../../db/fishing-v2-catalog";
import type { ItemRarity } from "../../db/schema";
import { describeItemEffect, itemRarityLabels } from "../../presentation/items";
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
    effect?: string | null;
    effectValue?: number | null;
    healingCapacity?: number;
  };
  compact?: boolean;
  effectId?: string;
  requirements?: readonly ItemRequirement[];
}) {
  const effect = describeItemEffect(
    item.effect ?? null,
    item.effectValue ?? null,
    item.healingCapacity,
  );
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
        {effect && (
          <div className="item-group__effects" id={effectId}>
            <ItemEffect effect={effect} />
          </div>
        )}
        <ItemRequirements requirements={requirements} />
      </div>
    </div>
  );
}
