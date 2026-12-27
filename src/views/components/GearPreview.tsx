import type { EquipmentComparison } from "../../presentation/equipment-comparison";
import { formatNumber } from "../../utils/format-number";

export function GearPreview({
  item,
  comparison,
}: {
  item: string;
  comparison: EquipmentComparison;
}) {
  if (comparison.equipped)
    return <div className="gear-preview">Already equipped</div>;
  const { replacement, rows, notes, hpLoss } = comparison;
  const changing = rows.some((row) => row.direction !== "same");
  return (
    <div className="gear-preview">
      <div>
        {replacement ? (
          <>
            If equipped instead of <strong>{replacement}</strong>
          </>
        ) : (
          "If equipped in the empty slot"
        )}
      </div>
      {changing ? (
        <div className="gear-preview__changes">
          {rows.map((row) => (
            <span key={row.label} className={`gear-preview__${row.direction}`}>
              {row.change}
            </span>
          ))}
        </div>
      ) : (
        <strong>No stat changes</strong>
      )}
      {rows.length > 0 && (
        <details>
          <summary>
            View stat changes
            <span className="visually-hidden"> for {item}</span>
          </summary>
          <table aria-label={`Stat changes for ${item}`}>
            <thead>
              <tr>
                <th scope="col">Stat</th>
                <th scope="col">Current</th>
                <th scope="col">If equipped</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  <td>
                    <span aria-hidden="true">Current</span>
                    {row.current}
                  </td>
                  <td className={`gear-preview__${row.direction}`}>
                    <span aria-hidden="true">If equipped</span>
                    {row.next}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {notes.map((note) => (
            <div key={note}>{note}</div>
          ))}
        </details>
      )}
      {hpLoss && (
        <div className="gear-preview__warning">
          <strong>{`Equipping this would lower HP from ${formatNumber(hpLoss.from)} to ${formatNumber(hpLoss.to)}.`}</strong>{" "}
          Switching back won’t restore it.
        </div>
      )}
    </div>
  );
}
