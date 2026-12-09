// Current Dominion comparison. Use the seeded catalog and the same simulator
// as the training route. Each matchup starts from a fixed character snapshot.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { inventory, items, users, type CharacterClass } from "../src/db/schema";
import {
  emptyAptitudeRanks,
  getAptitudeEffects,
  getPotionCapacity,
  type AptitudeRanks,
} from "../src/services/aptitude-effects";
import {
  createTrainingDummy,
  MAX_TRAINING_LEVEL,
  simulateBattle,
  type Combatant,
} from "../src/services/battle";
import { classPassives } from "../src/services/class-passives";
import { getProgression } from "../src/services/progression";
import { seededRandom } from "./seeded-random";

const samples = 10_000;
const levels = [1, 2, 3, 5, 8, 10];
const earlyCatalogTiers = [1, 2, 4, 6, 8, 10];
const variants = [
  { name: "bare", level: 1, characterClass: "unaligned", gear: [] },
  { name: "vanguard-universal", level: 3, characterClass: "melee" },
  { name: "arcanist-universal", level: 3, characterClass: "caster" },
  { name: "ranger-universal", level: 3, characterClass: "ranged" },
  {
    name: "vanguard-hammer",
    level: 3,
    characterClass: "melee",
    weapon: "Bulwark Hammer",
  },
  {
    name: "arcanist-staff",
    level: 3,
    characterClass: "caster",
    weapon: "Resonant Staff",
  },
  {
    name: "ranger-bow",
    level: 3,
    characterClass: "ranged",
    weapon: "Patrol Longbow",
  },
  {
    name: "vanguard-hammer-no-aptitudes",
    level: 5,
    characterClass: "melee",
    weapon: "Bulwark Hammer",
  },
  {
    name: "vanguard-defense",
    level: 5,
    characterClass: "melee",
    weapon: "Bulwark Hammer",
    ranks: { endurance: 4 },
  },
  {
    name: "ranger-offense",
    level: 8,
    characterClass: "ranged",
    accessory: "Salvager Charm",
    ranks: { dexterity: 7 },
  },
  {
    name: "vanguard-keep-hammer",
    level: 10,
    characterClass: "melee",
    weapon: "Bulwark Hammer",
    ranks: { dexterity: 9 },
  },
  {
    name: "vanguard-buy-sword",
    level: 10,
    characterClass: "melee",
    ranks: { dexterity: 9 },
  },
] satisfies Build[];

type Build = {
  name: string;
  level: number;
  characterClass: CharacterClass;
  weapon?: string;
  accessory?: string;
  gear?: string[];
  ranks?: Partial<AptitudeRanks>;
  startingHp?: number;
};

function lifetimeXp(level: number) {
  let xp = 0;
  while (getProgression(xp).level < level) {
    xp += getProgression(xp).nextLevelXp!;
  }
  return xp;
}

function universalGear(level: number) {
  const tier = earlyCatalogTiers.filter((unlock) => unlock <= level).length;
  return [`Sword +${tier}`, `Armor +${tier}`, "Wayfarer Band"];
}

function compare(
  player: Combatant,
  maxHp: number,
  dummyLevel: number,
  nextLevelXp: number,
  potion: { capacity: number; price: number },
  revivalFee: number,
) {
  const enemy = createTrainingDummy(dummyLevel);
  // Dominion awards ten gold and ten XP per dummy level, on a win only.
  const reward = dummyLevel * 10;
  const outcomes = { win: 0, loss: 0, draw: 0 };
  let hp = 0;
  let damageReceived = 0;
  let damageDealt = 0;
  let attacks = 0;
  let time = 0;
  let gold = 0;
  let sanctum = 0;
  let potionRecovery = 0;

  for (let seed = 1; seed <= samples; seed++) {
    const result = simulateBattle(player, enemy, reward, {
      random: seededRandom(seed),
    });
    outcomes[result.outcome]++;
    hp += result.playerHp;
    // Use HP removed, excluding overkill on both sides.
    damageReceived += player.hp - result.playerHp;
    damageDealt += enemy.hp - result.enemyHp;
    attacks += result.battleLog.length - 2;
    time += result.elapsedTime;
    gold += result.goldEarned;
    const revival = result.playerHp === 0 ? revivalFee : 0;
    const missing = maxHp - Math.max(result.playerHp, 1);
    sanctum += revival + missing;
    const fullPotions = Math.floor(missing / potion.capacity);
    const remainder = missing % potion.capacity;
    potionRecovery +=
      revival + fullPotions * potion.price + Math.min(remainder, potion.price);
  }

  const average = (total: number) => (total / samples).toFixed(3);
  return [
    dummyLevel,
    outcomes.win,
    outcomes.loss,
    outcomes.draw,
    average(hp),
    average(damageReceived),
    average(damageDealt),
    average(attacks),
    average(time),
    average(gold),
    average(gold),
    average(sanctum),
    average(gold - sanctum),
    average(potionRecovery),
    average(gold - potionRecovery),
    (gold / attacks).toFixed(3),
    ((gold - sanctum) / attacks).toFixed(3),
    (gold
      ? (Math.ceil(nextLevelXp / reward) * samples) / outcomes.win
      : Infinity
    ).toFixed(3),
  ];
}

