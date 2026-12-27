import assert from "node:assert/strict";

const weapons = {
  vanguard: "Bulwark Hammer",
  ranger: "Patrol Longbow",
  arcanist: "Resonant Staff",
};
const policies = [
  {
    name: "Vanguard",
    characterClass: "vanguard",
    aptitude: "dexterity",
    n: 20,
  },
  { name: "Ranger", characterClass: "ranger", aptitude: "dexterity", n: 20 },
  {
    name: "Arcanist",
    characterClass: "arcanist",
    aptitude: "dexterity",
    n: 20,
  },
  { name: "Budget", characterClass: "vanguard", aptitude: "endurance", n: 6 },
  { name: "Optimized", characterClass: "ranger", aptitude: "dexterity", n: 6 },
  { name: "Explorer", characterClass: "vanguard", aptitude: "endurance", n: 6 },
  { name: "Trainer", aptitude: "dexterity", n: 6 },
  { name: "Mixed", characterClass: "arcanist", aptitude: "balanced", n: 6 },
];

/** Uses signed-in routes and inspects committed rows for reconciliation. */
export async function runExtendedJourneys({
  createPlayer,
  item,
  itemName,
  route,
  fish,
}) {
  for (const [policyIndex, policy] of policies.entries()) {
    for (let i = 0; i < policy.n; i++) {
      const seed = 38_000 + i;
      const player = await createPlayer(
        `Journey ${policyIndex} Seed ${i}`,
        seed,
        { replayAptitudes: false },
      );
      const income = {
        training: 0,
        ruinEncounters: 0,
        ruinCaches: 0,
        ruinClear: 0,
        fishSales: 0,
        materialSales: 0,
      };
      const expenses = { gear: 0, potions: 0, sanctum: 0, revival: 0 };
      const counts = {
        fights: 0,
        wins: 0,
        defeats: 0,
        potions: 0,
        clears: 0,
        recalls: 0,
        exits: 0,
        trips: 0,
        moves: 0,
        casts: 0,
      };
      const loot = {};
      const milestones = [];
      const initial = player.state();
      const potion = "Lesser Potion";

      async function buy(name, quantity, category) {
        const before = player.state().gold;
        const owned = player.hasItem(name);
        await player.buy({ [name]: quantity });
        const price = item.get(name).price * quantity;
        assert.equal(before - player.state().gold, price);
        assert.equal(player.hasItem(name), owned + quantity);
        expenses[category] += price;
      }

      async function sell(type, category) {
        const expected = player
          .inventory()
          .filter((entry) => entry.type === type);
        const response = await player.sell(type);
        assert.equal(
          response.gold,
          expected.reduce(
            (sum, entry) => sum + entry.sell_price * entry.quantity,
            0,
          ),
        );
        assert.ok(expected.every(({ name }) => player.hasItem(name) === 0));
        income[category] += response.gold;
      }

      async function usePotion() {
        const owned = player.hasItem(potion);
        await player.usePotion();
        assert.equal(player.hasItem(potion), owned - 1);
        counts.potions++;
      }

      async function recover() {
        const before = player.state();
        const revival = before.hp === 0 ? Math.min(10, before.gold) : 0;
        const total = await player.sanctum();
        assert.equal(total, revival + player.maxHp() - Math.max(1, before.hp));
        expenses.revival += revival;
        expenses.sanctum += total - revival;
      }

      const record = (phase) => {
        const {
          gold,
          exp,
          hp,
          aptitude_luck: luck,
          aptitude_dexterity: dexterity,
          aptitude_endurance: endurance,
          equipped_weapon_id,
          equipped_armor_id,
          equipped_accessory_id,
        } = player.state();
        const level = player.level();
        const available = level - 1 - luck - dexterity - endurance;
        assert.ok(available >= 0 && hp >= 0 && hp <= player.maxHp());
        assert.ok(Number.isSafeInteger(gold) && gold >= 0);
        assert.equal(
          gold,
          initial.gold +
            Object.values(income).reduce((sum, value) => sum + value, 0) -
            Object.values(expenses).reduce((sum, value) => sum + value, 0),
        );
        const bag = player.inventory();
        const equipped = [
          equipped_weapon_id,
          equipped_armor_id,
          equipped_accessory_id,
        ];
        for (const id of equipped.filter(Boolean))
          assert.ok(bag.some((entry) => entry.id === id && entry.quantity > 0));
        const liquidatableValue = bag.reduce((sum, entry) => {
          const quantity = entry.quantity - Number(equipped.includes(entry.id));
          return sum + quantity * entry.sell_price;
        }, 0);
        milestones.push({
          phase,
          level,
          exp,
          hp,
          gold,
          available,
          ranks: { luck, dexterity, endurance },
          gear: equipped.map((id) => itemName.get(id) ?? null),
          potionsOwned: player.hasItem(potion),
          liquidatableValue,
          requests: player.requests(),
          counts: { ...counts },
          income: { ...income },
          expenses: { ...expenses },
          loot: { ...loot },
        });
      };

      async function restockEquipment(level) {
        const coins = () => player.state().gold;
        const gear = [];
        const tier = [1, 2, 4, 6, 8, 10].indexOf(level) + 1;
        if (tier && (level === 1 || policy.name !== "Budget")) {
          gear.push(`Armor +${tier}`);
          if (level <= 2 || policy.characterClass !== "vanguard")
            gear.push(`Sword +${tier}`);
        }
        if (level === 1 && policy.name !== "Budget") gear.push("Wayfarer Band");
        if (level === 3 && policy.characterClass) {
          await player.selectClass(policy.characterClass);
          if (policy.name !== "Budget")
            gear.push(weapons[policy.characterClass]);
        }
        for (const name of gear) {
          if (coins() >= item.get(name).price + 25) {
            await buy(name, 1, "gear");
            await player.equip(name);
          }
        }
      }

      async function drill() {
        const level = player.level();
        const tier =
          policy.name === "Trainer"
            ? Math.min(10, level + 2)
            : policy.name === "Optimized"
              ? level <= 4
                ? 3
                : Math.min(10, level + 1)
              : level === 1
                ? 1
                : Math.min(10, level + 1);
        const before = player.state();
        const result = await player.request("/game/training", { level: tier });
        assert.equal(result.location, "/game/training");
        const after = player.state();
        const reward = after.exp - before.exp;
        assert.ok(reward === 0 || reward === tier * 10);
        assert.equal(after.gold - before.gold, reward);
        counts.fights++;
        counts.wins += Number(reward > 0);
        counts.defeats += Number(after.hp === 0);
        income.training += reward;
        if (
          after.hp > 0 &&
          player.maxHp() - after.hp >= 10 &&
          player.hasItem(potion)
        )
          await usePotion();
        await recover();
      }

      async function explore() {
        const before = player.state();
        const beforeSupply = player.hasItem(potion);
        const beforeUsed = counts.potions;
        const supply = policy.name === "Explorer" ? 6 : 4;
        const missing = Math.min(
          Math.max(0, supply - beforeSupply),
          Math.max(0, Math.floor((before.gold - 25) / item.get(potion).price)),
        );
        if (missing) await buy(potion, missing, "potions");
        const stocked = player.hasItem(potion);
        const previousBag = new Map(
          player.inventory().map(({ name, quantity }) => [name, quantity]),
        );
        await player.expeditionAction("enter");
        counts.trips++;
        let last = 0;
        const budget = policy.name === "Mixed" ? 24 : route.length;
        let encounterGold = 0;
        // During a visit the bonus lives on the floor, outside ruins_stats.
        const bonus = (state) =>
          JSON.parse(state.ruins_state ?? state.ruins_summary).floors[0]
            .clearBonus?.gold ?? 0;
        const move = async (tile) => {
          const beforeMove = player.state();
          await player.expeditionAction("move", tile);
          const after = player.state();
          const stats = JSON.parse(after.ruins_stats ?? after.ruins_summary);
          const previous = JSON.parse(beforeMove.ruins_stats);
          if (stats.enemiesDefeated > previous.enemiesDefeated) {
            encounterGold +=
              after.gold - beforeMove.gold - bonus(after) + bonus(beforeMove);
          }
          counts.moves++;
        };
        for (let j = 0; j < budget; j++) {
          await move(route[j]);
          last = j + 1;
          if (player.state().ruins_tile === null) break;
          while (
            player.state().hp < player.maxHp() * 0.65 &&
            player.hasItem(potion)
          )
            await usePotion();
          const weak = player.state().hp < player.maxHp() * 0.55;
          if (weak) {
            const recalled = await player.expeditionAction("recall");
            if (player.state().ruins_tile === null) {
              assert.match(recalled.html, /Emergency extraction/);
            }
            break;
          }
        }
        if (player.state().ruins_tile !== null) {
          const traversed = [0, ...route];
          for (let j = last - 1; j >= 0; j--) await move(traversed[j]);
          await player.expeditionAction("exit");
        }
        const after = player.state();
        const summary = JSON.parse(after.ruins_summary);
        assert.equal(after.exp - before.exp, summary.xpGained);
        assert.equal(
          after.gold - before.gold + missing * item.get(potion).price,
          summary.goldAcquired,
        );
        const clearGold = summary.clearBonus?.gold ?? 0;
        const cacheGold = summary.goldAcquired - encounterGold - clearGold;
        assert.ok(cacheGold >= 0);
        income.ruinEncounters += encounterGold;
        income.ruinClear += clearGold;
        income.ruinCaches += cacheGold;
        counts.fights += summary.enemiesEncountered;
        counts.wins += summary.enemiesDefeated;
        counts.defeats += Number(summary.outcome === "defeat");
        counts.recalls += Number(summary.outcome === "recall");
        counts.exits += Number(summary.outcome === "exit");
        counts.clears += Number(summary.floors[0].completed);
        const consumed = counts.potions - beforeUsed;
        for (const { name, quantity } of summary.itemsAcquired) {
          loot[name] = (loot[name] ?? 0) + quantity;
          assert.equal(
            player.hasItem(name),
            (previousBag.get(name) ?? 0) +
              quantity -
              (name === potion ? consumed : 0),
          );
        }
        assert.equal(
          player.hasItem(potion),
          stocked +
            (summary.itemsAcquired.find(({ name }) => name === potion)
              ?.quantity ?? 0) -
            consumed,
        );
        await sell("material", "materialSales");
        await recover();
      }

      let lastLevel = 0;
      for (let step = 0; step < 300; step++) {
        const level = player.level();
        if (lastLevel !== level) {
          await restockEquipment(level);
          const state = player.state();
          const available =
            level -
            1 -
            state.aptitude_luck -
            state.aptitude_dexterity -
            state.aptitude_endurance;
          if (available > 0) {
            const aptitude =
              policy.aptitude === "balanced"
                ? ["luck", "dexterity", "endurance"][(level - 2) % 3]
                : policy.aptitude;
            await player.aptitudes({ [aptitude]: available });
          }
          await recover();
          record("prepared");
          lastLevel = level;
        }
        if (level >= 10) break;
        if (policy.name === "Mixed" && !counts.casts && level >= 3) {
          const session = await fish(player);
          counts.casts += session.casts;
          expenses.gear += session.gear;
          for (const { name, quantity } of player
            .inventory()
            .filter((entry) => entry.type === "fish"))
            loot[name] = quantity;
          await sell("fish", "fishSales");
        }
        if (
          (policy.name === "Explorer" && level >= 5) ||
          (policy.name === "Mixed" && level >= 4 && step % 2 === 0)
        )
          await explore();
        else await drill();
      }
      const completed = player.level() >= 10;
      if (!completed) record("action-limit");
      console.log(
        JSON.stringify({ strategy: policy.name, seed, completed, milestones }),
      );
    }
  }
}
