import type { AuthenticatedPlayer } from "../../middleware/auth";
import { formatPlayerName } from "../../utils/format-player-name";

export function PlayerAvatar({
  player,
  inline = false,
}: {
  player: Pick<AuthenticatedPlayer, "avatarModel" | "name">;
  inline?: boolean;
}) {
  const female = player.avatarModel === "female";
  return (
    <img
      className={
        inline ? "player-avatar player-avatar--inline" : "player-avatar"
      }
      src={
        female
          ? "/images/drevan-avatar-female.webp"
          : "/images/drevan-avatar-male.webp"
      }
      width={female ? 765 : 1024}
      height={female ? 1024 : 1536}
      alt={`Portrait of ${formatPlayerName(player.name)}`}
    />
  );
}
