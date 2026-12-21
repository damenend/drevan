import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatNumber } from "../../../utils/format-number";
import { HealthMeter } from "../../components/HealthMeter";
import { LocationImage } from "../../components/LocationImage";

type Treatment = {
  player: Pick<AuthenticatedPlayer, "hp" | "maxHp" | "gold">;
  cost: number;
  revivalCost: number;
  fromDriftwater: boolean;
};

export function SanctumPage({
  player,
  cost,
  revivalCost,
  fromDriftwater,
  message,
  variant,
}: Treatment & { variant?: NotificationVariant; message?: string }) {
  const defeated = player.hp === 0;
  const fee = defeated ? revivalCost : cost;
  const canRecover = fee <= player.gold;
  const recoveryAction = defeated ? "revive" : "heal";
  const source = fromDriftwater ? "?from=driftwater" : "";
  return (
    <section>
      <h1>Sanctum</h1>
      <section
        className="panel panel--bordered player-status"
        aria-labelledby="sanctum-recovery"
      >
        <h2 id="sanctum-recovery">Recovery</h2>
        {message && (
          <Notification variant={variant} focus>
            {message}
          </Notification>
        )}
        <HealthMeter id="sanctum-hp" hp={player.hp} maxHp={player.maxHp} />
        <dl className="data-list">
          <dt>Missing HP</dt>
          <dd>{formatNumber(cost)}</dd>
          <dt>Available gold</dt>
          <dd>{formatNumber(player.gold)}</dd>
          {(defeated || cost > 0) && (
            <>
              <dt>{defeated ? "Revival cost" : "Healing cost"}</dt>
              <dd>{formatNumber(fee)} gold</dd>
              {canRecover && (
                <>
                  <dt>Gold after {defeated ? "revival" : "healing"}</dt>
                  <dd>{formatNumber(player.gold - fee)}</dd>
                </>
              )}
            </>
          )}
        </dl>
        {defeated ? (
          <p>You’re defeated. Revival restores 1 HP.</p>
        ) : cost === 0 ? (
          <p>You’re at full health.</p>
        ) : canRecover ? (
          <p>The attendants charge 1 gold for each HP restored.</p>
        ) : (
          <p>You do not have enough gold to heal.</p>
        )}
        {(defeated || cost > 0) && canRecover && (
          <form
            action={`/game/hospital/${recoveryAction}${source}`}
            method="POST"
          >
            <button type="submit">
              {defeated ? `Revive (${formatNumber(fee)} gold)` : "Heal"}
            </button>
          </form>
        )}
        {fromDriftwater && (
          <p>
            <a href="/game/fishing">Return to The Driftwater</a>
          </p>
        )}
      </section>
      <LocationImage
        src="/images/sanctum.webp"
        width={1672}
        height={941}
        alt="Blue-lit windows flank a domed stone entrance."
        caption="The entrance to Sanctum."
        compact
      />
      <p>Old healing apparatus hums in the quiet halls of Sanctum.</p>
    </section>
  );
}
