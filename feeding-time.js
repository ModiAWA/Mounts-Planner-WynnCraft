/**
 * 喂养时间与喂养顺序计算
 *
 * 规则（Wynncraft 2.2「Mounts」系统）：
 *   - 每次喂养的耗时由「当前平均 Limit」决定：
 *     平均 Limit = ceil(8 项 Limit 之和 / 8)，再查时间表；
 *   - 喂养会把材料点数加到 Limit 上，但单项 Limit 不能超过该项 Max，
 *     因此超出 Max 的点数不会继续抬高平均 Limit；
 *   - Kibble（时间试炼奖励）的喂养耗时为普通材料的 4/3；
 *     其极限值增益由上层数据表给出（Hearty Kibble / II / III = 全属性 +2/+4/+6）。
 *
 * 本模块只负责纯计算：给定当前 Limit、Max 以及待喂材料清单，
 * 求出「总耗时最短」的喂养顺序。它不依赖 DOM，可单独测试。
 *
 * 时间复杂度：对材料按「属性增益 + 倍率 + 名称」分组后做计数 DP。
 * 平均 Limit 达到 20（时间表封顶 6 小时）后，剩余每次喂养耗时固定，
 * 顺序不再影响总时间，可直接求和；因此 DP 只在封顶前的前缀上展开。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.FeedingTime = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /** 平均 Limit 达到该值后，单次喂养时间固定为 360 分钟 */
  const TIME_CAP_AVG_LIMIT = 20;
  const TIME_CAP_MINUTES = 360;
  /** 平均 Limit 的向上取整边界：sum >= 153 时 ceil(sum/8) >= 20 */
  const TIME_CAP_SUM = (TIME_CAP_AVG_LIMIT - 1) * 8 + 1;

  /** 默认 DP 状态数上限，超过后退化为启发式顺序并标记未证明最优 */
  const DEFAULT_STATE_LIMIT = 300000;

  /**
   * 普通材料的时间表：平均 Limit -> 分钟。
   * 与 wiki 的 Feeding Time 表一致：
   *   <=11:1, 12:5, 13:15, 14:30, 15:60, 16:120, 17:180, 18:240, 19:300, 20+:360
   * @param {number} avgLimit 当前平均 Limit（已向上取整）
   * @returns {number} 分钟
   */
  function baseMinutesForAverageLimit(avgLimit) {
    if (avgLimit >= 20) return 360;
    if (avgLimit >= 19) return 300;
    if (avgLimit >= 18) return 240;
    if (avgLimit >= 17) return 180;
    if (avgLimit >= 16) return 120;
    if (avgLimit >= 15) return 60;
    if (avgLimit >= 14) return 30;
    if (avgLimit >= 13) return 15;
    if (avgLimit >= 12) return 5;
    return 1;
  }

  /**
   * 一次喂养的秒数。
   * 普通材料 = 分钟 * 60；Kibble = 分钟 * 60 * 4/3。
   * 用整数分子/分母计算，避免 4/3 的浮点误差。
   * @param {number} baseMinutes 查表得到的分钟
   * @param {{timeNum?:number,timeDen?:number}} item
   * @returns {number} 整数秒
   */
  function feedSeconds(baseMinutes, item) {
    const num = item && item.timeNum ? item.timeNum : 1;
    const den = item && item.timeDen ? item.timeDen : 1;
    return Math.round((baseMinutes * 60 * num) / den);
  }

  /** 剩余材料在“已到 20 平均 Limit”时的固定秒数 */
  function cappedSeconds(item) {
    return feedSeconds(TIME_CAP_MINUTES, item);
  }

  /**
   * 把秒数格式化为中文时长。
   * 不足 1 分钟显示秒；有零头秒时保留秒。
   * @param {number} totalSeconds
   * @returns {string}
   */
  function formatSeconds(totalSeconds) {
    const total = Math.max(0, Math.round(totalSeconds));
    if (total < 60) return `${total} 秒`;
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      let text = `${h} 小时`;
      if (m > 0) text += ` ${m} 分钟`;
      if (s > 0) text += ` ${s} 秒`;
      return text;
    }
    if (s === 0) return `${m} 分钟`;
    return `${m} 分 ${s} 秒`;
  }

  /**
   * 对材料分组：相同增益、相同倍率、相同名称的材料可以互换，
   * 用「每种剩余数量」作为 DP 状态，避免把同种材料的每个副本当成不同物品。
   * @param {Array<{name?:string,gain:number[],timeNum?:number,timeDen?:number}>} items
   */
  function groupItems(items) {
    const groups = [];
    const indexByKey = new Map();
    for (const item of items) {
      const key = [
        (item.name || "").trim(),
        item.gain.join(","),
        item.timeNum || 1,
        item.timeDen || 1
      ].join("|");
      let group = indexByKey.get(key);
      if (!group) {
        group = {
          name: item.name || "材料",
          gain: item.gain.slice(),
          timeNum: item.timeNum || 1,
          timeDen: item.timeDen || 1,
          count: 0
        };
        groups.push(group);
        indexByKey.set(key, group);
      }
      group.count += 1;
    }
    return groups;
  }

  /**
   * 按当前 Limit 计算一次喂养后的 Limit（逐项截断到 Max）。
   * @param {number[]} limits
   * @param {number[]} maxes
   * @param {number[]} gain
   * @returns {number[]}
   */
  function applyGain(limits, maxes, gain) {
    const next = limits.slice();
    for (let i = 0; i < next.length; i++) {
      if (gain[i] > 0) {
        next[i] = Math.min(maxes[i], next[i] + gain[i]);
      }
    }
    return next;
  }

  /**
   * 启发式顺序（DP 状态爆炸时的兜底）。
   * 规则：优先喂“有效增益 / 时间倍率”更小的材料，让平均 Limit 尽量慢地上升；
   * 倍率相同时有效增益小的先喂。平均 Limit 封顶后，剩余顺序不影响时间，直接按原顺序补完。
   * @returns {{order:Array<{group:number,name:string,avgLimit:number,seconds:number}>, seconds:number}}
   */
  function greedyOrder(limits, maxes, groups) {
    const remaining = groups.map((g) => g.count);
    const left = remaining.reduce((a, b) => a + b, 0);
    let cur = limits.slice();
    let seconds = 0;
    const order = [];
    const isMaxed = (state) => state.every((v, i) => v >= maxes[i]);
    outer: for (let step = 0; step < left; step++) {
      if (isMaxed(cur)) break;
      const sum = cur.reduce((a, b) => a + b, 0);
      if (sum >= TIME_CAP_SUM) {
        // 剩余每次耗时固定：按分组顺序补完即可
        for (let i = 0; i < groups.length; i++) {
          while (remaining[i] > 0) {
            if (isMaxed(cur)) break outer;
            remaining[i] -= 1;
            const stepSum = cur.reduce((a, b) => a + b, 0);
            const cost = cappedSeconds(groups[i]);
            seconds += cost;
            order.push({ group: i, name: groups[i].name, avgLimit: Math.ceil(stepSum / 8), seconds: cost });
            cur = applyGain(cur, maxes, groups[i].gain);
          }
        }
        break;
      }
      const avg = Math.ceil(sum / 8);
      const base = baseMinutesForAverageLimit(avg);

      let best = -1;
      let bestScore = Infinity;
      let bestGain = Infinity;
      for (let i = 0; i < groups.length; i++) {
        if (remaining[i] <= 0) continue;
        const next = applyGain(cur, maxes, groups[i].gain);
        const effectiveGain = next.reduce((acc, v, j) => acc + (v - cur[j]), 0);
        if (effectiveGain <= 0) continue;
        const mult = (groups[i].timeNum || 1) / (groups[i].timeDen || 1);
        const score = effectiveGain / mult;
        if (score < bestScore || (score === bestScore && effectiveGain < bestGain)) {
          best = i;
          bestScore = score;
          bestGain = effectiveGain;
        }
      }
      if (best < 0) {
        // 所有剩余材料都不再增加 Limit：不应发生；直接按顺序补完
        for (let i = 0; i < groups.length; i++) {
          while (remaining[i] > 0) {
            if (isMaxed(cur)) break outer;
            remaining[i] -= 1;
            const cost = feedSeconds(base, groups[i]);
            seconds += cost;
            order.push({ group: i, name: groups[i].name, avgLimit: avg, seconds: cost });
          }
        }
        break;
      }

      const cost = feedSeconds(base, groups[best]);
      seconds += cost;
      order.push({ group: best, name: groups[best].name, avgLimit: avg, seconds: cost });
      remaining[best] -= 1;
      cur = applyGain(cur, maxes, groups[best].gain);
    }
    return { order, seconds, proven: false };
  }

  /**
   * 求总耗时最短的喂养顺序（精确 DP）。
   *
   * 状态：每种材料已喂数量。已喂材料集合确定后，当前 Limit 也唯一确定
   * （逐项 min(Max, Limit+增益) 满足交换律），因此状态不需要再存 Limit。
   * 平均 Limit >= 20 后单次耗时固定，剩余部分可直接求和，DP 提前返回。
   *
   * @param {object} options
   * @param {number[]} options.limits 当前各项 Limit（长度 8）
   * @param {number[]} options.maxes 各项 Max
   * @param {Array<{name?:string,gain:number[],timeNum?:number,timeDen?:number}>} options.items 待喂材料（每个副本一项）
   * @param {number} [options.stateLimit] DP 状态上限，超过后退化为启发式
   * @param {boolean} [options.buildOrder=true] 是否构建逐条喂养顺序；为 false 时只返回时间
   * @returns {{seconds:number|null, order:Array<{group:number,name:string,avgLimit:number,seconds:number}>, proven:boolean, states:number, feasible:boolean}}
   */
  function solve(options) {
    const limits = options.limits.slice();
    const maxes = options.maxes.slice();
    const stateLimit = options.stateLimit || DEFAULT_STATE_LIMIT;
    const buildOrder = options.buildOrder !== false;

    // 过滤掉空增益材料：它们不会推进 Limit，喂了只会增加耗时
    const usable = (options.items || []).filter((item) => {
      if (!item || !Array.isArray(item.gain)) return false;
      return item.gain.some((v) => v > 0);
    });

    const groups = groupItems(usable);
    const allMaxed = (cur) => cur.every((v, i) => v >= maxes[i]);

    // 先确认“把所有材料喂完”确实能让 8 项 Limit 达到 Max。
    // 上层求解器通常保证这一点；但作为纯函数仍要拒绝不可行输入，
    // 否则 DP 会在“材料喂完仍未满”的状态上返回 Infinity。
    let finalLimits = limits.slice();
    for (const item of usable) {
      finalLimits = applyGain(finalLimits, maxes, item.gain);
    }
    const feasible = allMaxed(finalLimits);

    if (groups.length === 0) {
      return feasible
        ? { seconds: 0, order: [], proven: true, states: 0, feasible: true }
        : { seconds: null, order: [], proven: true, states: 0, feasible: false };
    }

    if (allMaxed(limits)) {
      return { seconds: 0, order: [], proven: true, states: 0, feasible: true };
    }

    if (!feasible) {
      return { seconds: null, order: [], proven: true, states: 0, feasible: false };
    }

    // 状态计数（fed 数组）-> 已用秒数；只存秒数，顺序在结束后重建。
    const memo = new Map();
    let states = 0;
    let aborted = false;

    function encode(fed) {
      return fed.join(",");
    }

    /**
     * 判断“剩余材料是否缺一不可”。
     *
     * 上层求解器给出的是最少素材方案，因此正常输入下每个剩余材料都至少
     * 负责一项属性，删掉任何一个都会导致某项 Limit 达不到 Max。
     * 只有在这种前提下，才能把“平均 Limit 已封顶”后的剩余耗时直接相加；
     * 否则可能有材料是多余的，需要继续 DP 找最小子集。
     */
    function remainingCritical(cur, fed) {
      for (let remove = 0; remove < groups.length; remove++) {
        if (fed[remove] >= groups[remove].count) continue;
        const test = cur.slice();
        for (let i = 0; i < groups.length; i++) {
          let count = groups[i].count - fed[i];
          if (i === remove) count -= 1;
          if (count <= 0) continue;
          for (let j = 0; j < test.length; j++) {
            test[j] = Math.min(maxes[j], test[j] + groups[i].gain[j] * count);
          }
        }
        if (allMaxed(test)) return false;
      }
      return true;
    }

    /**
     * @param {number[]} fed 各分组已喂数量
     * @param {number[]} cur 当前 Limit
     * @returns {number} 从该状态喂完剩余材料的最短秒数
     */
    function dp(fed, cur) {
      if (aborted) return Infinity;
      const key = encode(fed);
      const cached = memo.get(key);
      if (cached !== undefined) return cached;

      if (allMaxed(cur)) {
        memo.set(key, 0);
        return 0;
      }

      const sum = cur.reduce((a, b) => a + b, 0);
      if (sum >= TIME_CAP_SUM && remainingCritical(cur, fed)) {
        // 剩余每次耗时固定：只和材料倍率有关，顺序无关
        let fixed = 0;
        for (let i = 0; i < groups.length; i++) {
          fixed += (groups[i].count - fed[i]) * cappedSeconds(groups[i]);
        }
        memo.set(key, fixed);
        return fixed;
      }

      if (states >= stateLimit) {
        aborted = true;
        return Infinity;
      }
      states += 1;

      const avg = Math.ceil(sum / 8);
      const base = baseMinutesForAverageLimit(avg);
      let best = Infinity;
      for (let i = 0; i < groups.length; i++) {
        if (fed[i] >= groups[i].count) continue;
        const nextCur = applyGain(cur, maxes, groups[i].gain);
        const nextFed = fed.slice();
        nextFed[i] += 1;
        const cost = feedSeconds(base, groups[i]) + dp(nextFed, nextCur);
        if (cost < best) best = cost;
      }
      memo.set(key, best);
      return best;
    }

    const rootCur = limits.slice();
    let seconds;
    try {
      seconds = dp(groups.map(() => 0), rootCur);
    } catch (err) {
      aborted = true;
      seconds = Infinity;
    }

    if (aborted || !Number.isFinite(seconds)) {
      // DP 超限：退化为启发式，并明确告诉调用方“未证明最优”
      const fallback = greedyOrder(limits, maxes, groups);
      return {
        seconds: fallback.seconds,
        order: buildOrder ? fallback.order : [],
        proven: false,
        states,
        feasible: true
      };
    }

    // 平均 Limit 已封顶（或不需要顺序）时，调用方可以只要总时间；
    // 跳过逐条顺序重建，避免为几十份固定 6h/8h 的材料生成无意义的顺序列表。
    if (!buildOrder) {
      return { seconds, order: [], proven: true, states, feasible: true };
    }

    // 重建顺序：每次选择使 cost + dp(next) 最小的分组
    const order = [];
    const fed = groups.map(() => 0);
    let cur = limits.slice();
    while (!allMaxed(cur)) {
      const sum = cur.reduce((a, b) => a + b, 0);
      const avg = Math.ceil(sum / 8);
      if (sum >= TIME_CAP_SUM && remainingCritical(cur, fed)) {
        // 剩余顺序不影响总时间：按分组顺序补完
        for (let i = 0; i < groups.length; i++) {
          while (fed[i] < groups[i].count) {
            const stepSum = cur.reduce((a, b) => a + b, 0);
            const cost = cappedSeconds(groups[i]);
            order.push({ group: i, name: groups[i].name, avgLimit: Math.ceil(stepSum / 8), seconds: cost });
            fed[i] += 1;
            cur = applyGain(cur, maxes, groups[i].gain);
          }
        }
        break;
      }

      const base = baseMinutesForAverageLimit(avg);
      let best = -1;
      let bestCost = Infinity;
      for (let i = 0; i < groups.length; i++) {
        if (fed[i] >= groups[i].count) continue;
        const nextFed = fed.slice();
        nextFed[i] += 1;
        const nextCur = applyGain(cur, maxes, groups[i].gain);
        const suffix = memo.get(encode(nextFed));
        const total = feedSeconds(base, groups[i]) + suffix;
        if (total < bestCost) {
          bestCost = total;
          best = i;
        }
      }
      if (best < 0) break;
      const cost = feedSeconds(base, groups[best]);
      order.push({ group: best, name: groups[best].name, avgLimit: avg, seconds: cost });
      fed[best] += 1;
      cur = applyGain(cur, maxes, groups[best].gain);
    }

    return { seconds, order, proven: true, states, feasible: true };
  }

  return {
    TIME_CAP_AVG_LIMIT,
    TIME_CAP_SUM,
    DEFAULT_STATE_LIMIT,
    baseMinutesForAverageLimit,
    feedSeconds,
    formatSeconds,
    solve
  };
});
