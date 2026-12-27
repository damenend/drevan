import { classPassives as historicalPassives } from "../scripts/fixtures/legacy-combat";
import { formatBattleModifiers } from "../src/presentation/battle";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createTrainingDummy,
  MAX_TRAINING_LEVEL,
  simulateBattle,
  type Combatant,
} from "../src/services/combat/battle";
import { getClassPassive } from "../src/services/character/class-passives";

const player: Combatant = {
  name: "Player",
  hp: 100,
  attackPower: 10,
  speed: 1,
  defense: 0,
};

const enemy: Combatant = { ...player, name: "Enemy" };

function openingAttack(
  attacker: Combatant,
  defender: Combatant,
  actor: "player" | "enemy",
  ...damageRolls: number[]
) {
  const rolls = [actor === "player" ? 0 : 0.75, ...damageRolls];
  const target = { ...defender, hp: 1 };
  const [first, second] =
    actor === "player" ? [attacker, target] : [target, attacker];
  const { battleLog } = simulateBattle(first, second, 0, {
    random: () => {
      const roll = rolls.shift();
      assert.ok(roll !== undefined, "Unexpected combat roll");
      return roll;
    },
  });
  assert.equal(rolls.length, 0);
  const attacks = battleLog.filter((entry) => entry.type === "attack");
  assert.equal(attacks.length, 1);
  assert.equal(attacks[0].actor, actor);
  return attacks[0];
}

test("Iron Resolve reduces damage for the defender after Defense", () => {
  const attacker = { ...enemy, attackPower: 60 };
  const defender = { ...player, defense: 10 };
  const normal = openingAttack(attacker, defender, "enemy", 0, 0.5);
  assert.equal(normal.damage, 21);
  assert.equal(normal.passiveEffects, undefined);

  const vanguard = { ...defender, passive: getClassPassive("melee") };
  const reduced = openingAttack(attacker, vanguard, "enemy", 0, 0.5);
  assert.equal(reduced.damage, 19);
  assert.deepEqual(reduced.passiveEffects, [
    { id: "iron-resolve", name: "Iron Resolve", damage: 2 },
  ]);
  const minimum = openingAttack(
    { ...attacker, attackPower: 1 },
    vanguard,
    "enemy",
    0,
    0.5,
  );
  assert.equal(minimum.damage, 1);
  assert.equal(minimum.passiveEffects, undefined);
});

test("Precision only appears in the log when its bonus turns a roll critical", () => {
  const ranger = { ...player, passive: historicalPassives.ranged };
  const unaligned = { ...player, passive: undefined };
  const ordinary = openingAttack(unaligned, enemy, "player", 0, 0.05);
  assert.equal(ordinary.critical, false);
  assert.equal(ordinary.damage, 5);
  assert.equal(ordinary.passiveEffects, undefined);

  const natural = openingAttack(ranger, enemy, "player", 0, 0.049);
  assert.equal(natural.critical, true);
  assert.equal(natural.damage, 8);
  assert.equal(natural.passiveEffects, undefined);

  const precise = openingAttack(ranger, enemy, "enemy", 0, 0.05);
  assert.equal(precise.critical, true);
  assert.equal(precise.damage, 8);
  assert.deepEqual(precise.passiveEffects, [
    { id: "precision", name: "Precision" },
  ]);

  assert.equal(
    formatBattleModifiers(precise),
    "Critical hit · Precision (made this hit critical)",
  );

  const missed = openingAttack(ranger, enemy, "player", 0, 0.1);
  assert.equal(missed.critical, false);
  assert.equal(missed.damage, 5);
  assert.equal(missed.passiveEffects, undefined);
});

