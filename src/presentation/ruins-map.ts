import cx from "classnames";
import { canMoveInRuins } from "../services/ruins-map";
import { floorOne, getRuinsFloor } from "../services/ruins-floors";

export const ruinsTileBlockClass = "ruins-tile";

export const ruinsMapIcons = {
  player: "/images/ruins-player-marker.webp",
  exit: "/images/ruins-exit-icon.webp",
  wall: "/images/ruins-wall.webp",
  "flooded terrain": "/images/ruins-flooded-terrain.webp",
  ascend: "/images/ruins-ascend-stairs.webp",
  descend: "/images/ruins-descend-stairs.webp",
} as const;

/** Prepares the visible map and legal movement controls without encounter data. */
export function getRuinsMap(
  position: number,
  exploredTiles: readonly number[],
  floor = floorOne,
) {
  const size = floor.width;
  const explored = new Set([...exploredTiles, position]);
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
    const obstacle = floor.obstacles.get(tile);
    const entrance = floor.exits.includes(tile);
    const stairs =
      explored.has(tile) && floor.stairs.find((link) => link.tile === tile);
    const destination = stairs ? getRuinsFloor(stairs.destination) : undefined;
    const marker =
      obstacle ??
      (entrance
        ? "entrance and exit"
        : destination
          ? `stairs to ${destination.name}`
          : undefined);
    const icon = obstacle
      ? ruinsMapIcons[obstacle]
      : entrance
        ? ruinsMapIcons.exit
        : stairs && destination
          ? ruinsMapIcons[stairs.action]
          : undefined;
    const isExplored = explored.has(tile);
    const className = cx(ruinsTileBlockClass, {
      [`${ruinsTileBlockClass}--explored`]: !obstacle && isExplored,
      [`${ruinsTileBlockClass}--unexplored`]: !obstacle && !isExplored,
      [`${ruinsTileBlockClass}--wall`]: obstacle === "wall",
      [`${ruinsTileBlockClass}--flooded`]: obstacle === "flooded terrain",
      [`${ruinsTileBlockClass}--exit`]: entrance,
      [`${ruinsTileBlockClass}--stairs`]: !entrance && stairs,
    });

    return {
      tile,
      x,
      y,
      coordinates,
      marker,
      icon,
      depth: destination?.depth,
      className,
    };
  }

  const current = tileDetails(position);
  const tiles = Array.from({ length: size * floor.height }, (_, tile) =>
    tileDetails(tile),
  )
    .filter(({ tile }) => tile !== position)
    .map((tile) => ({
      ...tile,
      direction: canMoveInRuins(position, tile.tile, floor)
        ? directions.get(tile.tile)
        : undefined,
    }));
  return {
    position,
    size,
    current,
    tiles,
    visibleStairs: floor.stairs.flatMap((link) => {
      const destination =
        explored.has(link.tile) && getRuinsFloor(link.destination);
      return destination
        ? [
            {
              name: destination.name,
              depth: destination.depth,
              icon: ruinsMapIcons[link.action],
            },
          ]
        : [];
    }),
    hasObstacles: floor.obstacles.size > 0,
    visibleMarkers: [current, ...tiles].flatMap(({ coordinates, marker }) =>
      marker ? [`${coordinates}, ${marker}`] : [],
    ),
  };
}
