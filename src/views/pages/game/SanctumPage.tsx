import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { GoldAmount } from "../../components/GoldAmount";
import { HealthMeter } from "../../components/HealthMeter";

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
  const needsTreatment = defeated || cost > 0;
  const canAfford = fee <= player.gold;
  const recoveryAction = defeated ? "revive" : "heal";
  const source = fromDriftwater ? "?from=driftwater" : "";
  return (
    <section className="compact-transaction">
      <h1>Sanctum</h1>
      <section
        className="panel panel--bordered sanctum-recovery"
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
          {needsTreatment && (
            <>
              <dt>{defeated ? "Revival cost" : "Healing cost"}</dt>
              <GoldAmount
                as="dd"
                amount={fee}
                id="sanctum-treatment-cost"
                showUnit
              />
            </>
          )}
          <dt>Available gold</dt>
          <GoldAmount as="dd" amount={player.gold} />
          {needsTreatment && canAfford && (
            <>
              <dt>Gold after {defeated ? "revival" : "healing"}</dt>
              <GoldAmount as="dd" amount={player.gold - fee} />
            </>
          )}
        </dl>
        {defeated ? (
          <p>You’re defeated. Revival restores 1 HP.</p>
        ) : !needsTreatment ? (
          <p>You’re at full health.</p>
        ) : canAfford ? (
          <p>The attendants charge 1 gold for each HP restored.</p>
        ) : (
          <p>You do not have enough gold to heal.</p>
        )}
        {needsTreatment && canAfford && (
          <form
            action={`/game/hospital/${recoveryAction}${source}`}
            method="POST"
          >
            <button type="submit" aria-describedby="sanctum-treatment-cost">
              {defeated ? "Revive" : "Heal"}
            </button>
          </form>
        )}
        {fromDriftwater && (
          <p>
            <a href="/game/fishing">Return to The Driftwater</a>
          </p>
        )}
      </section>
    </section>
  );
}
