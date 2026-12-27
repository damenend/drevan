import assert from "node:assert/strict";
import { test } from "node:test";
import { seededRandom } from "../scripts/fixtures/seeded-random";
import {
  emptyAptitudeRanks,
  getAptitudeEffects,
} from "../src/services/character/aptitude-effects";
import {
  getFishingCastProbabilities,
  resolveFishingCast,
  type FishingCastInput,
  type FishingEcology,
} from "../src/services/fishing/ecology";

const ecology = {
  creatures: [
    { id: "minnow", kind: "ordinary", rarity: "common", tags: ["shoal"] },
    {
      id: "glass-ray",
      kind: "ordinary",
      rarity: "rare",
      benefitsFromLuck: true,
    },
    { id: "angler", kind: "hostile", rarity: "rare" },
    {
      id: "glowback",
      kind: "peaceful",
      rarity: "legendary",
      requirements: [
        { kind: "capability", id: "deep" },
        { kind: "capability", id: "current" },
        { kind: "bait", id: "luminous" },
      ],
    },
    { id: "pond-skater", kind: "ordinary", rarity: "common" },
  ],
  habitats: [
    {
      id: "channel",
      baseBiteChance: 0.5,
      abundance: { minimumMultiplier: 0.25, halfDepletionCatches: 6 },
      population: [
        { creatureId: "minnow", baseWeight: 4 },
        { creatureId: "glass-ray", baseWeight: 2 },
        { creatureId: "angler", baseWeight: 1 },
        { creatureId: "glowback", baseWeight: 1 },
      ],
    },
    {
      id: "pond",
      baseBiteChance: 0.8,
      abundance: { minimumMultiplier: 0.125, halfDepletionCatches: 1 },
      population: [{ creatureId: "pond-skater", baseWeight: 1 }],
    },
  ],
  capabilities: ["deep", "current"],
  baits: [
    { id: "luminous" },
    {
      id: "shoal-bait",
      affinity: { kind: "tag", id: "shoal", multiplier: 0.5 },
    },
    {
      id: "plain",
      biteMultiplier: 2,
      affinity: { kind: "creature", id: "glowback", multiplier: 3 },
    },
  ],
} as const satisfies FishingEcology;

const unbaited: FishingCastInput = {
  habitatId: "channel",
  rod: {},
  hook: {},
  baitId: null,
  ordinaryCatches: 0,
  luckBonus: 0,
};
const prepared: FishingCastInput = {
  ...unbaited,
  rod: { capabilities: ["deep"], baitPreservationChance: 0.25 },
  hook: { capabilities: ["current"] },
  baitId: "luminous",
};

function resolve(
  input: FishingCastInput,
  rolls: number[],
  definitions: FishingEcology = ecology,
) {
  const draws = rolls.values();
  const result = resolveFishingCast(definitions, input, () => {
    const next = draws.next();
    assert.equal(next.done, false, "unexpected random draw");
    return next.value;
  });
  assert.equal(draws.next().done, true, "unused random draw");
  return result;
}

function shares(
  input: FishingCastInput,
  definitions: FishingEcology = ecology,
) {
  return Object.fromEntries(
    getFishingCastProbabilities(definitions, input).outcomes.map(
      ({ creatureId, conditionalProbability }) => [
        creatureId,
        conditionalProbability,
      ],
    ),
  );
}

test("eligibility is habitat-local and all capability and bait requirements must pass", () => {
  assert.deepEqual(Object.keys(shares(unbaited)).sort(), [
    "angler",
    "glass-ray",
    "minnow",
  ]);
  for (const incomplete of [
    { ...prepared, rod: {} },
    { ...prepared, hook: {} },
    { ...prepared, baitId: null },
    { ...prepared, baitId: "plain" }, // Even an affinity for Glowback does not qualify.
  ]) {
    assert.equal(shares(incomplete).glowback, undefined);
  }
  assert.equal(shares(prepared).glowback, 1 / 8);
  assert.deepEqual(shares({ ...prepared, habitatId: "pond" }), {
    "pond-skater": 1,
  });
});

