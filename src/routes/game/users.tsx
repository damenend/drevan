import { Router } from "express";
import { eq } from "drizzle-orm";
import { db } from "../../db";
import { users } from "../../db/schema";
import { renderError } from "../../middleware/errors";
import { classPassives } from "../../services/class-passives";
import { getProgression } from "../../services/progression";
import { formatPlayerName } from "../../utils/format-player-name";
import { ProfilePage } from "../../views/pages/users/ProfilePage";
import { RegistryPage } from "../../views/pages/users/RegistryPage";
import { renderPage } from "../../views/render";

const router = Router();

const playerFields = {
  id: users.id,
  name: users.name,
  exp: users.exp,
  characterClass: users.characterClass,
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
  const player =
    /^[1-9]\d*$/.test(req.params.id) && Number.isSafeInteger(id)
      ? db
          .select({ ...playerFields, avatarModel: users.avatarModel })
          .from(users)
          .where(eq(users.id, id))
          .get()
      : undefined;

  if (!player) {
    return renderError(res, 404, {
      title: "Player not found",
      message: "That player profile could not be found.",
      recoveryLink: { href: "/game/users", label: "Back to The Registry" },
    });
  }

  const { exp, ...profile } = player;
  return renderPage(res, {
    title: formatPlayerName(player.name),
    content: (
      <ProfilePage
        player={profile}
        level={getProgression(exp).level}
        classPassive={classPassives[player.characterClass]}
      />
    ),
  });
});

export default router;
