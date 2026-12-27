import type { EquipmentComparison } from "../../../presentation/equipment-comparison";
import { GoldAmount } from "../../components/GoldAmount";
import {
  characterStatsBlockClass,
  characterStatClass,
  characterStatBreakdownClass,
} from "../../components/character-stats-classes";
import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import { AptitudePanel, type AptitudePanelProps } from "./Aptitudes";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import {
  itemCollectionSearch,
  type ItemCollection,
  type ItemCollectionQuery,
} from "../../../presentation/item-collections";
import { equipmentModifierDisplay } from "../../../presentation/equipment-modifiers";
import { inventoryCategories } from "../../../presentation/items";
import type { getNaturalStats } from "../../../services/character/stats";
import type { getEffectiveStats } from "../../../services/inventory/equipment";
import { getEquipmentRequirements } from "../../../services/inventory/equipment-rules";
import type { getPlayerInventory } from "../../../services/inventory/inventory";
import {
  isEmporiumBuybackItem,
  matchesItemCategory,
} from "../../../services/inventory/item-rules";
import {
  CLASS_SELECTION_LEVEL,
  type getProgression,
} from "../../../services/character/progression";
import { formatNumber } from "../../../utils/format-number";
import { formatPlayerName } from "../../../utils/format-player-name";
import { HealthMeter } from "../../components/HealthMeter";
import {
  ItemCollectionControls,
  ItemCollectionEmpty,
} from "../../components/ItemCollectionControls";
import { StatChange } from "../../components/StatChange";
import { ItemFigure } from "../../components/ItemFigure";
import { ItemList, ItemListEntry } from "../../components/ItemList";
import { EquipmentModifierHelp } from "../../components/EquipmentModifierHelp";
import { LocationImage } from "../../components/LocationImage";
import { PlayerAvatar } from "../../components/PlayerAvatar";

