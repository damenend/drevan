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
      aria-label="Spend one attribute point"
    >
      {Object.entries(options).map(([stat, { label }]) => (
        <button
          key={stat}
          type="submit"
          name="stat"
          value={stat}
          aria-label={`${label} (spend one attribute point)`}
        >
          {label}
        </button>
      ))}
    </form>
  );
}
