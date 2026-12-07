import type { Request, Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  getInventoryCategory,
  matchesItemCategory,
} from "../../presentation/items";
import {
  applyEquipmentBonuses,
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
}) {
  if (item.type === "consumable") return "Use";
  if (!item.equippedSlot && getEquipmentColumn(item.type)) return "Equip";
  return null;
}

export function renderQuarters(req: Request, res: Response) {
  const player = getAuthenticatedPlayer(res);

  const playerInventory = getPlayerInventory(player.id).map((item) => ({
    ...item,
    ...getStackAvailability(player, item),
  }));

  const equipped = playerInventory.filter((item) => item.equippedSlot);

  const category = getInventoryCategory(req.query.category);
  const available = playerInventory.filter((item) => item.available > 0);

  return renderPage(res, {
    title: "The Quarters",
    content: (
      <QuartersPage
        user={player}
        equipment={Object.keys(equipmentSlots).map((slot) => ({
          slot,
          item: equipped.find((item) => item.equippedSlot === slot),
        }))}
        inventory={available
          .filter((item) => matchesItemCategory(item.type, category))
          .map((item) => ({ ...item, action: getInventoryAction(item) }))}
        inventoryEmpty={available.length === 0}
        category={category}
        effectiveStats={applyEquipmentBonuses(player.exp, equipped)}
        baseAttackPower={getNaturalStats(player.exp).attackPower}
        progression={getProgression(player.exp)}
        message={
          typeof req.query.message === "string" ? req.query.message : undefined
        }
      />
    ),
  });
}
