import { AptitudePanel, type AptitudePanelProps } from "./Aptitudes";
import cx from "classnames";
import { FishingSetup } from "./FishingSetup";
import type { getFishingSetupOptions } from "../../../services/fishing-v2-setup";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import {
  itemCollectionSearch,
  type ItemCollection,
} from "../../../presentation/item-collections";
import { inventoryCategories } from "../../../presentation/items";
import type { getNaturalStats } from "../../../services/character-stats";
import {
  getEquipmentRequirements,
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
import {
  ItemCollectionControls,
  ItemCollectionEmpty,
} from "../../components/ItemCollectionControls";
import { ItemFigure } from "../../components/ItemFigure";
import { ItemList, ItemListEntry } from "../../components/ItemList";
import { LocationImage } from "../../components/LocationImage";
import { PlayerAvatar } from "../../components/PlayerAvatar";

type CatalogItem = ReturnType<typeof getPlayerInventory>[number];
type InventoryItem = CatalogItem & {
  healingCapacity: number | undefined;
  available: number;
  equippedSlot: string | null;
  action: "Use" | "Equip" | null;
};

function InventoryAction({
  item,
  action,
  actionQuery,
}: {
  item: CatalogItem;
  action: NonNullable<InventoryItem["action"]>;
  actionQuery: string;
}) {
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
  aptitude,
  fishingSetup,
  fishingMessage,
  equipment,
  inventory,
  inventoryEmpty,
  effectiveStats,
  baseStats,
  progression,
  message,
  messageSection,
}: {
  user: Pick<
    AuthenticatedPlayer,
    "name" | "avatarModel" | "characterClass" | "hp" | "maxHp" | "gold" | "exp"
  >;
  aptitude: AptitudePanelProps;
  fishingSetup: ReturnType<typeof getFishingSetupOptions>;
  fishingMessage?: string;
  equipment: { slot: string; item?: CatalogItem }[];
  inventory: ItemCollection<InventoryItem>;
  inventoryEmpty: boolean;
  effectiveStats: ReturnType<typeof getEffectiveStats>;
  baseStats: Pick<
    ReturnType<typeof getNaturalStats>,
    "attackPower" | "defense" | "maxHp"
  >;
  progression: ReturnType<typeof getProgression>;
  message?: string;
  messageSection?: "inventory" | "equipment";
}) {
  const statsBlockClass = "character-stats";
  const maxHpBonus = user.maxHp - baseStats.maxHp;
  const hpBreakdownId =
    maxHpBonus !== 0 ? "quarters-max-hp-breakdown" : undefined;
  const actionQuery = itemCollectionSearch(inventory.query);
  const inventoryHref = (query: typeof inventory.query) =>
    `/game${itemCollectionSearch(query)}#inventory-heading`;
  const feedback = message && (
    <p
      id={messageSection ? "inventory-result" : undefined}
      tabIndex={-1}
      data-result-focus=""
    >
      {message}
    </p>
  );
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
          <p>Check your HP, equip gear, and use supplies before heading out.</p>
        </div>
      </div>

      {!messageSection && feedback}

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

      <AptitudePanel {...aptitude} />

      <section id="equipped" tabIndex={-1} aria-labelledby="equipped-heading">
        <h2 id="equipped-heading">Equipment</h2>
        {messageSection === "equipment" && feedback}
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
                  <ItemFigure
                    item={item}
                    compact
                    requirements={getEquipmentRequirements(
                      item,
                      progression.level,
                      user.characterClass,
                    )}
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

      {fishingSetup && (
        <FishingSetup setup={fishingSetup} message={fishingMessage} />
      )}

      <section aria-labelledby="inventory-heading">
        <h2 id="inventory-heading" tabIndex={-1}>
          Inventory
        </h2>
        {messageSection === "inventory" && feedback}
        <ItemCollectionControls
          collection={inventory}
          label="Inventory"
          categories={inventoryCategories}
          href={inventoryHref}
          eligibilityFilter
        />
        <ItemCollectionEmpty
          collection={inventory}
          href={inventoryHref}
          emptyMessage={
            inventoryEmpty
              ? "Your inventory is empty."
              : "All your items are equipped."
          }
        />
        {inventory.total > 0 && (
          <ItemList headingId="inventory-heading">
            {inventory.rows.map((item) => (
              <ItemListEntry
                key={item.id}
                item={item}
                requirements={item.requirements}
              >
                {item.equippedSlot ? (
                  <span>
                    Owned: {formatNumber(item.quantity)} · Spare:{" "}
                    {formatNumber(item.available)} · One copy equipped
                  </span>
                ) : (
                  <span>Quantity: {formatNumber(item.available)}</span>
                )}
                {item.type === "material" &&
                  item.sellPrice !== null &&
                  item.sellPrice > 0 && (
                    <span className="text-muted">
                      Sells for {formatNumber(item.sellPrice)} gold each
                    </span>
                  )}
                {item.action && (
                  <InventoryAction
                    item={item}
                    action={item.action}
                    actionQuery={actionQuery}
                  />
                )}
              </ItemListEntry>
            ))}
          </ItemList>
        )}
      </section>
    </section>
  );
}
