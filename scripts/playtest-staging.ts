// Historical alpha comparison. Use checkout 4009da5 for the pre-V2 simulator
// with linear Speed and the original allocation and catalog assumptions.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { items, users, type CharacterClass } from "../src/db/schema";
import {
  createTrainingDummy,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { classPassives } from "../src/services/class-passives";
import { getProgression } from "../src/services/progression";
import { getRuinsEncounter } from "../src/services/ruins-map";
import { seededRandom } from "./seeded-random";

const root = path.resolve(__dirname, "..");
const samples = 1000;
const pointNames = {
  strength: "strengthPoints",
  agility: "agilityPoints",
  intellect: "intellectPoints",
  fortitude: "fortitudePoints",
  speed: "speedPoints",
} as const;
type Attribute = keyof typeof pointNames;
const classPrimaryStats = {
  unaligned: null,
  melee: "strength",
  ranged: "agility",
  caster: "intellect",
} as const;
type Item = typeof items.$inferSelect;

function summarize(player: Combatant, enemy: Combatant, reward: number) {
  let wins = 0;
  let draws = 0;
  let hp = 0;
  let attacks = 0;
  let netGold = 0;
  for (let seed = 1; seed <= samples; seed++) {
    const result = simulateBattle(player, enemy, reward, {
      random: seededRandom(seed),
    });
    wins += Number(result.outcome === "win");
    draws += Number(result.outcome === "draw");
    hp += result.playerHp;
    attacks += result.battleLog.length - 2;
    netGold += result.goldEarned - (player.hp - result.playerHp);
  }

  return [wins, draws, hp, attacks, netGold].map((n) =>
    (n / samples).toFixed(3),
  );
}

function percentile(values: number[], fraction: number) {
  return values.sort((left, right) => left - right)[
    Math.ceil(values.length * fraction) - 1
  ];
}

async function run(sqlite: Database.Database, file: string) {
  const db = drizzle(sqlite);
  migrate(db, { migrationsFolder: path.join(root, "drizzle") });
  execFileSync(process.execPath, ["--import", "tsx", "src/db/seed.ts"], {
    cwd: root,
    env: {
      ...process.env,
      DATABASE_URL: file,
      DOTENV_CONFIG_PATH: file + ".env",
    },
  });
  process.env.DATABASE_URL = file;
  const { REVIVAL_FEE } = await import("../src/services/sanctum.js");

  const starter = db
    .insert(users)
    .values({
      name: "Playtest",
      email: "playtest@example.test",
      passwordHash: "fixture",
    })
    .returning()
    .get();
  const gear = db
    .select()
    .from(items)
    .all()
    .filter(({ type }) => type === "weapon" || type === "armor");
  const warden = getRuinsEncounter("alloy-warden");

  function loadout(level: number, slot: string) {
    return gear
      .filter(
        (item) =>
          item.type === slot && item.level !== null && item.level <= level,
      )
      .sort((left, right) => (right.level ?? 0) - (left.level ?? 0))[0];
  }

  function build(
    weapon: Item | undefined,
    armor: Item | undefined,
    points: Attribute[],
    characterClass: CharacterClass,
  ) {
    const player = { ...starter, characterClass };
    for (const point of points) player[pointNames[point]]++;
    const strength = player.strength + player.strengthPoints;
    const agility = player.agility + player.agilityPoints;
    const intellect = player.intellect + player.intellectPoints;
    const primary = classPrimaryStats[characterClass];
    const classBonus = primary
      ? 2 * { strength, agility, intellect }[primary]
      : 0;
    return {
      name: player.name,
      hp: 10 + 3 * (player.fortitude + player.fortitudePoints),
      passive: classPassives[characterClass],
      attackPower:
        strength +
        agility +
        intellect +
        classBonus +
        (weapon?.effectValue ?? 0),
      defense: player.defense + (armor?.effectValue ?? 0),
      speed: player.speed + player.speedPoints,
    };
  }

  function match(label: string[], player: Combatant, dummyLevel: number) {
    for (const [opponent, enemy, reward] of [
      [`dummy-${dummyLevel}`, createTrainingDummy(dummyLevel), dummyLevel * 10],
      [
        "warden",
        warden.enemy,
        (warden.goldReward.min + warden.goldReward.max) / 2,
      ],
    ] as const) {
      console.log(
        [
          ...label,
          opponent,
          player.hp,
          player.attackPower,
          player.speed,
          player.defense,
          ...summarize(player, enemy, reward),
        ].join(","),
      );
    }
  }

  console.log(
    "experiment,level,variant,opponent,max_hp,attack_power,speed,defense,win_rate,draw_rate,mean_hp,mean_attacks,mean_gold_after_hp_replacement",
  );
  for (const level of [1, 2, 4, 6, 8, 10]) {
    const points: Attribute[] = Array.from({ length: level - 1 }, (_, point) =>
      point % 2 === 0 ? "strength" : "fortitude",
    );
    const weapon = loadout(level, "weapon");
    const armor = loadout(level, "armor");
    const olderWeapon = loadout(level - 1, "weapon");
    const olderArmor = loadout(level - 1, "armor");
    for (const [label, currentWeapon, currentArmor] of [
      ["older", olderWeapon, olderArmor],
      ["weapon-only", weapon, olderArmor],
      ["armor-only", olderWeapon, armor],
      ["both", weapon, armor],
    ] as const) {
      match(
        ["gear", String(level), label],
        build(currentWeapon, currentArmor, points, "unaligned"),
        4 + Math.floor(level / 2),
      );
    }
  }

  for (const level of [4, 9, 10, 25, 50, 100]) {
    const classes: CharacterClass[] = level < 10 ? ["unaligned"] : ["melee"];
    if (level === 10) classes.push("ranged", "caster");
    for (const characterClass of classes) {
      const primary = classPrimaryStats[characterClass] ?? "strength";
      for (const [label, allocation] of [
        ["saved", []],
        ["primary", [primary]],
        ["off-primary", [primary === "strength" ? "intellect" : "strength"]],
        ["fortitude", ["fortitude"]],
        ["speed", ["speed"]],
        ["split", [primary, "fortitude", "speed"]],
      ] as const) {
        const points = allocation.length
          ? Array.from(
              { length: level - 1 },
              (_, point) => allocation[point % allocation.length],
            )
          : [];
        match(
          ["allocation", String(level), `${characterClass}-${label}`],
          build(
            loadout(level, "weapon"),
            loadout(level, "armor"),
            points,
            characterClass,
          ),
          4 + Math.floor(level / 2),
        );
      }
    }
  }

  for (const [level, dummy] of [
    [25, 16],
    [50, 29],
    [100, 35],
  ]) {
    const allocation = ["strength", "fortitude", "speed"] as const;
    const points = Array.from(
      { length: level - 1 },
      (_, point) => allocation[point % allocation.length],
    );
    for (const gearLevel of [1, 10]) {
      match(
        ["late-gear", String(level), `gear-${gearLevel}`],
        build(
          loadout(gearLevel, "weapon"),
          loadout(gearLevel, "armor"),
          points,
          "melee",
        ),
        dummy,
      );
    }
  }

  console.log(
    "\npolicy,level,completed,median_fights,p90_fights,median_losses,median_gold,p90_healing_spend",
  );
  const checkpoints = [2, 4, 6, 8, 10];
  const policies = [
    {
      name: "steady",
      dummy: () => 4,
      points: ["strength", "fortitude"],
      firstSlot: "armor",
    },
    {
      name: "step-up",
      dummy: (level: number) => 4 + Math.floor(level / 2),
      points: ["strength", "fortitude", "speed"],
      firstSlot: "armor",
    },
    {
      name: "step-up-sword",
      dummy: (level: number) => 4 + Math.floor(level / 2),
      points: ["strength", "fortitude", "speed"],
      firstSlot: "weapon",
    },
    {
      name: "save-points",
      dummy: () => 4,
      points: [],
      firstSlot: "armor",
    },
  ] satisfies {
    name: string;
    dummy: (level: number) => number;
    points: Attribute[];
    firstSlot: string;
  }[];

  for (const policy of policies) {
    const results = new Map(
      checkpoints.map((level) => [
        level,
        [] as {
          fights: number;
          losses: number;
          gold: number;
          healing: number;
        }[],
      ]),
    );
    for (let seed = 1; seed <= samples; seed++) {
      const random = seededRandom(seed);
      let { exp, gold } = starter;
      let losses = 0;
      let healing = 0;
      let weapon: Item | undefined;
      let armor: Item | undefined;
      let hp = starter.hp;
      for (let fights = 1; fights <= 400; fights++) {
        const { level } = getProgression(exp);
        for (const slot of [
          policy.firstSlot,
          policy.firstSlot === "armor" ? "weapon" : "armor",
        ]) {
          const current = slot === "weapon" ? weapon : armor;
          const upgrade = loadout(level, slot);
          if (
            upgrade?.id === current?.id ||
            upgrade?.price == null ||
            upgrade.price > gold
          )
            continue;
          gold -= upgrade.price;
          if (slot === "weapon") weapon = upgrade;
          else armor = upgrade;
        }
        const points = policy.points.length
          ? Array.from(
              { length: level - 1 },
              (_, point) => policy.points[point % policy.points.length],
            )
          : [];
        const player = build(weapon, armor, points, "unaligned");

        // Match Sanctum recovery. A session ends if it cannot afford a full heal.
        if (hp === 0) {
          const fee = Math.min(gold, REVIVAL_FEE);
          gold -= fee;
          healing += fee;
          hp = 1;
        }
        const cost = player.hp - hp;
        if (cost > gold) break;
        gold -= cost;
        healing += cost;

        const dummy = policy.dummy(level);
        const reward = dummy * 10;
        const battle = simulateBattle(
          player,
          createTrainingDummy(dummy),
          reward,
          { random },
        );
        hp = battle.playerHp;
        gold += battle.goldEarned;
        losses += Number(battle.outcome === "loss");
        if (battle.outcome === "win") exp += reward;
        const newLevel = getProgression(exp).level;
        for (const checkpoint of checkpoints) {
          if (level < checkpoint && newLevel >= checkpoint) {
            results.get(checkpoint)?.push({ fights, losses, gold, healing });
          }
        }
        if (newLevel >= 10) break;
      }
    }
    for (const [level, runs] of results) {
      const metric = (key: keyof (typeof runs)[number], fraction: number) =>
        percentile(
          runs.map((run) => run[key]),
          fraction,
        );
      console.log(
        [
          policy.name,
          level,
          runs.length,
          metric("fights", 0.5),
          metric("fights", 0.9),
          metric("losses", 0.5),
          metric("gold", 0.5),
          metric("healing", 0.9),
        ].join(","),
      );
    }
  }
}

async function main() {
  const directory = mkdtempSync(
    path.join(tmpdir(), "drevan-staging-playtest-"),
  );
  const file = path.join(directory, "game.sqlite");
  const sqlite = new Database(file);
  try {
    await run(sqlite, file);
  } finally {
    sqlite.close();
    rmSync(directory, { recursive: true });
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
