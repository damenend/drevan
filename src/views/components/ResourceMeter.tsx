import { formatNumber } from "../../utils/format-number";

export function ResourceMeter({
  id,
  label,
  value,
  max,
  descriptionId,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  descriptionId?: string;
}) {
  const valueId = `${id}-value`;
  return (
    <div className="resource-meter">
      <div className="resource-meter__label">
        <label htmlFor={id}>{label}</label>
        <span id={valueId}>
          {formatNumber(value)} / {formatNumber(max)}
        </span>
      </div>
      <meter
        id={id}
        min={0}
        max={max}
        value={value}
        className="resource-meter__track"
        aria-describedby={
          descriptionId ? `${valueId} ${descriptionId}` : valueId
        }
      />
    </div>
  );
}
