import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatNumber } from "../../../utils/format-number";
import { LocationImage } from "../../components/LocationImage";
import { PlayerGold } from "../../components/PlayerGold";

type Treatment = {
  player: Pick<AuthenticatedPlayer, "hp" | "maxHp" | "gold">;
  cost: number;
  revivalCost: number;
};

function SanctumTreatment({ player, cost, revivalCost }: Treatment) {
  if (player.hp === 0) {
    return (
      <>
        <p>
          The Sanctum can restore you to life, but your wounds will remain.
          Revival restores 1 HP.
        </p>
        <form action="/game/hospital/revive" method="POST">
          <button type="submit">
            Revive ({formatNumber(revivalCost)} gold)
          </button>
        </form>
      </>
    );
  }
  if (player.hp >= player.maxHp) {
    return <p>You’re at full health.</p>;
  }
  return (
    <>
      <p>The attendants charge 1 gold for each HP restored.</p>
      <p>Healing costs {formatNumber(cost)} gold.</p>
      {cost > player.gold ? (
        <p>You do not have enough gold to heal.</p>
      ) : (
        <form action="/game/hospital/heal" method="POST">
          <button type="submit">Heal</button>
        </form>
      )}
    </>
  );
}

export function SanctumPage({
  message,
  ...treatment
}: Treatment & { message?: string }) {
  return (
    <section>
      <h1>Sanctum</h1>
      <LocationImage
        src="/images/sanctum.webp"
        width={1672}
        height={941}
        alt="Blue-lit windows flank a domed stone entrance."
        caption="The entrance to Sanctum."
      />
      <p>Old healing apparatus hums in the quiet halls of Sanctum.</p>
      <PlayerGold gold={treatment.player.gold} />
      {message && (
        <p tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}
      <SanctumTreatment {...treatment} />
    </section>
  );
}
