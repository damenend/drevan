export type HabitatId = string;
export type CreatureId = string;
type CapabilityId = string;
type BaitId = string;

const outcomeKinds = ["ordinary", "hostile", "peaceful"] as const;
const rarities = ["common", "uncommon", "rare", "epic", "legendary"] as const;
type OutcomeKind = (typeof outcomeKinds)[number];

type EligibilityRequirement =
  | { readonly kind: "capability"; readonly id: CapabilityId }
  | { readonly kind: "bait"; readonly id: BaitId };

type CreatureDefinition = {
  readonly id: CreatureId;
  readonly kind: OutcomeKind;
  readonly rarity: (typeof rarities)[number];
  readonly tags?: readonly string[];
  readonly requirements?: readonly EligibilityRequirement[];
  readonly benefitsFromLuck?: boolean;
};

type PopulationEntry = {
  readonly creatureId: CreatureId;
  readonly baseWeight: number;
};

type HabitatDefinition = {
  readonly id: HabitatId;
  readonly population: readonly PopulationEntry[];
  readonly baseBiteChance: number;
  readonly abundance: {
    readonly minimumMultiplier: number;
    readonly halfDepletionCatches: number;
  };
};

type Affinity = {
  readonly kind: "creature" | "tag";
  readonly id: string;
  readonly multiplier: number;
};

type CastModifiers = {
  readonly biteMultiplier?: number;
  readonly affinity?: Affinity;
};

type EquipmentEffects = CastModifiers & {
  readonly capabilities?: readonly CapabilityId[];
  readonly baitPreservationChance?: number;
};

type BaitDefinition = CastModifiers & { readonly id: BaitId };

export type FishingEcology = {
  readonly habitats: readonly HabitatDefinition[];
  readonly creatures: readonly CreatureDefinition[];
  readonly capabilities: readonly CapabilityId[];
  readonly baits: readonly BaitDefinition[];
};

export type FishingCastInput = {
  readonly habitatId: HabitatId;
  readonly rod: EquipmentEffects;
  readonly hook: EquipmentEffects;
  readonly baitId: BaitId | null;
  /** Successful ordinary catches since this location last replenished. */
  readonly ordinaryCatches: number;
  /** The existing aptitude service's effective rareRewardBonus. */
  readonly luckBonus: number;
};

type CreatureOutcome = {
  [Kind in OutcomeKind]: { kind: Kind; creatureId: CreatureId };
}[OutcomeKind];

type BaitDisposition = "unbaited" | "consume" | "preserve";

export type FishingCastOutcome = (CreatureOutcome | { kind: "empty" }) & {
  bait: BaitDisposition;
};

// Keep products and ratios representable even at the ends of these ranges.
const MIN_FACTOR = 0.01;
const MAX_FACTOR = 100;
const MIN_WEIGHT = 1e-100;
const MAX_WEIGHT = 1e100;
const MIN_BASE_BITE = 1e-12;
const MIN_ABUNDANCE = 1e-6;

function validateRange(value: number, min: number, max: number, label: string) {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(
      `Invalid ${label}. Expected a number from ${min} to ${max}.`,
    );
  }
}

function uniqueIds(ids: readonly string[], label: string) {
  if (!Array.isArray(ids))
    throw new Error(`Expected an array of ${label} identifiers.`);
  const seen = new Set<string>();
  for (const id of ids) {
    if (typeof id !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(id)) {
      throw new Error(`Invalid ${label} identifier.`);
    }
    if (seen.has(id)) throw new Error(`Duplicate ${label} identifier: ${id}.`);
    seen.add(id);
  }
  return seen;
}

function requireReference(ids: ReadonlySet<string>, id: string, label: string) {
  if (!ids.has(id)) throw new Error(`Unknown ${label}: ${id}.`);
}

function validateModifiers(
  { biteMultiplier = 1, affinity }: CastModifiers,
  creatureIds: ReadonlySet<CreatureId>,
  tags: ReadonlySet<string>,
) {
  validateRange(biteMultiplier, MIN_FACTOR, MAX_FACTOR, "bite multiplier");
  if (affinity === undefined) return;
  if (affinity?.kind === "creature") {
    requireReference(creatureIds, affinity.id, "affinity creature");
  } else if (affinity?.kind === "tag") {
    requireReference(tags, affinity.id, "affinity tag");
  } else {
    throw new Error("Unsupported affinity target.");
  }
  validateRange(
    affinity.multiplier,
    MIN_FACTOR,
    MAX_FACTOR,
    "affinity multiplier",
  );
}

