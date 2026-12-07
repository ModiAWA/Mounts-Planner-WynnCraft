/**
 * Wynntils 坐骑编码解析器
 *
 * 负责把 Wynntils 分享的坐骑编码（聊天栏私有区字符形式，或 Base64 形式）
 * 解码为坐骑属性，并转换成 Mount Planner 需要的 Level / Limit / Max 行。
 *
 * 规范来源：Wynntils docs/ENCODING_STANDARD.md（version 4）
 *   - 字节流：Start(0x00) Type(0x01) ... End(0xFF)
 *   - varint：先 zigzag，再 7 bit 一组、低位在前，最高位表示还有后续字节
 *   - 文本层：两个字节 -> U+F0000 + (hi << 8 | lo)
 *             奇数尾部单字节 -> U+100000 + (b << 8) + 0xEE
 *             FF FE -> U+100000，FF FF -> U+100001
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.MountCodec = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // ===== 常量 =====

  const AREA_A_START = 0xf0000; // Supplementary Private Use Area-A
  const AREA_A_END = 0xffffd;
  const AREA_B_START = 0x100000; // Supplementary Private Use Area-B
  const AREA_B_END = 0x10fffd;

  /** 块 id（DataTransformerType） */
  const BLOCK = {
    START: 0x00,
    TYPE: 0x01,
    NAME: 0x02,
    MOUNT_TYPE: 0x10,
    MOUNT_POTENTIAL: 0x11,
    MOUNT_COLOR: 0x12,
    MOUNT_ENERGY: 0x13,
    MOUNT_STATS: 0x14,
    MOUNT_STATS_MAX: 0x15,
    END: 0xff
  };

  /** ItemType.MOUNT 的编码 id */
  const ITEM_TYPE_MOUNT = 0x05;

  /** 支持的编码版本（字节值 0..3 对应 VERSION_1..4） */
  const SUPPORTED_VERSIONS = [0, 1, 2, 3];

  const MAX_POTENTIAL = 80000;
  const MAX_STAT_VALUE = 10000;

  /** 坐骑类型（MountType） */
  const MOUNT_TYPES = {
    0: { key: "HORSE", name: "Horse" },
    1: { key: "WYVERN", name: "Wyvern" },
    2: { key: "ADASAUR", name: "Adasaur" }
  };

  /**
   * 9 种坐骑属性（MountStat）与规划表 8 个属性的映射。
   * 规划表的 Altitude 一栏在非 Wyvern 坐骑上代表 Jump Height。
   */
  const MOUNT_STATS = [
    { encodingId: 0, key: "SPEED", name: "Speed", plannerAttr: "Speed" },
    { encodingId: 1, key: "ACCELERATION", name: "Acceleration", plannerAttr: "Acceleration" },
    { encodingId: 2, key: "JUMP_HEIGHT", name: "Jump Height", plannerAttr: "Altitude" },
    { encodingId: 3, key: "ALTITUDE", name: "Altitude", plannerAttr: "Altitude" },
    { encodingId: 4, key: "ENERGY", name: "Energy", plannerAttr: "Energy" },
    { encodingId: 5, key: "HANDLING", name: "Handling", plannerAttr: "Handling" },
    { encodingId: 6, key: "TOUGHNESS", name: "Toughness", plannerAttr: "Toughness" },
    { encodingId: 7, key: "BOOST", name: "Boost", plannerAttr: "Boost" },
    { encodingId: 8, key: "TRAINING", name: "Training", plannerAttr: "Training" }
  ];

  const STAT_BY_ENCODING_ID = Object.create(null);
  MOUNT_STATS.forEach((stat) => {
    STAT_BY_ENCODING_ID[stat.encodingId] = stat;
  });

  /**
   * 颜色表，来自 Wynntils Static-Storage/Data-Storage/mount_colors.json。
   * slots 列出该颜色允许出现的「坐骑:主/副」位置。
   */
  const MOUNT_COLORS = {
    1: { key: "cherry", name: "Cherry", slots: "horse:primary" },
    2: { key: "bay", name: "Bay", slots: "horse:primary" },
    3: { key: "chestnut", name: "Chestnut", slots: "horse:primary" },
    4: { key: "gold", name: "Gold", slots: "horse:primary" },
    5: { key: "tan", name: "Tan", slots: "horse:primary" },
    6: { key: "beige", name: "Beige", slots: "horse:primary" },
    7: { key: "black", name: "Black", slots: "horse:primary" },
    8: { key: "gray", name: "Gray", slots: "horse:primary" },
    9: { key: "silver", name: "Silver", slots: "horse:primary" },
    10: { key: "white", name: "White", slots: "horse:primary" },
    11: { key: "sable", name: "Sable", slots: "horse:secondary adasaur:primary" },
    12: { key: "rich", name: "Rich", slots: "horse:secondary" },
    13: { key: "reddish", name: "Reddish", slots: "horse:secondary" },
    14: { key: "dawn", name: "Dawn", slots: "horse:secondary" },
    15: { key: "dusk", name: "Dusk", slots: "horse:secondary adasaur:primary" },
    16: { key: "fawn", name: "Fawn", slots: "horse:secondary" },
    17: { key: "night", name: "Night", slots: "horse:secondary" },
    18: { key: "ash", name: "Ash", slots: "horse:secondary adasaur:primary" },
    19: { key: "argent", name: "Argent", slots: "horse:secondary" },
    20: { key: "pale", name: "Pale", slots: "horse:secondary" },
    21: { key: "azure", name: "Azure", slots: "wyvern:primary" },
    22: { key: "cerulean", name: "Cerulean", slots: "wyvern:primary" },
    23: { key: "bronze", name: "Bronze", slots: "wyvern:primary" },
    24: { key: "ebony", name: "Ebony", slots: "wyvern:primary" },
    25: { key: "fledge", name: "Fledge", slots: "wyvern:primary" },
    26: { key: "golden", name: "Golden", slots: "wyvern:primary" },
    27: { key: "hollow", name: "Hollow", slots: "wyvern:primary" },
    28: { key: "infernal", name: "Infernal", slots: "wyvern:primary" },
    29: { key: "jade", name: "Jade", slots: "wyvern:primary" },
    30: { key: "mystic", name: "Mystic", slots: "wyvern:primary" },
    31: { key: "cinder", name: "Cinder", slots: "wyvern:secondary" },
    32: { key: "horn", name: "Horn", slots: "wyvern:secondary" },
    33: { key: "kander", name: "Kander", slots: "wyvern:secondary" },
    34: { key: "onyx", name: "Onyx", slots: "wyvern:secondary" },
    35: { key: "quartz", name: "Quartz", slots: "wyvern:secondary" },
    36: { key: "sapphire", name: "Sapphire", slots: "wyvern:secondary" },
    37: { key: "rose", name: "Rose", slots: "wyvern:secondary adasaur:secondary" },
    38: { key: "shell", name: "Shell", slots: "wyvern:secondary" },
    39: { key: "ivory", name: "Ivory", slots: "wyvern:secondary" },
    40: { key: "tusk", name: "Tusk", slots: "wyvern:secondary" },
    41: { key: "crimson", name: "Crimson", slots: "adasaur:primary" },
    42: { key: "dust", name: "Dust", slots: "adasaur:primary" },
    43: { key: "amber", name: "Amber", slots: "adasaur:primary" },
    44: { key: "emerald", name: "Emerald", slots: "adasaur:primary" },
    45: { key: "cobalt", name: "Cobalt", slots: "adasaur:primary" },
    46: { key: "plum", name: "Plum", slots: "adasaur:primary" },
    47: { key: "albino", name: "Albino", slots: "adasaur:primary" },
    48: { key: "blood", name: "Blood", slots: "adasaur:secondary" },
    49: { key: "tawny", name: "Tawny", slots: "adasaur:secondary" },
    50: { key: "moss", name: "Moss", slots: "adasaur:secondary" },
    51: { key: "royal", name: "Royal", slots: "adasaur:secondary" },
    52: { key: "misty", name: "Misty", slots: "adasaur:secondary" },
    53: { key: "maroon", name: "Maroon", slots: "adasaur:secondary" },
    54: { key: "raven", name: "Raven", slots: "adasaur:secondary" },
    55: { key: "sage", name: "Sage", slots: "adasaur:secondary" },
    56: { key: "bleach", name: "Bleach", slots: "adasaur:secondary" }
  };

  /** 未识别颜色（id 0，规范保留为 unknown） */
  const UNKNOWN_COLOR = { id: 0, key: "unknown", name: "Unknown" };

  /**
   * 规划表属性顺序。
   * 必须与 app.js 顶部的 ATTR_NAMES 完全一致（两处独立维护，改动时需同步）。
   * 解码结果通过 toPlannerRows() 按这个顺序产出，再由 app.js 按行号写回表单。
   */
  const PLANNER_ATTRS = [
    "Speed",
    "Acceleration",
    "Altitude",
    "Energy",
    "Handling",
    "Toughness",
    "Boost",
    "Training"
  ];

  // ===== 错误类型 =====

  class MountCodecError extends Error {
    constructor(message, code, details) {
      super(message);
      this.name = "MountCodecError";
      this.code = code || "DECODE_ERROR";
      this.details = details || null;
    }
  }

  function fail(message, code, details) {
    throw new MountCodecError(message, code, details);
  }

  // ===== 文本层 =====

  function isPrivateUseCodePoint(cp) {
    return (cp >= AREA_A_START && cp <= AREA_A_END) || (cp >= AREA_B_START && cp <= AREA_B_END);
  }

  /** 取出输入中所有连续的私有区字符片段（保持原始顺序） */
  function extractEncodedRuns(text) {
    const runs = [];
    let current = "";
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (isPrivateUseCodePoint(cp)) {
        current += ch;
      } else if (current) {
        runs.push(current);
        current = "";
      }
    }
    if (current) runs.push(current);
    return runs;
  }

  /**
   * 取编码之后的 `"坐骑名"` 后缀。
   *
   * 规范要求名字紧跟编码之后（只有一个空格），因此这里：
   *   1. 先把锚点定位到「实际使用的编码」之后——多段拼接时锚点是最后一段，
   *      因为聊天栏换行时名字跟在最后一段后面；
   *   2. 锚点到引号之间只允许空白，否则那不是这只坐骑的名字
   *      （避免把聊天里别人的引号内容、或前面其它物品的名字当成坐骑名）。
   *
   * @param {string} text 原始输入
   * @param {string} anchorRun 实际使用的编码片段（多段时为最后一段）
   */
  function extractShareName(text, anchorRun) {
    if (!anchorRun) return null;

    const anchorIndex = text.lastIndexOf(anchorRun);
    if (anchorIndex < 0) return null;

    const trailing = text.slice(anchorIndex + anchorRun.length);
    const match = trailing.match(/^\s*"([^"]*)"/);
    if (!match) return null;

    const name = match[1].trim();
    return name || null;
  }

  /** 私有区字符 -> 字节数组 */
  function encodedRunToBytes(run) {
    const chars = Array.from(run);
    const bytes = [];

    for (let i = 0; i < chars.length; i++) {
      const cp = chars[i].codePointAt(0);

      if (cp >= AREA_B_START) {
        const low = cp & 0xff;

        // 奇数长度的补位字节：U+100000 + (b << 8) + 0xEE，只允许出现在结尾
        if (low === 0xee) {
          if (i !== chars.length - 1) {
            fail("编码字符串损坏：单字节补位字符只能出现在末尾", "BAD_PADDING");
          }
          const value = (cp - (AREA_B_START + 0xee)) >> 8;
          if (value < 0 || value > 0xff) {
            fail(`编码字符串损坏：非法的补位字节 0x${value.toString(16)}`, "BAD_PADDING");
          }
          bytes.push(value);
          continue;
        }

        if (cp === AREA_B_START) {
          bytes.push(0xff, 0xfe);
          continue;
        }
        if (cp === AREA_B_START + 1) {
          bytes.push(0xff, 0xff);
          continue;
        }

        fail(`编码字符串损坏：非法的私有区字符 U+${cp.toString(16).toUpperCase()}`, "BAD_CHAR");
      }

      if (cp >= AREA_A_START && cp <= AREA_A_END) {
        const value = cp - AREA_A_START;
        bytes.push((value >> 8) & 0xff, value & 0xff);
        continue;
      }

      fail("编码字符串损坏：包含非编码字符", "BAD_CHAR");
    }

    return bytes;
  }

  function decodeBase64(input) {
    const cleaned = input.replace(/\s+/g, "");
    if (!cleaned) {
      fail("请输入 Wynntils 坐骑编码", "EMPTY_INPUT");
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
      fail("不是有效的 Base64 编码", "BAD_BASE64");
    }

    let binary;
    try {
      if (typeof Buffer !== "undefined" && typeof Buffer.from === "function") {
        binary = Buffer.from(cleaned, "base64").toString("binary");
      } else if (typeof atob === "function") {
        binary = atob(cleaned);
      } else {
        fail("当前环境不支持 Base64 解码", "BAD_BASE64");
      }
    } catch (err) {
      fail("Base64 解码失败，请检查是否完整复制", "BAD_BASE64");
    }

    const bytes = [];
    for (let i = 0; i < binary.length; i++) {
      bytes.push(binary.charCodeAt(i) & 0xff);
    }
    return bytes;
  }

  function looksLikeBase64(text) {
    const cleaned = text.replace(/\s+/g, "");
    if (!cleaned || cleaned.length % 4 !== 0) return false;
    return /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned);
  }

  // ===== 字节读取 =====

  class ByteReader {
    constructor(bytes) {
      this.bytes = bytes;
      this.pos = 0;
    }

    get remaining() {
      return this.bytes.length - this.pos;
    }

    hasRemaining() {
      return this.pos < this.bytes.length;
    }

    readU8(label) {
      if (this.pos >= this.bytes.length) {
        fail(`编码数据不完整：读取 ${label} 时已到结尾`, "TRUNCATED");
      }
      return this.bytes[this.pos++];
    }

    /** zigzag varint，7 bit 一组，低位在前 */
    readVarint(label) {
      let value = 0;
      let multiplier = 1;
      let byteCount = 0;

      while (true) {
        const byte = this.readU8(label);
        value += (byte & 0x7f) * multiplier;
        multiplier *= 128;
        byteCount += 1;

        // JS 的 Number 超过 2^53 会丢精度；正常坐骑数据远达不到，属恶意输入加固
        if (!Number.isSafeInteger(value)) {
          fail(`${label} 的 varint 数值超出安全整数范围，数据可能已损坏`, "BAD_VARINT");
        }

        if ((byte & 0x80) === 0) break;
        if (byteCount >= 10) {
          fail(`${label} 的 varint 超过 10 字节，数据可能已损坏`, "BAD_VARINT");
        }
      }

      // zigzag 还原：偶数为正，奇数为负
      return value % 2 === 0 ? value / 2 : -(value + 1) / 2;
    }

    /** 读取 ASCII 字符串，直到 0x00 终止符 */
    readCString(label) {
      const start = this.pos;
      while (this.pos < this.bytes.length && this.bytes[this.pos] !== 0x00) {
        this.pos += 1;
      }
      if (this.pos >= this.bytes.length) {
        fail(`编码数据不完整：${label} 缺少 0x00 终止符`, "TRUNCATED");
      }
      const slice = this.bytes.slice(start, this.pos);
      this.pos += 1;

      // String.fromCharCode.apply 在参数过多时会抛 RangeError（非 MountCodecError），
      // 破坏对外错误契约，因此分块转换并限制长度。
      if (slice.length > 4096) {
        fail(`${label} 过长（${slice.length} 字节），数据可能已损坏`, "BAD_NAME");
      }
      let text = "";
      const CHUNK = 1024;
      for (let i = 0; i < slice.length; i += CHUNK) {
        text += String.fromCharCode.apply(null, slice.slice(i, i + CHUNK));
      }
      return text;
    }
  }

  // ===== 块解析 =====

  /** 常见 ItemType 的中文名，用于「这不是坐骑编码」的提示 */
  const ITEM_TYPE_NAMES = {
    0x00: "普通装备 (Gear)",
    0x01: "典籍 (Tome)",
    0x02: "护符 (Charm)",
    0x03: "制作装备 (Crafted Gear)",
    0x04: "制作消耗品 (Crafted Consumable)"
  };

  function describeNonMountType(itemType) {
    const name = ITEM_TYPE_NAMES[itemType];
    if (name) {
      return `这不是坐骑编码：解析到的是${name}（物品类型 ${itemType}），请粘贴坐骑的分享编码`;
    }
    return `这不是坐骑编码：物品类型为 ${itemType}，坐骑应为 ${ITEM_TYPE_MOUNT}`;
  }


  function readMountStats(reader) {
    const count = reader.readU8("Mount Stats 数量");
    if (count > 32) {
      fail(`Mount Stats 数量异常: ${count}`, "BAD_STATS");
    }

    const stats = [];
    for (let i = 0; i < count; i++) {
      const statId = reader.readU8("Mount Stats 属性 id");
      const stat = STAT_BY_ENCODING_ID[statId];
      if (!stat) {
        fail(`未知的坐骑属性 id: ${statId}`, "UNKNOWN_STAT");
      }
      const current = reader.readVarint(`${stat.name} 当前值`);
      const cap = reader.readVarint(`${stat.name} 上限`);
      stats.push({ stat, current, cap });
    }
    return stats;
  }

  function readMountStatsMax(reader) {
    const estimated = reader.readU8("Mount Stats Max estimated");
    const count = reader.readU8("Mount Stats Max 数量");
    if (count > 32) {
      fail(`Mount Stats Max 数量异常: ${count}`, "BAD_STATS");
    }

    const stats = [];
    for (let i = 0; i < count; i++) {
      const statId = reader.readU8("Mount Stats Max 属性 id");
      const stat = STAT_BY_ENCODING_ID[statId];
      if (!stat) {
        fail(`未知的坐骑属性 id: ${statId}`, "UNKNOWN_STAT");
      }
      const max = reader.readVarint(`${stat.name} 最大值`);
      stats.push({ stat, max });
    }
    return { estimated: estimated !== 0, stats };
  }

  /**
   * 解析字节流为块集合。
   * 返回 { version, itemType, blocks, ignoredBlocks }
   */
  function parseBlocks(bytes) {
    const reader = new ByteReader(bytes);

    if (bytes.length === 0) {
      fail("解码结果为空，请确认复制了完整的编码", "EMPTY_INPUT");
    }

    const startId = reader.readU8("Start 块");
    if (startId !== BLOCK.START) {
      fail(
        `不是 Wynntils 编码数据：起始块应为 0x00，实际为 0x${startId.toString(16).toUpperCase()}`,
        "BAD_START"
      );
    }

    const versionByte = reader.readU8("编码版本");
    if (SUPPORTED_VERSIONS.indexOf(versionByte) < 0) {
      fail(`不支持的编码版本: ${versionByte}（本工具支持版本 1-4）`, "BAD_VERSION");
    }
    const version = versionByte + 1;

    let itemType = null;
    const blocks = {
      mountType: null,
      potential: null,
      color: null,
      energy: null,
      stats: null,
      statsMax: null
    };
    const ignoredBlocks = [];
    const seen = new Set();

    while (true) {
      if (!reader.hasRemaining()) {
        fail("编码数据不完整：缺少结束块 0xFF", "MISSING_END");
      }

      const id = reader.readU8("块 id");
      if (id === BLOCK.END) break;

      // 规范允许多个 Name 块（对 mount 一律丢弃），其余块重复则判无效
      if (id !== BLOCK.NAME) {
        if (seen.has(id)) {
          fail(`编码数据中出现重复的块 0x${id.toString(16).toUpperCase()}`, "DUPLICATE_BLOCK");
        }
        seen.add(id);
      }

      switch (id) {
        case BLOCK.TYPE: {
          itemType = reader.readU8("物品类型");
          // 提前判定：非坐骑编码后面会撞上不认识的块，那时报「未知块」会误导用户
          if (itemType !== ITEM_TYPE_MOUNT) {
            fail(describeNonMountType(itemType), "NOT_MOUNT");
          }
          break;
        }

        case BLOCK.NAME:
          // 规范要求解码器忽略坐骑的 Name 块（名字由聊天纯文本提供）
          ignoredBlocks.push(reader.readCString("Name 块"));
          break;

        case BLOCK.MOUNT_TYPE:
          blocks.mountType = reader.readU8("坐骑类型");
          break;

        case BLOCK.MOUNT_POTENTIAL:
          blocks.potential = reader.readVarint("坐骑潜力");
          break;

        case BLOCK.MOUNT_COLOR: {
          const primary = reader.readU8("主色 id");
          const secondary = reader.readU8("副色 id");
          blocks.color = { primary, secondary };
          break;
        }

        case BLOCK.MOUNT_ENERGY: {
          const current = reader.readVarint("当前能量");
          const max = reader.readVarint("最大能量");
          blocks.energy = { current, max };
          break;
        }

        case BLOCK.MOUNT_STATS:
          blocks.stats = readMountStats(reader);
          break;

        case BLOCK.MOUNT_STATS_MAX:
          blocks.statsMax = readMountStatsMax(reader);
          break;

        default:
          fail(
            `未知的块 id: 0x${id.toString(16).toUpperCase()}，数据可能来自更新版本的 Wynntils`,
            "UNKNOWN_BLOCK"
          );
      }
    }

    if (reader.hasRemaining()) {
      fail("编码数据在结束块 0xFF 之后仍有内容，可能复制了多余字符", "TRAILING_BYTES");
    }

    return { version, itemType, blocks, ignoredBlocks };
  }

  // ===== 校验 =====

  function applicableStatIds(mountTypeId) {
    // Wyvern 使用 Altitude，其余坐骑使用 Jump Height
    const excluded = mountTypeId === 1 ? 2 : 3;
    return MOUNT_STATS.filter((stat) => stat.encodingId !== excluded).map((stat) => stat.encodingId);
  }

  function describeColor(id, mountTypeKey, slot) {
    if (id === 0) {
      return { id: 0, key: "unknown", name: "Unknown", valid: true, known: false };
    }
    const color = MOUNT_COLORS[id];
    if (!color) {
      return { id, key: null, name: `#${id}`, valid: false, known: false };
    }
    const needle = `${mountTypeKey.toLowerCase()}:${slot}`;
    const valid = color.slots.split(" ").indexOf(needle) >= 0;
    return { id, key: color.key, name: color.name, valid, known: true };
  }

  /**
   * 按规范的 Mount Checks 校验，硬性问题抛错，软性问题收集为 warning。
   */
  function validateMount(parsed, warnings) {
    const { blocks } = parsed;
    const problems = [];

    // 非坐骑类型在 parseBlocks 读到 Type 块时就已抛错，这里只剩「缺 Type 块」的情况
    if (parsed.itemType === null) {
      problems.push("缺少物品类型块");
    }

    if (blocks.mountType === null) {
      problems.push("缺少坐骑类型块");
    } else if (!MOUNT_TYPES[blocks.mountType]) {
      problems.push(`未知的坐骑类型: ${blocks.mountType}`);
    }

    if (blocks.potential === null) {
      problems.push("缺少坐骑潜力块");
    } else if (blocks.potential < 0 || blocks.potential > MAX_POTENTIAL) {
      problems.push(`坐骑潜力超出范围 0-${MAX_POTENTIAL}: ${blocks.potential}`);
    }

    if (!blocks.energy) {
      problems.push("缺少坐骑能量块");
    } else if (blocks.energy.current < 0 || blocks.energy.max < 0) {
      problems.push("坐骑能量不能为负数");
    } else if (
      blocks.energy.current > MAX_STAT_VALUE ||
      blocks.energy.max > MAX_STAT_VALUE
    ) {
      // 与属性共用同一上限，避免异常巨大的 varint 被当成合法能量显示
      problems.push(`坐骑能量超出范围 0-${MAX_STAT_VALUE}`);
    }

    if (!blocks.stats) {
      problems.push("缺少坐骑属性块 (Mount Stats)");
    }
    if (!blocks.statsMax) {
      problems.push("缺少坐骑属性上限块 (Mount Stats Max)");
    }

    if (problems.length) {
      fail(problems.join("；"), "BAD_MOUNT", problems);
    }

    const mountType = MOUNT_TYPES[blocks.mountType];
    const allowed = applicableStatIds(blocks.mountType);

    const statMap = new Map();
    blocks.stats.forEach((entry) => {
      if (statMap.has(entry.stat.encodingId)) {
        fail(`坐骑属性重复: ${entry.stat.name}`, "DUPLICATE_STAT");
      }
      statMap.set(entry.stat.encodingId, entry);
    });

    const maxMap = new Map();
    blocks.statsMax.stats.forEach((entry) => {
      if (maxMap.has(entry.stat.encodingId)) {
        fail(`坐骑属性上限重复: ${entry.stat.name}`, "DUPLICATE_STAT");
      }
      maxMap.set(entry.stat.encodingId, entry.max);
    });

    if (statMap.size !== allowed.length) {
      fail(
        `坐骑属性数量不正确：应有 ${allowed.length} 项，实际 ${statMap.size} 项`,
        "STAT_COUNT"
      );
    }
    if (maxMap.size !== allowed.length) {
      fail(
        `坐骑属性上限数量不正确：应有 ${allowed.length} 项，实际 ${maxMap.size} 项`,
        "STAT_COUNT"
      );
    }

    if (blocks.mountType !== 1 && statMap.has(3)) {
      fail("非 Wyvern 坐骑不应包含 Altitude 属性", "BAD_MOUNT");
    }
    if (blocks.mountType === 1 && statMap.has(2)) {
      fail("Wyvern 不应包含 Jump Height 属性", "BAD_MOUNT");
    }

    const rows = [];
    let maxSum = 0;

    MOUNT_STATS.forEach((stat) => {
      const entry = statMap.get(stat.encodingId);
      if (!entry) return;

      const max = maxMap.get(stat.encodingId);
      if (max === undefined) {
        fail(`缺少 ${stat.name} 的属性上限`, "STAT_COUNT");
      }

      if (entry.current < 0 || entry.current > MAX_STAT_VALUE) {
        fail(`${stat.name} 当前值超出范围 0-${MAX_STAT_VALUE}: ${entry.current}`, "BAD_STAT");
      }
      if (entry.cap < 0 || entry.cap > MAX_STAT_VALUE) {
        fail(`${stat.name} 上限超出范围 0-${MAX_STAT_VALUE}: ${entry.cap}`, "BAD_STAT");
      }
      if (max < 0 || max > MAX_STAT_VALUE) {
        fail(`${stat.name} 最大值超出范围 0-${MAX_STAT_VALUE}: ${max}`, "BAD_STAT");
      }
      if (entry.current > entry.cap) {
        fail(`${stat.name} 当前值 ${entry.current} 大于上限 ${entry.cap}`, "BAD_STAT");
      }
      if (entry.cap > max) {
        fail(`${stat.name} 上限 ${entry.cap} 大于最大值 ${max}`, "BAD_STAT");
      }

      maxSum += max;
      rows.push({
        encodingId: stat.encodingId,
        key: stat.key,
        name: stat.name,
        plannerAttr: stat.plannerAttr,
        level: entry.current,
        limit: entry.cap,
        max
      });
    });

    // 潜力与属性上限之和的对应关系（软性校验）
    const potential = blocks.potential;
    const leeway = blocks.statsMax.estimated ? 50 : 0;
    if (potential < 1000) {
      if (maxSum - potential > leeway) {
        warnings.push(
          `潜力 ${potential} 与属性上限之和 ${maxSum} 不一致（可能数据被修改或估算有误）`
        );
      }
    } else if (maxSum < potential - leeway || maxSum > potential + 99 + leeway) {
      warnings.push(`潜力 ${potential} 与属性上限之和 ${maxSum} 的差值超出允许范围`);
    }

    // 颜色校验：按官方 Mount Checks 处理。
    // - id 0 是规范定义的「unknown」占位值，任何坐骑都允许，且不告警
    // - 已知颜色出现在该坐骑类型不允许的槽位 → 按规范拒绝整只坐骑
    //   （这类数据不可能由正常游戏生成）
    // - 未知颜色 id（不在颜色表里）→ 规范按 unknown 处理，仅提示
    //   （Wynntils 会运行时下载颜色表，新颜色不应阻塞导入）
    // 颜色块在规范中是可选的（🟡），缺失时按 unknown 处理。
    const colorBlock = blocks.color || { primary: 0, secondary: 0 };
    const primaryColor = describeColor(colorBlock.primary, mountType.key, "primary");
    const secondaryColor = describeColor(colorBlock.secondary, mountType.key, "secondary");

    const colorProblems = [];
    if (primaryColor.known && !primaryColor.valid) {
      colorProblems.push(`${mountType.name} 不支持「${primaryColor.name}」作为主色`);
    }
    if (secondaryColor.known && !secondaryColor.valid) {
      colorProblems.push(`${mountType.name} 不支持「${secondaryColor.name}」作为副色`);
    }
    if (colorProblems.length) {
      fail(`颜色槽位不合法：${colorProblems.join("；")}`, "BAD_COLOR", colorProblems);
    }

    if (primaryColor.id !== 0 && !primaryColor.known) {
      warnings.push(`未知的主色 id: ${primaryColor.id}（按「未知」处理）`);
    }
    if (secondaryColor.id !== 0 && !secondaryColor.known) {
      warnings.push(`未知的副色 id: ${secondaryColor.id}（按「未知」处理）`);
    }

    return { mountType, rows, maxSum, primaryColor, secondaryColor };
  }

  // ===== 对外接口 =====

  /**
   * 解码 Wynntils 坐骑分享字符串。
   *
   * @param {string} input 聊天栏编码（可带 ` "名字"` 后缀）或 Base64 编码
   * @returns {{
   *   version: number,
   *   source: "chat" | "base64",
   *   name: string | null,
   *   mount: {
   *     typeKey: string, typeName: string,
   *     potential: number,
   *     energy: { current: number, max: number },
   *     estimatedMaxStats: boolean,
   *     primaryColor: object, secondaryColor: object,
   *     stats: Array<object>
   *   },
   *   rows: Array<{ attr: string, level: number, limit: number, max: number }>,
   *   warnings: string[]
   * }}
   */
  function decodeMountShareString(input) {
    if (typeof input !== "string" || !input.trim()) {
      fail("请输入 Wynntils 坐骑编码", "EMPTY_INPUT");
    }

    const text = input.trim();
    const warnings = [];

    let bytes;
    let source;
    let name = null;

    const runs = extractEncodedRuns(text);

    if (runs.length) {
      source = "chat";

      // 聊天栏换行会把一段编码拆成多段，先尝试拼接后再逐段尝试。
      const candidates = [];
      if (runs.length > 1) {
        const joined = runs.join("");
        candidates.push({ run: joined, combined: true });
      }
      runs.forEach((run) => candidates.push({ run, combined: false }));

      // 优先保留「信息量高」的错误：多段尝试时，拼接失败的错误往往是
      // 「起始块不对」这类噪声，而 NOT_MOUNT / BAD_COLOR 才真正说明问题。
      const INFORMATIVE = {
        NOT_MOUNT: true,
        BAD_MOUNT: true,
        BAD_COLOR: true,
        BAD_STAT: true,
        STAT_COUNT: true
      };
      let lastError = null;
      let informativeError = null;
      let chosen = null;

      for (const candidate of candidates) {
        try {
          const decodedBytes = encodedRunToBytes(candidate.run);
          // 先确认块结构可解析，再决定是否采用这段数据。
          parseBlocks(decodedBytes);
          chosen = candidate;
          bytes = decodedBytes;
          break;
        } catch (err) {
          lastError = err;
          if (err && INFORMATIVE[err.code] && !informativeError) {
            informativeError = err;
          }
        }
      }

      if (!chosen) {
        throw informativeError || lastError || fail("无法解析编码数据", "BAD_INPUT");
      }

      // 编码字符串之后可能跟着 ` "坐骑名"`。
      // 多段拼接时名字跟在最后一段之后，因此锚点取最后一段。
      const anchorRun = chosen.combined ? runs[runs.length - 1] : chosen.run;
      name = extractShareName(text, anchorRun);
    } else if (looksLikeBase64(text)) {
      source = "base64";
      bytes = decodeBase64(text);
    } else {
      fail(
        "无法识别这段内容：请粘贴 Wynntils 分享的坐骑编码（聊天栏复制，或 Base64 形式）",
        "BAD_INPUT"
      );
    }

    const parsed = parseBlocks(bytes);
    const validated = validateMount(parsed, warnings);

    const mount = {
      typeKey: validated.mountType.key,
      typeName: validated.mountType.name,
      potential: parsed.blocks.potential,
      energy: {
        current: parsed.blocks.energy.current,
        max: parsed.blocks.energy.max
      },
      estimatedMaxStats: parsed.blocks.statsMax.estimated,
      primaryColor: validated.primaryColor,
      secondaryColor: validated.secondaryColor,
      stats: validated.rows
    };

    const rows = toPlannerRows(mount);

    return {
      version: parsed.version,
      source,
      name,
      mount,
      rows,
      warnings
    };
  }

  /**
   * 把解码出的坐骑属性转换成规划表需要的 8 行。
   * 非 Wyvern 坐骑的 Jump Height 会填入规划表的 Altitude 一栏。
   */
  function toPlannerRows(mount) {
    const byAttr = new Map();
    (mount.stats || []).forEach((stat) => {
      byAttr.set(stat.plannerAttr, stat);
    });

    return PLANNER_ATTRS.map((attr) => {
      const stat = byAttr.get(attr);
      if (!stat) {
        return { attr, level: 0, limit: 0, max: 0, missing: true };
      }
      return {
        attr,
        level: stat.level,
        limit: stat.limit,
        max: stat.max,
        missing: false,
        key: stat.key,
        sourceName: stat.name
      };
    });
  }

  /**
   * 字节数组 -> 聊天栏编码字符串（EncodedByteBuffer.toUtf16String 的等价实现）。
   * 每两个字节合成一个私有区字符；字节数为奇数时末尾补一个单字节字符。
   */
  function bytesToChatString(bytes) {
    const chars = [];
    let i = 0;
    for (; i + 1 < bytes.length; i += 2) {
      const hi = bytes[i] & 0xff;
      const lo = bytes[i + 1] & 0xff;
      if (hi === 0xff && lo >= 0xfe) {
        chars.push(AREA_B_START + (lo - 0xfe));
      } else {
        chars.push(AREA_A_START + ((hi << 8) | lo));
      }
    }
    if (bytes.length % 2 === 1) {
      chars.push(AREA_B_START + ((bytes[bytes.length - 1] & 0xff) << 8) + 0xee);
    }
    return chars.map((cp) => String.fromCodePoint(cp)).join("");
  }

  /** 颜色 id -> { id, key, name }（不校验槽位） */
  function getColor(id) {
    if (!id) return { ...UNKNOWN_COLOR };
    const color = MOUNT_COLORS[id];
    if (!color) return { id, key: null, name: `#${id}` };
    return { id, key: color.key, name: color.name };
  }

  return {
    // 解码
    decodeMountShareString,
    toPlannerRows,
    getColor,
    // 文本层原语（便于测试与后续导出功能）
    bytesToChatString,
    chatStringToBytes: encodedRunToBytes,
    // 常量 / 错误类型（便于 UI 与测试使用）
    MountCodecError,
    MOUNT_TYPES,
    MOUNT_STATS,
    MOUNT_COLORS,
    PLANNER_ATTRS,
    BLOCK
  };
});
