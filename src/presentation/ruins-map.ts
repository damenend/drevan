import cx from "classnames";
import {
  canMoveInRuins,
  RUINS_ENTRANCE,
  RUINS_NEXT_FLOOR,
  RUINS_SIZE,
} from "../services/ruins-map";

/** Prepares the visible map and legal movement controls without encounter data. */
export function getRuinsMap(
  position: number,
  exploredTiles: readonly number[],
) {
  const tileBlockClass = "ruins-tile";
  const size = RUINS_SIZE;
  const explored = new Set([...exploredTiles, RUINS_ENTRANCE, position]);
  const directions = new Map([
    [position - size, "north"],
    [position + size, "south"],
    [position - 1, "west"],
    [position + 1, "east"],
  ]);

  function tileDetails(tile: number) {
    const x = tile % size;
    const y = Math.floor(tile / size);
    const coordinates = `(${x}, ${y})`;
    const entrance = tile === RUINS_ENTRANCE;
    const stairs = tile === RUINS_NEXT_FLOOR && explored.has(tile);
    const marker = entrance
      ? "entrance and exit"
      : stairs
        ? "Floor 2 entrance"
        : undefined;
    const symbol = entrance ? "E" : stairs ? "2" : "";
    const isExplored = explored.has(tile);
    const className = cx(tileBlockClass, {
      [`${tileBlockClass}--explored`]: isExplored,
      [`${tileBlockClass}--unexplored`]: !isExplored,
      [`${tileBlockClass}--exit`]: entrance,
      [`${tileBlockClass}--stairs`]: !entrance && stairs,
    });

    return { tile, x, y, coordinates, marker, symbol, className };
  }

  const current = tileDetails(position);
  const tiles = Array.from({ length: size ** 2 }, (_, tile) =>
    tileDetails(tile),
  )
    .filter(({ tile }) => tile !== position)
    .map((tile) => ({
      ...tile,
      direction: canMoveInRuins(position, tile.tile)
        ? directions.get(tile.tile)
        : undefined,
    }));
  return {
    position,
    size,
    current,
    tiles,
    visibleMarkers: tiles.flatMap(({ coordinates, marker }) =>
      marker ? [`${coordinates}, ${marker}`] : [],
    ),
  };
}
