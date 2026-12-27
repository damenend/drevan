import { eq, sql } from "drizzle-orm";
import { db } from "../../db";
import { mineralDeposits } from "../../db/ruins-mining-catalog";
import { users } from "../../db/schema";
import { renderError } from "../../middleware/errors";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { getAptitudeEffects } from "../../services/character/aptitude-effects";
import { withHealingCapacity } from "../../presentation/items";
import { getRuinsMap } from "../../presentation/ruins-map";
import { Router } from "express";
import {
  describeRuinsDiscovery,
  getRuinsDiscovery,
  DEPLETED_DEPOSIT,
  isMineralDeposit,
  MISSING_SHOVEL,
  ownsShovel,
} from "../../services/ruins/discoveries";
import {
  actInRuins,
  exploredWalkableTiles,
  getRuinsSupplies,
  getRuinsEntryFloors,
  type RuinsAction,
} from "../../services/ruins/ruins";
import { getRuinsSpecialEncounter } from "../../services/ruins/map";
import { readRuinsSummary } from "../../services/ruins/summary";
import { getRuinsVisit } from "../../services/ruins/state";
import {
  getRuinsFloor,
  getRuinsInteraction,
  isRuinsTile,
  ruinsInteractionDefinitions,
} from "../../services/ruins/floors";
import { getGameDate } from "../../utils/game-date";
import { parseFormInteger } from "../../utils/parse-form-integer";

import { RuinsPage } from "../../views/pages/game/ruins/RuinsPage";
import { RuinsSummaryPage } from "../../views/pages/game/ruins/RuinsSummaryPage";
import { renderPage } from "../../views/render";

const router = Router();

const cacheImages = {
  "gold-cache": "/images/treasure-cache.webp",
  "potion-cache": "/images/potion-cache.webp",
};

const interactionImages = {
  "supply-locker": "/images/supply-locker.webp",
  "research-apparatus": "/images/research-apparatus.webp",
};

router.get("/summary", (_req, res) => {
  const player = getAuthenticatedPlayer(res);
  const row = db
    .select({ summary: sql<string | null>`${users.ruinsSummary}` })
    .from(users)
    .where(eq(users.id, player.id))
    .get();
  const receipt = readRuinsSummary(row?.summary ?? null);
  if (receipt.kind === "missing") return res.redirect(303, "/game/ruins");
  if (receipt.kind === "unavailable")
    return renderError(res, 409, {
      title: "Expedition summary unavailable",
      message:
        "We couldn't open this expedition summary. Your progress is unchanged.",
    });
  const nextAction =
    player.ruinsTile !== null
      ? "resume"
      : player.hp <= 0
        ? "revive"
        : player.hp < player.maxHp
          ? "heal"
          : "enter";
  return renderPage(res, {
    title: "Expedition summary",
    content: (
      <RuinsSummaryPage
        player={player}
        summary={receipt.summary}
        nextAction={nextAction}
        entryFloors={
          nextAction === "enter" || nextAction === "heal"
            ? getRuinsEntryFloors(player.id)
            : []
        }
      />
    ),
  });
});

