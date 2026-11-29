import type { AuthenticatedPlayer } from "../../../middleware/auth";
import { formatCharacterClass } from "../../../presentation/characters";
import { formatNumber } from "../../../utils/format-number";

export function AdminPage({
  player,
  rows,
  attackPower,
  fortitude,
  hpPerFortitude,
  message,
}: {
  player: Pick<AuthenticatedPlayer, "characterClass" | "hp" | "maxHp">;
  rows: { key: string; label: string; value: number; max?: number }[];
  attackPower: number;
  fortitude: number;
  hpPerFortitude: number;
  message?: "err" | "success";
}) {
  return (
    <section>
      <h1>Admin</h1>
      {message === "err" && (
        <p className="text-error" tabIndex={-1} data-result-focus="">
          Changes could not be saved. Check the values and try again.
        </p>
      )}
      {message === "success" && (
        <p tabIndex={-1} data-result-focus="">
          Changes saved.
        </p>
      )}
      <p>
        Class: <strong>{formatCharacterClass(player.characterClass)}</strong>
      </p>
      <p>
        Attack Power: <strong>{formatNumber(attackPower)}</strong>
      </p>
      <p>
        Current HP: <strong>{formatNumber(player.hp)}</strong>
      </p>
      <p>
        Max HP: <strong>{formatNumber(player.maxHp)}</strong>
      </p>
      <p>
        Total Fortitude: {formatNumber(fortitude)}. Each point adds{" "}
        {formatNumber(hpPerFortitude)} max HP. Changing base Fortitude refills
        current HP to the new cap.
      </p>
      <form action="/game/admin" method="POST">
        <div className="table-responsive" data-scroll-label="Editable stats">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Stat</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ key, label, value, max }) => (
                <tr key={key}>
                  <th scope="row">
                    <label id={`label-${key}`} htmlFor={key}>
                      {label}
                    </label>
                  </th>
                  <td>
                    <input
                      type="number"
                      id={key}
                      aria-labelledby={`label-${key}`}
                      name={`stats[${key}]`}
                      defaultValue={value}
                      min={0}
                      step={1}
                      max={max}
                      required
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button type="submit">Save changes</button>
      </form>
    </section>
  );
}
