import cx from "classnames";
import {
  ruinsMapIcons,
  ruinsMapSymbols,
  ruinsTileBlockClass,
  type getRuinsMap,
} from "../../../../presentation/ruins-map";

const mapLegendClass = "ruins-map-legend";

function MapIcon({ src, player = false }: { src: string; player?: boolean }) {
  const blockClass = "ruins-map-icon";
  return (
    <img
      className={cx(blockClass, { [`${blockClass}--player`]: player })}
      src={src}
      alt=""
      width={32}
      height={32}
    />
  );
}

function TileMarker({ icon, symbol }: { icon?: string; symbol?: string }) {
  return (
    <>
      {icon && <MapIcon src={icon} />}
      {symbol && (
        <span
          className="ruins-tile__symbol"
          data-symbol={symbol}
          aria-hidden="true"
        />
      )}
    </>
  );
}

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
  const { position, size, current, tiles } = map;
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
          className={cx(current.className, `${ruinsTileBlockClass}--player`)}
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
          <TileMarker icon={current.icon} symbol={current.symbol} />
          <MapIcon src={ruinsMapIcons.player} player />
          <span
            className="ruins-tile__symbol ruins-tile__symbol--player"
            data-symbol={ruinsMapSymbols.player}
            aria-hidden="true"
          />
        </span>
        {/* oxlint-enable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-tabindex */}
        {tiles.map(
          ({
            tile,
            className,
            direction,
            coordinates,
            marker,
            icon,
            symbol,
          }) =>
            direction ? (
              <button
                key={tile}
                className={className}
                type="submit"
                name="destination"
                value={tile}
                aria-label={`Move ${direction} to ${coordinates}${marker ? `, ${marker}` : ""}`}
              >
                <TileMarker icon={icon} symbol={symbol} />
                <span
                  className="ruins-tile__symbol ruins-tile__symbol--move"
                  data-symbol={ruinsMapSymbols.move}
                  aria-hidden="true"
                />
              </button>
            ) : (
              <span key={tile} className={className} aria-hidden="true">
                <TileMarker icon={icon} symbol={symbol} />
              </span>
            ),
        )}
      </form>
      <p id="ruins-map-keys" className={mapLegendClass}>
        Use Tab to choose a move. Press Enter or Space to move.
      </p>
    </div>
  );
}

export function RuinsMapMarkers({
  map,
}: {
  map: ReturnType<typeof getRuinsMap>;
}) {
  const { visibleMarkers, visibleStairs, hasObstacles } = map;
  if (visibleMarkers.length === 0) return null;
  const key = [
    {
      name: "Player",
      symbol: ruinsMapSymbols.player,
      icon: ruinsMapIcons.player,
    },
    {
      name: "Entrance and exit",
      symbol: ruinsMapSymbols.exit,
      icon: ruinsMapIcons.exit,
    },
    ...(hasObstacles
      ? [
          {
            name: "Wall",
            symbol: ruinsMapSymbols.wall,
            icon: ruinsMapIcons.wall,
          },
          {
            name: "Flooded terrain",
            symbol: ruinsMapSymbols["flooded terrain"],
            icon: ruinsMapIcons["flooded terrain"],
          },
        ]
      : []),
    ...visibleStairs.map(({ name, symbol, icon }) => ({
      name: `Stairs to ${name}`,
      symbol,
      icon,
    })),
    { name: "Available move", symbol: ruinsMapSymbols.move, icon: undefined },
  ];
  return (
    <details className={`disclosure disclosure--compact ${mapLegendClass}`}>
      <summary>Map markers</summary>
      <ul className="ruins-map-key" aria-label="Map legend">
        {key.map(({ name, symbol, icon }) => (
          <li key={name}>
            {icon && <MapIcon src={icon} />}
            <strong aria-hidden="true">{symbol}</strong> {name}
          </li>
        ))}
      </ul>
      <ul>
        {visibleMarkers.map((marker) => (
          <li key={marker}>{marker}</li>
        ))}
      </ul>
    </details>
  );
}
