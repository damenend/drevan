import {
  classWeapons,
  ruinsEquipment,
  salvagerCharm,
} from "../src/db/ruins-loot-catalog";
import { formatCharacterClass } from "../src/presentation/characters";
import {
  createTrainingDummy,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { getNaturalStats } from "../src/services/character-stats";
import { classPassives } from "../src/services/class-passives";
import { getRuinsEncounter } from "../src/services/ruins-map";
import { seededRandom } from "./seeded-random";

const fights = 10_000;
const levelThree = getNaturalStats(210);
const sword = ruinsEquipment.find(({ name }) => name === "Sword +2")!;
const armor = ruinsEquipment.find(({ name }) => name === "Armor +2")!;
const bareWeapon = {
  name: "Adventurer",
  attackPower: levelThree.attackPower,
  defense: levelThree.defense + armor.effectValue,
  speed: levelThree.speed,
  hp: levelThree.maxHp + 5, // Wayfarer Band, with HP restored before each fight.
};
const universal = {
  ...bareWeapon,
  attackPower: bareWeapon.attackPower + sword.effectValue,
};

const classBuilds = classWeapons.flatMap((weapon) => {
  const passive = classPassives[weapon.requiredClass];
  const equipped = { ...bareWeapon, passive };
  switch (weapon.effect) {
    case "attack_power":
      equipped.attackPower += weapon.effectValue;
      break;
    case "defense":
      equipped.defense += weapon.effectValue;
      break;
    case "max_hp":
      equipped.hp += weapon.effectValue;
      break;
  }
  return [
    {
      name: `${formatCharacterClass(weapon.requiredClass)} with Sword +2`,
      player: { ...universal, passive },
    },
    { name: weapon.name, player: equipped },
  ];
});

function compare(player: Combatant, enemy: Combatant) {
  let wins = 0;
  let hpLost = 0;
  for (let seed = 1; seed <= fights; seed++) {
    const battle = simulateBattle(player, enemy, 0, {
      random: seededRandom(seed),
      rollTimingTie: seededRandom(seed + fights),
    });
    wins += Number(battle.outcome === "win");
    hpLost += player.hp - battle.playerHp;
  }
  return `${((100 * wins) / fights).toFixed(2)} / ${(hpLost / fights).toFixed(2)}`;
}

const sentinel = getRuinsEncounter("fractured-sentinel").enemy;
const warden = getRuinsEncounter("alloy-warden").enemy;
const dummy = createTrainingDummy(4);
const builds = [
  ...classBuilds,
  { name: "Unaligned with Wayfarer Band", player: universal },
  {
    name: salvagerCharm.name,
    player: {
      ...universal,
      attackPower: universal.attackPower + salvagerCharm.effectValue,
      hp: levelThree.maxHp,
    },
  },
];
console.log("For each matchup: win % / mean HP lost");
console.table(
  builds.map(({ name, player }) => ({
    build: name,
    "Starting HP": player.hp,
    "Warden (full HP)": compare(player, warden),
    "Warden (10 HP)": compare({ ...player, hp: 10 }, warden),
    "Sentinel (10 HP)": compare({ ...player, hp: 10 }, sentinel),
    "Dummy 4 (10 HP)": compare({ ...player, hp: 10 }, dummy),
  })),
);
