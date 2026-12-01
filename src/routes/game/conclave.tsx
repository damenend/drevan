import { and, eq } from "drizzle-orm";
import { Router } from "express";
import { db } from "../../db";
import { users, type CharacterClass } from "../../db/schema";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { formatCharacterClass } from "../../presentation/characters";
import {
  getAttributeReset,
  resetAttributes,
} from "../../services/attribute-reset";
import { classPrimaryStats } from "../../services/character-stats";
import { classPassives } from "../../services/class-passives";
import {
  CLASS_SELECTION_LEVEL,
  getProgression,
} from "../../services/progression";
import { formatNumber } from "../../utils/format-number";
import { ConclavePage } from "../../views/pages/game/ConclavePage";
import { renderPage } from "../../views/render";

type SelectableClass = Exclude<CharacterClass, "unaligned">;

const selectableClasses = {
  vanguard: {
    characterClass: "melee",
    description:
      "Master the art of close-quarters combat, overcoming adversaries through raw power and martial prowess.",
  },
  arcanist: {
    characterClass: "caster",
    description:
      "Harness the enigmatic energies of the old world, bending forgotten forces to your will.",
  },
  ranger: {
    characterClass: "ranged",
    description:
      "Strike from afar, relying on precision, dexterity, and calculated execution.",
  },
} as const satisfies Record<
  string,
  { characterClass: SelectableClass; description: string }
>;

const classOptions = Object.entries(selectableClasses).map(
  ([id, { characterClass, description }]) => {
    const attribute = classPrimaryStats[characterClass];
    return {
      id,
      characterClass,
      description,
      name: formatCharacterClass(characterClass),
      preferredAttribute: attribute[0].toUpperCase() + attribute.slice(1),
      passive: classPassives[characterClass],
    };
  },
);

function getSelectableClass(value: unknown): SelectableClass | undefined {
  return typeof value === "string" && Object.hasOwn(selectableClasses, value)
    ? selectableClasses[value as keyof typeof selectableClasses].characterClass
    : undefined;
}

const router = Router();

const resetMessages = {
  success:
    "Attributes reset. You can allocate your refunded Attribute Points in The Quarters.",
  empty: "You have no Spent Attribute Points to reset.",
  confirm: "Confirm the reset to recover your Spent Attribute Points.",
  stale: "Your attributes or HP changed. Review the updated reset preview.",
  unavailable: "Attributes could not be reset. Try again in The Conclave.",
};

router.get("/", (req, res) => {
  const player = getAuthenticatedPlayer(res);
  const reset = req.query.reset;
  const resetMessage =
    typeof reset === "string" && Object.hasOwn(resetMessages, reset)
      ? resetMessages[reset as keyof typeof resetMessages]
      : undefined;
  let message;
  if (req.query.update === "true") {
    message = "Your class has been updated.";
  } else if (req.query.unchanged === "true") {
    message = "You already belong to that class.";
  } else if (req.query.err === "true") {
    message = `Choose a valid class after reaching level ${formatNumber(CLASS_SELECTION_LEVEL)}.`;
  }

  return renderPage(res, {
    title: "The Conclave",
    script: "/js/conclave.js",
    content: (
      <ConclavePage
        level={getProgression(player.exp).level}
        characterClass={player.characterClass}
        classOptions={classOptions}
        message={message}
        attributeReset={{
          ...getAttributeReset(player),
          currentHp: player.hp,
          currentMaxHp: player.maxHp,
          message: resetMessage,
        }}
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
          characterClass: users.characterClass,
          exp: users.exp,
        })
        .from(users)
        .where(eq(users.id, id))
        .get();

      if (!player || getProgression(player.exp).level < CLASS_SELECTION_LEVEL) {
        return "error";
      }
      if (player.characterClass === characterClass) return "unchanged";

      const update = tx
        .update(users)
        .set({ characterClass })
        .where(
          and(
            eq(users.id, id),
            eq(users.characterClass, player.characterClass),
          ),
        )
        .run();

      return update.changes === 1 ? "updated" : "error";
    },
    { behavior: "immediate" },
  );

  if (result === "unchanged") {
    return res.redirect(303, "/game/conclave?unchanged=true");
  }
  if (result === "error") {
    return res.redirect(303, "/game/conclave?err=true");
  }

  return res.redirect(303, "/game/conclave?update=true");
});

router.post("/reset-attributes", (req, res) => {
  const result =
    req.body?.confirm === "yes"
      ? resetAttributes(getAuthenticatedPlayer(res).id, req.body.preview)
      : "confirm";
  return res.redirect(
    303,
    `/game/conclave?reset=${result}#attribute-reset-result`,
  );
});

export default router;
