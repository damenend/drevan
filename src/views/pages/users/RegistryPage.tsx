import { formatNumber } from "../../../utils/format-number";
import { formatPlayerName } from "../../../utils/format-player-name";
import { LocationImage } from "../../components/LocationImage";

export function RegistryPage({
  players,
}: {
  players: { id: number; name: string; level: number }[];
}) {
  return (
    <section className="registry">
      <h1>The Registry</h1>
      <p>
        Browse player names and levels. Select a name to open that player’s
        profile.
      </p>
      {players.length === 0 ? (
        <p>No players are listed yet.</p>
      ) : (
        <div
          className="table-responsive"
          data-scroll-label="Registered players"
        >
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Level</th>
              </tr>
            </thead>
            <tbody>
              {players.map((player) => (
                <tr key={player.id}>
                  <th scope="row">
                    <a href={`/game/users/${player.id}`}>
                      {formatPlayerName(player.name)}
                    </a>
                  </th>
                  <td>{formatNumber(player.level)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LocationImage
        src="/images/the-registry.webp"
        width={1672}
        height={941}
        alt=""
        compact
        caption="The Registry keeps a record of Drevan’s players."
      />
    </section>
  );
}
