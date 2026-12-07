#!/usr/bin/env node
/**
 * Tests for mount-codec.js against independently generated vectors.
 *
 * Vectors come from tests/fixtures/mount-vectors.json, produced by
 * tests/fixtures/generate-vectors.py — a separate Python encoder written
 * directly from the Wynntils encoding standard, sharing no code with the
 * decoder under test. Agreement between the two is the point of this test.
 *
 * Run: node tests/codec.test.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");

const codecPath = path.join(__dirname, "..", "mount-codec.js");
const MountCodec = require(codecPath);

const VECTOR_FILE =
  process.env.MOUNT_VECTORS || path.join(__dirname, "fixtures", "mount-vectors.json");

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
    if (err && err.stack && process.env.VERBOSE) {
      console.log(err.stack);
    }
  }
}

function loadVectors() {
  if (!fs.existsSync(VECTOR_FILE)) {
    console.error(
      `Vector file not found: ${VECTOR_FILE}\n` +
        `Generate it with: python3 tests/fixtures/generate-vectors.py`
    );
    process.exit(2);
  }
  return JSON.parse(fs.readFileSync(VECTOR_FILE, "utf8"));
}

const { vectors, invalidVectors, warningVectors = [] } = loadVectors();

console.log(`\nWynntils mount codec tests (${vectors.length} valid, ${invalidVectors.length} invalid vectors)\n`);

// ---------------------------------------------------------------------------
// Round-trip: every vector decodes to the expected mount values.
// ---------------------------------------------------------------------------

const EXPECTED_ATTR = {
  SPEED: "Speed",
  ACCELERATION: "Acceleration",
  JUMP_HEIGHT: "Altitude",
  ALTITUDE: "Altitude",
  ENERGY: "Energy",
  HANDLING: "Handling",
  TOUGHNESS: "Toughness",
  BOOST: "Boost",
  TRAINING: "Training"
};

function checkMount(result, expected, vectorId) {
  const m = result.mount;
  assert.strictEqual(m.typeKey, expected.mountType, `${vectorId}: mount type`);
  assert.strictEqual(m.potential, expected.potential, `${vectorId}: potential`);
  assert.strictEqual(m.primaryColor.id, expected.primaryColor.id, `${vectorId}: primary color`);
  assert.strictEqual(m.secondaryColor.id, expected.secondaryColor.id, `${vectorId}: secondary color`);
  assert.deepStrictEqual(
    { current: m.energy.current, max: m.energy.max },
    expected.energy,
    `${vectorId}: energy`
  );
  assert.strictEqual(
    m.estimatedMaxStats,
    expected.estimatedMaxStats,
    `${vectorId}: estimatedMaxStats`
  );

  // Stats: every stat in the vector must be present with identical values.
  const byKey = new Map(m.stats.map((s) => [s.key, s]));
  for (const [key, want] of Object.entries(expected.stats)) {
    const got = byKey.get(key);
    assert.ok(got, `${vectorId}: stat ${key} missing from decode`);
    assert.strictEqual(got.level, want.current, `${vectorId}: ${key} current`);
    assert.strictEqual(got.limit, want.cap, `${vectorId}: ${key} cap`);
    assert.strictEqual(got.max, expected.maxStats[key], `${vectorId}: ${key} max`);
  }
  assert.strictEqual(
    m.stats.length,
    Object.keys(expected.stats).length,
    `${vectorId}: number of stats`
  );

  // Planner rows must always cover the 8 attributes exactly once.
  assert.strictEqual(result.rows.length, 8, `${vectorId}: planner row count`);
  const attrs = result.rows.map((r) => r.attr);
  assert.deepStrictEqual(
    attrs,
    ["Speed", "Acceleration", "Altitude", "Energy", "Handling", "Toughness", "Boost", "Training"],
    `${vectorId}: planner attribute order`
  );
}

for (const vec of vectors) {
  test(`decode ${vec.id} (${vec.note})`, () => {
    // Chat form
    const fromChat = MountCodec.decodeMountShareString(vec.utf16);
    checkMount(fromChat, vec.expected, `${vec.id}/chat`);
    assert.strictEqual(fromChat.source, "chat");
    assert.strictEqual(fromChat.version, 4);

    if (vec.expected.name) {
      assert.strictEqual(fromChat.name, vec.expected.name, `${vec.id}: chat name suffix`);
    }

    // Base64 form must give the same answer.
    const fromBase64 = MountCodec.decodeMountShareString(vec.base64);
    checkMount(fromBase64, vec.expected, `${vec.id}/base64`);
    assert.strictEqual(fromBase64.source, "base64");

    // Planner rows must map the decoded stats correctly.
    for (const row of fromChat.rows) {
      const expectedKey = Object.keys(vec.expected.stats).find(
        (k) => EXPECTED_ATTR[k] === row.attr
      );
      if (expectedKey) {
        assert.strictEqual(row.level, vec.expected.stats[expectedKey].current, `${vec.id}: row ${row.attr} level`);
        assert.strictEqual(row.limit, vec.expected.stats[expectedKey].cap, `${vec.id}: row ${row.attr} limit`);
        assert.strictEqual(row.max, vec.expected.maxStats[expectedKey], `${vec.id}: row ${row.attr} max`);
        assert.strictEqual(row.missing, false, `${vec.id}: row ${row.attr} should not be missing`);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Specific behaviours
// ---------------------------------------------------------------------------

console.log("");

test("Wyvern maps Altitude, non-wyvern maps Jump Height to the Altitude planner row", () => {
  const wyvern = vectors.find((v) => v.id === "wyvern-estimated");
  const horse = vectors.find((v) => v.id === "horse-basic");

  const w = MountCodec.decodeMountShareString(wyvern.utf16);
  const altitudeRow = w.rows.find((r) => r.attr === "Altitude");
  assert.strictEqual(altitudeRow.key, "ALTITUDE", "wyvern should use ALTITUDE stat");
  assert.strictEqual(altitudeRow.missing, false);

  const h = MountCodec.decodeMountShareString(horse.utf16);
  const altitudeRow2 = h.rows.find((r) => r.attr === "Altitude");
  assert.strictEqual(altitudeRow2.key, "JUMP_HEIGHT", "horse should use JUMP_HEIGHT stat");
  assert.strictEqual(altitudeRow2.missing, false);
});

test("odd byte count produces the single-byte padding character U+1000xx", () => {
  const vec = vectors.find((v) => v.id === "horse-odd-bytes");
  assert.ok(vec, "odd-byte vector missing");
  const chars = Array.from(vec.utf16);
  const last = chars[chars.length - 1].codePointAt(0);
  assert.ok(last >= 0x100000 && last <= 0x10fffd, "last char must be in area B");
  assert.strictEqual((last & 0xff), 0xee, "padding char low byte must be 0xEE");

  const result = MountCodec.decodeMountShareString(vec.utf16);
  checkMount(result, vec.expected, "horse-odd-bytes/padding");
});

test("colors resolve to their names", () => {
  const vec = vectors.find((v) => v.id === "horse-basic"); // cherry(1) / rich(12)
  const result = MountCodec.decodeMountShareString(vec.utf16);
  assert.strictEqual(result.mount.primaryColor.name, "Cherry");
  assert.strictEqual(result.mount.secondaryColor.name, "Rich");
  assert.strictEqual(result.mount.primaryColor.known, true);
});

test("unknown color id decodes without throwing", () => {
  const vec = vectors.find((v) => v.id === "horse-max-potential"); // colors 0 / 0
  const result = MountCodec.decodeMountShareString(vec.utf16);
  assert.strictEqual(result.mount.primaryColor.id, 0);
  assert.strictEqual(result.mount.primaryColor.known, false);
  // id 0 is the spec-defined "unknown" placeholder, so it must not warn.
  assert.strictEqual(
    result.warnings.filter((w) => /色/.test(w)).length,
    0,
    `id 0 colours should not warn, got: ${result.warnings.join("; ")}`
  );
});

test("colours legal for the mount type produce no colour warnings", () => {
  for (const vec of vectors) {
    const result = MountCodec.decodeMountShareString(vec.utf16);
    const colourWarnings = result.warnings.filter((w) => /色/.test(w));
    assert.deepStrictEqual(
      colourWarnings,
      [],
      `${vec.id} should have no colour warnings, got: ${colourWarnings.join("; ")}`
    );
  }
});

test("potential is consistent with the sum of max stats", () => {
  for (const vec of vectors) {
    const result = MountCodec.decodeMountShareString(vec.utf16);
    const consistencyWarnings = result.warnings.filter((w) => /潜力/.test(w));
    assert.deepStrictEqual(
      consistencyWarnings,
      [],
      `${vec.id} potential/maxSum mismatch: ${consistencyWarnings.join("; ")}`
    );
  }
});

test("illegal colour slot is rejected per official Mount Checks", () => {
  const vec = invalidVectors.find((v) => v.id === "horse-illegal-secondary-colour");
  assert.ok(vec, "illegal-colour vector missing");
  assert.throws(
    () => MountCodec.decodeMountShareString(vec.utf16),
    (err) => {
      assert.ok(err instanceof MountCodec.MountCodecError);
      assert.match(err.message, /颜色槽位不合法/);
      return true;
    }
  );
});

test("unknown colour id is tolerated with a warning (spec treats it as unknown)", () => {
  // 取合法 horse 向量，把颜色块的主色改成不存在的 id 99
  const vec = vectors.find((v) => v.id === "horse-basic");
  const raw = vec.rawBytes.slice();
  const idx = raw.indexOf(0x12);
  assert.ok(idx > 0, "colour block not found");
  raw[idx + 1] = 99;

  const result = MountCodec.decodeMountShareString(MountCodec.bytesToChatString(raw));
  assert.strictEqual(result.rows.length, 8, "unknown colour must not block import");
  assert.ok(
    result.warnings.some((w) => /未知的主色/.test(w)),
    `expected an unknown-colour warning, got: ${result.warnings.join("; ")}`
  );
});

test("input may have surrounding whitespace and extra chat text", () => {
  const vec = vectors.find((v) => v.id === "horse-basic");
  const padded = `  [Wynntils] ${vec.utf16}  `;
  const result = MountCodec.decodeMountShareString(padded);
  checkMount(result, vec.expected, "whitespace/padded");
});

test("multiline / wrapped chat input is accepted", () => {
  const vec = vectors.find((v) => v.id === "horse-basic");
  const wrapped = vec.utf16.slice(0, 10) + "\n" + vec.utf16.slice(10);
  const result = MountCodec.decodeMountShareString(wrapped);
  checkMount(result, vec.expected, "multiline");
});

// ---------------------------------------------------------------------------
// Invalid inputs must be rejected with a useful error
// ---------------------------------------------------------------------------

console.log("");

for (const vec of invalidVectors) {
  test(`reject ${vec.id} (${vec.note})`, () => {
    const payloads = [vec.utf16, vec.base64].filter((p) => p && p.trim());
    let rejected = 0;
    for (const payload of payloads) {
      assert.throws(
        () => MountCodec.decodeMountShareString(payload),
        (err) => {
          assert.ok(err instanceof MountCodec.MountCodecError, "expected MountCodecError");
          assert.ok(err.message && err.message.length > 0, "error must have a message");
          return true;
        }
      );
      rejected += 1;
    }
    assert.ok(rejected > 0, "no payload was rejected");
  });
}

test("reject empty input", () => {
  assert.throws(() => MountCodec.decodeMountShareString(""), MountCodec.MountCodecError);
  assert.throws(() => MountCodec.decodeMountShareString("   "), MountCodec.MountCodecError);
  assert.throws(() => MountCodec.decodeMountShareString(null), MountCodec.MountCodecError);
  assert.throws(() => MountCodec.decodeMountShareString(undefined), MountCodec.MountCodecError);
});

test("reject a different item type with a clear message", () => {
  const vec = invalidVectors.find((v) => v.id === "wrong-item-type");
  try {
    MountCodec.decodeMountShareString(vec.utf16);
    throw new Error("should have thrown");
  } catch (err) {
    assert.ok(err instanceof MountCodec.MountCodecError);
    assert.match(err.message, /不是坐骑编码/, `message was: ${err.message}`);
  }
});

test("reject truncated encoding", () => {
  const vec = vectors.find((v) => v.id === "horse-basic");
  const chars = Array.from(vec.utf16);
  const truncated = chars.slice(0, chars.length - 8).join("");
  assert.throws(() => MountCodec.decodeMountShareString(truncated), MountCodec.MountCodecError);
});

test("reject corruption inside the encoded run", () => {
  const vec = vectors.find((v) => v.id === "horse-basic");
  const chars = Array.from(vec.utf16);
  // Replace a middle character with a non-private-use char, splitting the run.
  chars[5] = "x";
  assert.throws(() => MountCodec.decodeMountShareString(chars.join("")), MountCodec.MountCodecError);
});

test("missing optional colour block decodes as unknown colours, not a crash", () => {
  // Rebuild a horse vector without the 0x12 Mount Color block.
  const vec = vectors.find((v) => v.id === "horse-basic");
  const raw = vec.rawBytes.slice();
  const idx = raw.indexOf(0x12);
  assert.ok(idx > 0, "colour block not found in raw bytes");
  // Mount Color is id + 2 data bytes.
  const without = raw.slice(0, idx).concat(raw.slice(idx + 3));
  const text = MountCodec.bytesToChatString(without);

  const result = MountCodec.decodeMountShareString(text);
  assert.strictEqual(result.mount.primaryColor.id, 0, "primary should default to unknown");
  assert.strictEqual(result.mount.secondaryColor.id, 0, "secondary should default to unknown");
  assert.strictEqual(result.rows.length, 8, "rows must still be produced");
});

// ---------------------------------------------------------------------------
// Text layer, verified against Wynntils' own TestEncodedByteBuffer expectations
// (fabric/src/test/java/TestEncodedByteBuffer.java)
// ---------------------------------------------------------------------------

console.log("");
console.log("text layer (Wynntils TestEncodedByteBuffer cases):");

test("bytes [214,121,11,49,43,75] -> U+FD679 U+F0B31 U+F2B4B", () => {
  const out = MountCodec.bytesToChatString([214, 121, 11, 49, 43, 75]);
  const expected = String.fromCodePoint(0xfd679, 0xf0b31, 0xf2b4b);
  assert.strictEqual(out, expected);
});

test("high bytes FF FE / FF FF map to U+100000 / U+100001", () => {
  const out = MountCodec.bytesToChatString([255, 254, 255, 255, 0, 255, 255, 0]);
  const expected = String.fromCodePoint(0x100000, 0x100001, 0xf00ff, 0xfff00);
  assert.strictEqual(out, expected);
});

test("odd trailing byte 2 -> U+1002EE (padding char)", () => {
  const out = MountCodec.bytesToChatString([255, 254, 255, 255, 2]);
  const expected = String.fromCodePoint(0x100000, 0x100001, 0x1002ee);
  assert.strictEqual(out, expected);
});

test("odd trailing byte 255 -> U+10FFEE (all-ones padding)", () => {
  const out = MountCodec.bytesToChatString([255, 254, 255, 255, 255]);
  const expected = String.fromCodePoint(0x100000, 0x100001, 0x10ffee);
  assert.strictEqual(out, expected);
});

test("chatStringToBytes inverts bytesToChatString for every byte pattern", () => {
  // Exhaustive over the interesting 2-byte space plus every odd tail byte.
  for (let hi = 0; hi <= 255; hi++) {
    for (let lo = 0; lo <= 255; lo++) {
      const bytes = [hi, lo];
      const round = MountCodec.chatStringToBytes(MountCodec.bytesToChatString(bytes));
      assert.deepStrictEqual(round, bytes, `round-trip failed for [${hi}, ${lo}]`);
    }
  }
  for (let b = 0; b <= 255; b++) {
    const odd = [255, 254, b];
    const round = MountCodec.chatStringToBytes(MountCodec.bytesToChatString(odd));
    assert.deepStrictEqual(round, odd, `odd round-trip failed for tail ${b}`);
  }
});

test("official sample string maps back to the official byte array", () => {
  // char 0xFD239, 0xF0F51, 0xFDD5B -> bytes 210,57,15,81,221,91
  const str = String.fromCodePoint(0xfd239, 0xf0f51, 0xfdd5b);
  assert.deepStrictEqual(MountCodec.chatStringToBytes(str), [210, 57, 15, 81, 221, 91]);
});

// ---------------------------------------------------------------------------
// Colour table sanity
// ---------------------------------------------------------------------------

console.log("");

test("colour table covers ids 1..56 with unique keys", () => {
  const ids = Object.keys(MountCodec.MOUNT_COLORS).map(Number).sort((a, b) => a - b);
  assert.deepStrictEqual(
    ids,
    Array.from({ length: 56 }, (_, i) => i + 1),
    "colour ids must be 1..56"
  );
  const keys = Object.values(MountCodec.MOUNT_COLORS).map((c) => c.key);
  assert.strictEqual(new Set(keys).size, keys.length, "colour keys must be unique");
});

test("each mount type has exactly 10 primary and 10 secondary colours", () => {
  for (const mount of ["horse", "wyvern", "adasaur"]) {
    const primary = Object.values(MountCodec.MOUNT_COLORS).filter((c) =>
      c.slots.split(" ").includes(`${mount}:primary`)
    );
    const secondary = Object.values(MountCodec.MOUNT_COLORS).filter((c) =>
      c.slots.split(" ").includes(`${mount}:secondary`)
    );
    assert.strictEqual(primary.length, 10, `${mount} primary colours`);
    assert.strictEqual(secondary.length, 10, `${mount} secondary colours`);
  }
});

test("all 9 mount stats are defined with planner mappings", () => {
  assert.strictEqual(MountCodec.MOUNT_STATS.length, 9);
  const attrs = new Set(MountCodec.MOUNT_STATS.map((s) => s.plannerAttr));
  assert.deepStrictEqual(
    [...attrs].sort(),
    ["Acceleration", "Altitude", "Boost", "Energy", "Handling", "Speed", "Toughness", "Training"].sort()
  );
});

// ---------------------------------------------------------------------------

console.log(`\n${passed} passed, ${failed} failed\n`);
if (failed > 0) {
  process.exit(1);
}