test("empty pools are valid and only draw for bait if selected", () => {
  const [channel] = ecology.habitats;
  const empty: FishingEcology = {
    ...ecology,
    habitats: [
      { ...channel, population: [{ creatureId: "glowback", baseWeight: 1 }] },
      { ...channel, id: "empty-pond", population: [] },
    ],
  };
  assert.deepEqual(getFishingCastProbabilities(empty, unbaited), {
    biteProbability: 0,
    emptyProbability: 1,
    outcomes: [],
    baitPreservationProbability: null,
  });
  assert.deepEqual(resolve(unbaited, [], empty), {
    kind: "empty",
    bait: "unbaited",
  });
  assert.deepEqual(resolve({ ...unbaited, baitId: "plain" }, [0], empty), {
    kind: "empty",
    bait: "consume",
  });
  assert.deepEqual(
    resolve({ ...unbaited, habitatId: "empty-pond" }, [], empty),
    {
      kind: "empty",
      bait: "unbaited",
    },
  );
});

test("single eligible outcome uses the same draw order and exclusive bite boundary", () => {
  const single = { ...unbaited, habitatId: "pond" };
  assert.deepEqual(resolve(single, [0.8]), { kind: "empty", bait: "unbaited" });
  assert.deepEqual(resolve(single, [0.799999, 1 - Number.EPSILON / 2]), {
    kind: "ordinary",
    creatureId: "pond-skater",
    bait: "unbaited",
  });
});

test("all three kinds share normalized probabilities and exact selection boundaries", () => {
  const distribution = getFishingCastProbabilities(ecology, prepared);
  assert.equal(distribution.emptyProbability, 0.5);
  assert.equal(
    distribution.outcomes.reduce(
      (sum, result) => sum + result.conditionalProbability,
      0,
    ),
    1,
  );
  assert.equal(
    distribution.outcomes.reduce(
      (sum, result) => sum + result.probability,
      distribution.emptyProbability,
    ),
    1,
  );

  for (const [roll, kind, creatureId] of [
    [0, "hostile", "angler"],
    [0.125 - Number.EPSILON, "hostile", "angler"],
    [0.125, "peaceful", "glowback"],
    [0.25 - Number.EPSILON, "peaceful", "glowback"],
    [0.25, "ordinary", "glass-ray"],
    [0.5 - Number.EPSILON, "ordinary", "glass-ray"],
    [0.5, "ordinary", "minnow"],
    [1 - Number.EPSILON / 2, "ordinary", "minnow"],
  ] as const) {
    assert.deepEqual(resolve(prepared, [0, roll, 0.25]), {
      kind,
      creatureId,
      bait: "consume",
    });
  }
});

test("bite factors combine before saturation and do not change conditional shares", () => {
  const modified = {
    ...unbaited,
    rod: { biteMultiplier: 10 },
    hook: { biteMultiplier: 0.125 },
    baitId: "plain",
    ordinaryCatches: 6, // Abundance 0.625.
  };
  assert.equal(
    getFishingCastProbabilities(ecology, modified).biteProbability,
    0.78125,
  );
  assert.deepEqual(shares(modified), shares(unbaited));
  assert.equal(
    getFishingCastProbabilities(ecology, { ...modified, ordinaryCatches: 0 })
      .biteProbability,
    1,
  );
});

test("affinities multiply only the weights of eligible matching creatures", () => {
  const targeted = {
    ...unbaited,
    rod: { affinity: { kind: "tag", id: "shoal", multiplier: 2 } },
    hook: { affinity: { kind: "creature", id: "minnow", multiplier: 3 } },
  } as const;
  assert.deepEqual(shares(targeted), {
    minnow: 24 / 27,
    "glass-ray": 2 / 27,
    angler: 1 / 27,
  });
  assert.ok(shares(targeted).minnow! > shares(unbaited).minnow!);
  assert.deepEqual(shares({ ...targeted, baitId: "shoal-bait" }), {
    minnow: 12 / 15,
    "glass-ray": 2 / 15,
    angler: 1 / 15,
  });
});

