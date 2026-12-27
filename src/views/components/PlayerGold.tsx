import { GoldAmount } from "./GoldAmount";

export function PlayerGold({ gold }: { gold: number }) {
  return (
    <p>
      Your Gold: <GoldAmount amount={gold} id="player-gold" />
    </p>
  );
}
