import type { Request, Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  getItemCollection,
  readItemCollectionQuery,
} from "../../presentation/item-collections";
import {
  equipmentSlots,
  getEquipmentColumn,
  getStackAvailability,
} from "../../services/equipment";
import { getNaturalStats } from "../../services/character-stats";
import { getPlayerInventory } from "../../services/inventory";
import { getProgression } from "../../services/progression";

import { QuartersPage } from "../../views/pages/game/QuartersPage";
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

export function renderQuarters(req: Request, res: Response) {
  const player = getAuthenticatedPlayer(res);

  const playerInventory = getPlayerInventory(player.id).map((item) => ({
    ...item,
    ...getStackAvailability(player, item),
  }));

  const equipped = playerInventory.filter((item) => item.equippedSlot);

  const progression = getProgression(player.exp);
  const inventory = getItemCollection(
    playerInventory.filter((item) => item.available > 0),
    readItemCollectionQuery(req.query),
    progression.level,
    player.characterClass,
  );

  return renderPage(res, {
    title: "The Quarters",
    content: (
      <QuartersPage
        user={player}
        equipment={Object.keys(equipmentSlots).map((slot) => ({
          slot,
          item: equipped.find((item) => item.equippedSlot === slot),
        }))}
        inventory={{
          ...inventory,
          rows: inventory.rows.map((item) => ({
            ...item,
            action: getInventoryAction(item),
          })),
        }}
        inventoryEmpty={playerInventory.length === 0}
        effectiveStats={player.effectiveStats}
        baseStats={getNaturalStats(player.exp)}
        progression={progression}
        messageSection={
          req.query.from === "equipment"
            ? "equipment"
            : req.query.from === "inventory"
              ? "inventory"
              : undefined
        }
        message={
          typeof req.query.message === "string" ? req.query.message : undefined
        }
      />
    ),
  });
}
