#!/usr/bin/env node
/**
 * share-link.js 的单元测试。
 *
 * 覆盖：新格式（4-hex/96 字符）、旧格式兼容（2-hex/48 字符）、
 * 尾部杂物容错、旧格式 level>=1 约束、以及输入框原始文本的解析规则。
 *
 * Run: node tests/share-link.test.js
 */
"use strict";

const assert = require("assert");
const path = require("path");
const ShareLink = require(path.join(__dirname, "..", "share-link.js"));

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

const rowsOf = (fn) => Array.from({ length: 8 }, (_, i) => fn(i));

/** 旧格式载荷：每个值 2 位 hex */
function encodeLegacy(rows) {
  return rows
    .map((r) => [r.level, r.limit, r.max].map((v) => v.toString(16).padStart(2, "0")).join(""))
    .join("");
}

console.log("\nshare-link 单元测试\n");

// ---------------------------------------------------------------------------
// 基本编解码
// ---------------------------------------------------------------------------

test("正常往返 8 行", () => {
  const rows = rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 }));
  const payload = ShareLink.encode(rows);
  assert.strictEqual(payload.length, 99);
  assert.match(payload, /^v2-[0-9a-f]{96}$/);
  assert.deepStrictEqual(ShareLink.decode(payload), rows);
});

test("边界值与跨越旧上限的值都能精确往返", () => {
  const cases = [
    [0, 0, 0], [1, 10, 30], [255, 255, 255], [256, 257, 258],
    [4095, 4096, 4097], [10000, 10000, 10000], [65534, 65535, 65535], [65535, 65535, 65535],
  ];
  const rows = cases.map(([level, limit, max]) => ({ level, limit, max }));
  assert.deepStrictEqual(ShareLink.decode(ShareLink.encode(rows)), rows);
});

test("全 0 行（旧版 || 1 假值 bug 场景）", () => {
  const rows = rowsOf(() => ({ level: 0, limit: 0, max: 0 }));
  assert.strictEqual(ShareLink.encode(rows), "v2-" + "0".repeat(96));
  assert.deepStrictEqual(ShareLink.decode("v2-" + "0".repeat(96)), rows);
});

test("encode 拒绝 9 行 / 少于 8 行", () => {
  assert.throws(() => ShareLink.encode([]), ShareLink.ShareLinkError);
  assert.throws(() => ShareLink.encode(rowsOf((i) => ({ level: i, limit: i, max: i })).slice(0, 7)), ShareLink.ShareLinkError);
});

test("encode 拒绝越界/非整数", () => {
  const make = (override) => rowsOf((i) => ({ level: 1, limit: 2, max: 3, ...(i === 0 ? override : {}) }));
  assert.throws(() => ShareLink.encode(make({ max: 65536 })), ShareLink.ShareLinkError);
  assert.throws(() => ShareLink.encode(make({ max: -1 })), ShareLink.ShareLinkError);
  assert.throws(() => ShareLink.encode(make({ max: 1.5 })), ShareLink.ShareLinkError);
});

// ---------------------------------------------------------------------------
// parseCellValue：输入框原始文本 -> 整数
// ---------------------------------------------------------------------------

test("parseCellValue 接受合法整数与前后空白", () => {
  assert.strictEqual(ShareLink.parseCellValue("42", "X"), 42);
  assert.strictEqual(ShareLink.parseCellValue("  42  ", "X"), 42);
  assert.strictEqual(ShareLink.parseCellValue("0", "X"), 0);
  assert.strictEqual(ShareLink.parseCellValue("65535", "X"), 65535);
  assert.strictEqual(ShareLink.parseCellValue(42, "X"), 42);
});

test("parseCellValue 正确解读科学计数法（不是 parseInt 的 1）", () => {
  // <input type="number"> 合法接受 1e5（= 100000），旧实现 parseInt("1e5") === 1
  assert.strictEqual(ShareLink.parseCellValue("1e4", "X"), 10000);
  assert.throws(() => ShareLink.parseCellValue("1e5", "X"), (err) => {
    assert.ok(err instanceof ShareLink.ShareLinkError);
    assert.match(err.message, /超出/);
    return true;
  });
});

test("parseCellValue 拒绝小数 / 负数 / 非数字 / 空值 / 越界", () => {
  for (const bad of ["1.5", "65535.9", "-5", "abc", "", "   ", "70000", "Infinity", "NaN"]) {
    assert.throws(
      () => ShareLink.parseCellValue(bad, "Speed 的 Max"),
      ShareLink.ShareLinkError,
      `应拒绝 ${JSON.stringify(bad)}`
    );
  }
});

test("parseCellValue 的错误信息包含传入的字段名", () => {
  assert.throws(() => ShareLink.parseCellValue("70000", "Speed 的 Max"), (err) => {
    assert.match(err.message, /Speed 的 Max/);
    return true;
  });
});

// ---------------------------------------------------------------------------
// 解码容错与拒绝
// ---------------------------------------------------------------------------

test("decode 接受大写 hex 与混合大小写", () => {
  const rows = rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 }));
  const upper = ShareLink.encode(rows).toUpperCase();
  assert.deepStrictEqual(ShareLink.decode(upper), rows);
});

