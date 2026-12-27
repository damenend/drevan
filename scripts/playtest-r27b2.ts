import type { CharacterClass } from "../src/db/schema";
import { architectsSignet, ruinsEquipment } from "../src/db/ruins-loot-catalog";
import { aquaticProfiles } from "../src/db/fishing-encounters";
import {
  createTrainingDummy,
  getEffectiveSpeed,
  simulateBattle,
  type Combatant,
  type EnemyCombatant,
} from "../src/services/combat/battle";
import {
  calculateEquipmentLoadout,
  type EquipmentModifier,
} from "../src/services/inventory/equipment-stats";
import { getProgression } from "../src/services/character/progression";
import {
  getRuinsEncounter,
  ruinsEnemies,
  generateRuinsEnemies,
} from "../src/services/ruins/map";
import { getRuinsFloor } from "../src/services/ruins/floors";
import { classPassives } from "./r27b1-combat";
import { seededRandom } from "./seeded-random";

const samples = 1000;
const levels = [3, 5, 10, 15, 25, 27, 50];
const classes = ["unaligned", "melee", "ranged", "caster"] as const;
const stages = ["A", "B", "C", "D", "E"] as const;
type Stage = (typeof stages)[number];
const specializations = {
  melee: { effect: "iron_resolve_mitigation_bonus", points: [300, 1000, 500] },
  ranged: {
    effect: "piercing_shot_penetration_bonus",
    points: [1000, 2500, 1500],
  },
  caster: { effect: "arcane_surge_chance_bonus", points: [500, 2000, 1000] },
} as const;

function startXp(level: number) {
  let xp = 0;
  for (let current = 1; current < level; current++)
    xp += getProgression(xp).nextLevelXp!;
  return xp;
}

function build(
  level: number,
  klass: CharacterClass,
  stage: Stage,
  extra?: EquipmentModifier,
  signetOnly = false,
): Combatant {
  const equipment = signetOnly
    ? []
    : [
        ruinsEquipment
          .filter((item) => item.type === "weapon" && item.level <= level)
          .at(-1)!,
        ruinsEquipment
          .filter((item) => item.type === "armor" && item.level <= level)
          .at(-1)!,
      ];
  const specialization =
    klass === "unaligned" ? undefined : specializations[klass];
  const tuningIndex = stages.indexOf(stage) - 2;
  const tuning =
    specialization && tuningIndex >= 0
      ? [
          {
            effect: specialization.effect,
            value: specialization.points[tuningIndex],
          },
        ]
      : [];
  const {
    stats: { maxHp, ...stats },
    passive,
    aptitudeGear,
  } = calculateEquipmentLoadout(
    startXp(level),
    [
      ...equipment,
      ...(signetOnly ? [architectsSignet] : []),
      { equipmentModifiers: [...tuning, ...(extra ? [extra] : [])] },
    ],
    klass,
  );
  return {
    name: klass,
    hp: maxHp,
    ...stats,
    passive: stage === "A" ? classPassives[klass] : passive,
    criticalChanceBonus: aptitudeGear.direct.dexterity / 10_000,
  };
}

function stats(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    mean: Number(
      (values.reduce((a, b) => a + b, 0) / values.length).toFixed(4),
    ),
    p10: sorted[Math.ceil(values.length * 0.1) - 1],
    p50: sorted[Math.ceil(values.length * 0.5) - 1],
    p90: sorted[Math.ceil(values.length * 0.9) - 1],
  };
}

function interval(wins: number) {
  const p = wins / samples;
  const z = 1.96;
  const offset = z ** 2 / samples;
  const width = z * Math.sqrt((p * (1 - p) + offset / 4) / samples);
  return [-width, width].map((delta) =>
    Number(((p + offset / 2 + delta) / (1 + offset)).toFixed(5)),
  );
}

type Encounter = { enemy: EnemyCombatant; gold: number; xp: number };
function ruin({
  enemy,
  goldReward,
  xpReward,
}: (typeof ruinsEnemies)[number]): Encounter {
  return { enemy, gold: (goldReward.min + goldReward.max) / 2, xp: xpReward };
}

