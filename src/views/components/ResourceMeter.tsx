import cx from "classnames";
import { formatNumber } from "../../utils/format-number";

export function ResourceMeter({
  id,
  label,
  value,
  max,
  descriptionId,
  unit,
  critical = false,
  valueText,
  ariaValueText,
}: {
  id: string;
  label: string;
  value: number;
  max: number;
  descriptionId?: string;
  unit?: string;
  critical?: boolean;
  valueText?: string;
  ariaValueText?: string;
}) {
  const blockClass = "resource-meter";
  const trackClass = `${blockClass}__track`;
  const valueId = `${id}-value`;
  return (
    <div className={blockClass}>
      <div className={`${blockClass}__label`}>
        <label htmlFor={id}>{label}</label>
        <span id={valueId}>
          {valueText || (
            <>
              {formatNumber(value)} / {formatNumber(max)}
              {unit && <span className="visually-hidden"> {unit}</span>}
            </>
          )}
          {critical && " · Critical"}
        </span>
      </div>
      <meter
        id={id}
        min={0}
        max={max}
        value={value}
        className={cx(trackClass, {
          [`${trackClass}--critical`]: critical,
        })}
        aria-valuetext={ariaValueText}
        aria-describedby={
          descriptionId ? `${valueId} ${descriptionId}` : valueId
        }
      />
    </div>
  );
}
