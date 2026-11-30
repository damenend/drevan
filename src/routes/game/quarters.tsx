import type { Request, Response } from "express";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import {
  getInventoryCategory,
  matchesItemCategory,
} from "../../presentation/items";
import {
  getBaseAttackPower,
  getPrimaryAttributes,
  getSpentPoints,
} from "../../services/character-stats";
import {
  applyEquipmentBonuses,
  equipmentSlots,
  getEquipmentColumn,
  getStackAvailability,
} from "../../services/equipment";
import { getPlayerInventory } from "../../services/inventory";
import { getProgression, getStatAllocations } from "../../services/progression";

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

  const attributes = getPrimaryAttributes(player);
  const equipped = playerInventory.filter((item) => item.equippedSlot);

  const category = getInventoryCategory(req.query.category);
  const available = playerInventory.filter((item) => item.available > 0);

  return renderPage(res, {
    title: "The Quarters",
    script: "/js/quarters.js",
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
        effectiveStats={applyEquipmentBonuses(player, equipped)}
        attributes={attributes}
        baseAttackPower={getBaseAttackPower({
          ...attributes,
          characterClass: player.characterClass,
        })}
        progression={getProgression(player.exp, getSpentPoints(player))}
        statAllocations={getStatAllocations(player.characterClass)}
        message={
          typeof req.query.message === "string" ? req.query.message : undefined
        }
      />
    ),
  });
}
