import cx from "classnames";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import {
  describeItemEffect,
  inventoryCategories,
  type ItemCategory,
} from "../../../presentation/items";
import type { getNaturalStats } from "../../../services/character-stats";
import {
  getEquipmentRequirement,
  type getEffectiveStats,
} from "../../../services/equipment";
import type { getPlayerInventory } from "../../../services/inventory";
import {
  CLASS_SELECTION_LEVEL,
  type getProgression,
} from "../../../services/progression";
import { formatNumber } from "../../../utils/format-number";
import { formatPlayerName } from "../../../utils/format-player-name";
import { HealthMeter } from "../../components/HealthMeter";
import { ItemCategoryNav } from "../../components/ItemCategoryNav";
import { ItemEffect } from "../../components/ItemEffect";
import { ItemFigure } from "../../components/ItemFigure";
import { ItemTable } from "../../components/ItemTable";
import { LocationImage } from "../../components/LocationImage";
import { PlayerAvatar } from "../../components/PlayerAvatar";

type CatalogItem = ReturnType<typeof getPlayerInventory>[number];
type InventoryItem = CatalogItem & {
  available: number;
  action: "Use" | "Equip" | null;
};
type ActionQuery = "" | `?category=${ItemCategory}`;

function InventoryAction({
  item,
  level,
  characterClass,
  actionQuery,
}: {
  item: InventoryItem;
  level: number;
  characterClass: AuthenticatedPlayer["characterClass"];
  actionQuery: ActionQuery;
}) {
  const { action } = item;
  const requirement =
    action === "Equip"
      ? getEquipmentRequirement(item, level, characterClass)
      : null;
  if (requirement === "level" && item.level !== null) {
    return (
      <span className="text-muted">
        Level {formatNumber(item.level)} required
      </span>
    );
  }
  if (!action || requirement === "class")
    return <span className="text-muted">—</span>;

  return (
    <form
      action={`/game/inventory/${action.toLowerCase()}${actionQuery}`}
      method="POST"
    >
      <input type="hidden" name="itemId" value={item.id} />
      <button type="submit" aria-label={`${action} ${item.name}`}>
        {action}
      </button>
    </form>
  );
}

function inventoryRow(
  item: InventoryItem,
  level: number,
  characterClass: AuthenticatedPlayer["characterClass"],
  actionQuery: ActionQuery,
) {
  const effect = describeItemEffect(item.effect, item.effectValue);
  return {
    id: item.id,
    item: (
      <>
        <ItemFigure item={item} showDescription />
        {item.type === "material" &&
          item.sellPrice !== null &&
          item.sellPrice > 0 && (
            <span className="item-description">
              Sells for {formatNumber(item.sellPrice)} gold each
            </span>
          )}
      </>
    ),
    values: {
      Quantity: (
        <span className="quarters-quantity">
          {formatNumber(item.available)}
        </span>
      ),
      Level: item.level === null ? "—" : formatNumber(item.level),
      Effect: effect ? (
        <ItemEffect effect={effect} />
      ) : (
        <span className="text-muted">—</span>
      ),
      Action: (
        <InventoryAction
          item={item}
          level={level}
          characterClass={characterClass}
          actionQuery={actionQuery}
        />
      ),
    },
  };
}

function StatBreakdown({ base, bonus }: { base: number; bonus: number }) {
  return (
    <>
      {formatNumber(base)}{" "}
      <span
        className={`stat-change stat-change--${bonus > 0 ? "positive" : "negative"}`}
      >
        {bonus > 0 ? "+" : "−"} {formatNumber(Math.abs(bonus))}
      </span>
    </>
  );
}

function StatTotal({ total, base }: { total: number; base: number }) {
  const bonus = total - base;
  return (
    <>
      {formatNumber(total)}
      {bonus !== 0 && (
        <span className="character-stat-breakdown">
          (<StatBreakdown base={base} bonus={bonus} />)
        </span>
      )}
    </>
  );
}

