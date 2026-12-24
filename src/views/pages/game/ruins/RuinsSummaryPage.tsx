import cx from "classnames";
import type { AuthenticatedPlayer } from "../../../../middleware/auth";
import type { RuinsFloor } from "../../../../services/ruins-floors";
import { getRuinsEnemyPortrait } from "../../../../services/ruins-map";
import type {
  RuinsExpeditionSummary,
  RuinsFloorSummary,
  RuinsSummaryItem,
} from "../../../../services/ruins-summary";
import { formatNumber } from "../../../../utils/format-number";
import { BattleLog } from "../../../components/BattleLog";
import { GoldAmount } from "../../../components/GoldAmount";
import { ItemFigure } from "../../../components/ItemFigure";
import { RuinsClearBonus } from "./RuinsClearBonus";
import { RuinsEntryFloor } from "./RuinsEntryFloor";

const blockClass = "ruins-summary";

const outcomes = {
  exit: {
    heading: "Returned to Nexaris",
    text: "You left The Ruins through an exit.",
    variant: "accent",
  },
  recall: {
    heading: "Emergency extraction",
    text: "Your Recall Beacon brought you back to Nexaris.",
    variant: "info",
  },
  defeat: {
    heading: "Expedition ended in defeat",
    text: "You were defeated in the final encounter.",
    variant: "danger",
  },
  draw: {
    heading: "Expedition ended in stalemate",
    text: "Neither combatant prevailed. The fight ended your expedition.",
    variant: "muted",
  },
} satisfies Record<
  RuinsExpeditionSummary["outcome"],
  { heading: string; text: string; variant: string }
>;

const primaryDestinations = {
  resume: { href: "/game/ruins", label: "Resume expedition" },
  revive: { href: "/game/hospital", label: "Revive at Sanctum" },
  heal: { href: "/game/hospital", label: "Heal at Sanctum" },
} as const;

