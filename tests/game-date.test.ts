import assert from "node:assert/strict";
import { test } from "node:test";
import { getGameDate } from "../src/utils/game-date";

test("the game date changes at Central midnight in summer and winter", () => {
  assert.equal(getGameDate(new Date("2026-07-02T04:59:59Z")), "2026-07-01");
  assert.equal(getGameDate(new Date("2026-07-02T05:00:00Z")), "2026-07-02");
  assert.equal(getGameDate(new Date("2026-01-02T05:59:59Z")), "2026-01-01");
  assert.equal(getGameDate(new Date("2026-01-02T06:00:00Z")), "2026-01-02");
});

test("Central game days span the spring and fall clock changes and New Year", () => {
  const boundaries = [
    [
      "2026-03-09T04:59:59Z",
      "2026-03-08",
      "2026-03-09T05:00:00Z",
      "2026-03-09",
    ],
    [
      "2026-11-02T05:59:59Z",
      "2026-11-01",
      "2026-11-02T06:00:00Z",
      "2026-11-02",
    ],
    [
      "2027-01-01T05:59:59Z",
      "2026-12-31",
      "2027-01-01T06:00:00Z",
      "2027-01-01",
    ],
  ];
  for (const [before, previousDay, after, newDay] of boundaries) {
    assert.equal(getGameDate(new Date(before)), previousDay);
    assert.equal(getGameDate(new Date(after)), newDay);
  }
});