export function QuartersPage({
  user,
  equipment,
  inventory,
  inventoryEmpty,
  category,
  effectiveStats,
  baseStats,
  progression,
  message,
}: {
  user: Pick<
    AuthenticatedPlayer,
    "name" | "avatarModel" | "characterClass" | "hp" | "maxHp" | "gold" | "exp"
  >;
  equipment: { slot: string; item?: CatalogItem }[];
  inventory: InventoryItem[];
  inventoryEmpty: boolean;
  category: ItemCategory;
  effectiveStats: ReturnType<typeof getEffectiveStats>;
  baseStats: Pick<
    ReturnType<typeof getNaturalStats>,
    "attackPower" | "defense" | "maxHp"
  >;
  progression: ReturnType<typeof getProgression>;
  message?: string;
}) {
  const statsBlockClass = "character-stats";
  const maxHpBonus = user.maxHp - baseStats.maxHp;
  const hpBreakdownId =
    maxHpBonus !== 0 ? "quarters-max-hp-breakdown" : undefined;
  const actionQuery: ActionQuery =
    category === "all" ? "" : `?category=${category}`;
  return (
    <section className="quarters">
      <h1>The Quarters</h1>

      <div className="quarters-intro">
        <LocationImage
          src="/images/home.webp"
          width={1672}
          height={941}
          flush
          compact
          alt="A stone-and-timber cottage with lit windows and machinery outside."
          caption="A place of your own in Nexaris."
        />
        <div>
          <p className="quarters-welcome">
            Welcome back, {formatPlayerName(user.name)}.
          </p>
          <p>
            There’s room here to stow your gear and prepare for the next outing.
          </p>
        </div>
      </div>

      {message && (
        <p tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}

      <section aria-labelledby="character-heading">
        <h2 id="character-heading" tabIndex={-1}>
          Character overview
        </h2>
        <div className="quarters-overview">
          <div className="quarters-identity">
            <PlayerAvatar player={user} inline />
            <div>
              <p className="quarters-name">{formatPlayerName(user.name)}</p>
              <p className="text-muted">
                Level {formatNumber(progression.level)} ·{" "}
                {formatCharacterClass(user.characterClass)}
              </p>
              {user.characterClass === "unaligned" && (
                <p className="support-text">
                  {progression.level < CLASS_SELECTION_LEVEL ? (
                    <>
                      Class selection opens at level{" "}
                      {formatNumber(CLASS_SELECTION_LEVEL)}.
                    </>
                  ) : (
                    <a href="/game/conclave">Choose a class at The Conclave</a>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="quarters-details">
            <div>
              <HealthMeter
                id="quarters-hp"
                hp={user.hp}
                maxHp={user.maxHp}
                descriptionId={hpBreakdownId}
              />
              {hpBreakdownId && (
                <span
                  id={hpBreakdownId}
                  className="character-stat-breakdown quarters-hp-breakdown"
                >
                  Max HP:{" "}
                  <StatBreakdown base={baseStats.maxHp} bonus={maxHpBonus} />
                </span>
              )}
            </div>

            <dl
              className={cx(statsBlockClass, `${statsBlockClass}--compact`, {
                [`${statsBlockClass}--three`]: progression.nextLevelXp !== null,
              })}
            >
              <div className="character-stat">
                <dt>Gold</dt>
                <dd className="currency">{formatNumber(user.gold)}</dd>
              </div>
              <div className="character-stat">
                <dt>Lifetime XP</dt>
                <dd>{formatNumber(user.exp)}</dd>
              </div>
              {progression.nextLevelXp !== null && (
                <div className="character-stat">
                  <dt>XP toward next level</dt>
                  <dd>
                    {formatNumber(progression.currentLevelXp)} /{" "}
                    {formatNumber(progression.nextLevelXp)}
                  </dd>
                </div>
              )}
            </dl>

            <section aria-labelledby="combat-stats-heading">
              <h3 className="section-heading" id="combat-stats-heading">
                Combat stats
              </h3>
              <dl className="character-stats character-stats--compact character-stats--three">
                <div className="character-stat">
                  <dt>Attack Power</dt>
                  <dd>
                    <StatTotal
                      total={effectiveStats.attackPower}
                      base={baseStats.attackPower}
                    />
                  </dd>
                </div>

                <div className="character-stat">
                  <dt>Speed</dt>
                  <dd>{formatNumber(effectiveStats.speed)}</dd>
                </div>

                <div className="character-stat">
                  <dt>Defense</dt>
                  <dd>
                    <StatTotal
                      total={effectiveStats.defense}
                      base={baseStats.defense}
                    />
                  </dd>
                </div>
              </dl>
              <p className="support-text support-text--spaced">
                Speed affects who attacks first and how often they attack.
                Defense reduces damage taken.
              </p>
            </section>
          </div>
        </div>
      </section>

      <section id="equipped" tabIndex={-1} aria-labelledby="equipped-heading">
        <h2 id="equipped-heading">Equipment</h2>
        <div className="quarters-equipment">
          {equipment.map(({ slot, item }) => (
            <section
              key={slot}
              className="panel panel--outlined equipment-slot"
              aria-labelledby={`slot-${slot}`}
            >
              <h3 className="section-heading" id={`slot-${slot}`}>
                {formatPlayerName(slot)}
              </h3>
              {item ? (
                <>
                  <ItemFigure item={item} />
                  <ItemEffect
                    effect={describeItemEffect(item.effect, item.effectValue)}
                  />
                  <form
                    action={`/game/inventory/unequip${actionQuery}`}
                    method="POST"
                  >
                    <input type="hidden" name="itemId" value={item.id} />
                    <button
                      type="submit"
                      className="button--secondary"
                      aria-label={`Unequip ${item.name}`}
                    >
                      Unequip
                    </button>
                  </form>
                </>
              ) : (
                <p className="support-text support-text--spaced">
                  No {slot} equipped.
                </p>
              )}
            </section>
          ))}
        </div>
      </section>

      <section aria-labelledby="inventory-heading">
        <h2 id="inventory-heading" tabIndex={-1}>
          Inventory
        </h2>
        <ItemCategoryNav
          label="Inventory categories"
          path="/game"
          headingId="inventory-heading"
          categories={inventoryCategories}
          category={category}
        />
        {inventoryEmpty ? (
          <p>Your inventory is empty.</p>
        ) : inventory.length === 0 ? (
          <p>No items in this category.</p>
        ) : (
          <ItemTable
            scrollLabel="Inventory items"
            headingId="inventory-heading"
            tableClass="quarters-inventory"
            columns={["Item", "Quantity", "Level", "Effect", "Action"]}
            rows={inventory.map((item) =>
              inventoryRow(
                item,
                progression.level,
                user.characterClass,
                actionQuery,
              ),
            )}
          />
        )}
      </section>
    </section>
  );
}