function validateCast(ecology: FishingEcology, input: FishingCastInput) {
  const creatureIds = uniqueIds(
    ecology.creatures.map(({ id }) => id),
    "creature",
  );
  const habitatIds = uniqueIds(
    ecology.habitats.map(({ id }) => id),
    "habitat",
  );
  const baitIds = uniqueIds(
    ecology.baits.map(({ id }) => id),
    "bait",
  );
  const capabilityIds = uniqueIds(ecology.capabilities, "capability");
  const tags = new Set<string>();

  for (const creature of ecology.creatures) {
    const {
      kind,
      rarity,
      benefitsFromLuck = false,
      requirements = [],
      tags: creatureTags = [],
    } = creature;
    if (!outcomeKinds.includes(kind))
      throw new Error("Unsupported creature outcome.");
    if (!rarities.includes(rarity))
      throw new Error("Unsupported creature rarity.");
    if (
      typeof benefitsFromLuck !== "boolean" ||
      (benefitsFromLuck && (rarity === "common" || rarity === "uncommon"))
    ) {
      throw new Error(`Invalid Luck designation for ${creature.id}.`);
    }
    for (const tag of uniqueIds(creatureTags, "creature tag")) tags.add(tag);

    if (!Array.isArray(requirements))
      throw new Error("Expected an array of eligibility requirements.");
    const requiredCapabilities: string[] = [];
    let needsBait = false;
    for (const requirement of requirements) {
      switch (requirement?.kind) {
        case "capability":
          requireReference(
            capabilityIds,
            requirement.id,
            "required capability",
          );
          requiredCapabilities.push(requirement.id);
          break;
        case "bait":
          if (needsBait)
            throw new Error(`Multiple required baits for ${creature.id}.`);
          requireReference(baitIds, requirement.id, "required bait");
          needsBait = true;
          break;
        default:
          throw new Error("Unsupported eligibility requirement.");
      }
    }
    uniqueIds(requiredCapabilities, "required capability");
  }

  for (const habitat of ecology.habitats) {
    validateRange(
      habitat.baseBiteChance,
      MIN_BASE_BITE,
      1,
      "base bite probability",
    );
    const { minimumMultiplier, halfDepletionCatches } = habitat.abundance;
    validateRange(
      minimumMultiplier,
      MIN_ABUNDANCE,
      1,
      "minimum abundance multiplier",
    );
    if (minimumMultiplier === 1) {
      throw new RangeError(
        "Minimum abundance multiplier must allow depletion.",
      );
    }
    if (
      !Number.isSafeInteger(halfDepletionCatches) ||
      halfDepletionCatches < 1
    ) {
      throw new RangeError("Invalid abundance half-depletion catch count.");
    }

    uniqueIds(
      habitat.population.map(({ creatureId }) => creatureId),
      "population creature",
    );
    for (const entry of habitat.population) {
      requireReference(creatureIds, entry.creatureId, "population creature");
      validateRange(entry.baseWeight, MIN_WEIGHT, MAX_WEIGHT, "base weight");
    }
  }

  for (const bait of ecology.baits) validateModifiers(bait, creatureIds, tags);
  for (const equipment of [input.rod, input.hook]) {
    validateModifiers(equipment, creatureIds, tags);
    const { capabilities = [], baitPreservationChance = 0 } = equipment;
    for (const id of uniqueIds(capabilities, "equipment capability")) {
      requireReference(capabilityIds, id, "equipment capability");
    }
    validateRange(
      baitPreservationChance,
      0,
      1,
      "bait preservation probability",
    );
  }

  requireReference(habitatIds, input.habitatId, "habitat");
  if (input.baitId !== null)
    requireReference(baitIds, input.baitId, "selected bait");
  if (
    !Number.isSafeInteger(input.ordinaryCatches) ||
    input.ordinaryCatches < 0
  ) {
    throw new RangeError("Invalid ordinary catch count.");
  }
  validateRange(input.luckBonus, 0, Number.MAX_VALUE, "effective Luck bonus");

  return {
    habitat: ecology.habitats.find(({ id }) => id === input.habitatId)!,
    bait: ecology.baits.find(({ id }) => id === input.baitId),
    creatures: new Map(
      ecology.creatures.map((creature) => [creature.id, creature]),
    ),
  };
}

