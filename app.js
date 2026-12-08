const ATTR_NAMES = [
  "Speed",
  "Acceleration",
  "Altitude",
  "Energy",
  "Handling",
  "Toughness",
  "Boost",
  "Training"
];

const MATERIAL_BASE_NAMES = [
  "Ingot",
  "Gem",
  "Plank",
  "Paper",
  "String",
  "Grains",
  "Oil",
  "Meat"
];

const MATERIAL_REAL_NAMES_BY_LEVEL = {
  1: ["Copper Ingot", "Copper Gem", "Oak Plank", "Oak Paper", "Wheat String", "Wheat Grains", "Gudgeon Oil", "Gudgeon Meat"],
  10: ["Granite Ingot", "Granite Gem", "Birch Plank", "Birch Paper", "Barley String", "Barley Grains", "Trout Oil", "Trout Meat"],
  20: ["Gold Ingot", "Gold Gem", "Willow Plank", "Willow Paper", "Oat String", "Oat Grains", "Salmon Oil", "Salmon Meat"],
  30: ["Sandstone Ingot", "Sandstone Gem", "Acacia Plank", "Acacia Paper", "Malt String", "Malt Grains", "Carp Oil", "Carp Meat"],
  40: ["Iron Ingot", "Iron Gem", "Spruce Plank", "Spruce Paper", "Hops String", "Hops Grains", "Icefish Oil", "Icefish Meat"],
  50: ["Silver Ingot", "Silver Gem", "Jungle Plank", "Jungle Paper", "Rye String", "Rye Grains", "Piranha Oil", "Piranha Meat"],
  60: ["Cobalt Ingot", "Cobalt Gem", "Dark Plank", "Dark Paper", "Millet String", "Millet Grains", "Koi Oil", "Koi Meat"],
  70: ["Kanderstone Ingot", "Kanderstone Gem", "Light Plank", "Light Paper", "Decay String", "Decay Grains", "Gylia Oil", "Gylia Meat"],
  80: ["Diamond Ingot", "Diamond Gem", "Pine Plank", "Pine Paper", "Rice String", "Rice Grains", "Bass Oil", "Bass Meat"],
  90: ["Molten Ingot", "Molten Gem", "Avo Plank", "Avo Paper", "Sorghum String", "Sorghum Grains", "Molten Oil", "Molten Meat"],
  100: ["Voidstone Ingot", "Voidstone Gem", "Sky Plank", "Sky Paper", "Hemp String", "Hemp Grains", "Starfish Oil", "Starfish Meat"],
  105: ["Dernic Ingot", "Dernic Gem", "Dernic Plank", "Dernic Paper", "Dernic String", "Dernic Grains", "Dernic Oil", "Dernic Meat"],
  110: ["Titanium Ingot", "Titanium Gem", "Maple Plank", "Maple Paper", "Jute String", "Jute Grains", "Sturgeon Oil", "Sturgeon Meat"],
  115: ["Cinnabar Ingot", "Cinnabar Gem", "Redwood Plank", "Redwood Paper", "Heather String", "Heather Grains", "Mahseer Oil", "Mahseer Meat"]
};

