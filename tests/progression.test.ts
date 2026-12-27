import assert from "node:assert/strict";
import { getNaturalStats } from "../src/services/character/stats";
import test from "node:test";
import {
  getLevelStartXp,
  getProgression,
  MAX_PLAYER_LEVEL,
} from "../src/services/character/progression";

test("XP thresholds derive every level through level 100", () => {
  const costs = Array.from(
    { length: MAX_PLAYER_LEVEL - 1 },
    (_, index) => 15 * (index + 1) * (index + 4),
  );
  let threshold = 0;
  assert.equal(getLevelStartXp(1), threshold);

  for (const [index, cost] of costs.entries()) {
    threshold += cost;
    assert.equal(getLevelStartXp(index + 2), threshold);
    assert.deepEqual(getProgression(threshold - 1), {
      level: index + 1,
      currentLevelXp: cost - 1,
      nextLevelXp: cost,
    });
    assert.deepEqual(getProgression(threshold), {
      level: index + 2,
      currentLevelXp: 0,
      nextLevelXp: costs[index + 1] ?? null,
    });
  }
});

test("excess XP carries over even when a win crosses multiple levels", () => {
  assert.deepEqual(getProgression(110), {
    level: 2,
    currentLevelXp: 50,
    nextLevelXp: 150,
  });
  assert.deepEqual(getProgression(500), {
    level: 4,
    currentLevelXp: 20,
    nextLevelXp: 420,
  });
});

test("lifetime XP above level 100 grants no further levels", () => {
  assert.deepEqual(getProgression(5_148_000), {
    level: 100,
    currentLevelXp: 0,
    nextLevelXp: null,
  });
  assert.deepEqual(getProgression(5_148_700), {
    level: 100,
    currentLevelXp: 700,
    nextLevelXp: null,
  });
});

test("natural Attack Power and HP grow independently of XP earned past the cap", () => {
  for (const [xp, attackPower, maxHp] of [
    [0, 10, 25],
    [59, 10, 25],
    [60, 11, 28],
    [210, 12, 31],
    [6300, 19, 52],
    [5_148_000, 109, 322],
    [Number.MAX_SAFE_INTEGER, 109, 322],
  ]) {
    assert.deepEqual(getNaturalStats(xp), {
      attackPower,
      maxHp,
      speed: 5,
      defense: 0,
    });
  }
  for (const xp of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => getNaturalStats(xp), /Invalid lifetime XP/);
  }
});
