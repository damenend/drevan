import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../../db";
import { users, type CharacterClass } from "../../db/schema";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { formatCharacterClass } from "../../presentation/characters";
import { getClassPassive } from "../../services/character/class-passives";
import {
  equipmentPlayerFields,
  reconcileEquipment,
} from "../../services/inventory/equipment";
import {
  CLASS_SELECTION_LEVEL,
  getProgression,
} from "../../services/character/progression";
import { formatNumber } from "../../utils/format-number";
import { ConclavePage } from "../../views/pages/game/ConclavePage";
import { renderPage } from "../../views/render";

type SelectableClass = Exclude<CharacterClass, "unaligned">;

const selectableClasses = {
  vanguard: {
    characterClass: "melee",
    description: "Hold your ground in close quarters and endure heavy blows.",
  },
  arcanist: {
    characterClass: "caster",
    description:
      "Channel the old world's energies into sudden bursts of damage.",
  },
  ranger: {
    characterClass: "ranged",
    description: "Find gaps in armor with well-placed strikes.",
  },
} as const satisfies Record<
  string,
  { characterClass: SelectableClass; description: string }
>;

const classOptions = Object.entries(selectableClasses).map(
  ([id, { characterClass, description }]) => {
    return {
      id,
      characterClass,
      description,
      name: formatCharacterClass(characterClass),
      passive: getClassPassive(characterClass)!,
    };
  },
);

function getSelectableClass(value: unknown): SelectableClass | undefined {
  return typeof value === "string" && Object.hasOwn(selectableClasses, value)
    ? selectableClasses[value as keyof typeof selectableClasses].characterClass
    : undefined;
}

const router = Router();

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  let message;
  if (req.query.update === "equipment") {
    message =
      "Your class has been updated. Equipment you can no longer wear was returned to your inventory.";
  } else if (req.query.update === "true") {
    message = "Your class has been updated.";
  } else if (req.query.unchanged === "true") {
    message = "You already belong to that class.";
  } else if (req.query.err === "true") {
    message = `Choose a valid class after reaching level ${formatNumber(CLASS_SELECTION_LEVEL)}.`;
  }

  return renderPage(res, {
    title: "The Conclave",
    content: (
      <ConclavePage
        level={getProgression(player.exp).level}
        characterClass={player.characterClass}
        classOptions={classOptions.map((option) =>
          option.characterClass === player.characterClass && player.passive
            ? { ...option, passive: player.passive }
            : option,
        )}
        message={message}
        variant={
          req.query.update === "true" || req.query.update === "equipment"
            ? "success"
            : req.query.unchanged === "true"
              ? "info"
              : "warning"
        }
      />
    ),
  });
});

router.post("/", (req, res) => {
  const { id } = getAuthenticatedPlayer(res);
  const characterClass = getSelectableClass(req.body?.characterClass);

  if (!characterClass) {
    return res.redirect(303, "/game/conclave?err=true");
  }

  const result = db.transaction(
    (tx) => {
      const player = tx
        .select({
          ...equipmentPlayerFields,
          hp: users.hp,
          ruinsTile: users.ruinsTile,
        })
        .from(users)
        .where(eq(users.id, id))
        .get();

      if (!player) return "error";
      if (player.ruinsTile !== null) return "in-expedition";
      if (getProgression(player.exp).level < CLASS_SELECTION_LEVEL)
        return "error";
      if (player.characterClass === characterClass) return "unchanged";

      const { hp, ...slots } = reconcileEquipment(
        { ...player, characterClass },
        tx,
      );
      const update = tx
        .update(users)
        .set({ characterClass, ...slots, hp })
        .where(
          and(
            eq(users.id, id),
            eq(users.characterClass, player.characterClass),
          ),
        )
        .run();

      if (update.changes !== 1) return "error";
      return Object.keys(slots).length > 0 ? "unequipped" : "updated";
    },
    { behavior: "immediate" },
  );

  if (result === "unchanged") {
    return res.redirect(303, "/game/conclave?unchanged=true");
  }
  if (result === "in-expedition") return res.redirect(303, "/game/ruins");
  if (result === "error") {
    return res.redirect(303, "/game/conclave?err=true");
  }

  return res.redirect(
    303,
    result === "unequipped"
      ? "/game/conclave?update=equipment"
      : "/game/conclave?update=true",
  );
});

export default router;