const MATERIAL_LEVEL_DATA = {
  1: [
    [0, 0, 0, 4, 0, 8, 0, 0],
    [4, 0, 0, 2, 0, 0, 0, 6],
    [2, 6, 0, 0, 0, 4, 0, 0],
    [0, 0, 8, 0, 0, 0, 4, 0],
    [0, 2, 0, 0, 4, 0, 6, 0],
    [8, 0, 4, 0, 0, 0, 0, 0],
    [0, 0, 2, 0, 6, 0, 0, 4],
    [0, 4, 0, 8, 0, 0, 0, 0]
  ],
  10: [
    [0, 0, 0, 5, 0, 10, 0, 0],
    [5, 0, 0, 2, 0, 0, 0, 8],
    [2, 8, 0, 0, 0, 5, 0, 0],
    [0, 0, 10, 0, 0, 0, 5, 0],
    [0, 2, 0, 0, 5, 0, 8, 0],
    [10, 0, 5, 0, 0, 0, 0, 0],
    [0, 0, 2, 0, 8, 0, 0, 5],
    [0, 5, 0, 10, 0, 0, 0, 0]
  ],
  20: [
    [0, 0, 0, 5, 0, 12, 0, 0],
    [6, 0, 0, 3, 0, 0, 0, 9],
    [3, 9, 0, 0, 0, 6, 0, 0],
    [0, 0, 12, 0, 0, 0, 5, 0],
    [0, 3, 0, 0, 6, 0, 9, 0],
    [12, 0, 5, 0, 0, 0, 0, 0],
    [0, 0, 3, 0, 9, 0, 0, 6],
    [0, 5, 0, 12, 0, 0, 0, 0]
  ],
  30: [
    [0, 0, 0, 6, 0, 14, 0, 0],
    [6, 0, 0, 3, 0, 0, 0, 11],
    [3, 11, 0, 0, 0, 6, 0, 0],
    [0, 0, 14, 0, 0, 0, 6, 0],
    [0, 3, 0, 0, 6, 0, 11, 0],
    [14, 0, 6, 0, 0, 0, 0, 0],
    [0, 0, 3, 0, 11, 0, 0, 6],
    [0, 6, 0, 14, 0, 0, 0, 0]
  ],
  40: [
    [0, 0, 0, 6, 0, 16, 0, 0],
    [7, 0, 0, 3, 0, 0, 0, 12],
    [3, 12, 0, 0, 0, 7, 0, 0],
    [0, 0, 16, 0, 0, 0, 6, 0],
    [0, 3, 0, 0, 7, 0, 12, 0],
    [16, 0, 6, 0, 0, 0, 0, 0],
    [0, 0, 3, 0, 12, 0, 0, 7],
    [0, 6, 0, 16, 0, 0, 0, 0]
  ],
  50: [
    [0, 0, 0, 7, 0, 18, 0, 0],
    [8, 0, 0, 4, 0, 0, 0, 14],
    [4, 14, 0, 0, 0, 8, 0, 0],
    [0, 0, 18, 0, 0, 0, 7, 0],
    [0, 4, 0, 0, 8, 0, 14, 0],
    [18, 0, 7, 0, 0, 0, 0, 0],
    [0, 0, 4, 0, 14, 0, 0, 8],
    [0, 7, 0, 18, 0, 0, 0, 0]
  ],
  60: [
    [0, 0, 0, 8, 0, 20, 0, 0],
    [9, 0, 0, 4, 0, 0, 0, 15],
    [4, 15, 0, 0, 0, 9, 0, 0],
    [0, 0, 20, 0, 0, 0, 8, 0],
    [0, 4, 0, 0, 9, 0, 15, 0],
    [20, 0, 8, 0, 0, 0, 0, 0],
    [0, 0, 4, 0, 15, 0, 0, 9],
    [0, 8, 0, 20, 0, 0, 0, 0]
  ],
  70: [
    [0, 0, 0, 8, 0, 22, 0, 0],
    [10, 0, 0, 4, 0, 0, 0, 17],
    [4, 17, 0, 0, 0, 10, 0, 0],
    [0, 0, 22, 0, 0, 0, 8, 0],
    [0, 4, 0, 0, 10, 0, 17, 0],
    [22, 0, 8, 0, 0, 0, 0, 0],
    [0, 0, 4, 0, 17, 0, 0, 10],
    [0, 8, 0, 22, 0, 0, 0, 0]
  ],
  80: [
    [0, 0, 0, 9, 0, 24, 0, 0],
    [10, 0, 0, 4, 0, 0, 0, 18],
    [4, 18, 0, 0, 0, 10, 0, 0],
    [0, 0, 24, 0, 0, 0, 9, 0],
    [0, 4, 0, 0, 10, 0, 18, 0],
    [24, 0, 9, 0, 0, 0, 0, 0],
    [0, 0, 4, 0, 18, 0, 0, 10],
    [0, 9, 0, 24, 0, 0, 0, 0]
  ],
  90: [
    [0, 0, 0, 9, 0, 26, 0, 0],
    [11, 0, 0, 5, 0, 0, 0, 20],
    [5, 20, 0, 0, 0, 11, 0, 0],
    [0, 0, 26, 0, 0, 0, 9, 0],
    [0, 5, 0, 0, 11, 0, 20, 0],
    [26, 0, 9, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 20, 0, 0, 11],
    [0, 9, 0, 26, 0, 0, 0, 0]
  ],
  100: [
    [0, 0, 0, 10, 0, 28, 0, 0],
    [12, 0, 0, 5, 0, 0, 0, 21],
    [5, 21, 0, 0, 0, 12, 0, 0],
    [0, 0, 28, 0, 0, 0, 10, 0],
    [0, 5, 0, 0, 12, 0, 21, 0],
    [28, 0, 10, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 21, 0, 0, 12],
    [0, 10, 0, 28, 0, 0, 0, 0]
  ],
  105: [
    [0, 0, 0, 10, 0, 29, 0, 0],
    [12, 0, 0, 5, 0, 0, 0, 22],
    [5, 22, 0, 0, 0, 12, 0, 0],
    [0, 0, 29, 0, 0, 0, 10, 0],
    [0, 5, 0, 0, 12, 0, 22, 0],
    [29, 0, 10, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 22, 0, 0, 12],
    [0, 10, 0, 29, 0, 0, 0, 0]
  ],
  110: [
    [0, 0, 0, 11, 0, 30, 0, 0],
    [13, 0, 0, 5, 0, 0, 0, 23],
    [5, 23, 0, 0, 0, 13, 0, 0],
    [0, 0, 30, 0, 0, 0, 11, 0],
    [0, 5, 0, 0, 13, 0, 23, 0],
    [30, 0, 11, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 23, 0, 0, 13],
    [0, 11, 0, 30, 0, 0, 0, 0]
  ],
  115: [
    [0, 0, 0, 11, 0, 31, 0, 0],
    [13, 0, 0, 5, 0, 0, 0, 23],
    [5, 23, 0, 0, 0, 13, 0, 0],
    [0, 0, 31, 0, 0, 0, 11, 0],
    [0, 5, 0, 0, 13, 0, 23, 0],
    [31, 0, 11, 0, 0, 0, 0, 0],
    [0, 0, 5, 0, 23, 0, 0, 13],
    [0, 11, 0, 31, 0, 0, 0, 0]
  ]
};

const MATERIAL_LEVELS = Object.keys(MATERIAL_LEVEL_DATA)
  .map((v) => Number.parseInt(v, 10))
  .sort((a, b) => a - b);

const MAX_PER_MATERIAL = 20;

/**
 * 单次「计算最少素材」的总时间预算（毫秒）。
 * 求解是无界 DFS：某些数值组合（例如从分享链接收到的 limit/max 差值很大）
 * 会让搜索空间爆炸，实测可让主线程卡住 30 秒以上，因此需要上限。
 *
 * 取值依据：真实高潜力 Wyvern 的配置在普通机器上约需 3-5 秒才能证明最优；
 * 在约 1/3 性能的机器上实测需 9 秒以上，因此预算必须留足余量，否则会把正常
 * 输入误判为超时。12 秒可覆盖慢机器上的真实用例，同时把病态输入的卡顿
 * 从 30 秒以上压到这个上限。
 * 超时时会返回已经找到的可行解（best-so-far），而不是什么都不给。
 */
const SOLVE_TIME_BUDGET_MS = 12000;

function parseNonNegativeInt(value, fallback = 0) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 0) {
    return fallback;
  }
  return n;
}

/** 每个等级对应的材料短名称（去掉资源类型后缀） */
const MATERIAL_SHORT_NAMES = Object.fromEntries(
  Object.entries(MATERIAL_REAL_NAMES_BY_LEVEL).map(([lv, names]) => [
    lv,
    names.map(name => name.replace(/ (Ingot|Gem|Plank|Paper|String|Grains|Oil|Meat)$/, ""))
  ])
);

function getMaterialNamesForLevel(level) {
  const names = MATERIAL_REAL_NAMES_BY_LEVEL[level];
  if (Array.isArray(names) && names.length === MATERIAL_BASE_NAMES.length) {
    return names;
  }
  return MATERIAL_BASE_NAMES.map((name) => `L${level} ${name}`);
}

