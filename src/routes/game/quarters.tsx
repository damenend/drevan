import { compareEquipment } from "../../presentation/equipment-comparison";
import type { Request, Response } from "express";
import { db } from "../../db";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  getItemCollection,
  readItemCollectionQuery,
} from "../../presentation/item-collections";
import {
  equipmentSlots,
  getEquipmentColumn,
} from "../../services/inventory/equipment-rules";
import {
  getFishingEquipmentSelection,
  getStackAvailability,
} from "../../services/inventory/equipment";
import { getNaturalStats } from "../../services/character/stats";
import {
  createLesserPotionLookup,
  getExampleHealingPotions,
  getPlayerInventory,
} from "../../services/inventory/inventory";
import { getProgression } from "../../services/character/progression";

import {
  aptitudeNames,
  getAptitudeEffects,
} from "../../services/character/aptitude-effects";
import { withHealingCapacity } from "../../presentation/items";
import {
  getAptitudeBalance,
  reviewAptitudeChange,
  saveAptitudeChange,
  type AptitudeChange,
} from "../../services/character/aptitudes";
import { parseFormInteger } from "../../utils/parse-form-integer";
import type { AptitudePanelProps } from "../../views/pages/game/Aptitudes";
import {
  QuartersPage,
  type QuartersSection,
} from "../../views/pages/game/QuartersPage";
import { renderPage } from "../../views/render";

function getInventoryAction(item: {
  type: string;
  equippedSlot: string | null;
  requirements: readonly { met: boolean }[];
}) {
  if (item.type === "consumable") return "Use";
  if (
    !item.equippedSlot &&
    getEquipmentColumn(item.type) &&
    item.requirements.every(({ met }) => met)
  )
    return "Equip";
  return null;
}

const aptitudeFeedback = {
  allocated: "Aptitude Points invested.",
  reset: "Aptitudes reset. Your points are available again.",
  "no-reset": "You have no invested Aptitude Points to reset.",
  locked: "Aptitudes unlock at level 2.",
  stale:
    "Your aptitudes changed since this form was opened. Review your current build and try again.",
  invalid: "Enter a whole number of points for each aptitude and try again.",
  cap: "That allocation exceeds the rank cap.",
  empty: "Add at least one point to review an allocation.",
  overspend: "You do not have enough Aptitude Points for that allocation.",
} as const;

type AptitudeFeedback = keyof typeof aptitudeFeedback;

function aptitudeRedirect(
  res: Response,
  result: AptitudeFeedback | "in-expedition",
) {
  if (result === "in-expedition") {
    return res.redirect(
      303,
      "/game/ruins?message=Leave+The+Ruins+to+change+aptitudes.",
    );
  }
  return res.redirect(
    303,
    `/game?view=aptitudes&aptitude=${result}#aptitude-result`,
  );
}

function readAptitudeChange(body: unknown): AptitudeChange | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const {
    kind,
    revision: submittedRevision,
    ...points
  } = body as Record<string, unknown>;
  const revision = parseFormInteger(submittedRevision);
  if (revision === null) return null;
  if (kind === "reset" && Object.keys(points).length === 0)
    return { kind, revision };
  if (
    kind !== "allocate" ||
    Object.keys(points).length !== aptitudeNames.length
  )
    return null;
  const luck = parseFormInteger(points.luck);
  const dexterity = parseFormInteger(points.dexterity);
  const endurance = parseFormInteger(points.endurance);
  if (luck === null || dexterity === null || endurance === null) return null;
  return { kind, revision, points: { luck, dexterity, endurance } };
}

export function reviewQuartersAptitudes(req: Request, res: Response) {
  const change = readAptitudeChange(req.body);
  if (!change) return aptitudeRedirect(res, "invalid");
  const result = reviewAptitudeChange(getAuthenticatedPlayer(res), change);
  if (result.kind !== "ready") {
    if (
      change.kind === "allocate" &&
      (result.kind === "cap" || result.kind === "overspend")
    ) {
      return showQuarters(req, res.status(422), undefined, {
        feedback: result.kind,
        points: change.points,
      });
    }
    return aptitudeRedirect(res, result.kind);
  }
  if (!result.count) return aptitudeRedirect(res, "no-reset");
  return showQuarters(req, res, {
    change,
    ranks: result.ranks,
    count: result.count,
  });
}

export function applyQuartersAptitudes(req: Request, res: Response) {
  const change = readAptitudeChange(req.body);
  if (!change) return aptitudeRedirect(res, "invalid");
  return aptitudeRedirect(
    res,
    saveAptitudeChange(getAuthenticatedPlayer(res).id, change),
  );
}

