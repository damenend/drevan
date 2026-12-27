import type { PresentedItemEffect } from "../../presentation/equipment-modifiers";
import { StatChange } from "./StatChange";

export function ItemEffect({ effect }: { effect: PresentedItemEffect }) {
  return (
    <StatChange
      value={effect.modifier}
      text={effect.text}
      accessibleText={effect.accessibleText}
    />
  );
}
