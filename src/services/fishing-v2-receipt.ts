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
  | PeacefulFishingOutcome;

export type PeacefulFishingOutcome = Omit<
  PeacefulProfile,
  "first" | "repeat"
> & {
  kind: "peaceful";
  creatureId: CreatureId;
  firstSighting: boolean;
  xpEarned: number;
};

export type FishingCastDetails = {
  version: 1;
  revision: number;
  day: string;
  setup: FishingSetup;
  bait: FishingCastOutcome["bait"];
};

/** One newly committed cast, with complete outcome data for presentation. */
export type FishingCastReceipt = FishingCastDetails & {
  outcome: CommittedFishingOutcome;
};

/** F2.4 stored peaceful handoffs before it recorded sightings or credited XP. */
export type StoredFishingCastReceipt =
  | FishingCastReceipt
  | (FishingCastDetails & {
      outcome: { kind: "peaceful"; creatureId: CreatureId };
    });