type CatalogItem = ReturnType<typeof getPlayerInventory>[number];
type InventoryItem = CatalogItem & {
  comparison?: EquipmentComparison;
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
  action: NonNullable<InventoryItem["action"]> | "Protect" | "Unprotect";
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

function InventoryProtection({
  item,
  actionQuery,
}: {
  item: CatalogItem;
  actionQuery: string;
}) {
  return (
    <>
      {item.protected && (
        <span>
          <span aria-hidden="true">🔒</span> Protected
        </span>
      )}
      {isEmporiumBuybackItem(item) && (
        <InventoryAction
          item={item}
          action={item.protected ? "Unprotect" : "Protect"}
          actionQuery={actionQuery}
        />
      )}
    </>
  );
}

function StatBreakdown({ base, bonus }: { base: number; bonus: number }) {
  return (
    <>
      {formatNumber(base)} <StatChange value={bonus} />
    </>
  );
}

function StatTotal({ total, base }: { total: number; base: number }) {
  const bonus = total - base;
  return (
    <>
      {formatNumber(total)}
      {bonus !== 0 && (
        <span className={characterStatBreakdownClass}>
          (<StatBreakdown base={base} bonus={bonus} />)
        </span>
      )}
    </>
  );
}

const quartersSections = {
  overview: "Overview",
  aptitudes: "Aptitudes",
  equipment: "Equipment",
  inventory: "Inventory",
} as const;

export type QuartersSection = keyof typeof quartersSections;

export function QuartersPage({
  user,
  section,
  aptitude,
  equipment,
  tackle,
  inventory,
  inventoryEmpty,
  protectionQuery,
  effectiveStats,
  passive,
  baseStats,
  progression,
  message,
  messageSection,
  messageVariant,
}: {
  section: QuartersSection;
  user: Pick<
    AuthenticatedPlayer,
    "name" | "avatarModel" | "characterClass" | "hp" | "maxHp" | "gold" | "exp"
  >;
  aptitude: AptitudePanelProps;
  equipment: { slot: string; item?: CatalogItem }[];
  tackle: { slot: string; name?: string }[];
  inventory: ItemCollection<InventoryItem>;
  inventoryEmpty: boolean;
  protectionQuery: ItemCollectionQuery;
  effectiveStats: ReturnType<typeof getEffectiveStats>;
  passive: AuthenticatedPlayer["passive"];
  baseStats: Pick<
    ReturnType<typeof getNaturalStats>,
    "attackPower" | "defense" | "maxHp" | "speed"
  >;
  progression: ReturnType<typeof getProgression>;
  message?: string;
  messageVariant?: NotificationVariant;
  messageSection?: "inventory" | "equipment";
}) {
  const maxHpBonus = user.maxHp - baseStats.maxHp;
  const hpBreakdownId =
    maxHpBonus !== 0 ? "quarters-max-hp-breakdown" : undefined;
  const actionQuery = itemCollectionSearch(inventory.query);
  const protectionActionQuery = itemCollectionSearch(protectionQuery, {
    view: section,
  });
  const inventoryHref = (query: typeof inventory.query) =>
    `/game${itemCollectionSearch(query, { view: "inventory" })}#inventory-heading`;
  const feedback = message && (
    <Notification
      id={messageSection ? "inventory-result" : undefined}
      variant={messageVariant}
      focus
    >
      {message}
    </Notification>
  );
  const balancesClass = "quarters-balances";
  const spacedSupportClass = "support-text support-text--spaced";
  return (
    <section className="quarters">
      <h1>The Quarters</h1>

      <div
        className={
          section === "overview"
            ? "quarters-summary"
            : "quarters-summary quarters-summary--compact"
        }
      >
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

        <div className="quarters-resources">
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
                className={`${characterStatBreakdownClass} quarters-hp-breakdown`}
              >
                {equipmentModifierDisplay.max_hp.label}:{" "}
                <StatBreakdown base={baseStats.maxHp} bonus={maxHpBonus} />
              </span>
            )}
          </div>
          <dl className={balancesClass}>
            <div>
              <dt>Gold</dt>
              <GoldAmount as="dd" amount={user.gold} />
            </div>
            <div>
              <dt>
                {progression.nextLevelXp === null
                  ? "Lifetime XP"
                  : "XP toward next level"}
              </dt>
              <dd>
                {progression.nextLevelXp === null
                  ? formatNumber(user.exp)
                  : `${formatNumber(progression.currentLevelXp)} / ${formatNumber(progression.nextLevelXp)}`}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <nav
        className="link-nav link-nav--activities"
        aria-label="Quarters sections"
      >
        {Object.entries(quartersSections).map(([view, label]) => (
          <a
            key={view}
            href={view === "overview" ? "/game" : `/game?view=${view}`}
            aria-current={section === view ? "page" : undefined}
          >
            {label}
          </a>
        ))}
      </nav>

      {!messageSection && feedback}

      {section === "overview" && (
        <section aria-labelledby="character-heading">
          <h2 id="character-heading">Character overview</h2>
          {progression.nextLevelXp !== null && (
            <p>Lifetime XP: {formatNumber(user.exp)}</p>
          )}
          {user.characterClass === "unaligned" && (
            <p>
              {progression.level < CLASS_SELECTION_LEVEL ? (
                `Class selection opens at level ${formatNumber(CLASS_SELECTION_LEVEL)}.`
              ) : (
                <a href="/game/conclave">Choose a class at The Conclave</a>
              )}
            </p>
          )}
          <ul className="quarters-shortcuts">
            <li>
              <a id="aptitudes" href="/game?view=aptitudes">
                Aptitudes
              </a>{" "}
              · <strong>{formatNumber(aptitude.available)}</strong>{" "}
              {aptitude.available === 1
                ? "Aptitude Point available"
                : "Aptitude Points available"}
            </li>
            <li>
              <a id="equipped" href="/game?view=equipment">
                Manage equipment
              </a>
            </li>
            <li>
              <a id="inventory-heading" href="/game?view=inventory">
                Open inventory
              </a>
            </li>
          </ul>
          <section aria-labelledby="combat-stats-heading">
            <h3 className="section-heading" id="combat-stats-heading">
              Combat stats
            </h3>
            {passive && (
              <p>
                <strong>{passive.name}.</strong> {passive.description}
              </p>
            )}
            <dl
              className={`${characterStatsBlockClass} ${characterStatsBlockClass}--compact ${characterStatsBlockClass}--three`}
            >
              <div className={characterStatClass}>
                <dt>{equipmentModifierDisplay.attack_power.label}</dt>
                <dd>
                  <StatTotal
                    total={effectiveStats.attackPower}
                    base={baseStats.attackPower}
                  />
                </dd>
              </div>

              <div className={characterStatClass}>
                <dt>{equipmentModifierDisplay.speed.label}</dt>
                <dd>
                  <StatTotal
                    total={effectiveStats.speed}
                    base={baseStats.speed}
                  />
                </dd>
              </div>

              <div className={characterStatClass}>
                <dt>{equipmentModifierDisplay.defense.label}</dt>
                <dd>
                  <StatTotal
                    total={effectiveStats.defense}
                    base={baseStats.defense}
                  />
                </dd>
              </div>
            </dl>
            <p className={spacedSupportClass}>
              Speed affects who attacks first and how often they attack. Defense
              reduces damage taken.
            </p>
          </section>
          <LocationImage
            src="/images/home.webp"
            width={1672}
            height={941}
            compact
            alt="A stone-and-timber cottage with lit windows and machinery outside."
            caption="A place of your own in Nexaris."
          />
        </section>
      )}

      {section === "aptitudes" && <AptitudePanel {...aptitude} />}

      {section === "equipment" && (
        <section id="equipped" tabIndex={-1} aria-labelledby="equipped-heading">
          <h2 id="equipped-heading">Equipment</h2>
          {messageSection === "equipment" && feedback}
          {equipment.some(({ item }) => item) && <EquipmentModifierHelp />}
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
                    <InventoryProtection
                      item={item}
                      actionQuery={protectionActionQuery}
                    />
                  </>
                ) : (
                  <p className={spacedSupportClass}>No {slot} equipped.</p>
                )}
              </section>
            ))}
          </div>
          <h3>Fishing tackle</h3>
          <dl className={balancesClass}>
            {tackle.map(({ slot, name }) => (
              <div key={slot}>
                <dt>{slot}</dt>
                <dd>{name ?? "Unequipped"}</dd>
              </div>
            ))}
          </dl>
          <p>
            <a href="/game/fishing#fishing-setup">
              Manage tackle at The Driftwater
            </a>
          </p>
        </section>
      )}

      {section === "inventory" && (
        <section
          className="item-collection"
          aria-labelledby="inventory-heading"
        >
          <h2 id="inventory-heading" tabIndex={-1}>
            Inventory
          </h2>
          {messageSection === "inventory" && feedback}
          <ItemCollectionControls
            collection={inventory}
            label="Inventory"
            categoryAction="/game#inventory-heading"
            categoryView="inventory"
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
          {inventoryEmpty && (
            <p>
              <a href="/game/store">Browse supplies at Curious Emporium</a>
            </p>
          )}
          {inventory.rows.some(({ type }) =>
            matchesItemCategory(type, "equipment"),
          ) && <EquipmentModifierHelp />}
          {inventory.total > 0 && (
            <ItemList headingId="inventory-heading">
              {inventory.rows.map((item) => (
                <ItemListEntry
                  key={item.id}
                  item={item}
                  requirements={item.requirements}
                  comparison={item.comparison}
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
                  <InventoryProtection
                    item={item}
                    actionQuery={protectionActionQuery}
                  />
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
      )}
    </section>
  );
}
