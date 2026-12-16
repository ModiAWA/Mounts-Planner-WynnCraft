#!/usr/bin/env node
/**
 * feeding-time.js 的单元测试。
 *
 * 覆盖：
 *   - 普通材料时间表、Kibble 4/3 时间、中文格式化
 *   - 单项 Limit 截断到 Max 后，平均 Limit 不再增长
 *   - 喂养顺序确实影响总耗时（穷举对拍）
 *   - 与论坛 10→30 喂法（14 个 Lv.1 材料）的公开结果对齐
 *
 * Run: node tests/feeding-time.test.js
 */
"use strict";

const assert = require("assert");
const path = require("path");
const FeedingTime = require(path.join(__dirname, "..", "feeding-time.js"));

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

/** 8 项属性的 Lv.1 材料矩阵（与 app.js 一致） */
const LV1 = [
  [0, 0, 0, 4, 0, 8, 0, 0],
  [4, 0, 0, 2, 0, 0, 0, 6],
  [2, 6, 0, 0, 0, 4, 0, 0],
  [0, 0, 8, 0, 0, 0, 4, 0],
  [0, 2, 0, 0, 4, 0, 6, 0],
  [8, 0, 4, 0, 0, 0, 0, 0],
  [0, 0, 2, 0, 6, 0, 0, 4],
  [0, 4, 0, 8, 0, 0, 0, 0]
];
const LV1_NAMES = ["Ingot", "Gem", "Plank", "Paper", "String", "Grains", "Oil", "Meat"];

const item = (name, gain, kibble) => ({
  name,
  gain,
  timeNum: kibble ? 4 : 1,
  timeDen: kibble ? 3 : 1
});

/** 穷举所有顺序，返回最短秒数（用于和小规模 DP 对拍） */
function bruteForce(limits, maxes, items) {
  const n = items.length;
  const used = new Array(n).fill(false);
  let best = Infinity;

  function rec(cur, seconds) {
    if (seconds >= best) return;
    if (cur.every((v, i) => v >= maxes[i])) {
      best = seconds;
      return;
    }
    const sum = cur.reduce((a, b) => a + b, 0);
    const base = FeedingTime.baseMinutesForAverageLimit(Math.ceil(sum / 8));
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true;
      const next = cur.map((v, j) => Math.min(maxes[j], v + items[i].gain[j]));
      rec(next, seconds + FeedingTime.feedSeconds(base, items[i]));
      used[i] = false;
    }
  }

  rec(limits.slice(), 0);
  return best;
}

/** 可复现的伪随机数，避免测试偶发失败 */
function makeRandom(seed) {
  let state = seed >>> 0;
  return (n) => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state % n;
  };
}

console.log("\nfeeding-time 单元测试\n");

test("普通材料时间表与 wiki 一致", () => {
  const expected = {
    1: 1, 11: 1, 12: 5, 13: 15, 14: 30, 15: 60,
    16: 120, 17: 180, 18: 240, 19: 300, 20: 360, 99: 360
  };
  for (const [avg, minutes] of Object.entries(expected)) {
    assert.strictEqual(FeedingTime.baseMinutesForAverageLimit(Number(avg)), minutes);
  }
});

test("Kibble 时间为普通材料的 4/3", () => {
  const normal = { timeNum: 1, timeDen: 1 };
  const kibble = { timeNum: 4, timeDen: 3 };
  assert.strictEqual(FeedingTime.feedSeconds(360, normal), 21600);
  assert.strictEqual(FeedingTime.feedSeconds(360, kibble), 28800);
  assert.strictEqual(FeedingTime.feedSeconds(5, kibble), 400);
  assert.strictEqual(FeedingTime.feedSeconds(1, kibble), 80);
});

test("秒数格式化", () => {
  assert.strictEqual(FeedingTime.formatSeconds(0), "0 秒");
  assert.strictEqual(FeedingTime.formatSeconds(45), "45 秒");
  assert.strictEqual(FeedingTime.formatSeconds(80), "1 分 20 秒");
  assert.strictEqual(FeedingTime.formatSeconds(400), "6 分 40 秒");
  assert.strictEqual(FeedingTime.formatSeconds(192060), "53 小时 21 分钟");
});