function getEligiblePopulation(
  habitat: HabitatDefinition,
  creatures: ReadonlyMap<CreatureId, CreatureDefinition>,
  input: FishingCastInput,
) {
  const capabilities = new Set([
    ...(input.rod.capabilities ?? []),
    ...(input.hook.capabilities ?? []),
  ]);
  return habitat.population
    .map(({ creatureId, baseWeight }) => ({
      creature: creatures.get(creatureId)!,
      baseWeight,
    }))
    .filter(({ creature }) =>
      (creature.requirements ?? []).every((requirement) =>
        requirement.kind === "capability"
          ? capabilities.has(requirement.id)
          : input.baitId === requirement.id,
      ),
    );
}

function affinityFactor(creature: CreatureDefinition, affinity?: Affinity) {
  if (affinity === undefined) return 1;
  const matches =
    affinity.kind === "creature"
      ? creature.id === affinity.id
      : creature.tags?.includes(affinity.id);
  return matches ? affinity.multiplier : 1;
}

/** Computes the local depletion factor shared by cast odds and the abundance meter. */
export function getAbundanceMultiplier(
  habitat: HabitatDefinition,
  catches: number,
) {
  const { minimumMultiplier, halfDepletionCatches } = habitat.abundance;
  return (
    minimumMultiplier +
    (1 - minimumMultiplier) / (1 + catches / halfDepletionCatches)
  );
}

/** Evaluates the same distribution used by the resolver, without drawing randomness. */
export function getFishingCastProbabilities(
  ecology: FishingEcology,
  input: FishingCastInput,
) {
  const { habitat, bait, creatures } = validateCast(ecology, input);
  const eligible = getEligiblePopulation(habitat, creatures, input);
  const abundanceMultiplier = getAbundanceMultiplier(
    habitat,
    input.ordinaryCatches,
  );
  const biteProbability =
    eligible.length === 0
      ? 0
      : Math.min(
          1,
          habitat.baseBiteChance *
            (input.rod.biteMultiplier ?? 1) *
            (input.hook.biteMultiplier ?? 1) *
            (bait?.biteMultiplier ?? 1) *
            abundanceMultiplier,
        );

  const luckFactor = Math.min(1 + input.luckBonus, MAX_FACTOR);
  const weighted = eligible.map(({ creature, baseWeight }) => ({
    creature,
    weight:
      baseWeight *
      affinityFactor(creature, input.rod.affinity) *
      affinityFactor(creature, input.hook.affinity) *
      affinityFactor(creature, bait?.affinity) *
      (creature.benefitsFromLuck ? luckFactor : 1),
  }));
  // Sum small weights first so a small positive interval is not lost after a large one.
  weighted.sort((left, right) => left.weight - right.weight);
  const total = weighted.reduce((sum, { weight }) => sum + weight, 0);
  let cumulative = 0;
  const outcomes = weighted.map(({ creature, weight }) => {
    cumulative += weight;
    const conditionalProbability = weight / total;
    return {
      kind: creature.kind,
      creatureId: creature.id,
      conditionalProbability,
      probability: biteProbability * conditionalProbability,
      selectionCutoff: cumulative / total,
    };
  });

  const rodPreservation = input.rod.baitPreservationChance ?? 0;
  const hookPreservation = input.hook.baitPreservationChance ?? 0;
  const baitPreservationProbability =
    input.baitId === null
      ? null
      : rodPreservation + (1 - rodPreservation) * hookPreservation;

  return {
    biteProbability,
    emptyProbability: 1 - biteProbability,
    outcomes,
    baitPreservationProbability,
  };
}

function draw(random: () => number) {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new RangeError("Fishing random rolls must be in [0, 1).");
  }
  return value;
}

/**
 * Validates definitions and input before drawing from the caller's random source.
 * Draws bite for a nonempty pool, selection on a bite, then preservation if
 * baited (even on a miss or empty pool). Each draw must be uniform in [0, 1).
 * Thresholds are exclusive. This returns intent without applying any rewards.
 */
export function resolveFishingCast(
  ecology: FishingEcology,
  input: FishingCastInput,
  random: () => number,
): FishingCastOutcome {
  const { biteProbability, outcomes, baitPreservationProbability } =
    getFishingCastProbabilities(ecology, input);
  let outcome: CreatureOutcome | { kind: "empty" } = { kind: "empty" };
  if (outcomes.length > 0 && draw(random) < biteProbability) {
    const selectionRoll = draw(random);
    const selected = outcomes.find(
      ({ selectionCutoff }) => selectionRoll < selectionCutoff,
    )!;
    outcome = { kind: selected.kind, creatureId: selected.creatureId };
  }
  const bait =
    baitPreservationProbability === null
      ? "unbaited"
      : draw(random) < baitPreservationProbability
        ? "preserve"
        : "consume";
  return { ...outcome, bait };
}