test("effective Luck boosts only explicitly designated outcomes and is bounded", () => {
  const { rareRewardBonus } = getAptitudeEffects(
    { ...emptyAptitudeRanks, luck: 5 },
    { ranks: emptyAptitudeRanks, direct: emptyAptitudeRanks },
  );
  const lucky = { ...prepared, luckBonus: rareRewardBonus };
  const baseline = shares(prepared);
  const improved = shares(lucky);
  assert.equal(improved["glass-ray"], 2.75 / 8.75);
  assert.equal(improved.angler, 1 / 8.75);
  assert.equal(improved.angler, improved.glowback);
  assert.ok(improved.angler! < baseline.angler!);
  assert.ok(improved["glass-ray"]! > baseline["glass-ray"]!);
  assert.equal(
    getFishingCastProbabilities(ecology, lucky).biteProbability,
    0.5,
  );
  assert.deepEqual(
    shares({ ...prepared, luckBonus: 99 }),
    shares({ ...prepared, luckBonus: Number.MAX_VALUE }),
  );
});

test("ordinary catches monotonically deplete bite chance toward a positive floor", () => {
  const counts = [0, 1, 6, 100, 100_000, Number.MAX_SAFE_INTEGER, 0];
  const bites = counts.map((ordinaryCatches) => {
    const input = { ...prepared, ordinaryCatches };
    assert.deepEqual(shares(input), shares(prepared));
    return getFishingCastProbabilities(ecology, input).biteProbability;
  });
  assert.equal(bites[0], 0.5);
  assert.equal(bites[2], 0.3125);
  for (let index = 1; index <= 5; index++) {
    assert.ok(bites[index]! < bites[index - 1]! && bites[index]! >= 0.125);
  }
  assert.equal(bites[6], bites[0]);
});

test("extreme valid weights and modifiers retain positive ordinary intervals", () => {
  const [channel] = ecology.habitats;
  const definitions = {
    ...ecology,
    habitats: [
      {
        ...channel,
        baseBiteChance: 1e-12,
        abundance: { minimumMultiplier: 1e-6, halfDepletionCatches: 1 },
        population: [
          { creatureId: "glass-ray", baseWeight: 1e100 },
          { creatureId: "minnow", baseWeight: 1e-100 },
        ],
      },
    ],
  };
  const input: FishingCastInput = {
    ...unbaited,
    ordinaryCatches: Number.MAX_SAFE_INTEGER,
    luckBonus: Number.MAX_VALUE,
    rod: {
      biteMultiplier: 0.01,
      affinity: { kind: "tag", id: "shoal", multiplier: 0.01 },
    },
    hook: {
      biteMultiplier: 0.01,
      affinity: { kind: "creature", id: "glass-ray", multiplier: 100 },
    },
  };
  const model = getFishingCastProbabilities(definitions, input);
  assert.ok(model.biteProbability > 0 && model.biteProbability < 1e-21);
  assert.equal(model.outcomes[0]?.creatureId, "minnow");
  const small = model.outcomes[0]!;
  assert.ok(small.probability > 0 && small.selectionCutoff > 0);
  assert.ok(
    model.outcomes.every(({ probability }) => Number.isFinite(probability)),
  );
  assert.equal(model.outcomes[1]?.selectionCutoff, 1);
  assert.deepEqual(resolve(input, [0, 0], definitions), {
    kind: "ordinary",
    creatureId: "minnow",
    bait: "unbaited",
  });
  assert.deepEqual(resolve(input, [0, small.selectionCutoff], definitions), {
    kind: "ordinary",
    creatureId: "glass-ray",
    bait: "unbaited",
  });
});