test("空清单与已满属性返回 0", () => {
  const r1 = FeedingTime.solve({ limits: [1, 1, 1, 1, 1, 1, 1, 1], maxes: Array(8).fill(5), items: [] });
  assert.strictEqual(r1.feasible, false);
  assert.strictEqual(r1.seconds, null);

  const r2 = FeedingTime.solve({ limits: Array(8).fill(5), maxes: Array(8).fill(5), items: [item("x", Array(8).fill(2))] });
  assert.strictEqual(r2.feasible, true);
  assert.strictEqual(r2.seconds, 0);
  assert.strictEqual(r2.order.length, 0);
});

test("材料不足时拒绝不可行输入", () => {
  const r = FeedingTime.solve({
    limits: Array(8).fill(1),
    maxes: Array(8).fill(30),
    items: [item("x", Array(8).fill(2))]
  });
  assert.strictEqual(r.feasible, false);
  assert.strictEqual(r.seconds, null);
});

test("论坛 10→30 的 14 个 Lv.1 材料：截断 Max 后为 53.35h", () => {
  const sequence = [
    "Gem", "String", "Ingot", "Paper", "Plank", "Oil", "Meat", "Grains",
    "String", "Gem", "Plank", "Oil", "Ingot", "Paper"
  ];
  const items = sequence.map((name) => item(name, LV1[LV1_NAMES.indexOf(name)]));
  const r = FeedingTime.solve({
    limits: Array(8).fill(10),
    maxes: Array(8).fill(30),
    items
  });

  assert.strictEqual(r.feasible, true);
  assert.strictEqual(r.proven, true);
  // 论坛按“总点数一直增长”算出的 54.35h 是未截断 Max 的上界；
  // 一旦某项 Limit 到 30，后续该属性的点数不再抬高平均 Limit。
  assert.strictEqual(r.seconds, 192060);
  assert.ok(r.seconds < 195660);
});

test("顺序影响结果：小增益先喂，避免提前抬高平均 Limit", () => {
  // 初始平均 Limit 10；大增益材料会把平均推到 15，导致后续 4/3 倍率的 Kibble 变贵
  const limits = Array(8).fill(10);
  const maxes = [10, 10, 10, 10, 10, 50, 10, 22];
  const items = [
    item("Big", [0, 0, 0, 0, 0, 40, 0, 0]),
    item("Small", [0, 0, 0, 0, 0, 0, 0, 12], true)
  ];
  const r = FeedingTime.solve({ limits, maxes, items });
  assert.strictEqual(r.seconds, bruteForce(limits, maxes, items));
  assert.strictEqual(r.order[0].name, "Small");
});

test("Kibble 与普通材料混排时与穷举一致", () => {
  const limits = [10, 10, 10, 10, 10, 10, 10, 10];
  const items = [
    item("Hearty Kibble", Array(8).fill(2), true),
    item("Gem", LV1[1]),
    item("Plank", LV1[2]),
    item("Meat", LV1[7])
  ];
  const maxes = limits.map((v, j) =>
    v + items.reduce((sum, it) => sum + it.gain[j], 0)
  );
  const r = FeedingTime.solve({ limits, maxes, items });
  assert.strictEqual(r.seconds, bruteForce(limits, maxes, items));
});

