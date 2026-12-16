import type { PeacefulProfile } from "./fishing-v2-encounters";
import type {
  CreatureId,
  FishingCastInput,
  FishingCastOutcome,
  HabitatId,
} from "./fishing-ecology";

export type FishingSetup = {
  habitatId: HabitatId;
  rodId: string;
  hookId: string;
  baitId: FishingCastInput["baitId"];
};

type CommittedFishingOutcome =
  | { kind: "empty" }
  | {
      kind: "caught";
      creatureId: CreatureId;
      itemId: number;
      quantity: 1;
      xpEarned: number;
      levelsGained: number;
    }
  | { kind: "released"; creatureId: CreatureId }
  | { kind: "hostile"; creatureId: CreatureId }
  | ({ kind: "peaceful"; creatureId: CreatureId } & Partial<
      Omit<PeacefulProfile, "first" | "repeat"> & {
        firstSighting: boolean;
        xpEarned: number;
      }
    >);

/** One committed cast, with the original setup for encounter and Journal consumers. */
export type FishingCastReceipt = {
  version: 1;
  revision: number;
  day: string;
  setup: FishingSetup;
  bait: FishingCastOutcome["bait"];
  outcome: CommittedFishingOutcome;
};