test("Arcane Surge rolls once per attack and records its damage after mitigation", () => {
  const arcanist = {
    ...player,
    attackPower: 20,
    passive: getClassPassive("caster"),
  };
  const vanguard = { ...enemy, defense: 10, passive: getClassPassive("melee") };
  const surged = openingAttack(arcanist, vanguard, "player", 0, 0, 0.199);
  assert.equal(surged.critical, true);
  assert.equal(surged.damage, 12);
  assert.deepEqual(surged.passiveEffects, [
    { id: "arcane-surge", name: "Arcane Surge", damage: 2 },
    { id: "iron-resolve", name: "Iron Resolve", damage: 1 },
  ]);

  const missed = openingAttack(arcanist, vanguard, "player", 0, 0, 0.2);
  assert.equal(missed.damage, 10);
  assert.deepEqual(missed.passiveEffects, [
    { id: "iron-resolve", name: "Iron Resolve", damage: 1 },
  ]);

  const roundedAway = openingAttack(
    { ...arcanist, attackPower: 1 },
    vanguard,
    "player",
    0,
    0.5,
    0,
  );
  assert.equal(roundedAway.damage, 1);
  assert.deepEqual(roundedAway.passiveEffects, [
    { id: "arcane-surge", name: "Arcane Surge", damage: 0 },
  ]);
});

test("training dummies scale from the starter to the highest level", () => {
  assert.deepEqual(createTrainingDummy(1), {
    name: "Training Dummy",
    hp: 10,
    attackPower: 2,
    speed: 2,
    defense: 0,
  });
  assert.equal(createTrainingDummy(3).defense, 0);
  assert.equal(createTrainingDummy(4).defense, 1);
  assert.deepEqual(createTrainingDummy(MAX_TRAINING_LEVEL), {
    name: "Training Dummy",
    hp: 505,
    attackPower: 101,
    speed: 101,
    defense: 25,
  });
});

test("Defense reduces critical damage before final rounding", (t) => {
  const rolls = [0, 0, 0.049]; // Initiative, minimum base damage, critical hit
  t.mock.method(Math, "random", () => rolls.shift());
  const defender = Object.freeze({ ...enemy, hp: 4, defense: 10 });
  const attacker = Object.freeze({ ...player });

  const result = simulateBattle(attacker, defender, 40);

  assert.deepEqual(result.battleLog, [
    { type: "encounter", player: "Player", target: "Enemy" },
    {
      type: "attack",
      player: "Player",
      target: "Enemy",
      damage: 6,
      hp: 0,
      actor: "player",
      critical: true,
    },
    { type: "outcome", result: "win", reward: 40, player: "Player" },
  ]);
  assert.equal(result.startingEnemyHp, 4);
  assert.equal(result.enemyHp, 0);
  assert.equal(result.goldEarned, 40);
});

test("Speed determines the opening odds and later attack frequency", (t) => {
  const rolls = t.mock.method(Math, "random", () => 0.25);

  const result = simulateBattle(
    { ...player, speed: 0, hp: 40 },
    { ...enemy, speed: 3 },
    40,
    { rollTimingTie: () => 0.25 },
  );
  const attacks = result.battleLog.filter((entry) => entry.type === "attack");

  assert.deepEqual(
    attacks.slice(0, 5).map((entry) => entry.actor),
    ["enemy", "player", "enemy", "enemy", "player"],
  );
  assert.equal(rolls.mock.callCount(), 1 + 2 * attacks.length);
  assert.equal(result.playerHp, 0);
  assert.equal(result.goldEarned, 0);
  assert.deepEqual(result.battleLog.at(-1), {
    type: "outcome",
    result: "loss",
    reward: undefined,
    player: "Player",
  });
});

test("combat ends in a draw after 1,000 attacks and damage stays at least 1", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const stats = { hp: 2000, attackPower: 1, defense: 100 };

  const result = simulateBattle(
    { ...player, ...stats },
    { ...enemy, ...stats },
    40,
  );
  const attacks = result.battleLog.filter((entry) => entry.type === "attack");

  assert.equal(attacks.length, 1000);
  assert.ok(attacks.every((entry) => entry.damage === 1));
  assert.deepEqual(result.battleLog.at(-1), {
    type: "outcome",
    result: "draw",
    reward: undefined,
    player: "Player",
  });
  assert.equal(result.goldEarned, 0);
});

