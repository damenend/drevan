export type Actor = "player" | "enemy";

type PassiveEffect =
  | { id: "precision"; name: string }
  | {
      id: "iron-resolve" | "arcane-surge" | "piercing-shot";
      name: string;
      damage: number;
    };

export type EnemyAbility = "frenzy" | "regeneration";

export type BattleLogEntry =
  | {
      type: "encounter";
      target: string;
      player: string;
    }
  | {
      type: "attack";
      target: string;
      player: string;
      damage: number;
      hp: number;
      actor: Actor;
      critical: boolean;
      passiveEffects?: PassiveEffect[];
    }
  | { type: "ability"; enemy: string; ability: "frenzy"; attackPower: number }
  | {
      type: "ability";
      enemy: string;
      ability: "regeneration";
      restored: number;
      hp: number;
    }
  | {
      type: "outcome";
      result: "win" | "loss" | "draw";
      reward?: number;
      player: string;
    };

export type Combatant = {
  name: string;
  hp: number;
  attackPower: number;
  speed: number;
  defense: number;
  passive?:
    | { id: "iron-resolve"; name: string; damageReduction: number }
    | { id: "piercing-shot"; name: string; penetration: number }
    | { id: "arcane-surge"; name: string; chance: number; damageBonus: number }
    | { id: "precision"; name: string; criticalChanceBonus: number };
  criticalChanceBonus?: number;
};

export type EnemyCombatant = Combatant & { ability?: EnemyAbility };

export type BattleResult = {
  outcome: "win" | "loss" | "draw";
  battleLog: BattleLogEntry[];
  startingPlayerHp: number;
  startingEnemyHp: number;
  playerHp: number;
  enemyHp: number;
  goldEarned: number;
  elapsedTime: number;
};

export const MAX_TRAINING_LEVEL = 100;

const MAX_ATTACKS = 1000;
const FRENZY_ATTACK_MULTIPLIER = 1.25;
const REGENERATION_LIMIT = 3;
export const BASE_CRITICAL_CHANCE = 0.05;
export const MAX_CRITICAL_CHANCE = 0.25;
const CRIT_MULTIPLIER = 1.5;
const MAX_DAMAGE_REDUCTION = 0.6;
const HALF_MAX_REDUCTION_DEFENSE = 10;

/**
 * Builds a training opponent using the stats for the selected level.
 *
 * @param level - A whole number from 1 through MAX_TRAINING_LEVEL.
 */
export function createTrainingDummy(level: number): Combatant {
  return {
    name: "Training Dummy",
    hp: 10 + (level - 1) * 5,
    attackPower: 2 + (level - 1),
    speed: 2 + (level - 1),
    defense: Math.floor(level / 4),
  };
}

/** Returns the ordinary critical threshold and the historical Precision threshold for replay fixtures. */
export function getCriticalThresholds(
  bonus: number,
  precision: number,
  base = BASE_CRITICAL_CHANCE,
) {
  // Explicit simulator overrides replace the normal baseline for balance fixtures.
  const limit = base === BASE_CRITICAL_CHANCE ? MAX_CRITICAL_CHANCE : 1;
  return {
    ordinary: Math.min(limit, base + bonus),
    withPrecision: Math.min(limit, base + bonus + precision),
  };
}

type DamageResult = {
  damage: number;
  critical: boolean;
  passiveEffects?: PassiveEffect[];
};

function roundDamage(damage: number) {
  return Math.max(1, Math.round(damage));
}

function defendDamage(damage: number, defense: number) {
  const reduction =
    MAX_DAMAGE_REDUCTION * (defense / (defense + HALF_MAX_REDUCTION_DEFENSE));
  return roundDamage(damage * (1 - reduction));
}

