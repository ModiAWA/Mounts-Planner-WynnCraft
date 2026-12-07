#!/usr/bin/env python3
"""Independent Wynntils mount encoder used to generate test vectors.

Written from the Wynntils encoding standard (docs/ENCODING_STANDARD.md v4)
and the Java transformers. Deliberately shares no code with the JavaScript
decoder (mount-codec.js) so that agreement between the two implementations is
meaningful.
"""
import base64
import json
import os

AREA_A = 0xF0000
AREA_B = 0x100000

BLOCK_START = 0x00
BLOCK_TYPE = 0x01
BLOCK_MOUNT_TYPE = 0x10
BLOCK_MOUNT_POTENTIAL = 0x11
BLOCK_MOUNT_COLOR = 0x12
BLOCK_MOUNT_ENERGY = 0x13
BLOCK_MOUNT_STATS = 0x14
BLOCK_MOUNT_STATS_MAX = 0x15
BLOCK_END = 0xFF

ITEM_TYPE_MOUNT = 0x05
VERSION_4 = 0x03

STAT_IDS = {
    "SPEED": 0, "ACCELERATION": 1, "JUMP_HEIGHT": 2, "ALTITUDE": 3,
    "ENERGY": 4, "HANDLING": 5, "TOUGHNESS": 6, "BOOST": 7, "TRAINING": 8,
}
MOUNT_TYPE_IDS = {"HORSE": 0, "WYVERN": 1, "ADASAUR": 2}


def varint(value):
    """zigzag + 7-bit little-endian groups, high bit = continuation."""
    zz = (value << 1) if value >= 0 else ((-value << 1) - 1)
    out = bytearray()
    while True:
        group = zz & 0x7F
        zz >>= 7
        if zz:
            out.append(group | 0x80)
        else:
            out.append(group)
            return bytes(out)


def bytes_to_utf16(data):
    chars = []
    i = 0
    while i + 1 < len(data):
        hi, lo = data[i], data[i + 1]
        if hi == 0xFF and lo >= 0xFE:
            chars.append(AREA_B + (lo - 0xFE))
        else:
            chars.append(AREA_A + ((hi << 8) | lo))
        i += 2
    if len(data) % 2 == 1:
        chars.append(AREA_B + (data[-1] << 8) + 0xEE)
    return "".join(chr(c) for c in chars)


def utf16_to_bytes(text):
    """Inverse of bytes_to_utf16, used for self-checking."""
    out = bytearray()
    cps = [ord(c) for c in text]
    for idx, cp in enumerate(cps):
        if cp >= AREA_B:
            low = cp & 0xFF
            if low == 0xEE:
                assert idx == len(cps) - 1, "padding must be last"
                out.append((cp - (AREA_B + 0xEE)) >> 8)
            elif cp == AREA_B:
                out.extend(b"\xFF\xFE")
            elif cp == AREA_B + 1:
                out.extend(b"\xFF\xFF")
            else:
                raise ValueError("bad area B char")
        else:
            value = cp - AREA_A
            out.append((value >> 8) & 0xFF)
            out.append(value & 0xFF)
    return bytes(out)


