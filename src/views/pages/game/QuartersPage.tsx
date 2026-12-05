import cx from "classnames";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import {
  describeItemEffect,
  inventoryCategories,
  type ItemCategory,
} from "../../../presentation/items";
import type { getPrimaryAttributes } from "../../../services/character-stats";
import type { applyEquipmentBonuses } from "../../../services/equipment";
import type { getPlayerInventory } from "../../../services/inventory";
import type {
  getProgression,
  getStatAllocations,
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
import { AttributeAllocationForm } from "./AttributeAllocationForm";

type CatalogItem = ReturnType<typeof getPlayerInventory>[number];
type InventoryItem = CatalogItem & {
  available: number;
  action: "Use" | "Equip" | null;
};
type ActionQuery = "" | `?category=${ItemCategory}`;

function InventoryAction({
  item,
  level,
  actionQuery,
}: {
  item: InventoryItem;
  level: number;
  actionQuery: ActionQuery;
}) {
  const { action } = item;
  if (action === "Equip" && item.level !== null && level < item.level) {
    return (
      <span className="text-muted">
        Level {formatNumber(item.level)} required
      </span>
    );
  }
  if (!action) return <span className="text-muted">—</span>;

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
        <InventoryAction item={item} level={level} actionQuery={actionQuery} />
      ),
    },
  };
}

function StatTotal({ total, base }: { total: number; base: number }) {
  const blockClass = "stat-change";
  const bonus = total - base;
  return (
    <>
      {formatNumber(total)}
      {bonus !== 0 && (
        <span className="character-stat-breakdown">
          ({formatNumber(base)}{" "}
          <span
            className={cx(
              blockClass,
              `${blockClass}--${bonus > 0 ? "positive" : "negative"}`,
            )}
          >
            {bonus > 0 ? "+" : "−"} {formatNumber(Math.abs(bonus))}
          </span>
          )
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
  attributes,
  baseAttackPower,
  progression,
  statAllocations,
  message,
}: {
  user: Pick<
    AuthenticatedPlayer,
    | "name"
    | "avatarModel"
    | "characterClass"
    | "hp"
    | "maxHp"
    | "gold"
    | "exp"
    | "defense"
  >;
  equipment: { slot: string; item?: CatalogItem }[];
  inventory: InventoryItem[];
  inventoryEmpty: boolean;
  category: ItemCategory;
  effectiveStats: ReturnType<typeof applyEquipmentBonuses>;
  attributes: ReturnType<typeof getPrimaryAttributes>;
  baseAttackPower: number;
  progression: ReturnType<typeof getProgression>;
  statAllocations: ReturnType<typeof getStatAllocations>;
  message?: string;
}) {
  const statsBlockClass = "character-stats";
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
            </div>
          </div>

          <div className="quarters-details">
            <HealthMeter id="quarters-hp" hp={user.hp} maxHp={user.maxHp} />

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
                      base={baseAttackPower}
                    />
                  </dd>
                </div>

                <div className="character-stat">
                  <dt>Speed</dt>
                  <dd>{formatNumber(attributes.speed)}</dd>
                </div>

                <div className="character-stat">
                  <dt>Defense</dt>
                  <dd>
                    <StatTotal
                      total={effectiveStats.defense}
                      base={user.defense}
                    />
                  </dd>
                </div>
              </dl>
              <p className="support-text support-text--spaced">
                Speed affects who attacks first and how often they attack.
                Defense reduces damage taken.
              </p>
            </section>

            <section aria-labelledby="primary-attributes-heading">
              <div className="cluster cluster--between cluster--baseline quarters-attributes-heading">
                <h3 className="section-heading" id="primary-attributes-heading">
                  Primary attributes
                </h3>
                <p className="support-text">
                  {formatNumber(progression.unspentPoints)} unspent Attribute{" "}
                  {progression.unspentPoints === 1 ? "Point" : "Points"}
                </p>
              </div>
              <dl className="character-stats character-stats--compact character-stats--attributes">
                <div className="character-stat">
                  <dt>Strength</dt>
                  <dd>{formatNumber(attributes.strength)}</dd>
                </div>
                <div className="character-stat">
                  <dt>Agility</dt>
                  <dd>{formatNumber(attributes.agility)}</dd>
                </div>
                <div className="character-stat">
                  <dt>Intellect</dt>
                  <dd>{formatNumber(attributes.intellect)}</dd>
                </div>
                <div className="character-stat">
                  <dt>Fortitude</dt>
                  <dd>{formatNumber(attributes.fortitude)}</dd>
                </div>
              </dl>
              <p className="support-text support-text--spaced">
                Strength, Agility, and Intellect each add 1 Attack Power per
                point. Speed affects initiative and attack frequency. Fortitude
                adds 3 max HP per point.
              </p>
              <AttributeAllocationForm
                points={progression.unspentPoints}
                options={statAllocations}
              />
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
              inventoryRow(item, progression.level, actionQuery),
            )}
          />
        )}
      </section>
    </section>
  );
}