/** Applies outgoing bonuses before Defense and Iron Resolve after Defense. */
function generateDamage(
  attacker: Combatant,
  defender: Combatant,
  random: () => number,
  criticalChance: number,
  reportNonDamagingSurges: boolean,
): DamageResult {
  const maxDamage = Math.max(1, attacker.attackPower);
  const minDamage = Math.ceil(maxDamage * 0.5);

  let damage = Math.floor(random() * (maxDamage - minDamage + 1)) + minDamage;
  const passiveEffects: PassiveEffect[] = [];
  const { passive } = attacker;
  const criticalRoll = random();
  const { ordinary, withPrecision } = getCriticalThresholds(
    attacker.criticalChanceBonus ?? 0,
    passive?.id === "precision" ? passive.criticalChanceBonus : 0,
    criticalChance,
  );
  const precision = criticalRoll >= ordinary && criticalRoll < withPrecision;
  const critical = criticalRoll < withPrecision;

  if (critical) {
    damage = Math.ceil(damage * CRIT_MULTIPLIER);
  }
  if (precision && passive?.id === "precision") {
    passiveEffects.push({ id: passive.id, name: passive.name });
  }

  const defense = Math.max(0, defender.defense);
  const effectiveDefense =
    passive?.id === "piercing-shot"
      ? defense * (1 - passive.penetration)
      : defense;
  const surged = passive?.id === "arcane-surge" && random() < passive.chance;
  const attackDamage = surged ? damage * (1 + passive.damageBonus) : damage;
  const defendedDamage = defendDamage(attackDamage, effectiveDefense);

  const ironResolve = defender.passive;
  const incomingMultiplier =
    ironResolve?.id === "iron-resolve" ? 1 - ironResolve.damageReduction : 1;
  const finalDamage = roundDamage(defendedDamage * incomingMultiplier);

  if (surged) {
    const damageWithoutSurge = roundDamage(
      defendDamage(damage, effectiveDefense) * incomingMultiplier,
    );
    if (reportNonDamagingSurges || finalDamage > damageWithoutSurge) {
      passiveEffects.push({
        id: passive.id,
        name: passive.name,
        damage: finalDamage - damageWithoutSurge,
      });
    }
  }
  if (passive?.id === "piercing-shot" && defense > 0) {
    const damageWithoutPiercing = roundDamage(
      defendDamage(damage, defense) * incomingMultiplier,
    );
    if (finalDamage > damageWithoutPiercing) {
      passiveEffects.push({
        id: passive.id,
        name: passive.name,
        damage: finalDamage - damageWithoutPiercing,
      });
    }
  }
  if (ironResolve?.id === "iron-resolve" && finalDamage < defendedDamage) {
    passiveEffects.push({
      id: ironResolve.id,
      name: ironResolve.name,
      damage: defendedDamage - finalDamage,
    });
  }

  return {
    damage: finalDamage,
    critical,
    ...(passiveEffects.length ? { passiveEffects } : {}),
  };
}

export function getEffectiveSpeed(speed: number) {
  const rawSpeed = Math.max(1, speed);
  return rawSpeed > 5 ? Math.sqrt(5 * rawSpeed) : rawSpeed;
}

function createBattleState(combatant: Combatant) {
  const speed = getEffectiveSpeed(combatant.speed);
  return { ...combatant, speed, attackInterval: 100 / speed, nextAttack: 0 };
}

/**
 * Picks the earlier attack. An optional independent roll resolves later ties,
 * including times that differ only because of accumulated floating-point error.
 */
function nextAttacker(
  playerTime: number,
  enemyTime: number,
  rollTimingTie: (() => number) | null,
): Actor {
  const tolerance = Math.max(playerTime, enemyTime) * 1e-12;
  if (rollTimingTie && Math.abs(playerTime - enemyTime) <= tolerance) {
    return rollTimingTie() < 0.5 ? "player" : "enemy";
  }
  return playerTime <= enemyTime ? "player" : "enemy";
}

/**
 * Resolves a fight and records attacks and enemy abilities in action order.
 * The simulation leaves the input combatants and database unchanged.
 *
 * @param goldReward - Gold included in the result if the player wins.
 * @param options - Playtest overrides for combat rolls, critical chance, and a separate
 * random source for resolving later ties. Pass null for the historical
 * player-first rule when reproducing old playtests. Historical playtests can
 * also suppress logging Surge rolls that add no rounded damage.
 * @returns Battle log, HP totals, gold earned, and the last attack's time on the
 * simulator clock (an interval of 100 at Speed 1).
 */
