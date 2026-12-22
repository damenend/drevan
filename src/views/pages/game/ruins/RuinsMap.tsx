import cx from "classnames";
import type { getRuinsMap } from "../../../../presentation/ruins-map";

export function RuinsMap({
  map,
  revision,
  restoreFocus,
  hasClearBonus,
}: {
  map: ReturnType<typeof getRuinsMap>;
  revision: number;
  restoreFocus: boolean;
  hasClearBonus: boolean;
}) {
  const {
    position,
    size,
    current,
    tiles,
    visibleMarkers,
    visibleStairs,
    hasObstacles,
  } = map;
  return (
    <div className="ruins-navigation">
      <form
        className="ruins-map"
        data-ruins-map=""
        data-position={position}
        data-size={size}
        data-restore-focus={restoreFocus ? "" : undefined}
        action="/game/ruins/action"
        method="post"
        aria-label="Move to an adjacent square"
      >
        <input type="hidden" name="revision" value={revision} />
        <input type="hidden" name="action" value="move" />
        {/* oxlint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-tabindex -- This labeled text tile anchors keyboard focus for map movement. */}
        <span
          className={cx(current.className, "ruins-tile--player")}
          data-player-tile=""
          role="img"
          aria-label={`Your position ${current.coordinates}${current.marker ? `, ${current.marker}` : ""}`}
          tabIndex={0}
          style={{ gridArea: `${current.y + 1} / ${current.x + 1}` }}
          aria-describedby={
            hasClearBonus
              ? "ruins-map-keys ruins-tile-feedback ruins-clear-bonus"
              : "ruins-map-keys ruins-tile-feedback"
          }
        >
          P{current.symbol}
        </span>
        {/* oxlint-enable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-tabindex */}
        {tiles.map(
          ({ tile, className, direction, coordinates, marker, symbol }) =>
            direction ? (
              <button
                key={tile}
                className={className}
                type="submit"
                name="destination"
                value={tile}
                aria-label={`Move ${direction} to ${coordinates}${marker ? `, ${marker}` : ""}`}
              >
                {symbol || "·"}
              </button>
            ) : (
              <span key={tile} className={className} aria-hidden="true">
                {symbol}
              </span>
            ),
        )}
      </form>
      <p className="ruins-map-legend">
        P: Player · E: Entrance and exit
        {hasObstacles && <span> · #: Wall · ~: Flooded terrain</span>}
        {visibleStairs.map((floor) => (
          <span key={floor.id}>
            {" "}
            · {floor.depth}: Stairs to {floor.name}
          </span>
        ))}
      </p>
      <p id="ruins-map-keys" className="ruins-map-legend">
        Use Tab to choose a move. Press Enter or Space to move.
      </p>
      {visibleMarkers.length > 0 && (
        <details className="disclosure disclosure--compact ruins-map-legend">
          <summary>Map markers</summary>
          <ul>
            {visibleMarkers.map((marker) => (
              <li key={marker}>{marker}</li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