test("default timing ties use an even roll and can end a fight before the reply", () => {
  const rolls = [0.75, 0, 0, 0, 0, 0.5, 0, 0];
  const result = simulateBattle(
    { ...player, hp: 10 },
    { ...enemy, hp: 10 },
    0,
    { random: () => rolls.shift() ?? 0, criticalChance: 0 },
  );
  const attacks = result.battleLog.filter((entry) => entry.type === "attack");

  assert.deepEqual(
    attacks.map(({ actor, damage, critical }) => [actor, damage, critical]),
    [
      ["enemy", 5, false],
      ["player", 5, false],
      ["enemy", 5, false],
    ],
  );
  assert.equal(rolls.length, 0);
  assert.equal(result.elapsedTime, 100);
});

test("the simulator rolls at later ties, including rounded intervals", (t) => {
  const rollTimingTie = t.mock.fn(() => 0.75);
  const result = simulateBattle(
    { ...player, speed: 3, hp: 25 },
    { ...enemy, speed: 16.2 },
    0,
    { random: () => 0, criticalChance: 0, rollTimingTie },
  );
  const attacks = result.battleLog.filter((entry) => entry.type === "attack");

  // At 100 / 3, the enemy's fourth attack and the player's second are due.
  // The enemy wins the tie and lands the fifth hit before the next player attack.
  assert.deepEqual(
    attacks.map(({ actor }) => actor),
    ["player", "enemy", "enemy", "enemy", "enemy", "player", "enemy"],
  );
  assert.equal(rollTimingTie.mock.callCount(), 1);
  assert.equal(result.playerHp, 0);
});

test("high raw Speed uses the same curve for opening odds and later intervals", () => {
  const result = simulateBattle(
    { ...player, speed: 20, hp: 100 },
    { ...enemy, speed: 5, hp: 100 },
    0,
    { random: () => 0.7, criticalChance: 0, rollTimingTie: () => 0 },
  );
  const attacks = result.battleLog.filter((entry) => entry.type === "attack");
  // Effective Speed 10 gives odds of 2/3 and an interval of 10.
  assert.deepEqual(
    attacks.slice(0, 5).map((entry) => entry.actor),
    ["enemy", "player", "player", "player", "enemy"],
  );
});

test("the existing half-damage Defense breakpoint stays at 31", () => {
  const hit = openingAttack(
    { ...player, attackPower: 45 },
    { ...enemy, defense: 10 },
    "player",
    0.99,
    0.5,
  );
  assert.equal(hit.damage, 31);
});

test("Frenzy triggers once after crossing half HP and uses rounded Attack Power on later attacks", () => {
  for (const startingHp of [20, 21]) {
    const opponent = Object.freeze({
      ...enemy,
      hp: startingHp,
      ability: "frenzy" as const,
    });
    const defender = { ...player, passive: getClassPassive("melee") };
    const fight = () =>
      simulateBattle(defender, opponent, 0, {
        random: () => 0.99,
        rollTimingTie: () => 0.99,
      });
    const result = fight();
    const events = result.battleLog;
    const index = events.findIndex((entry) => entry.type === "ability");
    assert.equal(events.filter((entry) => entry.type === "ability").length, 1);
    assert.deepEqual(events[index], {
      type: "ability",
      enemy: "Enemy",
      ability: "frenzy",
      attackPower: 13,
    });
    assert.partialDeepStrictEqual(events[index - 1], {
      type: "attack",
      actor: "player",
      hp: startingHp === 20 ? 10 : 1,
    });
    assert.partialDeepStrictEqual(events[index + 1], {
      type: "attack",
      actor: "enemy",
      damage: 12,
      passiveEffects: [{ id: "iron-resolve", name: "Iron Resolve", damage: 1 }],
    });
    assert.deepEqual(fight(), result);
    assert.equal(opponent.attackPower, 10);
  }
});