export function simulateBattle(
  player: Combatant,
  enemy: EnemyCombatant,
  goldReward = 0,
  {
    random = Math.random,
    criticalChance = BASE_CRITICAL_CHANCE,
    rollTimingTie = random,
    reportNonDamagingSurges = true,
  }: {
    random?: () => number;
    reportNonDamagingSurges?: boolean;
    criticalChance?: number;
    rollTimingTie?: (() => number) | null;
  } = {},
): BattleResult {
  const combatants = {
    player: createBattleState(player),
    enemy: createBattleState(enemy),
  };
  const battleLog: BattleLogEntry[] = [
    { type: "encounter", player: player.name, target: enemy.name },
  ];
  const playerInitiativeChance =
    combatants.player.speed /
    (combatants.player.speed + combatants.enemy.speed);
  const firstAttacker: Actor =
    random() < playerInitiativeChance ? "player" : "enemy";

  let elapsedTime = 0;
  let frenzied = false;
  let regenerationUses = 0;
  const opponent = combatants.enemy;
  for (let attackCount = 0; attackCount < MAX_ATTACKS; attackCount++) {
    if (combatants.player.hp <= 0 || combatants.enemy.hp <= 0) break;

    // Both opening attacks are due at time zero. The roll decides their order.
    const actor: Actor =
      attackCount === 0
        ? firstAttacker
        : nextAttacker(
            combatants.player.nextAttack,
            combatants.enemy.nextAttack,
            rollTimingTie,
          );
    const attacker = combatants[actor];
    const defender = combatants[actor === "player" ? "enemy" : "player"];
    if (
      actor === "enemy" &&
      enemy.ability === "regeneration" &&
      regenerationUses < REGENERATION_LIMIT &&
      opponent.hp < enemy.hp
    ) {
      const restored = Math.min(
        enemy.hp - opponent.hp,
        Math.ceil(enemy.hp / 10),
      );
      opponent.hp += restored;
      regenerationUses++;
      battleLog.push({
        type: "ability",
        enemy: opponent.name,
        ability: "regeneration",
        restored,
        hp: opponent.hp,
      });
    }
    const hit = generateDamage(
      attacker,
      defender,
      random,
      criticalChance,
      reportNonDamagingSurges,
    );

    defender.hp = Math.max(0, defender.hp - hit.damage);
    elapsedTime = Math.max(elapsedTime, attacker.nextAttack);
    attacker.nextAttack += attacker.attackInterval;

    battleLog.push({
      type: "attack",
      player: attacker.name,
      target: defender.name,
      ...hit,
      hp: defender.hp,
      actor,
    });

    if (
      actor === "player" &&
      enemy.ability === "frenzy" &&
      !frenzied &&
      opponent.hp > 0 &&
      opponent.hp <= enemy.hp / 2
    ) {
      frenzied = true;
      opponent.attackPower = Math.round(
        enemy.attackPower * FRENZY_ATTACK_MULTIPLIER,
      );
      battleLog.push({
        type: "ability",
        enemy: opponent.name,
        ability: "frenzy",
        attackPower: opponent.attackPower,
      });
    }
  }

  const playerHp = combatants.player.hp;
  const enemyHp = combatants.enemy.hp;

  // Determine the outcome
  let outcome: "win" | "loss" | "draw";

  if (enemyHp <= 0) {
    outcome = "win";
  } else if (playerHp <= 0) {
    outcome = "loss";
  } else {
    outcome = "draw";
  }

  const goldEarned = outcome === "win" ? goldReward : 0;

  battleLog.push({
    type: "outcome",
    result: outcome,
    reward: outcome === "win" ? goldReward : undefined,
    player: player.name,
  });

  return {
    outcome,
    battleLog,
    startingPlayerHp: player.hp,
    startingEnemyHp: enemy.hp,
    playerHp,
    enemyHp,
    goldEarned,
    elapsedTime,
  };
}