test("bait preservation combines rod and hook and is evaluated after a miss", () => {
  const input = { ...prepared, hook: { baitPreservationChance: 0.5 } };
  assert.equal(
    getFishingCastProbabilities(ecology, input).baitPreservationProbability,
    0.625,
  );
  assert.deepEqual(resolve(input, [0.5, 0.625 - Number.EPSILON]), {
    kind: "empty",
    bait: "preserve",
  });
  assert.deepEqual(resolve(input, [0.5, 0.625]), {
    kind: "empty",
    bait: "consume",
  });
  assert.deepEqual(
    resolve({ ...input, rod: { baitPreservationChance: 1 } }, [
      0.5,
      1 - Number.EPSILON / 2,
    ]),
    { kind: "empty", bait: "preserve" },
  );
  assert.deepEqual(resolve({ ...input, rod: {}, hook: {} }, [0.5, 0]), {
    kind: "empty",
    bait: "consume",
  });
  assert.deepEqual(resolve({ ...input, baitId: null }, [0.5]), {
    kind: "empty",
    bait: "unbaited",
  });
});

test("malformed ecological definitions fail before any random draw", () => {
  const [channel] = ecology.habitats;
  const [minnow] = ecology.creatures;
  const malformed: [unknown, RegExp][] = [
    [{ creatures: [minnow, minnow] }, /Duplicate creature/],
    [{ habitats: [channel, channel] }, /Duplicate habitat/],
    [{ capabilities: ["deep", "deep"] }, /Duplicate capability/],
    [{ baits: [{ id: "luminous" }, { id: "luminous" }] }, /Duplicate bait/],
    [
      { creatures: [{ ...minnow, id: "a space" }] },
      /Invalid creature identifier/,
    ],
    [
      { creatures: [{ ...minnow, kind: "treasure" }] },
      /Unsupported creature outcome/,
    ],
    [
      { creatures: [{ ...minnow, rarity: "special" }] },
      /Unsupported creature rarity/,
    ],
    [
      { creatures: [{ ...minnow, benefitsFromLuck: true }] },
      /Invalid Luck designation/,
    ],
    [
      { creatures: [{ ...minnow, tags: "a" }] },
      /Expected an array of creature tag/,
    ],
    [
      {
        creatures: [
          { ...minnow, requirements: [{ kind: "weather", id: "rain" }] },
        ],
      },
      /Unsupported eligibility requirement/,
    ],
    [
      {
        creatures: [
          { ...minnow, requirements: [{ kind: "capability", id: "missing" }] },
        ],
      },
      /Unknown required capability/,
    ],
    [
      {
        creatures: [
          { ...minnow, requirements: [{ kind: "bait", id: "missing" }] },
        ],
      },
      /Unknown required bait/,
    ],
    [
      {
        creatures: [
          {
            ...minnow,
            requirements: [
              { kind: "bait", id: "plain" },
              { kind: "bait", id: "luminous" },
            ],
          },
        ],
      },
      /Multiple required baits/,
    ],
    [
      {
        habitats: [
          {
            ...channel,
            population: [channel.population[0], channel.population[0]],
          },
        ],
      },
      /Duplicate population creature/,
    ],
    [
      {
        habitats: [
          {
            ...channel,
            population: [{ creatureId: "missing", baseWeight: 1 }],
          },
        ],
      },
      /Unknown population creature/,
    ],
    ...[0, -1, 1e101, NaN, Infinity].map((baseWeight): [unknown, RegExp] => [
      {
        habitats: [
          { ...channel, population: [{ creatureId: "minnow", baseWeight }] },
        ],
      },
      /Invalid base weight/,
    ]),
    [{ habitats: [{ ...channel, baseBiteChance: 1.1 }] }, /Invalid base bite/],
    [
      {
        habitats: [
          {
            ...channel,
            abundance: { ...channel.abundance, minimumMultiplier: 0 },
          },
        ],
      },
      /Invalid minimum abundance/,
    ],
    [
      {
        habitats: [
          {
            ...channel,
            abundance: { ...channel.abundance, halfDepletionCatches: 1.5 },
          },
        ],
      },
      /Invalid abundance half-depletion/,
    ],
    [
      { baits: [{ id: "luminous", biteMultiplier: Infinity }] },
      /Invalid bite multiplier/,
    ],
    [
      {
        baits: [
          {
            id: "luminous",
            affinity: { kind: "tag", id: "missing", multiplier: 2 },
          },
        ],
      },
      /Unknown affinity tag/,
    ],
  ];
  for (const [overrides, error] of malformed) {
    const invalid = { ...ecology, ...(overrides as Partial<FishingEcology>) };
    assert.throws(
      () =>
        resolveFishingCast(invalid, unbaited, () =>
          assert.fail("random draw before validation"),
        ),
      error,
    );
  }
});