function SummaryItems({ items }: { items: RuinsSummaryItem[] }) {
  return (
    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers.
    <ul className={`${blockClass}__items`} role="list">
      {items.map((item) => (
        <li key={item.id}>
          <ItemFigure
            item={{ name: item.name, image: item.image, rarity: item.rarity }}
            compact
          />
          <span className="text-muted">
            Quantity: {formatNumber(item.quantity)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function FloorRecord({ floors }: { floors: RuinsFloorSummary[] }) {
  return (
    <details className="disclosure">
      <summary>Floors visited</summary>
      <ol>
        {floors.map((floor) => (
          <li key={floor.floorId}>
            {floor.name} · {formatNumber(floor.tilesExplored)} /{" "}
            {formatNumber(floor.totalTiles)} squares explored
            {floor.completed ? " · Cleared" : " · Incomplete"}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function RuinsSummaryPage({
  player,
  summary,
  nextAction,
  entryFloors,
}: {
  player: Pick<AuthenticatedPlayer, "name" | "hp" | "maxHp" | "ruinsRevision">;
  summary: RuinsExpeditionSummary;
  nextAction: "enter" | keyof typeof primaryDestinations;
  entryFloors: readonly RuinsFloor[];
}) {
  const outcome = outcomes[summary.outcome];
  const destination =
    nextAction === "enter" ? undefined : primaryDestinations[nextAction];
  const battle = summary.terminalBattle;
  const floors = summary.version === 2 ? summary.floors : [];
  const deepest =
    summary.version === 2 &&
    floors.find(({ floorId }) => floorId === summary.deepestFloor);
  const terminal =
    summary.version === 2 &&
    floors.find(({ floorId }) => floorId === summary.terminalFloor);
  const hasItems = summary.itemsAcquired.length > 0;
  const hasRewards =
    hasItems ||
    summary.goldAcquired > 0 ||
    summary.xpGained > 0 ||
    summary.levelsGained > 0 ||
    Boolean(summary.clearBonus);
  const showCurrentHp =
    player.hp !== summary.remainingHp || player.maxHp !== summary.maximumHp;
  return (
    <article className={blockClass} aria-labelledby="ruins-summary-heading">
      <header
        className={`callout callout--${outcome.variant}`}
        tabIndex={-1}
        data-result-focus=""
      >
        <h1 id="ruins-summary-heading">
          {summary.outcome === "exit" && summary.clearBonus
            ? "Expedition complete"
            : outcome.heading}
        </h1>
        <p>{outcome.text}</p>
        <div className="cluster cluster--baseline">
          <p>
            <strong>HP at expedition end</strong>{" "}
            {formatNumber(summary.remainingHp)} /{" "}
            {formatNumber(summary.maximumHp)}
          </p>
          {showCurrentHp && (
            <p>
              <strong>Current HP</strong> {formatNumber(player.hp)} /{" "}
              {formatNumber(player.maxHp)}
            </p>
          )}
        </div>
      </header>
      <nav
        className={`${blockClass}__actions`}
        aria-label="Expedition next actions"
      >
        {destination && (
          <a className="button" href={destination.href}>
            {destination.label}
          </a>
        )}
        {entryFloors.length > 0 && (
          <form
            className="compact-transaction cluster cluster--end"
            action="/game/ruins/action"
            method="post"
          >
            <input type="hidden" name="revision" value={player.ruinsRevision} />
            <RuinsEntryFloor floors={entryFloors} />
            <button
              className={
                nextAction === "heal" ? "button--secondary" : undefined
              }
              type="submit"
              name="action"
              value="enter"
            >
              Begin another expedition
            </button>
          </form>
        )}
        <a href="/game/nexaris">Return to Nexaris</a>
      </nav>
      <div
        className={cx(`${blockClass}__totals`, {
          [`${blockClass}__totals--with-items`]: hasItems,
        })}
      >
        {hasRewards ? (
          <section aria-labelledby="ruins-summary-rewards">
            <h2 id="ruins-summary-rewards">Rewards acquired</h2>
            {(summary.goldAcquired > 0 || summary.xpGained > 0) && (
              <p className={`cluster cluster--baseline ${blockClass}__rewards`}>
                {summary.goldAcquired > 0 && (
                  <GoldAmount
                    as="strong"
                    amount={summary.goldAcquired}
                    showUnit
                  />
                )}
                {summary.xpGained > 0 && (
                  <strong>{formatNumber(summary.xpGained)} XP</strong>
                )}
              </p>
            )}
            {summary.levelsGained > 0 && (
              <p>Levels gained: {formatNumber(summary.levelsGained)}</p>
            )}
            {summary.clearBonus && (
              <RuinsClearBonus bonus={summary.clearBonus} />
            )}
            {hasItems && <SummaryItems items={summary.itemsAcquired} />}
          </section>
        ) : (
          <p className="text-muted">No rewards earned.</p>
        )}
        <section
          className={`${blockClass}__statistics`}
          aria-labelledby="ruins-summary-exploration"
        >
          <h2 id="ruins-summary-exploration">Expedition statistics</h2>
          {deepest && (
            <p>
              {floors.length > 1 ? "Deepest floor reached: " : ""}
              {deepest.name}
              {floors.length === 1 &&
                (deepest.completed ? " · Cleared" : " · Incomplete")}
            </p>
          )}
          <dl className="data-list">
            <dt>Tiles explored</dt>
            <dd>
              {formatNumber(summary.tilesExplored)} /{" "}
              {formatNumber(summary.totalTiles)}
            </dd>
            {summary.enemiesEncountered > 0 && (
              <>
                <dt>Enemies encountered</dt>
                <dd>{formatNumber(summary.enemiesEncountered)}</dd>
                <dt>Enemies defeated</dt>
                <dd>{formatNumber(summary.enemiesDefeated)}</dd>
              </>
            )}
            {summary.specialVictories?.length ? (
              <>
                <dt>Special encounters defeated</dt>
                <dd>{summary.specialVictories.join(", ")}</dd>
              </>
            ) : null}
            {summary.discoveriesMade > 0 && (
              <>
                <dt>Discoveries made</dt>
                <dd>{formatNumber(summary.discoveriesMade)}</dd>
              </>
            )}
            {summary.hpLost > 0 && (
              <>
                <dt>Total HP lost</dt>
                <dd>{formatNumber(summary.hpLost)}</dd>
              </>
            )}
          </dl>
          <progress
            className={`${blockClass}__progress`}
            max={summary.totalTiles}
            value={summary.tilesExplored}
            aria-label="Tiles explored"
          >
            {formatNumber(summary.tilesExplored)} of{" "}
            {formatNumber(summary.totalTiles)}
          </progress>
          {summary.consumablesUsed.length > 0 && (
            <>
              <h3>Consumables used</h3>
              <SummaryItems items={summary.consumablesUsed} />
            </>
          )}
        </section>
      </div>
      {floors.length > 1 && <FloorRecord floors={floors} />}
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
