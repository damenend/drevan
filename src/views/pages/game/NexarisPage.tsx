import { CLASS_SELECTION_LEVEL } from "../../../services/progression";
import { formatNumber } from "../../../utils/format-number";
import { LocationImage } from "../../components/LocationImage";

export function NexarisPage({ message }: { message?: string }) {
  return (
    <section aria-labelledby="nexaris-heading">
      <h1 id="nexaris-heading">Nexaris</h1>

      <LocationImage
        src="/images/nexaris-v2.webp"
        width={1672}
        height={941}
        alt=""
        caption="Nexaris, a refuge among the remnants of the old world."
      />

      <p>
        Nexaris grew around the remains of the old world. Machinery of uncertain
        purpose stands beside homes and market stalls, and there is room here
        for anyone trying to make a living.
      </p>

      {message && (
        <p tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}

      <div
        className="table-responsive"
        data-scroll-label="Nexaris destinations"
      >
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Destination</th>
              <th scope="col">At this location</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">
                <a href="/game">The Quarters</a>
              </th>
              <td>Review your character and manage your gear.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/arena">Dominion</a>
              </th>
              <td>Train against practice dummies in the arena.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/store">Curious Emporium</a>
              </th>
              <td>Buy supplies and sell spare gear, fish, or materials.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/hospital">Sanctum</a>
              </th>
              <td>Pay gold to restore HP.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/users">The Registry</a>
              </th>
              <td>Find players and view their profiles.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/reliquary">The Reliquary</a>
              </th>
              <td>Read surviving accounts of the old world.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/fishing">The Driftwater</a>
              </th>
              <td>Cast a line in the glowing waters beyond Nexaris.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/ruins">The Ruins</a>
              </th>
              <td>Search buried chambers for supplies and gold.</td>
            </tr>
            <tr>
              <th scope="row">
                <a href="/game/conclave">The Conclave</a>
              </th>
              <td>
                Choose or change your class starting at level{" "}
                {formatNumber(CLASS_SELECTION_LEVEL)}.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