test("invalid loadouts, counts, modifiers and random values fail explicitly", () => {
  const invalid: [Partial<FishingCastInput>, RegExp][] = [
    [{ habitatId: "missing" }, /Unknown habitat/],
    [{ baitId: "missing" }, /Unknown selected bait/],
    [{ rod: { capabilities: ["missing"] } }, /Unknown equipment capability/],
    [
      { rod: { affinity: { kind: "creature", id: "missing", multiplier: 2 } } },
      /Unknown affinity creature/,
    ],
    [
      { rod: { affinity: { kind: "tag", id: "shoal", multiplier: 0.009 } } },
      /Invalid affinity multiplier/,
    ],
    [{ rod: { biteMultiplier: 101 } }, /Invalid bite multiplier/],
    [{ hook: { baitPreservationChance: 1.1 } }, /Invalid bait preservation/],
    [{ ordinaryCatches: -1 }, /Invalid ordinary catch count/],
    [
      { ordinaryCatches: Number.MAX_SAFE_INTEGER + 1 },
      /Invalid ordinary catch count/,
    ],
    [{ luckBonus: NaN }, /Invalid effective Luck/],
    [{ luckBonus: Infinity }, /Invalid effective Luck/],
    [{ luckBonus: -0.1 }, /Invalid effective Luck/],
  ];
  for (const [input, error] of invalid) {
    assert.throws(
      () =>
        resolveFishingCast(ecology, { ...unbaited, ...input }, () =>
          assert.fail("random draw before validation"),
        ),
      error,
    );
  }
  for (const roll of [-0.01, 1, NaN, Infinity]) {
    assert.throws(
      () => resolveFishingCast(ecology, unbaited, () => roll),
      /Fishing random rolls/,
    );
  }
});

test("identical seeded inputs reproduce the complete outcome stream", () => {
  const sample = (random: () => number) =>
    Array.from({ length: 256 }, () =>
      resolveFishingCast(ecology, prepared, random),
    );
  assert.deepEqual(sample(seededRandom(241)), sample(seededRandom(241)));
});

test("seeded cast frequencies agree with independent analytical expectations", () => {
  const sampleSize = 50_000;
  for (const [ordinaryCatches, biteChance, seed] of [
    [0, 0.5, 418],
    [6, 0.3125, 627],
  ] as const) {
    const random = seededRandom(seed);
    const counts = new Map<string, number>();
    const input = { ...prepared, ordinaryCatches };
    for (let index = 0; index < sampleSize; index++) {
      const result = resolveFishingCast(ecology, input, random);
      const key = result.kind === "empty" ? "empty" : result.creatureId;
      counts.set(key, (counts.get(key) ?? 0) + 1);
      if (result.bait === "preserve")
        counts.set("preserve", (counts.get("preserve") ?? 0) + 1);
    }
    const expected = {
      empty: 1 - biteChance,
      minnow: biteChance / 2,
      "glass-ray": biteChance / 4,
      angler: biteChance / 8,
      glowback: biteChance / 8,
      preserve: 0.25,
    };
    for (const [key, probability] of Object.entries(expected)) {
      // Each marginal count is binomial. Six standard deviations leave ample
      // headroom across the fixed set of comparisons, including the rarest case.
      const tolerance =
        6 * Math.sqrt(sampleSize * probability * (1 - probability));
      const observed = counts.get(key) ?? 0;
      const mean = sampleSize * probability;
      assert.ok(
        Math.abs(observed - mean) <= tolerance,
        `${key} at ${ordinaryCatches} catches: ${observed} vs ${mean}`,
      );
    }
  }
});
