#!/usr/bin/env node
/**
 * train-planner.js 的单元测试。
 *
 * 覆盖：
 *   - 1/10/30 × 8 的「边练边喂」方案：可行动、总时间优于固定顺序的 44:36、
 *     每次喂养的材料等级不超过当时最高 Limit、训练步骤合法
 *   - 已满属性、Kibble、搜索超时回退
 *
 * Run: node tests/train-planner.test.js
 */
"use strict";

const assert = require("assert");
const path = require("path");
const FeedingTime = require(path.join(__dirname, "..", "feeding-time.js"));
const TrainPlanner = require(path.join(__dirname, "..", "train-planner.js"));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`  ✗ ${name}`);
    console.log(`      ${err && err.message ? err.message : err}`);
  }
}

const NAMES = ["Ingot", "Gem", "Plank", "Paper", "String", "Grains", "Oil", "Meat"];
const DATA = {
  1: [
    [0, 0, 0, 4, 0, 8, 0, 0], [4, 0, 0, 2, 0, 0, 0, 6],
    [2, 6, 0, 0, 0, 4, 0, 0], [0, 0, 8, 0, 0, 0, 4, 0],
    [0, 2, 0, 0, 4, 0, 6, 0], [8, 0, 4, 0, 0, 0, 0, 0],
    [0, 0, 2, 0, 6, 0, 0, 4], [0, 4, 0, 8, 0, 0, 0, 0]
  ],
  10: [
    [0, 0, 0, 5, 0, 10, 0, 0], [5, 0, 0, 2, 0, 0, 0, 8],
    [2, 8, 0, 0, 0, 5, 0, 0], [0, 0, 10, 0, 0, 0, 5, 0],
    [0, 2, 0, 0, 5, 0, 8, 0], [10, 0, 5, 0, 0, 0, 0, 0],
    [0, 0, 2, 0, 8, 0, 0, 5], [0, 5, 0, 10, 0, 0, 0, 0]
  ],
  20: [
    [0, 0, 0, 5, 0, 12, 0, 0], [6, 0, 0, 3, 0, 0, 0, 9],
    [3, 9, 0, 0, 0, 6, 0, 0], [0, 0, 12, 0, 0, 0, 5, 0],
    [0, 3, 0, 0, 6, 0, 9, 0], [12, 0, 5, 0, 0, 0, 0, 0],
    [0, 0, 3, 0, 9, 0, 0, 6], [0, 5, 0, 12, 0, 0, 0, 0]
  ],
  30: [
    [0, 0, 0, 6, 0, 14, 0, 0], [6, 0, 0, 3, 0, 0, 0, 11],
    [3, 11, 0, 0, 0, 6, 0, 0], [0, 0, 14, 0, 0, 0, 6, 0],
    [0, 3, 0, 0, 6, 0, 11, 0], [14, 0, 6, 0, 0, 0, 0, 0],
    [0, 0, 3, 0, 11, 0, 0, 6], [0, 6, 0, 14, 0, 0, 0, 0]
  ]
};
const ATTRS = ["Speed", "Acceleration", "Altitude", "Energy", "Handling", "Toughness", "Boost", "Training"];
const kibbleTiers = (count) => ([
  { name: "Hearty Kibble", gain: Array(8).fill(2), requiredLevel: 0, timeNum: 4, timeDen: 3, count },
  { name: "Hearty Kibble II", gain: Array(8).fill(4), requiredLevel: 50, timeNum: 4, timeDen: 3, count },
  { name: "Hearty Kibble III", gain: Array(8).fill(6), requiredLevel: 100, timeNum: 4, timeDen: 3, count }
]);

function solve(extra) {
  return TrainPlanner.solve({
    limits: Array(8).fill(10),
    maxes: Array(8).fill(30),
    initialLevels: Array(8).fill(1),
    levels: [1, 10, 20, 30],
    levelData: DATA,
    getMaterialName: (level, type) => `L${level} ${NAMES[type]}`,
    attrNames: ATTRS,
    kibbleTiers: kibbleTiers(0),
    baseMinutesForAverageLimit: FeedingTime.baseMinutesForAverageLimit,
    deadline: Date.now() + 8000,
    ...extra
  });
}

console.log("\ntrain-planner 单元测试\n");

