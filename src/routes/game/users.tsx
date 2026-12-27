import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import { getAuthenticatedPlayer } from "../../middleware/auth";
import { renderError } from "../../middleware/errors";
import {
  equipmentPlayerFields,
  getEffectiveLoadout,
} from "../../services/inventory/equipment";
import { getProgression } from "../../services/character/progression";
import { formatPlayerName } from "../../utils/format-player-name";
import { ProfilePage } from "../../views/pages/users/ProfilePage";
import { RegistryPage } from "../../views/pages/users/RegistryPage";
import { renderPage } from "../../views/render";

const router = Router();

const playerFields = {
  ...equipmentPlayerFields,
  name: users.name,
};

router.get("/", (_req, res) => {
  const players = db
    .select({ id: users.id, name: users.name, exp: users.exp })
    .from(users)
    .all()
    .map(({ exp, ...player }) => ({
      ...player,
      level: getProgression(exp).level,
    }));

  return renderPage(res, {
    title: "The Registry",
    content: <RegistryPage players={players} />,
  });
});

router.get("/:id", (req, res) => {
  const id = Number(req.params.id);
  const notFound = () =>
    renderError(res, 404, {
      title: "Player not found",
      message: "That player profile could not be found.",
      recoveryLink: { href: "/game/users", label: "Back to The Registry" },
    });
  if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(id))
    return notFound();

  const viewer = getAuthenticatedPlayer(res);
  const ownProfile = id === viewer.id;
  const player = ownProfile
    ? viewer
    : db
        .select({ ...playerFields, avatarModel: users.avatarModel })
        .from(users)
        .where(eq(users.id, id))
        .get();
  if (!player) return notFound();

  const { exp, name, avatarModel, characterClass } = player;
  // Unaligned players have no passive, so only identity determines reuse.
  const passive = ownProfile
    ? viewer.passive
    : getEffectiveLoadout(player).passive;
  return renderPage(res, {
    title: formatPlayerName(name),
    content: (
      <ProfilePage
        player={{ id, name, avatarModel, characterClass }}
        level={getProgression(exp).level}
        classPassive={passive}
      />
    ),
  });
});

export default router;
