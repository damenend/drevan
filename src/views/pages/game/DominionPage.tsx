import { Notification } from "../../components/Notification";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import type { getEffectiveStats } from "../../../services/inventory/equipment";
import type { getProgression } from "../../../services/character/progression";
import type { TrainingBattle } from "../../../services/combat/training";
import { formatNumber } from "../../../utils/format-number";
import { BattleLog } from "../../components/BattleLog";
import { HealthMeter } from "../../components/HealthMeter";
import { LocationImage } from "../../components/LocationImage";
import { ResourceMeter } from "../../components/ResourceMeter";

function CombatReadiness({
  player,
  progression,
  effectiveStats,
}: {
  player: Pick<AuthenticatedPlayer, "hp" | "maxHp" | "exp">;
  progression: ReturnType<typeof getProgression>;
  effectiveStats: ReturnType<typeof getEffectiveStats>;
}) {
  const statusBlockClass = "player-status";
  return (
    <section
      className={`panel panel--bordered ${statusBlockClass}`}
      aria-labelledby="dominion-status-heading"
    >
      <div
        className={`cluster cluster--between cluster--baseline ${statusBlockClass}__heading`}
      >
        <h2 id="dominion-status-heading">Combat readiness</h2>
        <p>Level {formatNumber(progression.level)}</p>
      </div>
      <div className={`${statusBlockClass}__meters`}>
        <div className={`${statusBlockClass}__health`}>
          <HealthMeter
            id="dominion-status-hp"
            hp={player.hp}
            maxHp={player.maxHp}
          />
        </div>
        {progression.nextLevelXp === null ? (
          <ResourceMeter
            id="dominion-status-xp"
            label="XP progression"
            value={100}
            max={100}
            valueText={`Maximum level · ${formatNumber(player.exp)} lifetime XP`}
            ariaValueText={`Maximum level; ${formatNumber(player.exp)} lifetime XP`}
          />
        ) : (
          <ResourceMeter
            id="dominion-status-xp"
            label="XP toward next level"
            value={progression.currentLevelXp}
            max={progression.nextLevelXp}
            unit="XP"
          />
        )}
      </div>
      <dl className={`data-list data-list--cards ${statusBlockClass}__stats`}>
        <div>
          <dt>Attack Power</dt>
          <dd>{formatNumber(effectiveStats.attackPower)}</dd>
        </div>
        <div>
          <dt>Speed</dt>
          <dd>{formatNumber(effectiveStats.speed)}</dd>
        </div>
        <div>
          <dt>Defense</dt>
          <dd>{formatNumber(effectiveStats.defense)}</dd>
        </div>
      </dl>
    </section>
  );
}

export function DominionPage({
  player,
  level,
  maxTrainingLevel,
  progression,
  effectiveStats,
  battle,
}: {
  player: Pick<AuthenticatedPlayer, "name" | "hp" | "maxHp" | "exp">;
  level: number;
  maxTrainingLevel: number;
  progression: ReturnType<typeof getProgression>;
  effectiveStats: ReturnType<typeof getEffectiveStats>;
  battle?: TrainingBattle | null;
}) {
  const trainingBlockClass = "dominion-training";
  return (
    <section className="dominion">
      <h1>Dominion</h1>
      <CombatReadiness
        player={player}
        progression={progression}
        effectiveStats={effectiveStats}
      />
      <section
        className={trainingBlockClass}
        aria-labelledby="training-heading"
      >
        <h2 id="training-heading">Training</h2>
        {player.hp <= 0 ? (
          <Notification variant="warning" focus={battle === null}>
            You must revive before returning to combat.{" "}
            <a href="/game/hospital">Revive at Sanctum</a>.
          </Notification>
        ) : (
          <form
            className={`cluster cluster--end ${trainingBlockClass}__form`}
            action="/game/training"
            method="POST"
          >
            <div className="form-group">
              <label htmlFor="level">Training dummy level</label>
              <input
                className={`${trainingBlockClass}__level`}
                type="number"
                name="level"
                id="level"
                defaultValue={level}
                min={1}
                max={maxTrainingLevel}
                step={1}
                required
              />
            </div>
            <button type="submit">Fight training dummy</button>
          </form>
        )}
      </section>
      {battle && (
        <section
          className="dominion-result"
          aria-labelledby="battle-result-heading"
        >
          <h2 id="battle-result-heading" className="visually-hidden">
            Battle result
          </h2>
          <BattleLog
            report={battle}
            playerName={player.name}
            enemyName={`Level ${formatNumber(level)} Training Dummy`}
            focusSummary
          >
            {battle.gainedLevel !== null && (
              <p>You reached level {formatNumber(battle.gainedLevel)}.</p>
            )}
            {!!battle.aptitudePointsEarned && (
              <p>
                You earned {formatNumber(battle.aptitudePointsEarned)} Aptitude{" "}
                {battle.aptitudePointsEarned === 1 ? "Point" : "Points"}.{" "}
                <a href="/game?view=aptitudes#aptitudes">Review Aptitudes</a>.
              </p>
            )}
          </BattleLog>
        </section>
      )}
      <LocationImage
        src="/images/dominion.webp"
        width={1774}
        height={887}
        alt="Red banners hang above a stone arena lit by a blue crystal."
        caption="The training grounds at Dominion."
        compact
      />
      <p>
        Steel and sorcery share the floor at Dominion. Try your strength against
        a training dummy. A win pays in gold and XP.
      </p>
    </section>
  );
}