function matchup(
  player: Combatant,
  { enemy, gold, xp }: Encounter,
  historical = false,
) {
  const outcomes = { win: 0, loss: 0, draw: 0 };
  const results = Array.from({ length: samples }, (_, i) => {
    const result = simulateBattle(player, enemy, gold, {
      random: seededRandom(270200 + i),
      rollTimingTie: seededRandom(271200 + i),
    });
    outcomes[result.outcome]++;
    const attacks = result.battleLog.filter((entry) => entry.type === "attack");
    const mine = attacks.filter((hit) => hit.actor === "player");
    const theirs = attacks.filter((hit) => hit.actor === "enemy");
    const effects = attacks.flatMap((hit) => hit.passiveEffects ?? []);
    const surges = effects.filter((effect) => effect.id === "arcane-surge");
    return {
      hp: result.playerHp,
      damageDealt: mine.reduce((sum, hit) => sum + hit.damage, 0),
      damageReceived: theirs.reduce((sum, hit) => sum + hit.damage, 0),
      playerAttacks: mine.length,
      enemyAttacks: theirs.length,
      enemyConsecutive: attacks.filter(
        (hit, index) =>
          hit.actor === "enemy" && attacks[index - 1]?.actor === "enemy",
      ).length,
      opens: Number(attacks[0]?.actor === "player"),
      duration: result.elapsedTime,
      criticals: mine.filter((hit) => hit.critical).length,
      enemyCriticals: theirs.filter((hit) => hit.critical).length,
      opportunities:
        player.passive?.id === "iron-resolve"
          ? theirs.length
          : player.passive
            ? mine.length
            : 0,
      passiveEvents: effects.length,
      passiveDamage: effects.reduce(
        (sum, effect) => sum + ("damage" in effect ? effect.damage : 0),
        0,
      ),
      precisionCriticals: effects.filter((effect) => effect.id === "precision")
        .length,
      surgeRollsWon: surges.length,
      surgesDamaging: surges.filter(
        (effect) => "damage" in effect && effect.damage > 0,
      ).length,
      surgesAnnounced: surges.filter(
        (effect) => "damage" in effect && (!historical || effect.damage > 0),
      ).length,
      fightsWithSurge: Number(surges.length > 0),
      restoredWithPotions:
        result.playerHp > 0 ? Math.ceil((player.hp - result.playerHp) / 10) : 0,
      gold: result.goldEarned,
      xp: result.outcome === "win" ? xp : 0,
    };
  });
  const metrics = Object.fromEntries(
    Object.keys(results[0]).map((name) => [
      name,
      stats(results.map((row) => row[name as keyof typeof row])),
    ]),
  );
  return { outcomes, win95: interval(outcomes.win), metrics };
}

const dummy = (level: number) => ({
  enemy: createTrainingDummy(level),
  gold: 10 * level,
  xp: 10 * level,
});
const prototype = {
  name: "Synthetic target",
  hp: 95,
  attackPower: 18,
  speed: 7,
};
const synthetic = [0, 2, 10, 20, 40, 100].map((defense) => ({
  enemy: { ...prototype, name: `Synthetic Defense ${defense}`, defense },
  gold: 0,
  xp: 0,
}));
const aquatic = Object.entries(aquaticProfiles).map(([name, profile]) => ({
  enemy: { name, ...profile.enemy },
  gold: profile.gold,
  xp: profile.xp,
}));

// A controlled fight-order model with real generated ordinary populations and fixed HP/recovery
// rules. Traversal, optional encounters, drops, clear bonuses and level-ups are omitted.
function trip(player: Combatant, floorId: "floor-1" | "floor-2") {
  let completions = 0;
  const observations = Array.from({ length: samples }, (_, index) => {
    const seed = 272200 + index;
    const floor = getRuinsFloor(floorId)!;
    const population = generateRuinsEnemies(seededRandom(seed), floor)
      .filter(({ enemyId }) => !getRuinsEncounter(enemyId).classification)
      .toSorted((a, b) => a.tile - b.tile);
    let hp = player.hp;
    let potions = 0;
    let wins = 0;
    let gold = 0;
    let xp = 0;
    for (const [round, { enemyId }] of population.entries()) {
      while (hp < player.hp * 0.75 && potions < 8) {
        hp = Math.min(player.hp, hp + 10);
        potions++;
      }
      const encounter = ruin(getRuinsEncounter(enemyId));
      const result = simulateBattle(
        { ...player, hp },
        encounter.enemy,
        encounter.gold,
        {
          random: seededRandom(seed + samples * (round + 1)),
        },
      );
      hp = result.playerHp;
      if (result.outcome !== "win") break;
      wins++;
      gold += result.goldEarned;
      xp += encounter.xp;
    }
    completions += Number(wins === population.length);
    return {
      hp,
      potions,
      wins,
      gold,
      xp,
      goldAfterPotions: gold - 5 * potions,
    };
  });
  return {
    completions,
    completion95: interval(completions),
    metrics: Object.fromEntries(
      Object.keys(observations[0]).map((name) => [
        name,
        stats(observations.map((row) => row[name as keyof typeof row])),
      ]),
    ),
  };
}

