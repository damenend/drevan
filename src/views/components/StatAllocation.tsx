import type { getStatAllocations } from "../../services/progression";

export function StatAllocation({
  points,
  options,
}: {
  points: number;
  options: ReturnType<typeof getStatAllocations>;
}) {
  if (points <= 0) return null;
  return (
    <form
      className="cluster cluster--gap-small stat-allocation"
      action="/game/progression"
      method="POST"
      aria-label="Allocate one Attribute Point"
    >
      {Object.entries(options).map(([stat, { label }]) => (
        <button
          key={stat}
          type="submit"
          name="stat"
          value={stat}
          aria-label={`${label} (allocate one Attribute Point)`}
        >
          {label}
        </button>
      ))}
    </form>
  );
}
