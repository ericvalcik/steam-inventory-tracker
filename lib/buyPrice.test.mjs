import assert from "node:assert/strict";
import { test } from "node:test";

import { investedCentsFor, isUnknownBuyPrice, isValidBuyCents } from "./buyPrice.ts";

test("an automatic $0 is unknown and counts at market price, so profit is 0", () => {
  const entry = { buyCents: 0, manuallySet: false };
  assert.equal(isUnknownBuyPrice(entry), true);
  assert.equal(investedCentsFor(entry, 1500), 1500);
  assert.equal(investedCentsFor(entry, null), 0);
});

test("a $0 set by hand is a real price", () => {
  const entry = { buyCents: 0, manuallySet: true };
  assert.equal(isUnknownBuyPrice(entry), false);
  assert.equal(investedCentsFor(entry, 1500), 0);
});

test("other saved prices are used as they are", () => {
  assert.equal(investedCentsFor({ buyCents: 900, manuallySet: false }, 1500), 900);
  assert.equal(investedCentsFor({ buyCents: 900, manuallySet: true }, null), 900);
});

test("an item without an entry counts at market price", () => {
  assert.equal(isUnknownBuyPrice(undefined), false);
  assert.equal(investedCentsFor(undefined, 1500), 1500);
  assert.equal(investedCentsFor(undefined, undefined), 0);
});

test("only whole, sensible buy prices are accepted", () => {
  for (const ok of [0, 1, 100_000_000]) assert.equal(isValidBuyCents(ok), true);
  for (const bad of [-1, 1.5, NaN, Infinity, 100_000_001, "5"]) {
    assert.equal(isValidBuyCents(bad), false);
  }
});
