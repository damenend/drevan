import type { RuinsFloor } from "../../../../services/ruins-floors";

export function RuinsEntryFloor({ floors }: { floors: readonly RuinsFloor[] }) {
  return floors.length > 1 ? (
    <label>
      Entry floor{" "}
      <select name="floorId" defaultValue={floors[0].id}>
        {floors.map((floor) => (
          <option key={floor.id} value={floor.id}>
            {floor.name}
          </option>
        ))}
      </select>
    </label>
  ) : (
    <p>Entry floor: {floors[0]?.name}</p>
  );
}