test("decode 接受尾部残留的非 hex 字符（旧链接从聊天软件复制时的常见情况）", () => {
  const rows = rowsOf((i) => ({ level: i + 2, limit: i + 10, max: i + 30 }));
  const hex = ShareLink.encode(rows);
  for (const suffix of ["。", "）", ")", "\u200B", " ", "\n", "。 \n"]) {
    assert.deepStrictEqual(ShareLink.decode(hex + suffix), rows, `尾部 ${JSON.stringify(suffix)}`);
  }
});

test("decode 拒绝长度不对的载荷", () => {
  for (const len of [0, 1, 47, 49, 95, 97, 100]) {
    assert.strictEqual(ShareLink.decode("0".repeat(len)), null, `长度 ${len}`);
  }
});

test("无版本前缀的长 hex 按旧格式读取前 48 位（与旧版行为一致）", () => {
  // 旧解码器只读前 48 字符，因此这里保持同样的宽松度；新格式有 v2- 前缀，不会混淆
  const rows = rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 }));
  const legacy48 = encodeLegacy(rows);
  const longer = legacy48 + "abcdef";
  assert.deepStrictEqual(ShareLink.decode(longer), rows);
  // 但前 48 位不是合法旧格式时仍然拒绝
  assert.strictEqual(ShareLink.decode("0".repeat(96)), null);
});

test("旧链接尾部粘连纯 hex/数字杂物仍可解码（旧版会忽略尾部）", () => {
  const rows = rowsOf((i) => ({ level: i + 2, limit: i + 10, max: i + 30 }));
  const legacy = encodeLegacy(rows);
  for (const suffix of ["abc", "123", "deadbeef"]) {
    assert.deepStrictEqual(ShareLink.decode(legacy + suffix), rows, `尾部 ${suffix}`);
  }
});

test("decode 拒绝被截断的新格式链接（各种长度）", () => {
  const payload = ShareLink.encode(rowsOf((i) => ({ level: i + 2, limit: i + 10, max: i + 300 })));
  for (let len = 0; len < payload.length; len++) {
    const truncated = payload.slice(0, len);
    assert.strictEqual(
      ShareLink.decode(truncated),
      null,
      `截断到 ${len} 字符时应判无效，实际接受`
    );
  }
});

test("decode 拒绝中间夹杂非 hex 的载荷", () => {
  const hex = ShareLink.encode(rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 })));
  const broken = hex.slice(0, 10) + "g" + hex.slice(11);
  assert.strictEqual(ShareLink.decode(broken), null);
});

test("decode 拒绝非 string 输入", () => {
  for (const bad of [null, undefined, 123, [], {}, true]) {
    assert.strictEqual(ShareLink.decode(bad), null);
  }
});

// ---------------------------------------------------------------------------
// 旧格式兼容
// ---------------------------------------------------------------------------

test("旧 48 字符链接能正确解码", () => {
  const rows = rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 }));
  const legacy = encodeLegacy(rows);
  assert.strictEqual(legacy.length, 48);
  assert.deepStrictEqual(ShareLink.decode(legacy), rows);
});

test("旧链接尾部带标点仍能解码（不因加宽而失效）", () => {
  const rows = rowsOf((i) => ({ level: i + 1, limit: i + 10, max: i + 30 }));
  const legacy = encodeLegacy(rows);
  for (const suffix of ["。", "）", "\u200B"]) {
    assert.deepStrictEqual(ShareLink.decode(legacy + suffix), rows, `尾部 ${JSON.stringify(suffix)}`);
  }
});

test("旧格式 level=0 被拒绝（旧编码端不可能产出 0，用于排除伪造/截断载荷）", () => {
  const rows = rowsOf(() => ({ level: 0, limit: 10, max: 30 }));
  assert.strictEqual(ShareLink.decode(encodeLegacy(rows)), null);
});

test("新格式允许 level=0（与 0 值修复配套）", () => {
  const rows = rowsOf(() => ({ level: 0, limit: 0, max: 0 }));
  assert.deepStrictEqual(ShareLink.decode(ShareLink.encode(rows)), rows);
});

// ---------------------------------------------------------------------------
// 随机往返
// ---------------------------------------------------------------------------

test("随机 500 组数值往返一致", () => {
  for (let iter = 0; iter < 500; iter++) {
    const rows = rowsOf(() => ({
      level: Math.floor(Math.random() * 65536),
      limit: Math.floor(Math.random() * 65536),
      max: Math.floor(Math.random() * 65536),
    }));
    const decoded = ShareLink.decode(ShareLink.encode(rows));
    assert.deepStrictEqual(decoded, rows, `第 ${iter} 组不一致`);
  }
});

test("随机 500 组旧格式载荷解码正确", () => {
  for (let iter = 0; iter < 500; iter++) {
    const rows = rowsOf(() => ({
      level: 1 + Math.floor(Math.random() * 255),
      limit: Math.floor(Math.random() * 256),
      max: Math.floor(Math.random() * 256),
    }));
    assert.deepStrictEqual(ShareLink.decode(encodeLegacy(rows)), rows, `第 ${iter} 组不一致`);
  }
});

test("随机字符串不会让 decode 抛异常", () => {
  const chars = "0123456789abcdefABCDEFxyz。 ）\u200B\n ";
  for (let iter = 0; iter < 2000; iter++) {
    let s = "";
    const len = Math.floor(Math.random() * 110);
    for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
    assert.doesNotThrow(() => ShareLink.decode(s), `输入 ${JSON.stringify(s)}`);
  }
});

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