test("随机小规模用例与穷举对拍（200 组）", () => {
  const rand = makeRandom(20261214);
  for (let t = 0; t < 200; t++) {
    const n = 2 + rand(5);
    const items = [];
    for (let i = 0; i < n; i++) {
      const gain = Array.from({ length: 8 }, () => rand(4) * 3);
      if (gain.every((v) => v === 0)) gain[rand(8)] = 6;
      items.push(item(`m${i}`, gain, rand(3) === 0));
    }
    const limits = Array.from({ length: 8 }, () => rand(3) * 5 + 1);
    const maxes = limits.map((v) => v + rand(3) * 6 + 6);

    const expected = bruteForce(limits, maxes, items);
    const actual = FeedingTime.solve({ limits, maxes, items });
    if (!Number.isFinite(expected)) {
      assert.strictEqual(actual.feasible, false, `case ${t}: 应判为不可行`);
    } else {
      assert.strictEqual(actual.feasible, true, `case ${t}: 应判为可行`);
      assert.strictEqual(actual.seconds, expected, `case ${t}: 最短时间不一致`);
    }
  }
});

test("推荐顺序的逐步耗时之和等于总时间", () => {
  const rand = makeRandom(20261215);
  for (let t = 0; t < 100; t++) {
    const n = 2 + rand(6);
    const items = [];
    for (let i = 0; i < n; i++) {
      const gain = Array.from({ length: 8 }, () => rand(5) * 3);
      if (gain.every((v) => v === 0)) gain[rand(8)] = 6;
      items.push(item(`m${i}`, gain, rand(3) === 0));
    }
    const limits = Array.from({ length: 8 }, () => rand(4) * 5 + 1);
    const maxes = limits.map((v) => v + rand(4) * 6 + 6);
    const r = FeedingTime.solve({ limits, maxes, items });
    if (!r.feasible) continue;

    const stepSum = r.order.reduce((sum, step) => sum + step.seconds, 0);
    assert.strictEqual(stepSum, r.seconds, `case ${t}: 步骤耗时之和与总时间不一致`);
    for (const step of r.order) {
      assert.ok(step.avgLimit >= 1, `case ${t}: 平均 Limit 越界`);
      assert.ok(step.seconds > 0, `case ${t}: 单步耗时应为正`);
    }
  }
});

test("超过 20 平均 Limit 时显示真实平均值，时间仍按 6 小时封顶", () => {
  const r = FeedingTime.solve({
    limits: Array(8).fill(30),
    maxes: Array(8).fill(31),
    items: [item("x", Array(8).fill(1))]
  });
  assert.strictEqual(r.feasible, true);
  assert.strictEqual(r.order.length, 1);
  assert.strictEqual(r.order[0].avgLimit, 30);
  assert.strictEqual(r.order[0].seconds, 360 * 60);
  assert.strictEqual(r.seconds, 360 * 60);
});

test("状态超过上限时退化为启发式并标记未证明最优", () => {
  const sequence = [
    "Gem", "String", "Ingot", "Paper", "Plank", "Oil", "Meat", "Grains",
    "String", "Gem", "Plank", "Oil", "Ingot", "Paper"
  ];
  const items = sequence.map((name) => item(name, LV1[LV1_NAMES.indexOf(name)]));
  const r = FeedingTime.solve({
    limits: Array(8).fill(10),
    maxes: Array(8).fill(30),
    items,
    stateLimit: 1
  });
  assert.strictEqual(r.feasible, true);
  assert.strictEqual(r.proven, false);
  assert.ok(Number.isFinite(r.seconds));
  assert.ok(r.order.length > 0);
  assert.strictEqual(r.order.reduce((sum, step) => sum + step.seconds, 0), r.seconds);
});

test("buildOrder=false 时不构建顺序，但总时间不变", () => {
  const caps = { limits: Array(8).fill(30), maxes: Array(8).fill(31) };
  const items = [
    item("normal", Array(8).fill(1)),
    item("kibble", Array(8).fill(1), true)
  ];
  const withOrder = FeedingTime.solve({ ...caps, items });
  const noOrder = FeedingTime.solve({ ...caps, items, buildOrder: false });
  assert.strictEqual(noOrder.feasible, true);
  assert.strictEqual(noOrder.seconds, withOrder.seconds);
  assert.strictEqual(noOrder.order.length, 0);
  assert.strictEqual(noOrder.proven, true);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exitCode = failed ? 1 : 0;