def encode_mount(mount):
    """Serialise one mount dict into raw bytes."""
    data = bytearray()
    data.append(BLOCK_START)
    data.append(VERSION_4)
    data.append(BLOCK_TYPE)
    data.append(ITEM_TYPE_MOUNT)

    data.append(BLOCK_MOUNT_TYPE)
    data.append(MOUNT_TYPE_IDS[mount["mountType"]])

    data.append(BLOCK_MOUNT_POTENTIAL)
    data += varint(mount["potential"])

    data.append(BLOCK_MOUNT_COLOR)
    data.append(mount["primaryColor"])
    data.append(mount["secondaryColor"])

    data.append(BLOCK_MOUNT_ENERGY)
    data += varint(mount["energy"]["current"])
    data += varint(mount["energy"]["max"])

    # Mount Stats: count, then (stat id, current, cap) entries.
    data.append(BLOCK_MOUNT_STATS)
    data.append(len(mount["stats"]))
    # Ordered by encoding id, as EnumMap iteration would be.
    for stat_name in sorted(mount["stats"], key=lambda k: STAT_IDS[k]):
        entry = mount["stats"][stat_name]
        data.append(STAT_IDS[stat_name])
        data += varint(entry["current"])
        data += varint(entry["cap"])

    # Mount Stats Max: estimated flag, count, then (stat id, max) entries.
    data.append(BLOCK_MOUNT_STATS_MAX)
    data.append(0x01 if mount.get("estimatedMaxStats") else 0x00)
    data.append(len(mount["maxStats"]))
    for stat_name in sorted(mount["maxStats"], key=lambda k: STAT_IDS[k]):
        data.append(STAT_IDS[stat_name])
        data += varint(mount["maxStats"][stat_name])

    data.append(BLOCK_END)
    return bytes(data)


def build_vector(vid, note, mount, name=None, force_odd=False):
    raw = encode_mount(mount)
    if force_odd:
        # Insert a Name block (id 0x02 + ASCII + 0x00 terminator) whose length
        # parity makes the total byte count odd, so the single-byte padding
        # character is exercised.
        for pad_len in range(0, 40):
            candidate = raw[:-1] + b"\x02" + b"A" * pad_len + b"\x00" + b"\xFF"
            if len(candidate) % 2 == 1:
                raw = candidate
                break
        else:
            raise AssertionError("could not make byte count odd")
    text = bytes_to_utf16(raw)
    if name:
        text = text + ' "' + name + '"'
    return {
        "id": vid,
        "note": note,
        "utf16": text,
        "base64": base64.b64encode(raw).decode("ascii"),
        "rawBytes": list(raw),
        "expected": {
            "mountType": mount["mountType"],
            "potential": mount["potential"],
            "primaryColor": {"id": mount["primaryColor"]},
            "secondaryColor": {"id": mount["secondaryColor"]},
            "energy": mount["energy"],
            "estimatedMaxStats": bool(mount.get("estimatedMaxStats")),
            "stats": {k: {"current": v["current"], "cap": v["cap"]}
                      for k, v in mount["stats"].items()},
            "maxStats": dict(mount["maxStats"]),
            "name": name,
        },
    }


def horse_stats(**overrides):
    base = {
        "SPEED": {"current": 12, "cap": 20},
        "ACCELERATION": {"current": 8, "cap": 14},
        "JUMP_HEIGHT": {"current": 3, "cap": 6},
        "ENERGY": {"current": 30, "cap": 45},
        "HANDLING": {"current": 10, "cap": 18},
        "TOUGHNESS": {"current": 25, "cap": 40},
        "BOOST": {"current": 5, "cap": 9},
        "TRAINING": {"current": 15, "cap": 22},
    }
    base.update(overrides)
    return base


def horse_max(**overrides):
    base = {
        "SPEED": 34, "ACCELERATION": 28, "JUMP_HEIGHT": 16, "ENERGY": 78,
        "HANDLING": 30, "TOUGHNESS": 66, "BOOST": 18, "TRAINING": 40,
    }
    base.update(overrides)
    return base


def wyvern_stats():
    return {
        "SPEED": {"current": 20, "cap": 35},
        "ACCELERATION": {"current": 14, "cap": 25},
        "ALTITUDE": {"current": 40, "cap": 70},
        "ENERGY": {"current": 55, "cap": 90},
        "HANDLING": {"current": 18, "cap": 30},
        "TOUGHNESS": {"current": 33, "cap": 55},
        "BOOST": {"current": 9, "cap": 16},
        "TRAINING": {"current": 26, "cap": 44},
    }


