import {
  createTrainingDummy,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { getNaturalStats } from "../src/services/character-stats";
import { classPassives } from "../src/services/class-passives";
import { getRuinsEncounter, ruinsEnemies } from "../src/services/ruins-map";
import { seededRandom } from "./seeded-random";

const fights = 5_000;
const stats = getNaturalStats(210);
const bare = {
  name: "Adventurer",
  hp: stats.maxHp,
  attackPower: stats.attackPower,
  speed: stats.speed,
  defense: stats.defense,
};
// The +2 pair is available from level 2. Compare at the level-3 class gate.
const equipped = {
  ...bare,
  attackPower: bare.attackPower + 2,
  defense: bare.defense + 4,
};
const { enemy: warden } = getRuinsEncounter("alloy-warden");

const classes = [
  { name: "Unaligned", passive: classPassives.unaligned },
  { name: "Vanguard", passive: classPassives.melee },
  { name: "Ranger", passive: classPassives.ranged },
  { name: "Arcanist", passive: classPassives.caster },
];
const strongerResolve = {
  name: "Vanguard (15%)",
  passive: { ...classPassives.melee, damageReduction: 0.15 },
};

function measure(player: Combatant, enemy: Combatant) {
  let wins = 0;
  let hpLost = 0;
  let markedFights = 0;

  for (let seed = 1; seed <= fights; seed++) {
    const battle = simulateBattle(player, enemy, 0, {
      random: seededRandom(seed),
      rollTimingTie: seededRandom(seed + fights),
    });
    wins += Number(battle.outcome === "win");
    hpLost += player.hp - battle.playerHp;
    markedFights += Number(
      battle.battleLog.some(
        (entry) => entry.type === "attack" && entry.passiveEffects?.length,
      ),
    );
  }

  return {
    "Win %": ((100 * wins) / fights).toFixed(1),
    "Mean HP lost": (hpLost / fights).toFixed(2),
    "Passive logged %": ((100 * markedFights) / fights).toFixed(1),
  };
}

const dummy = { ...createTrainingDummy(4), name: "Dummy 4" };
const opponents = [dummy, ...ruinsEnemies.map(({ enemy }) => enemy)];

console.table(
  [bare, equipped].flatMap((player) =>
    opponents.flatMap((enemy) =>
      classes.map(({ name, passive }) => ({
        Gear: player === bare ? "Bare" : "+2 pair",
        Opponent: enemy.name,
        Class: name,
        ...measure({ ...player, passive }, enemy),
      })),
    ),
  ),
);

console.table(
  [equipped, { ...equipped, hp: 10 }].flatMap((player) =>
    [...classes, strongerResolve].map(({ name, passive }) => ({
      "Starting HP": player.hp,
      Opponent: warden.name,
      Class: name,
      ...measure({ ...player, passive }, warden),
    })),
  ),
);
