/**
 * 「边练边喂」独立模式的搜索器
 *
 * 规则（与当前「不提升 Level」模式的差异）：
 *   - 已喂材料会先提高 Limit；忽略训练用时，可以把某项当前值练到其 Limit，
 *     因此任意时刻可用的材料等级由「当前 8 项 Limit 的最大值」决定；
 *   - 喂一次材料仍会把点数加到 Limit 上（逐项不超过 Max），
 *     耗时仍由当前平均 Limit 决定（普通材料查表，Kibble 4/3）；
 *   - 目标是以最短喂养总时间把 8 项 Limit 喂到 Max；
 *     训练步骤不计入喂养时间，但会在结果里显示。
 *
 * 搜索使用加权 A*（权重默认 1.3）：
 *   - 状态 = 8 项 Limit + 已使用的 Kibble 数量；
 *   - 动作 = 当前已解锁等级的任意普通材料，或当前最高可用档的 Kibble；
 *   - 启发式 = 忽略分布/等级可用性，用「每次最多增加 maxTotalGain」的 1D DP
 *     估计剩余时间下界（只算普通材料 1x 耗时，Kibble 4/3 比它更慢）；
 *   - 加权 A* 不保证全局最优，结果会标记 proven=false；受时间/状态数限制时
 *     会从当前进度最好的状态贪心补完，仍然是可行方案。
 *
 * 该模块不依赖 DOM，可单独测试。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.TrainPlanner = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_STATE_LIMIT = 120000;
  const DEFAULT_WEIGHT = 1.3;
  const MAX_LB_GAP = 20000;

  class MinHeap {
    constructor() {
      this.items = [];
    }
    get size() {
      return this.items.length;
    }
    push(item) {
      const a = this.items;
      a.push(item);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (a[p].f <= a[i].f) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    }
    pop() {
      const a = this.items;
      if (!a.length) return null;
      const top = a[0];
      const last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < a.length && a[l].f < a[m].f) m = l;
          if (r < a.length && a[r].f < a[m].f) m = r;
          if (m === i) break;
          [a[m], a[i]] = [a[i], a[m]];
          i = m;
        }
      }
      return top;
    }
  }

  function sum(arr) {
    let s = 0;
    for (let i = 0; i < arr.length; i++) s += arr[i];
    return s;
  }

  function allMaxed(limits, maxes) {
    for (let i = 0; i < limits.length; i++) {
      if (limits[i] < maxes[i]) return false;
    }
    return true;
  }

  /**
   * @param {object} options
   * @param {number[]} options.limits 起始 Limit
   * @param {number[]} options.maxes Max
   * @param {number[]} options.initialLevels 当前各属性 Level（只用于显示训练步骤）
   * @param {number[]} options.levels 可用材料等级表（如 [1,10,20,...]）
   * @param {Object<number,number[][]>} options.levelData 等级 -> 8x8 材料矩阵
   * @param {(level:number, type:number)=>string} [options.getMaterialName]
   * @param {string[]} [options.attrNames]
   * @param {Array<{name:string,gain:number[],requiredLevel:number,timeNum?:number,timeDen?:number,count:number}>} options.kibbleTiers
   * @param {(avg:number)=>number} options.baseMinutesForAverageLimit
   * @param {number} [options.deadline] Date.now() 时间戳
   * @param {number} [options.fallbackDeadline] 贪心回退的独立截止时间；缺省为 deadline+2000
   * @param {number} [options.stateLimit]
   * @param {number} [options.weight] 加权 A* 权重，>1 更快但不保证最优
   */
  function solve(options) {
    const limits0 = options.limits.map((v) => Math.max(0, Math.trunc(v)));
    const maxes = options.maxes.map((v) => Math.max(0, Math.trunc(v)));
    const initialLevels = (options.initialLevels || []).map((v) => Math.max(0, Math.trunc(v)));
    const levels = (options.levels || []).slice().sort((a, b) => a - b);
    const levelData = options.levelData || {};
    const getMaterialName = options.getMaterialName || ((level, type) => `L${level}#${type}`);
    const attrNames = options.attrNames || ["0", "1", "2", "3", "4", "5", "6", "7"];
    const kibbleTiers = (options.kibbleTiers || []).map((t) => ({
      name: t.name,
      gain: t.gain.slice(),
      requiredLevel: t.requiredLevel || 0,
      timeNum: t.timeNum || 1,
      timeDen: t.timeDen || 1,
      count: Math.max(0, Math.trunc(t.count || 0))
    }));
    const baseMinutes = options.baseMinutesForAverageLimit;
    const stateLimit = options.stateLimit || DEFAULT_STATE_LIMIT;
    const weight = Number.isFinite(options.weight) && options.weight > 0
      ? options.weight
      : DEFAULT_WEIGHT;
    const deadline = options.deadline;
    const fallbackDeadline = options.fallbackDeadline !== undefined
      ? options.fallbackDeadline
      : (deadline !== undefined ? deadline + 2000 : undefined);

    const goalSum = sum(maxes);
    const startSum = sum(limits0);
    const emptyRawAdd = new Array(limits0.length).fill(0);

    if (allMaxed(limits0, maxes)) {
      return {
        feasible: true,
        proven: true,
        steps: [],
        usage: [],
        seconds: 0,
        feedCount: 0,
        rawAdd: emptyRawAdd,
        states: 0,
        finalLimits: limits0.slice()
      };
    }

    const maxLimitValue = Math.max(...maxes);
    const levelCache = new Map();
    function availableLevels(maxL) {
      let cached = levelCache.get(maxL);
      if (!cached) {
        cached = levels.filter((lv) => lv <= maxL);
        levelCache.set(maxL, cached);
      }
      return cached;
    }

    // 估算 future 可能的最大单次总增益
    const futureLevels = availableLevels(maxLimitValue);
    let maxTotalGain = 0;
    for (const lv of futureLevels) {
      const rows = levelData[lv];
      if (!rows) continue;
      for (const row of rows) maxTotalGain = Math.max(maxTotalGain, sum(row));
    }
    for (const tier of kibbleTiers) {
      if (tier.count > 0 && tier.requiredLevel <= maxLimitValue) {
        maxTotalGain = Math.max(maxTotalGain, sum(tier.gain));
      }
    }
    if (maxTotalGain <= 0) {
      return {
        feasible: false,
        proven: true,
        reason: "infeasible",
        steps: [],
        usage: [],
        seconds: null,
        feedCount: 0,
        rawAdd: emptyRawAdd,
        states: 0,
        finalLimits: limits0.slice()
      };
    }

    // 一维下界：忽略属性分布/等级可用性，只允许每次增加 1..maxTotalGain 的总 Limit。
    // 每次耗时至少是当前 avg 对应的普通材料耗时（Kibble 4/3 更慢）。
    const gap = goalSum - startSum;
    let lbTable = null;
    if (gap >= 0 && gap <= MAX_LB_GAP) {
      lbTable = new Float64Array(gap + 1);
      lbTable[gap] = 0;
      for (let d = gap - 1; d >= 0; d--) {
        const S = startSum + d;
        const cost = baseMinutes(Math.ceil(S / 8)) * 60;
        let best = Infinity;
        const maxG = Math.min(maxTotalGain, gap - d);
        for (let g = 1; g <= maxG; g++) {
          const v = cost + lbTable[d + g];
          if (v < best) best = v;
        }
        lbTable[d] = best;
      }
    }
    function lowerBound(S) {
      if (S >= goalSum) return 0;
      if (lbTable) {
        const d = S - startSum;
        if (d >= 0 && d <= gap) return lbTable[d];
      }
      return (
        Math.ceil((goalSum - S) / maxTotalGain) *
        baseMinutes(Math.ceil(S / 8)) *
        60
      );
    }

    const kibbleCount = kibbleTiers.length;
    function encode(lim, used) {
      return kibbleCount ? `${lim.join(",")}|${used.join(",")}` : lim.join(",");
    }

    const startUsed = new Array(kibbleCount).fill(0);
    const startKey = encode(limits0, startUsed);
    const bestG = new Map();
    const parent = new Map();
    const stateStore = new Map();
    const heap = new MinHeap();
    bestG.set(startKey, 0);
    stateStore.set(startKey, { limits: limits0.slice(), used: startUsed.slice() });
    heap.push({ f: weight * lowerBound(startSum), g: 0, key: startKey });

    let goalKey = null;
    let aborted = false;
    let pops = 0;
    let bestProgressKey = startKey;
    let bestProgressRemaining = goalSum - startSum;
    let bestProgressG = 0;

    function relax(prevKey, prevG, nextLim, nextUsed, action, cost) {
      const nextKey = encode(nextLim, nextUsed);
      const ng = prevG + cost;
      const old = bestG.get(nextKey);
      if (old !== undefined && old <= ng) return;
      bestG.set(nextKey, ng);
      parent.set(nextKey, { prev: prevKey, action });
      stateStore.set(nextKey, { limits: nextLim, used: nextUsed });
      const nextSum = sum(nextLim);
      heap.push({ f: ng + weight * lowerBound(nextSum), g: ng, key: nextKey });
      const remaining = goalSum - nextSum;
      if (remaining < bestProgressRemaining) {
        bestProgressRemaining = remaining;
        bestProgressKey = nextKey;
        bestProgressG = ng;
      } else if (remaining === bestProgressRemaining && ng < bestProgressG) {
        bestProgressKey = nextKey;
        bestProgressG = ng;
      }
    }

    function actionGain(curLim, gain) {
      const next = curLim.slice();
      let eff = 0;
      for (let j = 0; j < curLim.length; j++) {
        const g = gain[j];
        if (g > 0) {
          const v = Math.min(maxes[j], curLim[j] + g);
          eff += v - curLim[j];
          next[j] = v;
        }
      }
      return { next, eff };
    }

    while (heap.size) {
      if ((pops & 0x7ff) === 0 && deadline !== undefined && Date.now() > deadline) {
        aborted = true;
        break;
      }
      if (bestG.size > stateLimit) {
        aborted = true;
        break;
      }
      const node = heap.pop();
      if (!node) break;
      if (bestG.get(node.key) !== node.g) continue;
      pops += 1;

      const data = stateStore.get(node.key);
      const curLim = data.limits;
      const curUsed = data.used;
      if (allMaxed(curLim, maxes)) {
        goalKey = node.key;
        break;
      }
      const curSum = sum(curLim);
      const maxL = Math.max(...curLim);
      const baseSec = baseMinutes(Math.ceil(curSum / 8)) * 60;

      const avail = availableLevels(maxL);
      for (const lv of avail) {
        const rows = levelData[lv];
        if (!rows) continue;
        for (let type = 0; type < rows.length; type++) {
          const gain = rows[type];
          if (!gain) continue;
          const { next, eff } = actionGain(curLim, gain);
          if (eff <= 0) continue;
          relax(
            node.key,
            node.g,
            next,
            curUsed,
            { kind: "material", level: lv, type },
            baseSec
          );
        }
      }

      // Kibble：只取当前最高可用且有剩余库存的一档
      let tierIdx = -1;
      for (let i = kibbleTiers.length - 1; i >= 0; i--) {
        const tier = kibbleTiers[i];
        if (tier.requiredLevel <= maxL && curUsed[i] < tier.count) {
          tierIdx = i;
          break;
        }
      }
      if (tierIdx >= 0) {
        const tier = kibbleTiers[tierIdx];
        const { next, eff } = actionGain(curLim, tier.gain);
        if (eff > 0) {
          const nextUsed = curUsed.slice();
          nextUsed[tierIdx] += 1;
          const cost = Math.round((baseSec * tier.timeNum) / tier.timeDen);
          relax(
            node.key,
            node.g,
            next,
            nextUsed,
            { kind: "kibble", tier: tierIdx },
            cost
          );
        }
      }
    }

    function reconstruct(key) {
      const actions = [];
      let k = key;
      while (parent.has(k)) {
        const p = parent.get(k);
        actions.push(p.action);
        k = p.prev;
      }
      actions.reverse();
      return actions;
    }

    let actions = null;
    let fallbackTimedOut = false;
    if (goalKey) {
      actions = reconstruct(goalKey);
    } else if (aborted || bestProgressKey !== startKey) {
      // A* 受预算限制：从进度最好的状态贪心补完，仍然给用户一个可行方案
      actions = reconstruct(bestProgressKey);
      const data = stateStore.get(bestProgressKey);
      let curLim = data.limits.slice();
      let curUsed = data.used.slice();
      let guard = 0;
      // 每次有效喂养至少让总 Limit 增加 1，因此剩余总缺口就是贪心步数的
      // 有限上界；不能写死 4096，否则 Max 很大的合法方案会被误判无解。
      const maxFallbackSteps = Math.max(1, goalSum - startSum);
      while (!allMaxed(curLim, maxes) && guard++ < maxFallbackSteps) {
        if ((guard & 0xff) === 0 && fallbackDeadline !== undefined && Date.now() > fallbackDeadline) {
          fallbackTimedOut = true;
          break;
        }
        const curSum = sum(curLim);
        const maxL = Math.max(...curLim);
        const baseSec = baseMinutes(Math.ceil(curSum / 8)) * 60;
        let best = null;
        const avail = availableLevels(maxL);
        for (const lv of avail) {
          const rows = levelData[lv];
          if (!rows) continue;
          for (let type = 0; type < rows.length; type++) {
            const gain = rows[type];
            if (!gain) continue;
            const { next, eff } = actionGain(curLim, gain);
            if (eff <= 0) continue;
            const score = eff / baseSec;
            if (!best || score > best.score) {
              best = {
                score,
                next,
                used: curUsed,
                action: { kind: "material", level: lv, type },
                cost: baseSec
              };
            }
          }
        }
        let tierIdx = -1;
        for (let i = kibbleTiers.length - 1; i >= 0; i--) {
          const tier = kibbleTiers[i];
          if (tier.requiredLevel <= maxL && curUsed[i] < tier.count) {
            tierIdx = i;
            break;
          }
        }
        if (tierIdx >= 0) {
          const tier = kibbleTiers[tierIdx];
          const { next, eff } = actionGain(curLim, tier.gain);
          if (eff > 0) {
            const cost = Math.round((baseSec * tier.timeNum) / tier.timeDen);
            const score = eff / cost;
            if (!best || score > best.score) {
              const used = curUsed.slice();
              used[tierIdx] += 1;
              best = {
                score,
                next,
                used,
                action: { kind: "kibble", tier: tierIdx },
                cost
              };
            }
          }
        }
        if (!best) break;
        actions.push(best.action);
        curLim = best.next;
        curUsed = best.used;
      }
      if (!allMaxed(curLim, maxes)) actions = null;
      if (fallbackTimedOut) actions = null;
    }

    if (!actions) {
      return {
        feasible: false,
        proven: false,
        reason: (aborted || fallbackTimedOut) ? "budget" : "infeasible",
        steps: [],
        usage: [],
        seconds: null,
        feedCount: 0,
        rawAdd: emptyRawAdd,
        states: bestG.size,
        finalLimits: limits0.slice()
      };
    }

    // 模拟动作，生成训练/喂养步骤和统计
    const lim = limits0.slice();
    let trainedLevel = Math.max(0, ...initialLevels);
    const steps = [];
    const usageMap = new Map();
    const rawAdd = new Array(lim.length).fill(0);
    let seconds = 0;
    let feedCount = 0;

    function ensureTraining(requiredLevel) {
      if (requiredLevel <= trainedLevel) return true;
      let attrIdx = 0;
      for (let j = 1; j < lim.length; j++) {
        if (lim[j] > lim[attrIdx]) attrIdx = j;
      }
      if (lim[attrIdx] < requiredLevel) return false;
      steps.push({
        kind: "train",
        attrIndex: attrIdx,
        attrName: attrNames[attrIdx],
        level: requiredLevel
      });
      trainedLevel = requiredLevel;
      return true;
    }

    function addUsage(name) {
      const cur = usageMap.get(name);
      if (cur) cur.count += 1;
      else usageMap.set(name, { name, count: 1 });
    }

    for (const action of actions) {
      let gain;
      let name;
      let requiredLevel;
      let timeNum = 1;
      let timeDen = 1;
      let level = null;
      let type = null;
      let tierIndex = null;
      if (action.kind === "material") {
        level = action.level;
        type = action.type;
        gain = levelData[level][type];
        requiredLevel = level;
        name = getMaterialName(level, type);
      } else {
        tierIndex = action.tier;
        const tier = kibbleTiers[tierIndex];
        gain = tier.gain;
        requiredLevel = tier.requiredLevel;
        timeNum = tier.timeNum;
        timeDen = tier.timeDen;
        name = tier.name;
      }
      if (!ensureTraining(requiredLevel)) {
        return {
          feasible: false,
          proven: false,
          reason: "infeasible",
          steps: [],
          usage: [],
          seconds: null,
          feedCount: 0,
          rawAdd: emptyRawAdd,
          states: bestG.size,
          finalLimits: limits0.slice()
        };
      }
      const avgLimit = Math.ceil(sum(lim) / 8);
      const baseSec = baseMinutes(avgLimit) * 60;
      const cost = Math.round((baseSec * timeNum) / timeDen);
      steps.push({
        kind: "feed",
        name,
        level,
        type,
        tier: tierIndex,
        avgLimit,
        seconds: cost,
        kibble: action.kind === "kibble"
      });
      seconds += cost;
      feedCount += 1;
      addUsage(name);
      for (let j = 0; j < lim.length; j++) {
        rawAdd[j] += gain[j];
        lim[j] = Math.min(maxes[j], lim[j] + gain[j]);
      }
    }

    return {
      feasible: allMaxed(lim, maxes),
      proven: false,
      steps,
      usage: Array.from(usageMap.values()),
      seconds,
      feedCount,
      rawAdd,
      states: bestG.size,
      finalLimits: lim
    };
  }

  return {
    DEFAULT_STATE_LIMIT,
    DEFAULT_WEIGHT,
    solve
  };
});