function feedingMinutesForAverageLimit(avgLimit) {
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

function formatMinutes(totalMinutes) {
  if (totalMinutes < 60) {
    return `${totalMinutes} 分钟`;
  }
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (!m) {
    return `${h} 小时`;
  }
  return `${h} 小时 ${m} 分钟`;
}

/**
 * 估算喂养时间。
 * @param {number[]} limits 当前各项 Limit
 * @param {number[][]|null} matrix 材料矩阵（单一等级用 MATERIAL_LEVEL_DATA[lv]，pick 模式用 customMatrix）
 * @param {number[]} bestChoice 每种材料的数量
 * @returns {number|null} 分钟数；matrix 无效时返回 null
 */
function estimateFeedingTime(limits, matrix, bestChoice) {
  if (!matrix || !Array.isArray(matrix) || matrix.length < bestChoice.length) {
    return null;
  }

  const pointAdds = [];
  for (let i = 0; i < bestChoice.length; i++) {
    const count = bestChoice[i];
    const rowTotal = matrix[i].reduce((sum, v) => sum + v, 0);
    for (let k = 0; k < count; k++) {
      pointAdds.push(rowTotal);
    }
  }

  const startTotal = limits.reduce((sum, v) => sum + v, 0);

  function simulate(order) {
    let total = startTotal;
    let minutes = 0;
    for (let i = 0; i < order.length; i++) {
      const avgLimit = Math.ceil(total / 8);
      minutes += feedingMinutesForAverageLimit(avgLimit);
      total += order[i];
    }
    return minutes;
  }

  return simulate(pointAdds.slice().sort((a, b) => a - b));
}

/**
 * @param {number[]} minNeed 每个属性至少需要的点数
 * @param {number[]} maxNeed 每个属性允许的上限（通常为 Infinity）
 * @param {number[][]} matrix 材料矩阵
 * @param {number} [deadline] Date.now() 时间戳；超过后中止搜索
 * @returns {{bestCount:number,bestChoice:number[],finalAdd:number[],timedOut?:true}|{timedOut:true}|null}
 *   null              = 搜索完成但无解
 *   {timedOut:true}   = 预算耗尽且连可行解都没找到
 *   带 timedOut:true  的方案 = 预算耗尽但已有可行解（未必最优）
 */
function solveMinimumWithinBounds(minNeed, maxNeed, matrix, deadline) {
  const materialCount = matrix.length;
  const attrCount = minNeed.length;
  let bestCount = Number.POSITIVE_INFINITY;
  let bestChoice = Array(materialCount).fill(0);
  const curChoice = Array(materialCount).fill(0);
  let timedOut = false;
  let nodes = 0;

  function optimistic(idx, curAttr) {
    for (let j = 0; j < attrCount; j++) {
      let maxAdd = 0;
      for (let i = idx; i < materialCount; i++) {
        maxAdd += MAX_PER_MATERIAL * matrix[i][j];
      }
      if (curAttr[j] + maxAdd < minNeed[j]) {
        return false;
      }
    }
    return true;
  }

  function dfs(idx, curCount, curAttr) {
    // 已超时：立刻返回。否则父层的 for 循环会继续调用 dfs，
    // 每次都要再跑满 4096 个节点才会重新检查预算，级联后总耗时会远超预算。
    if (timedOut) {
      return;
    }

    // 每 4096 个节点检查一次时间预算，开销可忽略
    if ((nodes++ & 0xfff) === 0 && deadline !== undefined && Date.now() > deadline) {
      timedOut = true;
      return;
    }

    if (curCount >= bestCount) {
      return;
    }

    for (let j = 0; j < attrCount; j++) {
      if (curAttr[j] > maxNeed[j]) {
        return;
      }
    }

    if (idx === materialCount) {
      for (let j = 0; j < attrCount; j++) {
        if (curAttr[j] < minNeed[j] || curAttr[j] > maxNeed[j]) {
          return;
        }
      }
      bestCount = curCount;
      bestChoice = curChoice.slice();
      return;
    }

    if (!optimistic(idx, curAttr)) {
      return;
    }

    for (let num = 0; num <= MAX_PER_MATERIAL; num++) {
      curChoice[idx] = num;
      const nextAttr = curAttr.slice();
      for (let j = 0; j < attrCount; j++) {
        nextAttr[j] += num * matrix[idx][j];
      }
      dfs(idx + 1, curCount + num, nextAttr);
    }
    curChoice[idx] = 0;
  }

  dfs(0, 0, Array(attrCount).fill(0));

  if (!Number.isFinite(bestCount)) {
    // 超时且一个可行解都没找到
    return timedOut ? { timedOut: true } : null;
  }

  const finalAdd = Array(attrCount).fill(0);
  for (let i = 0; i < materialCount; i++) {
    for (let j = 0; j < attrCount; j++) {
      finalAdd[j] += bestChoice[i] * matrix[i][j];
    }
  }

  const solution = { bestCount, bestChoice, finalAdd };
  if (timedOut) {
    // 预算耗尽，但这个解可行（未必最优）：交给调用方展示并标注
    solution.timedOut = true;
  }
  return solution;
}

function getUsableLevels(levelArray) {
  const cap = Math.max(...levelArray);
  return MATERIAL_LEVELS.filter((lv) => lv <= cap);
}

function validateRows(rows) {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.level > row.limit || row.limit > row.max) {
      return {
        ok: false,
        message: `${ATTR_NAMES[i]} 需要满足 Level <= Limit <= Max`
      };
    }
  }
  return { ok: true };
}


