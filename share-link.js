/**
 * 分享链接编解码
 *
 * 把 8 行属性表（每行 Level / Limit / Max）编码成 URL hash 里的 hex 载荷。
 *
 * 当前格式：前缀 "v2-" + 96 位 hex（共 99 字符）
 *   每个值 4 位 hex，上限 0xFFFF = 65535
 *   8 行 × 3 字段 × 4 位 = 96 hex
 *
 * 旧格式：每个值 2 位 hex，上限 255，共 48 hex 字符
 *   为了不让已经发出去的链接失效，解码时仍然支持。
 *
 * 前缀的存在消除了两类误读：
 *   - 被截断的新链接不可能退化成「48 个 hex 字符」，因此不会被当作旧格式；
 *   - 旧链接不含前缀，也不会被误认为新格式。
 * 另外旧格式编码端用 `(level || 1)` 写入，不可能产出 level=0，
 * 因此对旧格式额外校验 level >= 1。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ShareLink = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ROW_COUNT = 8;
  const FIELDS = ["level", "limit", "max"];

  /** 当前格式的版本前缀，用于和旧格式无歧义地区分 */
  const PREFIX = "v2-";

  /** 当前格式 */
  const FORMAT = Object.freeze({
    prefix: PREFIX,
    hexPerValue: 4,
    maxValue: 0xffff,
    bodyLength: ROW_COUNT * 3 * 4
  });

  /** 旧格式（仅解码兼容，不再产出） */
  const LEGACY_FORMAT = Object.freeze({
    hexPerValue: 2,
    maxValue: 0xff,
    totalLength: ROW_COUNT * 3 * 2
  });

  class ShareLinkError extends Error {
    constructor(message, code) {
      super(message);
      this.name = "ShareLinkError";
      this.code = code || "SHARE_LINK_ERROR";
    }
  }

  /**
   * 把输入框里的原始文本解析成一个可编码的整数。
   *
   * 必须基于原始文本而不是 parseInt 的结果：
   * `<input type="number">` 合法接受 "1e5"（valueAsNumber = 100000），
   * 而 parseInt("1e5") === 1，直接用它会把 100000 静默变成 1。
   *
   * @param {string|number} raw 输入框原始值
   * @param {string} label 用于错误提示的字段名，例如 "Speed 的 Max"
   * @returns {number} 0..65535 的整数
   */
  function parseCellValue(raw, label) {
    const text = String(raw == null ? "" : raw).trim();
    const name = label || "数值";

    if (text === "") {
      throw new ShareLinkError(`${name} 为空，请先填写再生成分享链接`, "EMPTY_VALUE");
    }

    const n = Number(text);
    if (!Number.isFinite(n)) {
      throw new ShareLinkError(`${name} 不是有效数字：${text}`, "NOT_A_NUMBER");
    }
    if (!Number.isInteger(n)) {
      throw new ShareLinkError(`${name} 必须是整数：${text}`, "NOT_AN_INTEGER");
    }
    if (n < 0 || n > FORMAT.maxValue) {
      throw new ShareLinkError(
        `${name} 的数值 ${text} 超出分享链接可编码范围 0-${FORMAT.maxValue}`,
        "OUT_OF_RANGE"
      );
    }
    return n;
  }

  /**
   * 把 8 行数值编码成带版本前缀的载荷。
   * @param {Array<{level:number, limit:number, max:number}>} rows
   * @returns {string} "v2-" + 96 位 hex
   */
  function encode(rows) {
    if (!Array.isArray(rows) || rows.length !== ROW_COUNT) {
      throw new ShareLinkError(`需要 ${ROW_COUNT} 行数据，实际 ${Array.isArray(rows) ? rows.length : "非数组"}`, "BAD_ROWS");
    }

    const parts = [];
    for (const row of rows) {
      for (const field of FIELDS) {
        const value = row ? row[field] : undefined;
        if (!Number.isInteger(value) || value < 0 || value > FORMAT.maxValue) {
          throw new ShareLinkError(`无法编码的值：${value}`, "BAD_VALUE");
        }
        parts.push(value.toString(16).padStart(FORMAT.hexPerValue, "0"));
      }
    }
    return FORMAT.prefix + parts.join("");
  }

  /**
   * 解析载荷，自动兼容旧版 48 字符格式。
   *
   * 容错：允许尾部残留非 hex 字符（从聊天软件/文档复制链接时常见，
   * 旧版解码器也只是忽略尾部）。前缀或载荷中间夹杂非法字符一律判无效。
   *
   * @param {string} encoded
   * @returns {Array<{level:number, limit:number, max:number}>|null} 无效时返回 null
   */
  function decode(encoded) {
    if (typeof encoded !== "string") return null;

    // 去掉首尾空白，以及尾部可能被附加的标点/不可见字符
    const payload = encoded.trim().replace(/[^0-9a-fA-F]+$/, "");

    // 新格式：前缀 + 定长 hex
    if (payload.slice(0, FORMAT.prefix.length).toLowerCase() === FORMAT.prefix) {
      const body = payload.slice(FORMAT.prefix.length);
      if (body.length !== FORMAT.bodyLength) return null;
      if (!/^[0-9a-fA-F]+$/.test(body)) return null;
      return parseRows(body, FORMAT);
    }

    // 旧格式：以 48 个 hex 开头即可。
    // 已知取舍：若有人把 v2 载荷的前缀 "v2-" 手动剥掉，剩下的 96 hex 会被按旧格式
    // 读取前 48 位。实测真实数据范围（level<=115）下不会命中（首位恒为 0，被下面的
    // level>=1 校验拦下），故不为此收紧——收紧会反过来让「旧链接 + 尾部粘连数字/字母」
    // 失效。
    // 旧解码器本来就只读前 48 个字符、忽略其后内容，因此这里同样允许
    // 「48 hex + 尾部杂物（包括纯数字/hex 杂物）」，保持对旧链接的完全兼容。
    // 新格式带 "v2-" 前缀，不可能与「48 个 hex 开头」混淆，所以放宽不引入歧义。
    if (payload.length < LEGACY_FORMAT.totalLength) return null;

    const body = payload.slice(0, LEGACY_FORMAT.totalLength);
    if (!/^[0-9a-fA-F]+$/.test(body)) return null;

    const rows = parseRows(body, LEGACY_FORMAT);
    // 旧格式编码端用 `(level || 1)` 写入，不可能产出 level=0
    if (rows.some((r) => r.level < 1)) return null;
    return rows;
  }

  /** 按指定格式切分定长 hex 载荷 */
  function parseRows(body, format) {
    const step = format.hexPerValue * 3;
    const rows = [];
    for (let i = 0; i < body.length; i += step) {
      const row = {};
      for (let k = 0; k < 3; k++) {
        const start = i + k * format.hexPerValue;
        row[FIELDS[k]] = Number.parseInt(body.slice(start, start + format.hexPerValue), 16);
      }
      rows.push(row);
    }
    return rows;
  }

  return {
    encode,
    decode,
    parseCellValue,
    ShareLinkError,
    ROW_COUNT,
    FIELDS,
    PREFIX,
    FORMAT,
    LEGACY_FORMAT
  };
});