async function main() {
  const directory = mkdtempSync(path.join(tmpdir(), "drevan-dominion-"));
  const file = path.join(directory, "game.sqlite");
  const sqlite = new Database(file);
  try {
    const database = drizzle(sqlite);
    migrate(database, { migrationsFolder: path.join(__dirname, "../drizzle") });
    process.env.DATABASE_URL = file;
    process.env.DOTENV_CONFIG_PATH = path.join(directory, ".env");
    execFileSync(process.execPath, ["--import", "tsx", "src/db/seed.ts"]);
    const { getEffectiveLoadout } =
      await import("../src/services/equipment.js");
    const { REVIVAL_FEE } = await import("../src/services/sanctum.js");
    const { db } = await import("../src/db/index.js");
    try {
      const catalog = new Map(
        database
          .select()
          .from(items)
          .all()
          .map((item) => [item.name, item]),
      );
      const lesser = catalog.get("Lesser Potion")!;
      const baseline: Build[] = levels.map((level) => ({
        name: "universal",
        level,
        characterClass: "unaligned",
      }));
      const builds: Build[] = [
        ...baseline,
        ...variants,
        {
          name: "starter-wounded",
          level: 1,
          characterClass: "unaligned",
          startingHp: 10,
        },
      ];
      console.log(
        "build,level,start_hp,max_hp,ap,defense,speed,dummy,samples_win,samples_loss,samples_draw,mean_remaining_hp,mean_damage_received,mean_damage_dealt,mean_attacks,mean_combat_time,mean_xp,mean_gold,mean_sanctum_cost,mean_sanctum_net,mean_potion_cost,mean_potion_net,xp_per_attack,sanctum_net_per_attack,expected_bouts_to_next",
      );
      for (const [index, build] of builds.entries()) {
        const { level, characterClass, startingHp } = build;
        const exp = lifetimeXp(level);
        const [weapon, armor, accessory] = universalGear(level);
        const gear = (
          build.gear ?? [
            build.weapon ?? weapon,
            armor,
            build.accessory ?? accessory,
          ]
        ).map((name) => catalog.get(name)!);
        const player = database
          .insert(users)
          .values({
            name: `Auditor ${index}`,
            email: `dominion-${index}@example.test`,
            passwordHash: "fixture",
            exp,
            characterClass,
            equippedWeaponId: gear.find(({ type }) => type === "weapon")?.id,
            equippedArmorId: gear.find(({ type }) => type === "armor")?.id,
            equippedAccessoryId: gear.find(({ type }) => type === "accessory")
              ?.id,
          })
          .returning()
          .get();
        if (gear.length) {
          database
            .insert(inventory)
            .values(
              gear.map(({ id }) => ({
                userId: player.id,
                itemId: id,
                quantity: 1,
              })),
            )
            .run();
        }
        const {
          stats: { maxHp, ...stats },
          aptitudeGear,
        } = getEffectiveLoadout(player, database);
        const effects = getAptitudeEffects(
          { ...emptyAptitudeRanks, ...build.ranks },
          aptitudeGear,
        );
        const fighter = {
          name: build.name,
          hp: startingHp ?? maxHp,
          ...stats,
          passive: classPassives[characterClass],
          criticalChanceBonus: effects.criticalBonus,
        };
        const potion = {
          capacity: getPotionCapacity(lesser.effectValue!, effects),
          price: lesser.price!,
        };
        const opponents =
          build.name === "universal"
            ? Array.from({ length: MAX_TRAINING_LEVEL }, (_, i) => i + 1)
            : [
                ...new Set([
                  1,
                  Math.max(1, level - 2),
                  level,
                  level + 1,
                  level + 2,
                  level + 3,
                  level + 5,
                  level + 9,
                ]),
              ];
        for (const dummy of opponents) {
          console.log(
            [
              build.name,
              level,
              fighter.hp,
              maxHp,
              fighter.attackPower,
              fighter.defense,
              fighter.speed,
              ...compare(
                fighter,
                maxHp,
                dummy,
                getProgression(exp).nextLevelXp!,
                potion,
                REVIVAL_FEE,
              ),
            ].join(","),
          );
        }
      }
    } finally {
      db.$client.close();
    }
  } finally {
    sqlite.close();
    rmSync(directory, { recursive: true, force: true });
  }
}

void main();