export function renderQuarters(req: Request, res: Response) {
  return showQuarters(req, res);
}

function readQuartersSection(req: Request): QuartersSection {
  const { view, from, aptitude } = req.query;
  if (req.method === "POST") return "aptitudes";
  if (
    view === "overview" ||
    view === "aptitudes" ||
    view === "equipment" ||
    view === "inventory"
  )
    return view;

  // Bookmarks and feedback URLs issued before section navigation.
  if (from === "equipment") return "equipment";
  if (aptitude !== undefined) return "aptitudes";
  if (
    from === "inventory" ||
    ["category", "eligible", "page"].some((key) =>
      Object.hasOwn(req.query, key),
    )
  ) {
    return "inventory";
  }
  return "overview";
}

function showQuarters(
  req: Request,
  res: Response,
  review?: AptitudePanelProps["review"],
  draft?: { feedback: AptitudeFeedback; points: AptitudePanelProps["draft"] },
) {
  const player = getAuthenticatedPlayer(res);
  const section = readQuartersSection(req);

  const gear = player.aptitudeGear;
  const effects = getAptitudeEffects(player, gear);
  const hasEquipmentAndInventory =
    section === "equipment" || section === "inventory";
  const fishingEquipment = hasEquipmentAndInventory
    ? getFishingEquipmentSelection(db, player.id)
    : undefined;
  const playerInventory = (
    hasEquipmentAndInventory ? getPlayerInventory(player.id) : []
  ).map((item) => ({
    ...item,
    ...getStackAvailability(player, item, fishingEquipment),
  }));

  const equipped = playerInventory.filter((item) => item.equippedSlot);

  const progression = getProgression(player.exp);
  const { available } = getAptitudeBalance(player);
  const aptitudeMessage = req.query.aptitude;
  const aptitude: AptitudePanelProps = {
    level: progression.level,
    available,
    ranks: player,
    gear,
    revision: player.aptitudeRevision,
    potions: section === "aptitudes" ? getExampleHealingPotions() : [],
    draft: draft?.points,
    variant: draft
      ? "warning"
      : aptitudeMessage === "allocated" || aptitudeMessage === "reset"
        ? "success"
        : aptitudeMessage === "no-reset"
          ? "info"
          : "warning",
    message: draft
      ? aptitudeFeedback[draft.feedback]
      : !review &&
          typeof aptitudeMessage === "string" &&
          Object.hasOwn(aptitudeFeedback, aptitudeMessage)
        ? aptitudeFeedback[aptitudeMessage as AptitudeFeedback]
        : undefined,
    review,
  };
  const lesserPotionBase = createLesserPotionLookup();
  const inventoryQuery = readItemCollectionQuery(req.query);
  const inventory = getItemCollection(
    playerInventory.filter((item) => item.available > 0),
    inventoryQuery,
    progression.level,
    player.characterClass,
  );

  return renderPage(res, {
    title: "The Quarters",
    content: (
      <QuartersPage
        user={player}
        section={section}
        tackle={[
          {
            slot: "Rod",
            name: equipped.find((item) => item.equippedSlot === "fishing-rod")
              ?.name,
          },
          {
            slot: "Hook",
            name: equipped.find((item) => item.equippedSlot === "fishing-hook")
              ?.name,
          },
        ]}
        aptitude={aptitude}
        equipment={Object.keys(equipmentSlots).map((slot) => ({
          slot,
          item: equipped.find((item) => item.equippedSlot === slot),
        }))}
        inventory={{
          ...inventory,
          rows: inventory.rows.map((item) => ({
            ...withHealingCapacity(item, effects),
            action: getInventoryAction(item),
            comparison:
              section === "inventory"
                ? compareEquipment(player, item, lesserPotionBase)
                : undefined,
          })),
        }}
        protectionQuery={
          section === "equipment" ? inventoryQuery : inventory.query
        }
        inventoryEmpty={playerInventory.length === 0}
        effectiveStats={player.effectiveStats}
        passive={player.passive}
        baseStats={getNaturalStats(player.exp)}
        progression={progression}
        messageVariant={
          req.query.protection === "success" || req.query.protection === "error"
            ? req.query.protection
            : undefined
        }
        messageSection={
          section === "equipment" || section === "inventory"
            ? section
            : undefined
        }
        message={
          typeof req.query.message === "string" ? req.query.message : undefined
        }
      />
    ),
  });
}
