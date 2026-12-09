import type { ItemRarity } from "../../db/schema";
import { describeItemEffect, itemRarityLabels } from "../../presentation/items";
import { ItemEffect } from "./ItemEffect";
import { ItemRequirements, type ItemRequirement } from "./ItemRequirements";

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
  return (
    <div className="item-group">
      {isCatalogImage(item.image) && (
        <img
          src={item.image}
          alt=""
          width={48}
          height={48}
          className={compact ? "item-icon item-icon--compact" : "item-icon"}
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