function initNeedPage() {
  const form = document.getElementById("needForm");
  const resultCard = document.getElementById("resultCard");
  const bestCountEl = document.getElementById("bestCount");
  const usageBody = document.getElementById("usageBody");
  const overflowGrid = document.getElementById("overflowGrid");
  const selectedLevelEl = document.getElementById("selectedMaterialLevel");
  const timeEstimateEl = document.getElementById("timeEstimate");
  const modeHint = document.getElementById("modeHint");

  const solveBtn = document.getElementById("solveBtn");
  const resetBtn = document.getElementById("resetBtn");
  const copyLinkBtn = document.getElementById("copyLinkBtn");

  // Wynntils 坐骑编码导入
  const mountCodeInput = document.getElementById("mountCodeInput");
  const importMountBtn = document.getElementById("importMountBtn");
  const clearCodeBtn = document.getElementById("clearCodeBtn");
  const pasteCodeBtn = document.getElementById("pasteCodeBtn");
  const importStatus = document.getElementById("importStatus");
  const mountPreview = document.getElementById("mountPreview");

  const modeSelect = document.getElementById("materialMode");
  const manualLevelSelect = document.getElementById("manualMaterialLevel");

  const rowInputs = [];

  ATTR_NAMES.forEach((attr, idx) => {
    const row = document.createElement("div");
    row.className = "triple-row";
    row.innerHTML = `
      <div class="attr-name">${attr}</div>
      <input id="level_${idx}" type="number" min="0" step="1" value="1" />
      <input id="limit_${idx}" type="number" min="0" step="1" value="10" />
      <input id="max_${idx}" type="number" min="0" step="1" value="30" />
    `;
    form.appendChild(row);

    rowInputs.push({
      level: row.querySelector(`#level_${idx}`),
      limit: row.querySelector(`#limit_${idx}`),
      max: row.querySelector(`#max_${idx}`)
    });
  });

  /**
   * 按「输入框原始文本」解析整数。
   *
   * 用 Number 而不是 parseInt：`<input type="number">` 允许输入 "1e4"（= 10000），
   * 而 parseInt("1e4") 是 1，用 parseInt 会让计算把 10000 当成 1。
   *
   * 与分享链接的差别仅在容错策略：分享链接对非法值直接报错（避免生成错误链接），
   * 这里为了不打断计算，空值/负数/非数字回退到默认值，小数按截断处理
   * （保持与旧实现 parseInt 一致的行为）。
   */
  function parseFormInt(value, fallback) {
    const text = String(value == null ? "" : value).trim();
    if (text === "") return fallback;
    const n = Number(text);
    if (!Number.isFinite(n) || n < 0) return fallback;
    // 小数截断，与旧实现 parseInt 的行为保持一致（避免 40.5 静默变成默认值 1）
    const int = Math.trunc(n);
    return Number.isFinite(int) ? int : fallback;
  }

  function collectRows() {
    return rowInputs.map((item) => ({
      level: parseFormInt(item.level.value, 1),
      limit: parseFormInt(item.limit.value, 10),
      max: parseFormInt(item.max.value, 30)
    }));
  }

  function renderManualLevelOptions(preferUsable) {
    const rows = collectRows();
    const usableLevels = getUsableLevels(rows.map((r) => r.level));
    const defaultValue = usableLevels.length ? usableLevels[usableLevels.length - 1] : MATERIAL_LEVELS[0];
    const currentVal = parseNonNegativeInt(manualLevelSelect.value, 10);

    manualLevelSelect.innerHTML = "";
    MATERIAL_LEVELS.forEach((lv) => {
      const option = document.createElement("option");
      option.value = String(lv);
      option.textContent = `Level ${lv}`;
      manualLevelSelect.appendChild(option);
    });

    if (preferUsable) {
      manualLevelSelect.value = String(defaultValue);
    } else if (MATERIAL_LEVELS.includes(currentVal)) {
      manualLevelSelect.value = String(currentVal);
    } else {
      manualLevelSelect.value = String(defaultValue);
    }
  }

  // --- 材料选择弹窗（每个单元格独立勾选） ---
  const materialModal = document.getElementById("materialModal");
  const materialTbody = document.getElementById("materialTbody");
  const selectAllCheck = document.getElementById("selectAllCheck");
  const modalConfirmBtn = document.getElementById("modalConfirmBtn");
  const modalCancelBtn = document.getElementById("modalCancelBtn");
  const modalClearBtn = document.getElementById("modalClearBtn");
  const pickRow = document.getElementById("pickRow");
  const manualRow = document.getElementById("manualRow");
  const pickMaterialBtn = document.getElementById("pickMaterialBtn");
  const pickStatus = document.getElementById("pickStatus");

  /** 材料类型名称（对应 8 种材料） */
  const MATERIAL_TYPE_KEYS = ["Ingot", "Gem", "Plank", "Paper", "String", "Grain", "Oil", "Meat"];

  /** 用户勾选的材料集合，格式: "level-typeIdx" e.g. "1-0" 表示 Lv.1 的 Ingot */
  let pickedMaterials = new Set();

  /** 构建弹窗表格，每个单元格内嵌复选框 */
  function buildModalTable() {
    materialTbody.innerHTML = "";
    const sortedLevels = MATERIAL_LEVELS.slice().sort((a, b) => a - b);
    sortedLevels.forEach((lv) => {
      const names = MATERIAL_SHORT_NAMES[lv] || MATERIAL_BASE_NAMES.map((_, i) => `Lv${lv}-${MATERIAL_BASE_NAMES[i]}`);
      const levelLabel = `Lv.${lv}`;
      const tr = document.createElement("tr");
      tr.dataset.level = lv;

      // 行复选框
      const rowAllChecked = names.every((_, idx) => pickedMaterials.has(`${lv}-${idx}`));
      const tdCheck = document.createElement("td");
      const rowCb = document.createElement("input");
      rowCb.type = "checkbox";
      rowCb.className = "row-check";
      rowCb.value = lv;
      rowCb.checked = rowAllChecked;
      tdCheck.appendChild(rowCb);

      // 等级
      const tdLevel = document.createElement("td");
      tdLevel.textContent = levelLabel;

      tr.appendChild(tdCheck);
      tr.appendChild(tdLevel);

      // 8 种材料单元格
      for (let i = 0; i < 8; i++) {
        const td = document.createElement("td");
        const cb = document.createElement("input");
        cb.type = "checkbox";
        cb.className = "cell-check";
        cb.dataset.level = lv;
        cb.dataset.idx = i;
        cb.checked = pickedMaterials.has(`${lv}-${i}`);
        td.appendChild(cb);
        td.appendChild(document.createTextNode(" " + names[i]));
        tr.appendChild(td);
      }

      if (rowAllChecked) tr.classList.add("selected");
      materialTbody.appendChild(tr);
    });
  }

  /** 同步全选复选框状态 */
  function syncSelectAll() {
    const allCbs = materialTbody.querySelectorAll(".cell-check");
    const checked = materialTbody.querySelectorAll(".cell-check:checked");
    selectAllCheck.checked = checked.length === allCbs.length;
    selectAllCheck.indeterminate = checked.length > 0 && checked.length < allCbs.length;
  }

  /**
   * 只同步弹窗内的 DOM 勾选态（行复选框、行高亮、全选框），
   * 不修改 pickedMaterials —— 弹窗内的勾选是「草稿态」，
   * 只有点「确认」时才提交，点「取消」时自然丢弃。
   */
  function syncModalCheckState() {
    materialTbody.querySelectorAll("tr").forEach((tr) => {
      const cellCbs = tr.querySelectorAll(".cell-check");
      const rowCb = tr.querySelector(".row-check");
      const rowAll = Array.from(cellCbs).every(cb => cb.checked);
      if (rowCb) rowCb.checked = rowAll;
      tr.classList.toggle("selected", rowAll);
    });
    syncSelectAll();
  }

  /** 提交弹窗内的勾选态到 pickedMaterials（仅「确认」时调用） */
  function commitModalSelection() {
    pickedMaterials.clear();
    materialTbody.querySelectorAll(".cell-check:checked").forEach((cb) => {
      pickedMaterials.add(`${cb.dataset.level}-${cb.dataset.idx}`);
    });
    savePickedMaterialsToStorage();
  }

  // 全选（草稿态）
  selectAllCheck.addEventListener("change", () => {
    const checked = selectAllCheck.checked;
    materialTbody.querySelectorAll(".cell-check").forEach((cb) => {
      cb.checked = checked;
    });
    syncModalCheckState();
  });

  // 行复选框 → 勾选/取消该行所有材料
  materialTbody.addEventListener("change", (e) => {
    if (e.target.classList.contains("row-check")) {
      const tr = e.target.closest("tr");
      const checked = e.target.checked;
      tr.querySelectorAll(".cell-check").forEach((cb) => {
        cb.checked = checked;
      });
      syncModalCheckState();
    } else if (e.target.classList.contains("cell-check")) {
      syncModalCheckState();
    }
  });

  modalConfirmBtn.addEventListener("click", () => {
    commitModalSelection();
    updatePickSummary();
    materialModal.hidden = true;
  });

  // 取消：草稿态未提交，pickedMaterials / 缓存 / 摘要都保持不变
  modalCancelBtn.addEventListener("click", () => {
    materialModal.hidden = true;
  });

  // 清空：只清空弹窗内的草稿勾选，不落库
  modalClearBtn.addEventListener("click", () => {
    materialTbody.querySelectorAll(".cell-check").forEach((cb) => {
      cb.checked = false;
    });
    syncModalCheckState();
  });

  pickMaterialBtn.addEventListener("click", () => {
    // 每次打开都按已提交的 pickedMaterials 重建表格，丢弃上次未确认的草稿
    buildModalTable();
    syncModalCheckState();
    materialModal.hidden = false;
  });

  // 背景点击 / Escape 统一按「取消」关闭
  materialModal.addEventListener("click", (e) => {
    if (e.target === materialModal) materialModal.hidden = true;
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !materialModal.hidden) materialModal.hidden = true;
  });

  function syncModeHint(preferUsable) {
    const rows = collectRows();
    const usableLevels = getUsableLevels(rows.map((r) => r.level));
    if (!usableLevels.length) {
      modeHint.textContent = "当前 Level 太低，无法使用任何已记录材料等级。";
    } else {
      const highest = usableLevels[usableLevels.length - 1];
      modeHint.innerHTML = `当前可用最高材料等级: <strong>Lv.${highest}</strong>`;
    }

    const isManual = modeSelect.value === "manual";
    manualLevelSelect.disabled = !isManual;
    renderManualLevelOptions(Boolean(preferUsable && isManual));
  }

  // --- 事件绑定 ---

  function syncModeVisibility() {
    const mode = modeSelect.value;
    manualRow.hidden = mode !== "manual";
    pickRow.hidden = mode !== "pick";
  }

  modeSelect.addEventListener("change", () => {
    syncModeVisibility();
    syncModeHint(true);
  });
  rowInputs.forEach((item) => {
    item.level.addEventListener("input", () => syncModeHint(false));
  });

  // ===== Toast 提示 =====
  function showToast(msg) {
    let el = document.getElementById("toastEl");
    if (!el) {
      el = document.createElement("div");
      el.id = "toastEl";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  // ===== Wynntils 坐骑编码导入 =====

  /** 渲染导入状态（错误为红色，警告为琥珀色，成功为绿色） */
  function setImportStatus(message, level) {
    if (!message) {
      importStatus.hidden = true;
      importStatus.textContent = "";
      importStatus.className = "hint";
      return;
    }
    importStatus.hidden = false;
    importStatus.textContent = message;
    importStatus.className = `hint import-status import-status-${level || "info"}`;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** 渲染解码出的坐骑摘要 */
  function renderMountPreview(decoded) {
    const mount = decoded.mount;
    const hasWarnings = Array.isArray(decoded.warnings) && decoded.warnings.length > 0;
    const colorLabel = (color) => {
      if (!color || color.id === 0) return "未知";
      return escapeHtml(color.name || `#${color.id}`);
    };

    const chips = [
      `${escapeHtml(mount.typeName)}${decoded.name ? ` · ${escapeHtml(decoded.name)}` : ""}`,
      `潜力 ${mount.potential}`,
      `能量 ${mount.energy.current}/${mount.energy.max}`,
      `颜色 ${colorLabel(mount.primaryColor)} / ${colorLabel(mount.secondaryColor)}`
    ];

    mountPreview.innerHTML = `
      <div class="preview-head">${hasWarnings ? "解析成功（有提示）" : "解析成功"}</div>
      <div class="preview-chips">
        ${chips.map((chip) => `<span class="preview-chip">${chip}</span>`).join("")}
      </div>
      ${
        mount.estimatedMaxStats
          ? '<p class="preview-note">注意：最大值为游戏内估算值，可能并非精确上限。</p>'
          : ""
      }
    `;
    mountPreview.hidden = false;
  }

  /** 把解码结果写回 8 行属性表 */
  /** 隐藏计算结果卡片，避免导入/重置后仍显示上一次的结果 */
  function hideResultCard() {
    resultCard.hidden = true;
  }

  function applyDecodedMount(decoded) {
    decoded.rows.forEach((row, idx) => {
      rowInputs[idx].level.value = String(row.level);
      rowInputs[idx].limit.value = String(row.limit);
      rowInputs[idx].max.value = String(row.max);
    });
    saveFormToStorage();
    syncModeHint(true);
    // 属性已整体替换，旧的计算结果不再对应当前数据
    hideResultCard();
  }

  function handleMountImport() {
    const raw = mountCodeInput.value;

    if (!raw || !raw.trim()) {
      setImportStatus("请先粘贴 Wynntils 坐骑编码", "error");
      return;
    }

    let decoded;
    try {
      decoded = MountCodec.decodeMountShareString(raw);
    } catch (err) {
      mountPreview.hidden = true;
      const message = err && err.message ? err.message : "无法解析这段编码";
      setImportStatus(message, "error");
      return;
    }

    applyDecodedMount(decoded);
    renderMountPreview(decoded);

    if (decoded.warnings && decoded.warnings.length) {
      setImportStatus(
        `已导入 ${decoded.mount.typeName}，但存在提示：${decoded.warnings.join("；")}`,
        "warn"
      );
    } else {
      setImportStatus(`已导入 ${decoded.mount.typeName} 坐骑属性，可点击「计算最少素材」。`, "ok");
    }

    showToast("坐骑属性已导入");
  }

  importMountBtn.addEventListener("click", handleMountImport);

  clearCodeBtn.addEventListener("click", () => {
    // 只清空粘贴的编码，不动属性表：
    // 属性表可能包含用户手工填写的数据，静默重置并写入缓存会造成数据丢失。
    mountCodeInput.value = "";
    mountPreview.hidden = true;
    setImportStatus("");
    mountCodeInput.focus();
  });

  pasteCodeBtn.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setImportStatus("当前浏览器不支持读取剪贴板，请手动粘贴（Ctrl+V）", "warn");
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        setImportStatus("剪贴板中没有内容", "warn");
        return;
      }
      mountCodeInput.value = text;
      setImportStatus("已从剪贴板读取，点击「导入编码」解析", "info");
    } catch (_) {
      setImportStatus("读取剪贴板失败，请手动粘贴（Ctrl+V）", "warn");
    }
  });

  // Ctrl/Cmd + Enter 直接导入
  mountCodeInput.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleMountImport();
    }
  });

  // 手动编辑时清除过期的预览与提示，避免把上一次的解析结果当成本次内容
  mountCodeInput.addEventListener("input", () => {
    if (!mountPreview.hidden) mountPreview.hidden = true;
    if (!importStatus.hidden) setImportStatus("");
  });

  /**
   * 为每种材料类型挑出「已勾选且当前可用」的最高等级。
   * pickedMaterials 的键格式为 "level-idx"（如 "10-0" 表示 Lv.10 的 Ingot）。
   * @param {number[]} usableLevels 当前可用等级
   * @returns {Record<number, number>} idx -> level
   */
  function getBestLevelForPickedTypes(usableLevels) {
    const best = {};
    pickedMaterials.forEach((key) => {
      const [lvStr, idxStr] = key.split("-");
      const lv = Number.parseInt(lvStr, 10);
      const idx = Number.parseInt(idxStr, 10);
      if (!usableLevels.includes(lv)) return;
      if (!best[idx] || lv > best[idx]) {
        best[idx] = lv;
      }
    });
    return best;
  }

  /** 从 pickedMaterials 更新 pickStatus 摘要 */
  function updatePickSummary() {
    if (pickedMaterials.size === 0) {
      pickStatus.className = "hint";
      pickStatus.textContent = "未选择任何材料";
      return;
    }
    const typeCounts = {};
    pickedMaterials.forEach((key) => {
      const idx = key.split("-")[1];
      typeCounts[idx] = (typeCounts[idx] || 0) + 1;
    });
    const parts = Object.entries(typeCounts)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([idx, count]) =>
        `<div class="mat-type-card"><span class="mat-card-label">${MATERIAL_TYPE_KEYS[idx]}</span><span class="mat-card-count">×${count}</span></div>`
      );
    pickStatus.className = "hint";
    pickStatus.innerHTML = `<div class="pick-header">已选 <strong>${pickedMaterials.size}</strong> 项材料</div><div class="pick-grid">${parts.join("")}</div>`;
  }

  // ===== 重置按钮 =====
  resetBtn.addEventListener("click", () => {
    rowInputs.forEach((item) => {
      item.level.value = "1";
      item.limit.value = "10";
      item.max.value = "30";
    });
    saveFormToStorage();
    // 与导入路径保持一致：同步「可用最高材料等级」提示，并隐藏已失效的计算结果
    syncModeHint(true);
    hideResultCard();
  });

  // ===== 复制链接按钮 =====
  copyLinkBtn.addEventListener("click", () => {
    let data;
    try {
      data = compressFormData();
    } catch (err) {
      // 数值超出可编码范围：明确提示，不生成残缺链接
      showToast(err && err.message ? err.message : "无法生成分享链接");
      return;
    }

    const url = `${location.protocol}//${location.host}${location.pathname}#${data}`;

    // 非安全上下文（如部分浏览器的 file://）下 navigator.clipboard 可能不存在
    function fallbackCopy() {
      const inp = document.createElement("input");
      inp.value = url;
      document.body.appendChild(inp);
      inp.select();
      let ok = false;
      try {
        // execCommand 返回布尔值：false 表示浏览器拒绝复制，不能谎报成功
        ok = document.execCommand("copy");
      } catch (_) {
        ok = false;
      }
      document.body.removeChild(inp);
      showToast(ok ? "链接已复制到剪贴板" : "复制失败，请手动复制地址栏链接");
    }

    const canUseClipboard =
      navigator.clipboard && typeof navigator.clipboard.writeText === "function";
    if (!canUseClipboard) {
      fallbackCopy();
      return;
    }

    // 用 Promise 包裹：writeText 若同步抛错，也能走到 fallback
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(url))
      .then(() => showToast("链接已复制到剪贴板"))
      .catch(fallbackCopy);
  });

  // ===== 表单数据存储 =====
  function saveFormToStorage() {
    const cells = rowInputs.map(item => ({
      level: item.level.value,
      limit: item.limit.value,
      max: item.max.value,
    }));
    try {
      localStorage.setItem("mount_form_data", JSON.stringify(cells));
    } catch (_) { /* ignore quota errors */ }
  }

  function loadFormFromStorage() {
    try {
      const raw = localStorage.getItem("mount_form_data");
      if (!raw) return false;
      const cells = JSON.parse(raw);
      if (!Array.isArray(cells) || cells.length !== 8) return false;
      cells.forEach((cell, i) => {
        rowInputs[i].level.value = cell.level ?? "1";
        rowInputs[i].limit.value = cell.limit ?? "10";
        rowInputs[i].max.value = cell.max ?? "30";
      });
      return true;
    } catch (_) { return false; }
  }

  // ===== 材料选择缓存 (localStorage) =====
  function savePickedMaterialsToStorage() {
    try {
      localStorage.setItem("mount_picked_materials", JSON.stringify([...pickedMaterials]));
    } catch (_) { /* ignore */ }
  }

  function loadPickedMaterialsFromStorage() {
    try {
      const raw = localStorage.getItem("mount_picked_materials");
      if (!raw) return;
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        arr.forEach(k => pickedMaterials.add(String(k)));
        updatePickSummary();
      }
    } catch (_) { /* ignore */ }
  }

  // ===== URL hash 压缩 / 解压 =====
  /**
   * 分享链接的编解码实现在 share-link.js（ShareLink），这里只负责
   * 把表格 DOM 与纯数据之间做转换，便于单独测试编解码逻辑。
   *
   * 使用输入框的原始文本（而不是 collectRows 的 parseInt 结果）来生成链接：
   * <input type="number"> 合法接受 "1e5"（= 100000），而 parseInt("1e5") 是 1，
   * 用 parseInt 的结果会把 100000 静默编码成 1 且仍提示"复制成功"。
   */
  function compressFormData() {
    const rows = rowInputs.map((item, idx) => {
      const attr = ATTR_NAMES[idx];
      return {
        level: ShareLink.parseCellValue(item.level.value, `${attr} 的 Level`),
        limit: ShareLink.parseCellValue(item.limit.value, `${attr} 的 Limit`),
        max: ShareLink.parseCellValue(item.max.value, `${attr} 的 Max`)
      };
    });
    return ShareLink.encode(rows);
  }

  function decompressFormData(encoded) {
    return ShareLink.decode(encoded);
  }

  /**
   * 清除地址栏 hash。
   * 在 data:/blob:/沙箱 iframe 等受限上下文里 replaceState 会抛 SecurityError，
   * 而本函数在事件绑定之前调用，一旦抛出会让整页失效，因此必须吞掉异常。
   */
  function clearHashSafely() {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch (_) {
      /* 受限环境下忽略：hash 残留只是下次打开会重复载入，不应中断页面初始化 */
    }
  }

  // ===== 从 URL hash 恢复数据 =====
  /**
   * 读取地址栏 hash 的明文载荷。
   * location.hash 返回的是百分号编码形式（中文标点会变成 %E3%80%82 这类），
   * 其中尾部片段看起来像是合法的 hex 数字，会干扰"剥离尾部杂物"的容错逻辑，
   * 因此必须先解码。
   */
  function readHashPayload() {
    const raw = location.hash.replace(/^#/, "");
    if (!raw) return "";
    try {
      return decodeURIComponent(raw);
    } catch (_) {
      // 含非法百分号序列时按原样处理，交给解码器判定
      return raw;
    }
  }

  /**
   * @returns {"loaded"|"invalid"|"none"}
   *   loaded  = 成功载入分享数据
   *   invalid = 地址栏有 hash 但无法解析
   *   none    = 地址栏没有 hash
   */
  function restoreFromHashIfPresent() {
    const hash = readHashPayload();
    if (!hash) return "none";

    const rows = decompressFormData(hash);
    if (!rows) {
      // 链接损坏或格式不认识：清掉 hash，由调用方决定提示文案
      clearHashSafely();
      return "invalid";
    }

    rows.forEach((r, i) => {
      rowInputs[i].level.value = String(r.level);
      rowInputs[i].limit.value = String(r.limit);
      rowInputs[i].max.value = String(r.max);
    });
    // 写入缓存：hash 会被清除，若不落盘则刷新后链接数据就丢了
    saveFormToStorage();
    // 清除 hash 避免刷新时重复加载
    clearHashSafely();
    return "loaded";
  }

  // ===== 自动保存表单改动到 storage =====
  rowInputs.forEach((item) => {
    [item.level, item.limit, item.max].forEach((el) => {
      el.addEventListener("change", saveFormToStorage);
    });
  });

  // ===== 加载数据 =====
  const hashState = restoreFromHashIfPresent();
  if (hashState !== "loaded") {
    const loadedFromCache = loadFormFromStorage();
    if (hashState === "invalid") {
      // 明确区分「链接没载入」和「表单当前数据来自哪里」，避免误解
      showToast(
        loadedFromCache
          ? "分享链接无效或已损坏，已载入本地缓存"
          : "分享链接无效或已损坏，已使用默认值"
      );
    }
  }
  loadPickedMaterialsFromStorage();

  solveBtn.addEventListener("click", () => {
    if (solveBtn.disabled) return;

    // 求解是同步 DFS，可能耗时数秒，期间页面无法响应。
    // 先把「计算中…」渲染出去（等一帧），再开始阻塞计算，避免用户以为按钮没反应。
    const restoreBtn = showSolvingState();
    const run = () => {
      try {
        solveCurrentInput();
      } finally {
        restoreBtn();
      }
    };

    // 双 requestAnimationFrame：第一次回调在样式/布局计算后、绘制前，
    // 嵌套第二次才能确保「计算中…」真的被绘制到屏幕上；
    // 两次 setTimeout 不产生渲染帧，按钮文字在阻塞期间不会更新。
    // 无渲染帧的环境（如后台标签页）退化为 setTimeout。
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(run));
    } else {
      setTimeout(run, 0);
    }
  });

  /** 显示「计算中」状态，返回恢复函数 */
  function showSolvingState() {
    const label = solveBtn.textContent;
    solveBtn.disabled = true;
    solveBtn.textContent = "计算中…";
    return () => {
      solveBtn.disabled = false;
      solveBtn.textContent = label;
    };
  }

  function solveCurrentInput() {
    const rows = collectRows();
    const check = validateRows(rows);
    if (!check.ok) {
      alert(check.message);
      return;
    }

    const levels = rows.map((r) => r.level);
    const limits = rows.map((r) => r.limit);
    const minNeed = rows.map((r) => r.max - r.limit);
    const maxNeed = Array(8).fill(Number.POSITIVE_INFINITY);

    const usableLevels = getUsableLevels(levels);
    if (!usableLevels.length) {
      alert("没有可用材料等级，请提高至少一个属性的 Level。\n当前规则: 只能使用 <= 最高 Level 的材料。\n");
      return;
    }

    let selectedLevel = null;
    let result = null;
    // 喂养时间估算用的材料矩阵：单等级模式取该等级矩阵，pick 模式取混合矩阵
    let feedingMatrix = null;
    // 单次点击的所有求解共享同一预算，避免逐级重试把总时长放大
    const deadline = Date.now() + SOLVE_TIME_BUDGET_MS;

    if (modeSelect.value === "manual") {
      const manualLevel = parseNonNegativeInt(manualLevelSelect.value, 10);
      if (!usableLevels.includes(manualLevel)) {
        alert(`手动选择的 Level ${manualLevel} 材料当前不可用。可用等级: ${usableLevels.join(", ")}`);
        return;
      }
      selectedLevel = manualLevel;
      feedingMatrix = MATERIAL_LEVEL_DATA[selectedLevel];
      result = solveMinimumWithinBounds(minNeed, maxNeed, feedingMatrix, deadline);
    } else if (modeSelect.value === "pick") {
      if (pickedMaterials.size === 0) {
        alert("请先点击「选择材料」勾选可获取的材料。");
        return;
      }

      // 为每种材料类型选取最高可用等级
      const bestLevelForType = getBestLevelForPickedTypes(usableLevels);

      const typesPicked = Object.keys(bestLevelForType).map(Number);
      // 勾选的材料等级全部高于当前可用等级时，bestLevelForType 会被过滤空，
      // 若不在这里拦下，后面会误报「未勾选任何可提供点数增益的材料」
      if (typesPicked.length === 0) {
        alert(
          "已勾选的材料等级均高于当前属性最高 Level，暂无可用材料。\n\n" +
            "请提高任一属性的 Level，或改选更低等级的材料。"
        );
        return;
      }

      // 检查是否有属性对应的所有材料类型均未被勾选
      const missingAttrs = [];
      for (let j = 0; j < 8; j++) {
        // 属性 j 可由哪些材料类型提供？
        // 遍历所有材料类型 i, 若任一勾选类型的该属性值 >0 则 OK
        let canSupply = false;
        // 先看已勾选类型的最高等级是否能提供该属性
        for (const typeIdx of typesPicked) {
          const lv = bestLevelForType[typeIdx];
          const matrix = MATERIAL_LEVEL_DATA[lv];
          if (matrix && matrix[typeIdx] && matrix[typeIdx][j] > 0) {
            canSupply = true;
            break;
          }
        }
        if (!canSupply) {
          // 再检查是否还有任何等级的该类型材料被勾选（有勾选但属性0也正常）
          // 该属性完全无任何材料可提供
          missingAttrs.push(ATTR_NAMES[j]);
        }
      }

      if (missingAttrs.length === 8) {
        alert("未勾选任何可提供点数增益的材料，无法计算。");
        return;
      }

      if (missingAttrs.length > 0) {
        alert(`以下属性无任何已勾选的材料能提供点数: ${missingAttrs.join(", ")}\n请勾选对应材料后重试。`);
        return;
      }

      // 构造自定义矩阵：行 i 使用 bestLevelForType[i] 等级的数据
      const customMatrix = [];
      for (let i = 0; i < 8; i++) {
        const lv = bestLevelForType[i];
        if (lv !== undefined) {
          customMatrix.push(MATERIAL_LEVEL_DATA[lv][i]);
        } else {
          // 未勾选该类型 → 全零行
          customMatrix.push(Array(8).fill(0));
        }
      }

      feedingMatrix = customMatrix;
      result = solveMinimumWithinBounds(minNeed, maxNeed, customMatrix, deadline);
      if (result) {
        selectedLevel = null; // 混合等级，不显示单一等级
      }
    } else {
      const candidates = usableLevels.slice().sort((a, b) => b - a);
      for (let i = 0; i < candidates.length; i++) {
        const lv = candidates[i];
        const candidateMatrix = MATERIAL_LEVEL_DATA[lv];
        const candidateResult = solveMinimumWithinBounds(minNeed, maxNeed, candidateMatrix, deadline);
        if (candidateResult) {
          selectedLevel = lv;
          feedingMatrix = candidateMatrix;
          result = candidateResult;
          break;
        }
      }
    }

    // 超时结果归一化：带可行解的保留并标注，连可行解都没有的才整体放弃
    const budgetSeconds = Math.round(SOLVE_TIME_BUDGET_MS / 1000);
    let partialSolution = false;
    let timedOutNoSolution = false;
    if (result && result.timedOut) {
      if (Number.isFinite(result.bestCount)) {
        partialSolution = true;
      } else {
        timedOutNoSolution = true;
        result = null;
      }
    }

    if (timedOutNoSolution) {
      resultCard.hidden = true;
      // 与「无可行解」分支保持一致：清空上一次的残留结果，避免 DOM 里留着旧数据
      bestCountEl.textContent = "-";
      selectedLevelEl.textContent = "-";
      timeEstimateEl.textContent = "-";
      usageBody.innerHTML = "";
      overflowGrid.innerHTML = "";
      alert(
        `计算超时：未能在 ${budgetSeconds} 秒内找到可行解。\n\n` +
          "请检查各属性的 Max 与 Limit 差值是否过大。"
      );
      return;
    }

    resultCard.hidden = false;

    if (!result) {
      bestCountEl.textContent = "无可行解";
      selectedLevelEl.textContent = "无";
      timeEstimateEl.textContent = "无";
      // 清空上一次的残留结果
      usageBody.innerHTML = "";
      overflowGrid.innerHTML = "";
      return;
    }

    // 构建材料名称列表（pick 模式使用最佳等级的混合，否则使用单一等级）
    let materialNames;
    if (modeSelect.value === "pick") {
      const bft = getBestLevelForPickedTypes(usableLevels);
      materialNames = [];
      for (let i = 0; i < 8; i++) {
        if (bft[i] !== undefined) {
          const names = getMaterialNamesForLevel(bft[i]);
          materialNames.push(names[i]);
        } else {
          materialNames.push("（未选择）");
        }
      }
      const usedLevels = Object.values(bft).filter(Boolean);
      const levelStr = usedLevels.length ? [...new Set(usedLevels)].sort((a, b) => a - b).join("/") : "无";
      selectedLevelEl.textContent = `${levelStr} (混合)`;
    } else {
      materialNames = getMaterialNamesForLevel(selectedLevel);
      selectedLevelEl.textContent = `Level ${selectedLevel}`;
    }

    bestCountEl.textContent = partialSolution
      ? `${result.bestCount}（未证明最优）`
      : `${result.bestCount}`;

    const timeEstimate = estimateFeedingTime(limits, feedingMatrix, result.bestChoice);
    if (timeEstimate !== null) {
      timeEstimateEl.textContent = formatMinutes(timeEstimate);
    } else {
      timeEstimateEl.textContent = "无";
    }

    usageBody.innerHTML = "";
    materialNames.forEach((name, i) => {
      if (result.bestChoice[i] <= 0) {
        return;
      }
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${name}</td><td>${result.bestChoice[i]}</td>`;
      usageBody.appendChild(tr);
    });

    if (!usageBody.children.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = "<td>无</td><td>0</td>";
      usageBody.appendChild(tr);
    }

    const overflows = rows.map((row, idx) => row.limit + result.finalAdd[idx] - row.max);
    overflowGrid.innerHTML = overflows.map((v, idx) => {
      let cls = "color-ok";
      if (v > 0 && v <= 5) cls = "color-warn";
      else if (v > 5) cls = "color-danger";
      return `<div class="overflow-badge ${cls}"><span class="badge-attr">${ATTR_NAMES[idx]}</span><span class="badge-val">${v > 0 ? "+" : ""}${v}</span></div>`;
    }).join("");

    if (partialSolution) {
      alert(
        `计算超时：未能在 ${budgetSeconds} 秒内证明这是最少素材。\n\n` +
          `已展示当前找到的最优解：${result.bestCount} 个素材（实际最少可能更少）。`
      );
    }
  }

  // 初始化材料等级下拉与模式可见性
  syncModeVisibility();
  renderManualLevelOptions(true);
  syncModeHint(false);
}

(function main() {
  initNeedPage();
})();