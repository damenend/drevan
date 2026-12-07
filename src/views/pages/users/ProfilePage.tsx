import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import type { ClassPassive } from "../../../services/class-passives";
import { formatNumber } from "../../../utils/format-number";
import { formatPlayerName } from "../../../utils/format-player-name";
import { PlayerAvatar } from "../../components/PlayerAvatar";

export function ProfilePage({
  player,
  level,
  classPassive,
}: {
  player: Pick<
    AuthenticatedPlayer,
    "id" | "name" | "avatarModel" | "characterClass"
  >;
  level: number;
  classPassive?: Pick<ClassPassive, "name" | "description">;
}) {
  return (
    <section>
      <h1>{formatPlayerName(player.name)}</h1>
      <PlayerAvatar player={player} />
      <dl className="character-stats">
        <div className="character-stat">
          <dt>Game ID</dt>
          <dd>{player.id}</dd>
        </div>
        <div className="character-stat">
          <dt>Level</dt>
          <dd>{formatNumber(level)}</dd>
        </div>
        <div className="character-stat">
          <dt>Class</dt>
          <dd>{formatCharacterClass(player.characterClass)}</dd>
        </div>
        <div className="character-stat">
          <dt>Class passive</dt>
          <dd>
            {classPassive ? (
              <>
                {classPassive.name}{" "}
                <span className="character-stat-breakdown">
                  {classPassive.description}
                </span>
              </>
            ) : (
              "None"
            )}
          </dd>
        </div>
      </dl>
      <p>
        <a href="/game/users">Return to The Registry</a>
      </p>
    </section>
  );
}
