import { formatNumber } from "../../utils/format-number";

export function GoldAmount({
  amount,
  as: Element = "span",
  showUnit = false,
  id,
}: {
  amount: number;
  as?: "span" | "strong" | "dd";
  showUnit?: boolean;
  id?: string;
}) {
  return (
    <Element id={id} className="currency">
      {formatNumber(amount)}
      {showUnit && " gold"}
    </Element>
  );
}