function getExplorerSupplies(
  player: ReturnType<typeof getAuthenticatedPlayer>,
) {
  const supplies = getRuinsSupplies(player.id);
  const effects = getAptitudeEffects(player, player.aptitudeGear);
  return {
    ...supplies,
    potions: supplies.potions.map((item) => withHealingCapacity(item, effects)),
  };
}

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const position = player.ruinsTile;
  const current = player.ruinsState && getRuinsVisit(player.ruinsState);
  if (
    position !== null &&
    (!current || !isRuinsTile(current.floor, position))
  ) {
    return renderError(res, 500);
  }
  const discovery =
    current && getRuinsDiscovery(current.visit.discoveries, position);
  const mineral =
    discovery && isMineralDeposit(discovery.id)
      ? mineralDeposits[discovery.id]
      : undefined;
  const deposit =
    mineral && discovery
      ? {
          name: `${mineral.material.name} deposit`,
          image: mineral.material.image,
          description: describeRuinsDiscovery(discovery),
          depleted: discovery.claimed,
          requirement: discovery.claimed
            ? DEPLETED_DEPOSIT
            : !ownsShovel(db, player.id)
              ? MISSING_SHOVEL
              : player.hp <= 0
                ? "Recover HP before mining."
                : undefined,
        }
      : undefined;
  const cacheImage =
    discovery && !isMineralDeposit(discovery.id)
      ? cacheImages[discovery.id]
      : undefined;
  // The current tile can also host unrelated actions. Keep a reward message
  // with the revision that granted it, even when another tab moves on.
  const { discoveryRevision } = req.query;
  const discoveryAwarded =
    discovery?.claimed === true &&
    discoveryRevision === String(player.ruinsRevision);
  const message =
    typeof req.query.message === "string" &&
    (discoveryRevision === undefined || discoveryAwarded)
      ? req.query.message
      : undefined;
  const pendingBattle = req.session.ruinsBattle;
  const battle =
    position !== null && pendingBattle?.revision === player.ruinsRevision
      ? pendingBattle.battle
      : undefined;
  if (pendingBattle) delete req.session.ruinsBattle;

  const expedition =
    position !== null && current
      ? (() => {
          const { floor, visit } = current;
          const stair = floor.stairs.find(({ tile }) => tile === position);
          const destination = stair && getRuinsFloor(stair.destination);
          const fixed = getRuinsInteraction(floor, position);
          const definition = fixed && ruinsInteractionDefinitions[fixed.id];
          const claimed =
            fixed &&
            definition &&
            "claimedDescription" in definition &&
            visit.claimedInteractions?.includes(fixed.id);
          const interaction =
            fixed && definition
              ? {
                  image: interactionImages[fixed.id],
                  description: claimed
                    ? definition.claimedDescription
                    : definition.description,
                  actionLabel: claimed ? undefined : definition.actionLabel,
                }
              : undefined;
          const atEntrance = floor.exits.includes(position);
          const special = getRuinsSpecialEncounter(
            floor,
            visit.enemies,
            position,
          );
          const encounter = special && {
            name: special.encounter.enemy.name,
            classification: special.classification,
            description: special.encounter.description,
          };
          return {
            map: getRuinsMap(position, visit.explored, floor),
            floorName: floor.name,
            exploredSquares: exploredWalkableTiles(floor, visit),
            totalSquares: floor.walkable.size,
            atEntrance,
            staircase:
              stair && destination
                ? { action: stair.action, name: destination.name }
                : undefined,
            interaction,
            deposit,
            cacheImage,
            encounter,
            focusEncounter:
              Boolean(encounter) && req.query.focus === "encounter",
            emptySquare:
              !atEntrance && !stair && !discovery && !interaction && !encounter,
            restoreMapFocus: req.query.focus === "map",
            supplies: getExplorerSupplies(player),
            recalledToday: player.recallDate === getGameDate(),
            battle,
            completed: visit.completed,
            hasCompletionReward: floor.completionReward,
            clearBonus: visit.clearBonus,
          };
        })()
      : undefined;

  return renderPage(res, {
    title: "The Ruins",
    script: expedition ? "/js/ruins-map.js" : undefined,
    content: (
      <RuinsPage
        player={player}
        expedition={expedition}
        entryFloors={expedition ? [] : getRuinsEntryFloors(player.id)}
        discovery={discoveryAwarded}
        message={
          message ??
          (discovery && !deposit
            ? describeRuinsDiscovery(discovery)
            : undefined)
        }
      />
    ),
  });
});

function parseRuinsAction(
  kind: unknown,
  rawDestination: unknown,
  rawFloor: unknown,
): RuinsAction | null {
  switch (kind) {
    case "enter":
      return rawFloor === undefined || typeof rawFloor === "string"
        ? { kind, floorId: rawFloor }
        : null;
    case "ascend":
    case "descend":
    case "exit":
    case "recall":
    case "engage":
    case "mine":
    case "interact":
      return { kind };
    case "move": {
      const destination = parseFormInteger(rawDestination);
      return destination === null ? null : { kind, destination };
    }
    default:
      return null;
  }
}

router.post("/action", (req, res) => {
  const revision = parseFormInteger(req.body?.revision);
  const action = parseRuinsAction(
    req.body?.action,
    req.body?.destination,
    req.body?.floorId,
  );
  if (revision === null || !action) return res.redirect(303, "/game/ruins");

  const result = actInRuins(getAuthenticatedPlayer(res).id, revision, action);
  if (result.revision !== undefined) {
    if (result.battle && !result.left) {
      req.session.ruinsBattle = {
        revision: result.revision,
        battle: result.battle,
      };
    } else {
      delete req.session.ruinsBattle;
    }
  }
  const path = result.left ? "/game/ruins/summary" : "/game/ruins";
  const query = new URLSearchParams();
  if (result.message && !result.left) {
    query.set("message", result.message);
    if (result.discoveryAwarded && result.revision !== undefined)
      query.set("discoveryRevision", String(result.revision));
  }
  if (
    !result.left &&
    !result.battle &&
    result.revision !== undefined &&
    action.kind !== "recall" &&
    action.kind !== "interact" &&
    action.kind !== "mine" &&
    !result.unlockedFloor
  )
    query.set("focus", result.revealedEncounter ? "encounter" : "map");
  return res.redirect(303, query.size ? `${path}?${query}` : path);
});

export default router;
