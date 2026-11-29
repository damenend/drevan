import { ResourceMeter } from "./ResourceMeter";

export function HealthMeter({
  id,
  hp,
  maxHp,
}: {
  id: string;
  hp: number;
  maxHp: number;
}) {
  return (
    <ResourceMeter
      id={id}
      label="HP"
      value={hp}
      max={maxHp}
      unit="HP"
      critical={hp / maxHp < 0.25}
    />
  );
}
