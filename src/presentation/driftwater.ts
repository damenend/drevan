import { eq } from "drizzle-orm";
import { db } from "../db";
import { fishingAbundance } from "../db/schema";
import {
  defaultFishingHabitat,
  fishingHabitats,
} from "../db/fishing-v2-content";
import { aquaticSignatures } from "../db/fishing-v2-encounters";
import type { AuthenticatedPlayer } from "../middleware/auth";
import { getFishingJournal } from "../services/fishing-journal";
import { getFishingCastState } from "../services/fishing-v2-cast";
import {
  getAquaticResolution,
  getPendingAquaticEncounter,
} from "../services/fishing-v2-encounters";
import { getFishingSetupOptions } from "../services/fishing-v2-setup";
import { getGameDate } from "../utils/game-date";

type HabitatArtwork = { src: string; width: number; height: number };
const habitatArt: Partial<Record<string, HabitatArtwork>> = {
  "nexaris-spring": {
    src: "/images/nexaris-spring.webp",
    width: 1280,
    height: 720,
  },
  "kinetic-reservoir": {
    src: "/images/kinetic-reservoir.webp",
    width: 1280,
    height: 720,
  },
  "desolate-strait": {
    src: "/images/desolate-strait.webp",
    width: 1280,
    height: 720,
  },
  "spectral-sea": {
    src: "/images/spectral-sea.webp",
    width: 1672,
    height: 941,
  },
};
const driftwaterArtwork = {
  src: "/images/the-driftwater.webp",
  width: 1280,
  height: 720,
};
const abundanceLabels = [
  "Very scarce",
  "Scarce",
  "Diminished",
  "Healthy",
  "Abundant",
] as const;

export function presentAbundance(fraction: number) {
  const level = [0.15, 0.35, 0.6, 0.85].filter(
    (threshold) => fraction >= threshold,
  ).length;
  return { fraction, label: abundanceLabels[level] };
}

type CastState = NonNullable<ReturnType<typeof getFishingCastState>>;

export function getDriftwater(
  player: AuthenticatedPlayer,
  showResult: (state: CastState) => boolean,
) {
  const day = getGameDate();
  const state = getFishingCastState(db, player.id);
  const counts = new Map(
    db
      .select()
      .from(fishingAbundance)
      .where(eq(fishingAbundance.userId, player.id))
      .all()
      .filter((row) => row.day === day)
      .map((row) => [row.habitatId, row.ordinaryCatches]),
  );
  const habitats = fishingHabitats.map((habitat) => {
    const {
      id,
      name,
      description,
      abundance: { halfDepletionCatches },
    } = habitat;
    // The normalized depletion curve simplifies to h / (h + catches).
    // Using it directly preserves exact threshold values such as 30 / 200.
    const fraction =
      halfDepletionCatches / (halfDepletionCatches + (counts.get(id) ?? 0));
    return {
      id,
      name,
      description,
      artwork: habitatArt[id] ?? driftwaterArtwork,
      abundance: presentAbundance(fraction),
    };
  });
  const habitat =
    habitats.find(({ id }) => id === state?.habitatId) ??
    habitats.find(({ id }) => id === defaultFishingHabitat)!;
  const setup = getFishingSetupOptions(player.id, player.gold);
  const rod = setup?.rods.find((item) => item.selected);
  const hook = setup?.hooks.find((item) => item.selected);
  const bait = setup?.baits.find((item) => item.selected);
  const pending = getPendingAquaticEncounter(db, player.id);
  const missingTackle = !rod?.quantity
    ? hook?.quantity
      ? "a rod"
      : "a rod and hook"
    : !hook?.quantity
      ? "a hook"
      : undefined;
  const exhaustedBait = !pending && bait?.quantity === 0 ? bait : undefined;
  const castBlock: "revision" | "tackle" | "bait" | undefined = pending
    ? undefined
    : state?.revision === Number.MAX_SAFE_INTEGER
      ? "revision"
      : missingTackle
        ? "tackle"
        : exhaustedBait
          ? "bait"
          : undefined;
  const receipt =
    state && (pending || showResult(state)) ? state.latestReceipt : null;
  const resolution =
    receipt?.outcome.kind === "hostile" && !pending
      ? getAquaticResolution(db, player.id, receipt.revision)
      : null;
  const drop = aquaticSignatures.find(
    ({ key }) => key === resolution?.reward?.drop?.key,
  );

  const journal = getFishingJournal(db, player.id);
  const outcome = receipt?.outcome;
  const creatureId =
    pending?.creatureId ??
    (outcome && "creatureId" in outcome ? outcome.creatureId : undefined);
  const journalEntry = journal.habitats.some(({ entries }) =>
    entries.some((entry) => entry.discovered && entry.id === creatureId),
  )
    ? creatureId
    : undefined;

  return {
    day,
    habitat,
    habitats,
    setup,
    rod,
    hook,
    bait,
    pending,
    receipt,
    resolution,
    drop,
    player,
    revision: state?.revision ?? 0,
    progress: journal.overall,
    journalEntry,
    missingTackle,
    exhaustedBait,
    castBlock,
    canCast: !pending && !castBlock,
  };
}
