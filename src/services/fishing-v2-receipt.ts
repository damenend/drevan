import type { FishingDiscovery } from "./fishing-discovery";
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

type CaughtFishingOutcome = {
  kind: "caught";
  creatureId: CreatureId;
  itemId: number;
  quantity: 1;
  xpEarned: number;
  levelsGained: number;
  catchXpEarned: number;
  discoveryBonusXp: number;
  discovery: FishingDiscovery;
};

type HostileFishingOutcome = {
  kind: "hostile";
  creatureId: CreatureId;
  discovery: FishingDiscovery;
};

type CommittedFishingOutcome =
  | { kind: "empty" }
  | CaughtFishingOutcome
  | { kind: "released"; creatureId: CreatureId }
  | HostileFishingOutcome
  | PeacefulFishingOutcome;

export type PeacefulFishingOutcome = Omit<
  PeacefulProfile,
  "first" | "repeat"
> & {
  kind: "peaceful";
  creatureId: CreatureId;
  firstSighting: boolean;
  discovery: FishingDiscovery;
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

/** Older receipts replay their saved shape without inventing discovery feedback. */
export type StoredFishingCastReceipt =
  | FishingCastReceipt
  | (FishingCastDetails & {
      outcome:
        | Omit<
            CaughtFishingOutcome,
            "catchXpEarned" | "discoveryBonusXp" | "discovery"
          >
        | Omit<HostileFishingOutcome, "discovery">
        | Omit<PeacefulFishingOutcome, "discovery">
        | { kind: "peaceful"; creatureId: CreatureId };
    });