test("Regeneration spends only successful heals and keeps the normal attack schedule", () => {
  const opponent = Object.freeze({
    ...enemy,
    hp: 21,
    attackPower: 1,
    ability: "regeneration" as const,
  });
  const fighter = { ...player, attackPower: 2 };
  const options = { random: () => 0.99, rollTimingTie: () => 0.99 };
  const result = simulateBattle(fighter, opponent, 0, options);
  const normal = simulateBattle(
    fighter,
    { ...opponent, ability: undefined },
    0,
    options,
  );
  const { battleLog: events } = result;
  assert.equal(events[1].type, "attack");
  assert.equal(events.filter((event) => event.type === "ability").length, 3);
  for (const [index, event] of events.entries()) {
    if (event.type !== "ability") continue;
    assert.deepEqual(event, {
      type: "ability",
      enemy: "Enemy",
      ability: "regeneration",
      restored: 2,
      hp: 21,
    });
    assert.partialDeepStrictEqual(events[index + 1], {
      type: "attack",
      actor: "enemy",
    });
  }
  const actors = (log: typeof events) =>
    log.filter((event) => event.type === "attack").map(({ actor }) => actor);
  assert.deepEqual(
    actors(result.battleLog).slice(0, actors(normal.battleLog).length),
    actors(normal.battleLog),
  );
  assert.deepEqual(simulateBattle(fighter, opponent, 0, options), result);
  const deepWound = simulateBattle(player, opponent, 0, options);
  assert.ok(
    deepWound.battleLog.some(
      (event) =>
        event.type === "ability" &&
        event.ability === "regeneration" &&
        event.restored === 3,
    ),
  );
});

test("An enemy killed before its turn never activates either ability", () => {
  for (const ability of ["frenzy", "regeneration"] as const) {
    const result = simulateBattle(player, { ...enemy, hp: 1, ability }, 5, {
      random: () => 0,
    });
    assert.equal(result.outcome, "win");
    assert.equal(result.goldEarned, 5);
    assert.deepEqual(
      result.battleLog.map(({ type }) => type),
      ["encounter", "attack", "outcome"],
    );
  }
});

test("An enemy critical bonus uses the standard chance cap and damage multiplier", () => {
  const wraith = { ...enemy, criticalChanceBonus: 0.1 };
  assert.equal(openingAttack(wraith, player, "enemy", 0, 0.149).damage, 8);
  assert.equal(openingAttack(wraith, player, "enemy", 0, 0.151).damage, 5);
  const capped = { ...wraith, criticalChanceBonus: 0.9 };
  assert.equal(openingAttack(capped, player, "enemy", 0, 0.249).critical, true);
  assert.equal(openingAttack(capped, player, "enemy", 0, 0.25).critical, false);
});

test("Piercing Shot keeps fractional Defense and leaves ordinary critical rolls intact", () => {
  const ranger = { ...player, passive: getClassPassive("ranged") };
  const zeroDefense = openingAttack(ranger, enemy, "player", 0, 0.075);
  assert.equal(zeroDefense.damage, 5);
  assert.equal(zeroDefense.critical, false);
  assert.equal(zeroDefense.passiveEffects, undefined);
  // Raw roll 5 at effective Defense 2.25 rounds to 4. Truncating Defense to 2 would give 5.
  const fractional = openingAttack(
    ranger,
    { ...enemy, defense: 3 },
    "player",
    0,
    0.5,
  );
  assert.equal(fractional.damage, 4);
  assert.equal(fractional.passiveEffects, undefined);
  const armored = { ...enemy, defense: 10, passive: getClassPassive("melee") };
  const critical = openingAttack(
    { ...ranger, attackPower: 22 },
    armored,
    "player",
    0,
    0,
  );
  assert.equal(critical.damage, 12);
  assert.equal(critical.critical, true);
  assert.deepEqual(critical.passiveEffects, [
    { id: "piercing-shot", name: "Piercing Shot", damage: 1 },
    { id: "iron-resolve", name: "Iron Resolve", damage: 1 },
  ]);
});
