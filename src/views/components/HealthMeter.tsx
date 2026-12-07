import { ResourceMeter } from "./ResourceMeter";

export function HealthMeter({
  id,
  hp,
  maxHp,
  descriptionId,
}: {
  id: string;
  hp: number;
  maxHp: number;
  descriptionId?: string;
}) {
  return (
    <ResourceMeter
      id={id}
      label="HP"
      value={hp}
      max={maxHp}
      descriptionId={descriptionId}
      unit="HP"
      critical={hp / maxHp < 0.25}
    />
  );
}