const matrix = levels.flatMap((level) =>
  classes.flatMap((klass) =>
    (klass === "unaligned" ? stages.slice(0, 2) : stages).flatMap((stage) => {
      const player = build(level, klass, stage);
      return [
        dummy(level),
        ...ruinsEnemies.map(ruin),
        ...aquatic,
        ...(level === 15 ? synthetic : []),
      ].map((encounter) => ({
        level,
        klass,
        stage,
        opponent: encounter.enemy.name,
        defense: encounter.enemy.defense,
        ...matchup(player, encounter, stage === "A"),
      }));
    }),
  ),
);
const trips = [3, 5, 10, 15].flatMap((level) =>
  classes.flatMap((klass) =>
    (klass === "unaligned" ? stages.slice(0, 2) : stages).flatMap((stage) =>
      (["floor-1", "floor-2"] as const).map((floor) => ({
        level,
        klass,
        stage,
        floor,
        ...trip(build(level, klass, stage), floor),
      })),
    ),
  ),
);

const signetAudit = [5, 7, 10, 15, 20].flatMap((speed) =>
  (["A", "B"] as const).map((stage) => {
    const encounter = dummy(25);
    const effectiveSpeed = getEffectiveSpeed(speed);
    const enemySpeed = getEffectiveSpeed(encounter.enemy.speed);
    return {
      speed,
      effectiveSpeed,
      enemySpeed,
      initiative: effectiveSpeed / (effectiveSpeed + enemySpeed),
      attackRatio: effectiveSpeed / enemySpeed,
      stage,
      ...matchup(
        { ...build(27, "caster", stage, undefined, true), speed },
        encounter,
        stage === "A",
      ),
    };
  }),
);

const accessoryChoices = [
  { effect: "attack_power", value: 2 },
  { effect: "defense", value: 5 },
  { effect: "max_hp", value: 6 },
  { effect: "speed", value: 2 },
  { effect: "critical_chance_bonus", value: 500 },
] as const;
const budgets = classes
  .filter((klass) => klass !== "unaligned")
  .flatMap((klass) =>
    [10, 27, 50].flatMap((level) =>
      (["B", "C", ...accessoryChoices] as const).flatMap((choice) => {
        const player = build(
          level,
          klass,
          typeof choice === "string" ? choice : "B",
          typeof choice === "string" ? undefined : choice,
        );
        return [
          dummy(level === 27 ? 25 : level),
          ...synthetic,
          ...aquatic.filter(({ enemy }) => enemy.name === "ferrite-leviathan"),
        ].map((encounter) => ({
          level,
          klass,
          choice,
          opponent: encounter.enemy.name,
          ...matchup(player, encounter),
        }));
      }),
    ),
  );
// Production level-50 Sword +10 and Armor +10 from the merchant tier schedule.
const highLevelCatalog = classes.flatMap((klass) =>
  (["A", "B", "D"] as const).flatMap((stage) => {
    const player = {
      ...build(50, klass, stage),
      attackPower: 59 + 18,
      defense: 16,
    };
    return [
      dummy(50),
      ...aquatic.filter(({ enemy }) => enemy.name === "vortex-hydra"),
    ].map((encounter) => ({
      klass,
      stage,
      opponent: encounter.enemy.name,
      ...matchup(player, encounter, stage === "A"),
    }));
  }),
);
const rounding = (["A", "B"] as const).map((stage) => ({
  stage,
  ...matchup(
    { ...build(3, "caster", stage), attackPower: 1 },
    { enemy: { ...prototype, defense: 20 }, gold: 0, xp: 0 },
    stage === "A",
  ),
}));
console.log(
  JSON.stringify({
    samples,
    matrix,
    trips,
    signetAudit,
    budgets,
    highLevelCatalog,
    rounding,
  }),
);