def wyvern_max():
    # Sums to 1299, inside [potential-50, potential+99+50] = [1150, 1349]
    # for the potential 1200 wyvern-estimated vector.
    return {
        "SPEED": 150, "ACCELERATION": 120, "ALTITUDE": 200, "ENERGY": 300,
        "HANDLING": 110, "TOUGHNESS": 180, "BOOST": 70, "TRAINING": 169,
    }


def adasaur_stats():
    return {
        "SPEED": {"current": 30, "cap": 50},
        "ACCELERATION": {"current": 22, "cap": 38},
        "JUMP_HEIGHT": {"current": 7, "cap": 12},
        "ENERGY": {"current": 80, "cap": 130},
        "HANDLING": {"current": 27, "cap": 46},
        "TOUGHNESS": {"current": 48, "cap": 80},
        "BOOST": {"current": 13, "cap": 22},
        "TRAINING": {"current": 38, "cap": 62},
    }


def adasaur_max():
    # Sums to exactly 1500, matching the potential of the adasaur vector
    # (potential >= 1000 requires maxSum in [potential, potential+99]).
    return {
        "SPEED": 200, "ACCELERATION": 160, "JUMP_HEIGHT": 90, "ENERGY": 340,
        "HANDLING": 170, "TOUGHNESS": 260, "BOOST": 100, "TRAINING": 180,
    }


def self_check(vector):
    """Decode with an independent minimal decoder and compare to expected."""
    text = vector["utf16"]
    # Strip optional name suffix.
    core = []
    for ch in text:
        cp = ord(ch)
        if (0xF0000 <= cp <= 0xFFFFD) or (0x100000 <= cp <= 0x10FFFD):
            core.append(ch)
        else:
            break
    raw = utf16_to_bytes("".join(core))
    assert list(raw) == vector["rawBytes"], "round-trip byte mismatch"

    exp = vector["expected"]
    assert raw[0] == BLOCK_START and raw[1] == VERSION_4
    assert raw[2] == BLOCK_TYPE and raw[3] == ITEM_TYPE_MOUNT
    assert raw[-1] == BLOCK_END

    pos = 4
    stats = {}
    max_stats = {}
    while pos < len(raw):
        block = raw[pos]
        pos += 1
        if block == BLOCK_END:
            break
        if block == 0x02:
            # Name block: ASCII until 0x00 terminator (mount decoders ignore it).
            while raw[pos] != 0x00:
                pos += 1
            pos += 1
        elif block == BLOCK_MOUNT_TYPE:
            assert raw[pos] == MOUNT_TYPE_IDS[exp["mountType"]]
            pos += 1
        elif block == BLOCK_MOUNT_POTENTIAL:
            zz = 0
            shift = 0
            while True:
                b = raw[pos]
                pos += 1
                zz |= (b & 0x7F) << shift
                shift += 7
                if not (b & 0x80):
                    break
            assert (zz >> 1) == exp["potential"], "potential mismatch"
        elif block == BLOCK_MOUNT_COLOR:
            assert raw[pos] == exp["primaryColor"]["id"]
            assert raw[pos + 1] == exp["secondaryColor"]["id"]
            pos += 2
        elif block == BLOCK_MOUNT_ENERGY:
            vals = []
            for _ in range(2):
                zz = 0
                shift = 0
                while True:
                    b = raw[pos]
                    pos += 1
                    zz |= (b & 0x7F) << shift
                    shift += 7
                    if not (b & 0x80):
                        break
                vals.append(zz >> 1)
            assert vals == [exp["energy"]["current"], exp["energy"]["max"]]
        elif block == BLOCK_MOUNT_STATS:
            count = raw[pos]
            pos += 1
            for _ in range(count):
                sid = raw[pos]
                pos += 1
                name = [k for k, v in STAT_IDS.items() if v == sid][0]
                vals = []
                for _ in range(2):
                    zz = 0
                    shift = 0
                    while True:
                        b = raw[pos]
                        pos += 1
                        zz |= (b & 0x7F) << shift
                        shift += 7
                        if not (b & 0x80):
                            break
                    vals.append(zz >> 1)
                stats[name] = {"current": vals[0], "cap": vals[1]}
        elif block == BLOCK_MOUNT_STATS_MAX:
            assert raw[pos] == (1 if exp["estimatedMaxStats"] else 0)
            pos += 1
            count = raw[pos]
            pos += 1
            for _ in range(count):
                sid = raw[pos]
                pos += 1
                name = [k for k, v in STAT_IDS.items() if v == sid][0]
                zz = 0
                shift = 0
                while True:
                    b = raw[pos]
                    pos += 1
                    zz |= (b & 0x7F) << shift
                    shift += 7
                    if not (b & 0x80):
                        break
                max_stats[name] = zz >> 1
        else:
            raise AssertionError("unexpected block 0x%02X" % block)

    assert stats == exp["stats"], "stats mismatch:\n%r\n%r" % (stats, exp["stats"])
    assert max_stats == exp["maxStats"], "max stats mismatch"
    return True


