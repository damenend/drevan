import { GoldAmount } from "../../../components/GoldAmount";
import cx from "classnames";
import type { AuthenticatedPlayer } from "../../../../middleware/auth";
import type { RuinsFloor } from "../../../../services/ruins-floors";
import { RuinsEntryFloor } from "./RuinsEntryFloor";
import { getRuinsEnemyPortrait } from "../../../../services/ruins-map";
import type {
  RuinsExpeditionSummary,
  RuinsSummaryItem,
} from "../../../../services/ruins-summary";
import { formatNumber } from "../../../../utils/format-number";
import { BattleLog } from "../../../components/BattleLog";
import { ItemFigure } from "../../../components/ItemFigure";
import { RuinsClearBonus } from "./RuinsClearBonus";

const blockClass = "ruins-summary";

const outcomeVariants = {
  exit: "accent",
  recall: "info",
  defeat: "danger",
  draw: "muted",
} satisfies Record<RuinsExpeditionSummary["outcome"], string>;

function SummaryItems({
  items,
  empty,
}: {
  items: RuinsSummaryItem[];
  empty: string;
}) {
  if (items.length === 0) return <p>{empty}</p>;
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers.
    <ul className={`${blockClass}__items`} role="list">
      {items.map((item) => (
        <li key={item.id}>
          <ItemFigure item={item} compact />
          <span className="text-muted">
            Quantity: {formatNumber(item.quantity)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function RuinsSummaryPage({
  player,
  summary,
  entryFloors,
  outcome,
}: {
  player: Pick<
    AuthenticatedPlayer,
    "name" | "hp" | "maxHp" | "ruinsRevision" | "ruinsTile"
  >;
  summary: RuinsExpeditionSummary;
  entryFloors: readonly RuinsFloor[];
  outcome: { heading: string; text: string };
}) {
  const calloutBlockClass = "callout";
  const defeated = player.hp <= 0;
  const battle = summary.terminalBattle;
  const floors = summary.version === 2 ? summary.floors : [];
  const deepest =
    summary.version === 2 &&
    floors.find(({ floorId }) => floorId === summary.deepestFloor);
  const terminal =
    summary.version === 2 &&
    floors.find(({ floorId }) => floorId === summary.terminalFloor);
  return (
    <article
      className={cx(blockClass, `${blockClass}--${summary.outcome}`)}
      aria-labelledby="ruins-summary-heading"
    >
      <header
        className={cx(
          calloutBlockClass,
          `${calloutBlockClass}--${outcomeVariants[summary.outcome]}`,
          `${blockClass}__outcome`,
        )}
        tabIndex={-1}
        data-result-focus=""
      >
        <h1 id="ruins-summary-heading">{outcome.heading}</h1>
        <p>{outcome.text}</p>
        <p>
          <strong>Remaining HP</strong> {formatNumber(summary.remainingHp)} /{" "}
          {formatNumber(summary.maximumHp)}
        </p>
        {defeated && (
          <p>
            <strong>
              You must recover at Sanctum before entering the Ruins again.
            </strong>
          </p>
        )}
      </header>
      <nav
        className={`cluster ${blockClass}__actions`}
        aria-label="Expedition next actions"
      >
        {player.ruinsTile !== null ? (
          <a href="/game/ruins">Resume expedition</a>
        ) : defeated ? (
          <>
            <form action="/game/hospital" method="get">
              <button type="submit">Visit Sanctum</button>
            </form>
            <a href="/game/nexaris">Return to Nexaris</a>
          </>
        ) : (
          <>
            <form action="/game/nexaris" method="get">
              <button type="submit">Return to Nexaris</button>
            </form>
            {player.hp < player.maxHp && (
              <a href="/game/hospital">Heal at Sanctum</a>
            )}
            <form action="/game/ruins/action" method="post">
              <input
                type="hidden"
                name="revision"
                value={player.ruinsRevision}
              />
              <RuinsEntryFloor floors={entryFloors} />
              <button
                className="button--secondary"
                type="submit"
                name="action"
                value="enter"
              >
                Begin another expedition
              </button>
            </form>
          </>
        )}
      </nav>
      <div className={`${blockClass}__totals`}>
        <div className={`${blockClass}__column`}>
          <section aria-labelledby="ruins-summary-rewards">
            <h2 id="ruins-summary-rewards">Rewards acquired</h2>
            {summary.clearBonus && (
              <RuinsClearBonus bonus={summary.clearBonus} />
            )}
            <p className={`${blockClass}__rewards`}>
              <GoldAmount as="strong" amount={summary.goldAcquired} showUnit />
              <span aria-hidden="true"> · </span>
              <strong>{formatNumber(summary.xpGained)} XP</strong>
            </p>
            {summary.levelsGained > 0 && (
              <p>Levels gained: {formatNumber(summary.levelsGained)}</p>
            )}
          </section>
          <section aria-labelledby="ruins-summary-items">
            <h2 id="ruins-summary-items">Items acquired</h2>
            <SummaryItems
              items={summary.itemsAcquired}
              empty="No items acquired."
            />
          </section>
        </div>
        <div className={`${blockClass}__column`}>
          <section aria-labelledby="ruins-summary-exploration">
            <h2 id="ruins-summary-exploration">Expedition statistics</h2>
            {deepest && (
              <>
                <p>Deepest floor reached: {deepest.name}</p>
                <h3>Floors visited</h3>
                <ol>
                  {floors.map((floor) => (
                    <li key={floor.floorId}>
                      {floor.name} · {formatNumber(floor.tilesExplored)} /{" "}
                      {formatNumber(floor.totalTiles)} squares explored
                      {floor.completed ? " · Cleared" : " · Incomplete"}
                    </li>
                  ))}
                </ol>
              </>
            )}
            <dl className="data-list">
              <dt>Enemies encountered</dt>
              <dd>{formatNumber(summary.enemiesEncountered)}</dd>
              <dt>Enemies defeated</dt>
              <dd>{formatNumber(summary.enemiesDefeated)}</dd>
              {summary.specialVictories?.length ? (
                <>
                  <dt>Special encounters defeated</dt>
                  <dd>{summary.specialVictories.join(", ")}</dd>
                </>
              ) : null}
              <dt>Tiles explored</dt>
              <dd>
                {formatNumber(summary.tilesExplored)} /{" "}
                {formatNumber(summary.totalTiles)}
              </dd>
              <dt>Discoveries made</dt>
              <dd>{formatNumber(summary.discoveriesMade)}</dd>
            </dl>
            <progress
              className={`${blockClass}__progress`}
              max={summary.totalTiles}
              value={summary.tilesExplored}
              aria-label="Tiles explored"
            >
              {summary.tilesExplored} of {summary.totalTiles}
            </progress>
          </section>
          <section aria-labelledby="ruins-summary-resources">
            <h2 id="ruins-summary-resources">Resource consumption</h2>
            <dl className="data-list">
              <dt>Total HP lost</dt>
              <dd>{formatNumber(summary.hpLost)}</dd>
            </dl>
            <h3>Consumables used</h3>
            <SummaryItems
              items={summary.consumablesUsed}
              empty="No consumables used."
            />
          </section>
        </div>
      </div>
      {battle && (
        <section aria-label="Final encounter">
          {terminal && <p>Final encounter on {terminal.name}.</p>}
          <BattleLog
            report={battle}
            playerName={player.name}
            enemyName={battle.enemyName}
            enemyPortrait={getRuinsEnemyPortrait(battle.enemyName)}
            loot={battle.loot}
            headingLevel={2}
          />
        </section>
      )}
    </article>
  );
}