test("1/10/30 × 8：边练边喂能给出可行方案并优于 44:36", () => {
  const plan = solve();
  assert.strictEqual(plan.feasible, true);
  assert.ok(Number.isFinite(plan.seconds));
  assert.ok(plan.seconds <= (44 * 60 + 36) * 60, `应不劣于 44:36，实际 ${plan.seconds / 60} 分钟`);
  assert.ok(plan.steps.some((step) => step.kind === "train"));
  assert.strictEqual(plan.proven, false);
});

test("训练与喂养步骤合法，最终达到 Max 且耗时自洽", () => {
  const plan = solve();
  const limits = Array(8).fill(10);
  let trained = 1;
  let seconds = 0;
  let feeds = 0;

  for (const step of plan.steps) {
    if (step.kind === "train") {
      assert.ok(step.level > trained, "训练等级应递增");
      assert.ok(Math.max(...limits) >= step.level, "最高 Limit 必须能支撑该训练等级");
      assert.ok(limits[step.attrIndex] >= step.level, "被训练属性的 Limit 必须足够");
      trained = step.level;
    } else {
      const maxLimit = Math.max(...limits);
      assert.ok(step.level <= maxLimit, `Lv.${step.level} 材料超出了当时最高 Limit ${maxLimit}`);
      assert.ok(step.avgLimit >= 1);
      assert.ok(step.seconds > 0);
      const gain = DATA[step.level][step.type];
      for (let j = 0; j < 8; j++) {
        limits[j] = Math.min(30, limits[j] + gain[j]);
      }
      seconds += step.seconds;
      feeds += 1;
    }
  }
  assert.deepStrictEqual(limits, Array(8).fill(30));
  assert.strictEqual(seconds, plan.seconds);
  assert.strictEqual(feeds, plan.feedCount);
});

test("已满属性直接返回空方案", () => {
  const plan = solve({ limits: Array(8).fill(30), maxes: Array(8).fill(30) });
  assert.strictEqual(plan.feasible, true);
  assert.strictEqual(plan.steps.length, 0);
  assert.strictEqual(plan.seconds, 0);
  assert.strictEqual(plan.proven, true);
});

test("Kibble 数量为 100 时仍可求解", () => {
  const plan = solve({ kibbleTiers: kibbleTiers(100) });
  assert.strictEqual(plan.feasible, true);
  assert.ok(plan.seconds <= (44 * 60 + 36) * 60);
});

test("搜索预算耗尽时从最佳进度贪心补完，仍返回可行方案", () => {
  const plan = solve({ deadline: Date.now() - 1, stateLimit: 10 });
  assert.strictEqual(plan.feasible, true);
  assert.strictEqual(plan.proven, false);
  assert.ok(plan.steps.length > 0);
  const limits = Array(8).fill(10);
  for (const step of plan.steps) {
    if (step.kind === "feed") {
      const gain = DATA[step.level][step.type];
      for (let j = 0; j < 8; j++) {
        limits[j] = Math.min(30, limits[j] + gain[j]);
      }
    }
  }
  assert.deepStrictEqual(limits, Array(8).fill(30));
});

test("贪心回退不受旧 4096 步硬上限限制", () => {
  const plan = TrainPlanner.solve({
    limits: Array(8).fill(10),
    maxes: Array(8).fill(6200),
    initialLevels: Array(8).fill(1),
    levels: [1],
    levelData: { 1: DATA[1] },
    getMaterialName: (level, type) => `L${level} ${NAMES[type]}`,
    attrNames: ATTRS,
    kibbleTiers: kibbleTiers(0),
    baseMinutesForAverageLimit: FeedingTime.baseMinutesForAverageLimit,
    deadline: Date.now() - 1
  });
  assert.strictEqual(plan.feasible, true);
  assert.ok(plan.feedCount > 4096, `应超过 4096 步，实际 ${plan.feedCount}`);
  assert.strictEqual(plan.proven, false);
});

test("极大 Max 超出回退预算时返回 budget，而不是误报无解", () => {
  const plan = TrainPlanner.solve({
    limits: Array(8).fill(10),
    maxes: Array(8).fill(1e9),
    initialLevels: Array(8).fill(1),
    levels: [1],
    levelData: { 1: DATA[1] },
    getMaterialName: (level, type) => `L${level} ${NAMES[type]}`,
    attrNames: ATTRS,
    kibbleTiers: kibbleTiers(0),
    baseMinutesForAverageLimit: FeedingTime.baseMinutesForAverageLimit,
    deadline: Date.now() - 1,
    fallbackDeadline: Date.now() - 1
  });
  assert.strictEqual(plan.feasible, false);
  assert.strictEqual(plan.reason, "budget");
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exitCode = failed ? 1 : 0;