def main():
    vectors = []

    vectors.append(build_vector(
        "horse-basic",
        "Horse, potential<1000, Jump Height present, estimated=false",
        {
            "mountType": "HORSE", "potential": 500,
            "primaryColor": 1, "secondaryColor": 12,
            "energy": {"current": 30, "max": 50},
            "estimatedMaxStats": False,
            "stats": horse_stats(),
            "maxStats": horse_max(),
        },
    ))

    vectors.append(build_vector(
        "horse-named",
        "Horse with chat name suffix",
        {
            "mountType": "HORSE", "potential": 860,
            "primaryColor": 10, "secondaryColor": 17,
            "energy": {"current": 12, "max": 40},
            "estimatedMaxStats": False,
            "stats": horse_stats(),
            "maxStats": horse_max(SPEED=30, ACCELERATION=25, JUMP_HEIGHT=14,
                                  ENERGY=70, HANDLING=28, TOUGHNESS=60,
                                  BOOST=16, TRAINING=36),
        },
        name="Shadow",
    ))

    vectors.append(build_vector(
        "wyvern-estimated",
        "Wyvern, potential>=1000, Altitude present, estimated=true",
        {
            "mountType": "WYVERN", "potential": 1200,
            "primaryColor": 21, "secondaryColor": 37,
            "energy": {"current": 140, "max": 180},
            "estimatedMaxStats": True,
            "stats": wyvern_stats(),
            "maxStats": wyvern_max(),
        },
    ))

    vectors.append(build_vector(
        "adasaur-shared-colors",
        "Adasaur, colors valid in both slots (sable/ash), potential=1500",
        {
            "mountType": "ADASAUR", "potential": 1500,
            "primaryColor": 11, "secondaryColor": 37,
            "energy": {"current": 200, "max": 260},
            "estimatedMaxStats": False,
            "stats": adasaur_stats(),
            "maxStats": adasaur_max(),
        },
    ))

    vectors.append(build_vector(
        "horse-odd-bytes",
        "Odd byte count -> single-byte padding character",
        {
            "mountType": "HORSE", "potential": 300,
            "primaryColor": 3, "secondaryColor": 12,
            "energy": {"current": 5, "max": 20},
            "estimatedMaxStats": False,
            "stats": horse_stats(),
            "maxStats": horse_max(SPEED=28, ACCELERATION=22, JUMP_HEIGHT=12,
                                  ENERGY=60, HANDLING=24, TOUGHNESS=52,
                                  BOOST=14, TRAINING=30),
        },
        force_odd=True,
    ))

    vectors.append(build_vector(
        "horse-max-potential",
        "potential=80000 (max) and large varint stat values",
        {
            "mountType": "HORSE", "potential": 80000,
            "primaryColor": 0, "secondaryColor": 0,
            "energy": {"current": 9999, "max": 10000},
            "estimatedMaxStats": False,
            "stats": {
                "SPEED": {"current": 10000, "cap": 10000},
                "ACCELERATION": {"current": 10000, "cap": 10000},
                "JUMP_HEIGHT": {"current": 10000, "cap": 10000},
                "ENERGY": {"current": 10000, "cap": 10000},
                "HANDLING": {"current": 10000, "cap": 10000},
                "TOUGHNESS": {"current": 10000, "cap": 10000},
                "BOOST": {"current": 10000, "cap": 10000},
                "TRAINING": {"current": 10000, "cap": 10000},
            },
            "maxStats": {
                "SPEED": 10000, "ACCELERATION": 10000, "JUMP_HEIGHT": 10000,
                "ENERGY": 10000, "HANDLING": 10000, "TOUGHNESS": 10000,
                "BOOST": 10000, "TRAINING": 10000,
            },
        },
    ))

    vectors.append(build_vector(
        "horse-zero-current",
        "All current values zero (fresh mount)",
        {
            "mountType": "HORSE", "potential": 120,
            "primaryColor": 7, "secondaryColor": 19,
            "energy": {"current": 0, "max": 50},
            "estimatedMaxStats": False,
            "stats": {
                "SPEED": {"current": 0, "cap": 5},
                "ACCELERATION": {"current": 0, "cap": 4},
                "JUMP_HEIGHT": {"current": 0, "cap": 2},
                "ENERGY": {"current": 0, "cap": 12},
                "HANDLING": {"current": 0, "cap": 5},
                "TOUGHNESS": {"current": 0, "cap": 10},
                "BOOST": {"current": 0, "cap": 3},
                "TRAINING": {"current": 0, "cap": 6},
            },
            "maxStats": {
                "SPEED": 5, "ACCELERATION": 4, "JUMP_HEIGHT": 2,
                "ENERGY": 12, "HANDLING": 5, "TOUGHNESS": 10,
                "BOOST": 3, "TRAINING": 6,
            },
        },
    ))

    vectors.append(build_vector(
        "horse-cap-equals-max",
        "cap == max == current boundary case",
        {
            "mountType": "HORSE", "potential": 450,
            "primaryColor": 4, "secondaryColor": 14,
            "energy": {"current": 50, "max": 50},
            "estimatedMaxStats": True,
            "stats": {
                "SPEED": {"current": 40, "cap": 40},
                "ACCELERATION": {"current": 30, "cap": 30},
                "JUMP_HEIGHT": {"current": 15, "cap": 15},
                "ENERGY": {"current": 60, "cap": 60},
                "HANDLING": {"current": 20, "cap": 20},
                "TOUGHNESS": {"current": 80, "cap": 80},
                "BOOST": {"current": 12, "cap": 12},
                "TRAINING": {"current": 50, "cap": 50},
            },
            "maxStats": {
                "SPEED": 40, "ACCELERATION": 30, "JUMP_HEIGHT": 15,
                "ENERGY": 60, "HANDLING": 20, "TOUGHNESS": 80,
                "BOOST": 12, "TRAINING": 50,
            },
        },
    ))

    # Colour-slot legality: a Horse with Bay(2), a horse-primary-only colour,
    # in the secondary slot. Decoders accept it but must warn.
    wrong_colour = encode_mount({
        "mountType": "HORSE", "potential": 500,
        "primaryColor": 1, "secondaryColor": 2,
        "energy": {"current": 30, "max": 50},
        "estimatedMaxStats": False,
        "stats": horse_stats(), "maxStats": horse_max(),
    })
    colour_reject = {
        "id": "horse-illegal-secondary-colour",
        "note": "Bay is horse:primary only but used as secondary -> must be rejected",
        "utf16": bytes_to_utf16(wrong_colour),
        "base64": base64.b64encode(wrong_colour).decode("ascii"),
        "expectedError": "颜色槽位不合法",
    }

    # --- invalid vectors: a decoder must reject these ---
    invalid = []

    # 1. Missing end block
    good = encode_mount({
        "mountType": "HORSE", "potential": 500,
        "primaryColor": 1, "secondaryColor": 12,
        "energy": {"current": 30, "max": 50},
        "estimatedMaxStats": False,
        "stats": horse_stats(), "maxStats": horse_max(),
    })
    no_end = good[:-1]
    invalid.append({
        "id": "missing-end",
        "note": "End block removed",
        "utf16": bytes_to_utf16(no_end),
        "base64": base64.b64encode(no_end).decode("ascii"),
        "expectedError": "缺少结束块",
    })

    # 2. Wrong item type (gear = 0 instead of mount = 5)
    wrong_type = bytearray(good)
    wrong_type[3] = 0x00
    invalid.append({
        "id": "wrong-item-type",
        "note": "Type block says Gear (0) not Mount (5)",
        "utf16": bytes_to_utf16(bytes(wrong_type)),
        "base64": base64.b64encode(bytes(wrong_type)).decode("ascii"),
        "expectedError": "不是坐骑编码",
    })

    # 3. current > cap
    bad_stats = dict(horse_stats())
    bad_stats["SPEED"] = {"current": 99, "cap": 20}
    bad = encode_mount({
        "mountType": "HORSE", "potential": 500,
        "primaryColor": 1, "secondaryColor": 12,
        "energy": {"current": 30, "max": 50},
        "estimatedMaxStats": False,
        "stats": bad_stats, "maxStats": horse_max(),
    })
    invalid.append({
        "id": "current-exceeds-cap",
        "note": "Speed current 99 > cap 20",
        "utf16": bytes_to_utf16(bad),
        "base64": base64.b64encode(bad).decode("ascii"),
        "expectedError": "大于上限",
    })

    # 4. Non-wyvern carrying Altitude
    with_alt = dict(horse_stats())
    del with_alt["JUMP_HEIGHT"]
    with_alt["ALTITUDE"] = {"current": 5, "cap": 8}
    max_alt = dict(horse_max())
    del max_alt["JUMP_HEIGHT"]
    max_alt["ALTITUDE"] = 10
    bad2 = encode_mount({
        "mountType": "HORSE", "potential": 500,
        "primaryColor": 1, "secondaryColor": 12,
        "energy": {"current": 30, "max": 50},
        "estimatedMaxStats": False,
        "stats": with_alt, "maxStats": max_alt,
    })
    invalid.append({
        "id": "horse-with-altitude",
        "note": "Horse must not have Altitude stat",
        "utf16": bytes_to_utf16(bad2),
        "base64": base64.b64encode(bad2).decode("ascii"),
        "expectedError": "不应包含 Altitude",
    })

    # 5. Garbage input that is neither chat encoding nor base64
    invalid.append({
        "id": "garbage",
        "note": "Plain text, not an encoding",
        "utf16": "hello this is not a mount code",
        "base64": "",
        "expectedError": "无法识别",
    })

    failures = 0
    for vec in vectors:
        try:
            self_check(vec)
        except AssertionError as exc:
            failures += 1
            print("SELF-CHECK FAILED", vec["id"], exc)
        else:
            print("self-check ok:", vec["id"], "bytes=%d chars=%d"
                  % (len(vec["rawBytes"]), len(vec["utf16"])))

    for vec in invalid:
        print("invalid vector:", vec["id"], "-", vec["note"])

    print("\ntotal valid vectors:", len(vectors))
    print("total invalid vectors:", len(invalid))
    print("self-check failures:", failures)

    payload = {
        "generatedBy": "independent Python encoder (Wynntils ENCODING_STANDARD v4)",
        "vectors": vectors,
        "invalidVectors": invalid + [colour_reject],
        "warningVectors": [],
    }
    out_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "mount-vectors.json")
    with open(out_path, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=True, indent=1)
    print("wrote " + out_path)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
