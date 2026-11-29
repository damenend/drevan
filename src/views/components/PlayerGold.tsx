import { formatNumber } from "../../utils/format-number";

export function PlayerGold({ gold }: { gold: number }) {
  return (
    <p>
      Your Gold:{" "}
      <span id="player-gold" className="currency">
        {formatNumber(gold)}
      </span>
    </p>
  );
}
