import type { ItemRarity } from "../../db/schema";
import type { ReactNode } from "react";
import { ItemRarityLabel, itemIconBlockClass } from "./ItemFigure";
import cx from "classnames";
import { formatBattleModifiers } from "../../presentation/battle";
import type { BattleLogEntry } from "../../services/combat/battle";
import type { PlayerBattleReport } from "../../services/combat/player-battle";
import { formatNumber } from "../../utils/format-number";
import { formatPlayerName } from "../../utils/format-player-name";

const actorBlockClass = "battle-actor";
const playerActorClass = `${actorBlockClass} ${actorBlockClass}--player`;
const enemyActorClass = `${actorBlockClass} ${actorBlockClass}--enemy`;

type BattleLogProps = {
  report: PlayerBattleReport;
  playerName: string;
  enemyName: string;
  enemyPortrait?: string;
  enemyDescription?: string;
  loot?: { name: string; quantity: number; rarity?: ItemRarity }[];
  headingLevel?: 2 | 3;
  focusSummary?: boolean;
  children?: ReactNode;
};

function BattleSummary({
  entry,
  report,
  playerName,
  enemyName,
  loot,
  headingLevel = 3,
  focusSummary,
  children,
}: BattleLogProps & { entry: Extract<BattleLogEntry, { type: "outcome" }> }) {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="panel panel--bordered panel--small-radius battle-stats">
      <Heading
        className={cx({ "section-heading": headingLevel === 3 }) || undefined}
        tabIndex={focusSummary ? -1 : undefined}
        data-result-focus={focusSummary ? "" : undefined}
        aria-describedby={focusSummary ? "battle-summary-values" : undefined}
      >
        Battle summary
      </Heading>
      <div id="battle-summary-values">
        <p>
          <span className={playerActorClass}>
            {formatPlayerName(playerName)}
          </span>{" "}
          HP changed from {formatNumber(report.startingPlayerHp)} to{" "}
          {formatNumber(report.playerHp)}
        </p>
        <p>
          <span className={enemyActorClass}>{enemyName}</span> HP changed from{" "}
          {formatNumber(report.startingEnemyHp)} to{" "}
          {formatNumber(report.enemyHp)}
        </p>
        {entry.result === "win" && (
          <>
            <p>
              <span className={playerActorClass}>{entry.player}</span> wins.
            </p>
            <p>
              Reward: {formatNumber(entry.reward ?? 0)} gold,{" "}
              {formatNumber(report.xpEarned)} XP
            </p>
            {loot && loot.length > 0 && (
              <>
                <p id="battle-loot-label">Loot:</p>
                <ul className="battle-loot" aria-labelledby="battle-loot-label">
                  {loot.map(({ name, quantity, rarity }) => (
                    <li key={name}>
                      {name} ×{formatNumber(quantity)}
                      {rarity && (
                        <>
                          {" "}
                          (<ItemRarityLabel rarity={rarity} />)
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
        {entry.result === "loss" && (
          <p>
            <span className={playerActorClass}>{entry.player}</span> was
            defeated.
          </p>
        )}
        {entry.result === "draw" && (
          <p>
            The battle ended in a draw. You keep your remaining HP and earn no
            reward.
          </p>
        )}
        {children}
      </div>
    </div>
  );
}

function CombatLedger({
  actions,
}: {
  actions: Extract<BattleLogEntry, { type: "attack" | "ability" }>[];
}) {
  const blockClass = "battle-log";
  return (
    <details className="disclosure battle-details">
      <summary>
        Battle log · {formatNumber(actions.length)}{" "}
        {actions.length === 1 ? "action" : "actions"}
      </summary>
      {actions.length === 0 ? (
        <p>No combat actions were logged.</p>
      ) : (
        <>
          <p id="battle-damage-note" className="text-muted">
            Damage totals include modifiers.
          </p>
          <div className="table-responsive" data-scroll-label="Combat actions">
            <table
              className={`table table--ledger ${blockClass}`}
              aria-describedby="battle-damage-note"
            >
              <caption className="visually-hidden">Combat actions</caption>
              <thead>
                <tr>
                  <th scope="col" className={`${blockClass}__number`}>
                    <span aria-hidden="true">#</span>
                    <span className="visually-hidden">Action number</span>
                  </th>
                  <th scope="col">Attacker</th>
                  <th scope="col">Target</th>
                  <th scope="col" className={`${blockClass}__damage`}>
                    Damage
                  </th>
                  <th scope="col">Modifiers</th>
                </tr>
              </thead>
              <tbody>
                {actions.map((entry, index) => {
                  const actionNumber = index + 1;
                  if (entry.type === "ability") {
                    return (
                      <tr key={actionNumber}>
                        <th scope="row" className={`${blockClass}__number`}>
                          {formatNumber(actionNumber)}
                        </th>
                        <td colSpan={4}>
                          <span className={enemyActorClass}>{entry.enemy}</span>{" "}
                          {entry.ability === "frenzy"
                            ? `activates Frenzy. Attack Power rises to ${formatNumber(entry.attackPower)} for the rest of the battle.`
                            : `uses Regeneration and restores ${formatNumber(entry.restored)} HP (${formatNumber(entry.hp)} HP remaining).`}
                        </td>
                      </tr>
                    );
                  }
                  const modifiers = formatBattleModifiers(entry);
                  const sameName = entry.player === entry.target;
                  const playerAttack = entry.actor === "player";
                  return (
                    <tr key={actionNumber}>
                      <th scope="row" className={`${blockClass}__number`}>
                        {formatNumber(actionNumber)}
                      </th>
                      <td
                        className={cx(
                          actorBlockClass,
                          `${actorBlockClass}--${entry.actor}`,
                        )}
                      >
                        {entry.player}
                        {sameName &&
                          (playerAttack ? " (player)" : " (opponent)")}
                      </td>
                      <td className={`${blockClass}__target`}>
                        {entry.target}
                        {sameName &&
                          (playerAttack ? " (opponent)" : " (player)")}
                      </td>
                      <td className={`${blockClass}__damage`}>
                        {formatNumber(entry.damage)}
                      </td>
                      <td
                        className={cx({
                          [`${blockClass}__modifiers`]: Boolean(modifiers),
                          "text-muted": !modifiers,
                        })}
                      >
                        {modifiers || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </details>
  );
}

export function BattleLog(props: BattleLogProps) {
  const { battleLog } = props.report;
  const { enemyPortrait } = props;
  const encounter = battleLog.find((entry) => entry.type === "encounter");
  const outcome = battleLog.find((entry) => entry.type === "outcome");
  const introduction = encounter && (
    <>
      <span className={enemyActorClass}>{encounter.target}</span> encountered.
    </>
  );
  return (
    <>
      {introduction && (
        <p className="battle-encounter">
          {enemyPortrait ? (
            <>
              <img
                className={itemIconBlockClass}
                src={enemyPortrait}
                alt=""
                width={48}
                height={48}
              />
              <span>
                {introduction}
                {props.enemyDescription && " " + props.enemyDescription}
              </span>
            </>
          ) : (
            introduction
          )}
        </p>
      )}
      {outcome && <BattleSummary {...props} entry={outcome} />}
      <CombatLedger
        actions={battleLog.filter(
          (entry) => entry.type === "attack" || entry.type === "ability",
        )}
      />
    </>
  );
}
