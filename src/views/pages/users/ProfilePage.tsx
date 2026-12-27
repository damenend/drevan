import {
  characterStatsBlockClass,
  characterStatClass,
  characterStatBreakdownClass,
} from "../../components/character-stats-classes";
import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import type { ClassPassive } from "../../../services/character/class-passives";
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
    <section className="registry">
      <h1>{formatPlayerName(player.name)}</h1>
      <div className="registry-profile">
        <PlayerAvatar player={player} inline />
        <dl
          className={`${characterStatsBlockClass} ${characterStatsBlockClass}--compact`}
        >
          <div className={characterStatClass}>
            <dt>Game ID</dt>
            <dd>{formatNumber(player.id)}</dd>
          </div>
          <div className={characterStatClass}>
            <dt>Level</dt>
            <dd>{formatNumber(level)}</dd>
          </div>
          <div className={characterStatClass}>
            <dt>Class</dt>
            <dd>{formatCharacterClass(player.characterClass)}</dd>
          </div>
          <div className={characterStatClass}>
            <dt>Combat passive</dt>
            <dd>
              {classPassive ? (
                <>
                  {classPassive.name}{" "}
                  <span className={characterStatBreakdownClass}>
                    {classPassive.description}
                  </span>
                </>
              ) : (
                "None"
              )}
            </dd>
          </div>
        </dl>
      </div>
      <p>
        <a href="/game/users">Return to The Registry</a>
      </p>
    </section>
  );
}
