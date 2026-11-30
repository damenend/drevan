import type { getStatAllocations } from "../../../services/progression";

export function AttributeAllocationForm({
  points,
  options,
}: {
  points: number;
  options: ReturnType<typeof getStatAllocations>;
}) {
  if (points === 0) return null;

  return (
    <form
      className="stat-allocation"
      action="/game/progression"
      method="POST"
      data-allocation-budget={points}
    >
      <fieldset className="choice-group choice-group--prominent">
        <legend>Allocate Attribute Points</legend>
        <p>Enter the number of points to add to each stat.</p>
        <div className="choice-grid choice-grid--three">
          {Object.entries(options).map(([stat, { name, bonus }]) => {
            const id = `allocate-${stat}`;
            return (
              <div key={stat}>
                <label htmlFor={id}>{name}</label>
                <input
                  id={id}
                  name={`allocations[${stat}]`}
                  type="number"
                  min={0}
                  max={points}
                  step={1}
                  defaultValue={0}
                  aria-describedby={bonus ? `${id}-bonus` : undefined}
                />
                {bonus && (
                  <small id={`${id}-bonus`} className="support-text">
                    {bonus} per point
                  </small>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>
      <div className="cluster">
        <output data-allocation-remaining="" hidden />
        <button type="submit">Save allocation</button>
      </div>
    </form>
  );
}
