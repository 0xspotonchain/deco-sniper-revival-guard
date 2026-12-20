"use strict";
const assert = require("assert");
const { STALE_AFTER_MS, check, checkAll, format } = require("./index");

const NOW = 1_800_000_000_000;
const MIN = 60 * 1000;
let passed = 0;
function t(name, fn) { fn(); passed++; console.log("ok -", name); }

t("limit is 5 minutes", () => assert.strictEqual(STALE_AFTER_MS, 5 * MIN));

t("fresh tx is silent", () => {
  const v = check({ chain: "Arc", lastTxAt: NOW - 1 * MIN, now: NOW });
  assert.strictEqual(v.ok, true);
  assert.strictEqual(v.silent, true);
  assert.strictEqual(v.level, "silent");
  assert.strictEqual(v.message, null);
  assert.strictEqual(format(v), null);
});

t("exactly 5m old is still silent (boundary)", () => {
  const v = check({ chain: "Arc", lastTxAt: NOW - 5 * MIN, now: NOW });
  assert.strictEqual(v.ok, true);
  assert.strictEqual(v.silent, true);
});

t("over 5m is an urgent fail with revive action", () => {
  const v = check({ chain: "Arc", lastTxAt: NOW - 5 * MIN - 1, now: NOW });
  assert.strictEqual(v.ok, false);
  assert.strictEqual(v.silent, false);
  assert.strictEqual(v.level, "urgent");
  assert.strictEqual(v.action, "revive");
  assert.ok(v.message.startsWith("[URGENT] Arc:"));
  assert.ok(format(v).includes("revival required"));
});

t("missing tx is an urgent fail, never silent", () => {
  for (const lastTxAt of [null, undefined, 0, "nope"]) {
    const v = check({ chain: "GIWA", lastTxAt, now: NOW });
    assert.strictEqual(v.ok, false);
    assert.strictEqual(v.level, "urgent");
    assert.ok(v.message.includes("no transaction on record"));
  }
});

t("future timestamp (clock skew) stays silent", () => {
  const v = check({ chain: "OP", lastTxAt: NOW + 2 * MIN, now: NOW });
  assert.strictEqual(v.ok, true);
  assert.strictEqual(v.ageMs, 0);
});

t("checkAll surfaces only urgent chains, counts the silent", () => {
  const r = checkAll([
    { chain: "Arc", lastTxAt: NOW - 1 * MIN },
    { chain: "GIWA", lastTxAt: NOW - 9 * MIN },
    { chain: "OP", lastTxAt: null },
    { chain: "Base", lastTxAt: NOW - 4 * MIN },
  ], NOW);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.silent, 2);
  assert.deepStrictEqual(r.urgent.map((v) => v.chain), ["GIWA", "OP"]);
  assert.strictEqual(format(r).split("\n").length, 2);
});

t("all fresh -> checkAll ok and format is null (total silence)", () => {
  const r = checkAll([{ chain: "Arc", lastTxAt: NOW }, { chain: "OP", lastTxAt: NOW - MIN }], NOW);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.silent, 2);
  assert.strictEqual(format(r), null);
});

console.log(`\n${passed} tests passed`);
