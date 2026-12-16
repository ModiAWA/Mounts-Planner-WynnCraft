# Mount Planner (WynnCraft)

WynnCraft 坐骑属性规划小工具：根据当前坐骑的 `Level / Limit / Max` 计算升满所需的最少素材，
并给出该方案下「最短喂养时间」与推荐喂养顺序。

## 使用

直接用浏览器打开 `index.html` 即可（纯静态页面，无需构建或服务器）。

1. 在左侧属性表填写 8 项属性的 **Level / Limit / Max**；
2. 也可以直接在右侧「**Wynntils 坐骑导入**」框中粘贴 Wynntils 分享的坐骑编码，自动填充整张表；
3. 选择材料模式后点击「计算最少素材」；
4. 如果持有时间试炼奖励的 Kibble，可在右侧「Kibble」中填写数量，规划器会在能减少喂养次数时采用。

支持用「复制链接」把当前配置生成分享链接：8 行 × 3 字段编码为带 `v2-` 前缀的
96 个十六进制字符（共 99 字符）写入 URL hash，单个数值可表示 `0-65535`。
**旧版 48 字符的链接仍然兼容**——新版靠前缀区分，不会把旧链接或被截断的新链接混为一谈。

分享链接受这些约束，不满足时点「复制链接」会提示具体是哪个属性：
数值必须是 `0-65535` 的整数（`1e4` 会按 10000 处理，`1.5` / `-5` / 空值 / 超出范围都会被拒绝）。
链接末尾被聊天软件附加的标点或不可见字符会被自动忽略；
旧版链接还额外容忍尾部粘连的字母/数字（旧实现本来就会忽略第 48 位之后的内容）。

「计算最少素材」设有 12 秒的时间预算：极少见的数值组合（例如 Max 与 Limit 差值很大）
会让搜索空间爆炸。超时时如果已经找到可行解，会展示该解并标注「未证明最优」；
连可行解都没找到才提示计算超时。这样正常配置不受影响，病态输入也不会让页面卡死。
如果本次有 Kibble，会从总预算中给含 Kibble 的第二轮至少预留约 2 秒；第二轮超时同样会
把结果标成「未证明最优」，不会误报 Kibble 没有改善。

## 最短喂养时间与顺序

喂养耗时由「当前平均 Limit」决定：`ceil(8 项 Limit 之和 / 8)` 查时间表
（平均 Limit 20 时 6 小时封顶）。每喂一次，材料点数会加到各项 Limit，
但**单项 Limit 不会超过该项 Max**；超出部分不再抬高平均 Limit。

因此同一个素材方案换一个喂养顺序，总耗时可能不同：

- 平均 Limit 较低时，优先喂增益小、或会让平均 Limit 升得慢的材料；
- Kibble 的耗时是普通材料的 4/3（平均 Limit 20 时 8 小时，低于 20 时同样 ×4/3），
  排在高耗时阶段会明显更贵；
- 平均 Limit 一旦达到 20，之后每次喂养都是 6 小时（Kibble 8 小时），剩余顺序不再影响总时间。

结果页会给出逐步的「当前平均 Limit + 本次耗时」。该时间是**对页面展示的这份最少素材方案**
按最优顺序计算的结果，不是重新搜索“用更多低阶材料换更短时间”的全局时间最优方案。
如果当前平均 Limit 已达到 20，结果页不再展示逐条喂养顺序，只说明剩余次数和固定耗时
（普通材料 6 小时 / Kibble 8 小时）；若起始低于 20，则只列出达到 20 之前需要排序的步骤，
之后的固定耗时步骤折叠成一句说明。

### Kibble（2.2.5 时间试炼奖励）

只有 Hearty Kibble 系列会提升 Limit：

| 物品 | 每次 Limit | 耗时 | 解锁条件 | 其它 |
|------|------------|------|----------|------|
| Hearty Kibble | 全属性 +2 | 普通材料的 4/3（实测） | 最高 Level ≥ 0 | 能量 +80 |
| Hearty Kibble II | 全属性 +4 | 普通材料的 4/3（实测） | 最高 Level ≥ 50 | 能量 +80 |
| Hearty Kibble III | 全属性 +6 | 普通材料的 4/3（实测） | 最高 Level ≥ 100 | 能量 +80 |

Hearty Kibble 的 tooltip 没有 Required Trait Level 行，按 0 处理。
**+2/+4/+6、8 小时与 0/50/100 均已由游戏 tooltip 确认；4/3 耗时系数已实测确认。**

每档最多填写 100 个，默认值也是 100（按库存充足处理），填 0 可关闭。
单次只使用**最高可用档**作为第 9 种材料（8 种普通材料 + 1 种 Kibble）；
低档即使填了数量也不参与。没有可用 Kibble 时仍按 8 种材料计算。
规划器会先算不含 Kibble 的最少素材方案，再算含 Kibble 的方案；只有 Kibble 能严格减少
喂养次数时才采用。不做“全部等次数配方”的枚举：页面展示的是其中一个最少素材方案，
喂养时间是该方案内的最优顺序，不保证在所有同等素材数的配方里时间最短。

「复制链接」只编码 8 行 `Level / Limit / Max`，不包含 Kibble 数量（Kibble 是对应坐骑的消耗品，
按本地缓存保存）。
Kibble 缓存键已升级为 `mount_kibble_counts_v2`：旧版默认的全 0 缓存会被忽略并回到新默认 100；
旧版里明确填过非 0 数量的会迁移过来。

其它 Kibble 不提升 Limit，因此未纳入计算。按游戏内 tooltip（2026-12）：

- **Golden Blend**：Eating Time 1 day，Required Trait Level 100，All Traits Max +1；
- **Nosweat Nuggets**：Eating Time 6 hours，Required Trait Level 10，All Traits Level +3；
- **Sugarcrunch Kibble**：Eating Time 3 minutes，无 Required 行（按 0），无属性增益，Energy Bar +40；
- **Sugarcrunch Kibble II**：Eating Time 3 minutes，Required Trait Level 100，无属性增益，Energy Bar +100。

WynnMounts 1.3.0 对 Golden Blend / Nosweat Nuggets / Sugarcrunch 的旧字段与游戏 tooltip
不一致，以上均按游戏 tooltip 校正。

数据来源：基础时间表来自 Wynncraft Wiki 的 Mounts / Feeding Time 表；Hearty 的 +2/+4/+6、
8 小时与 0/50/100 已由游戏 tooltip 确认；低于平均 Limit 20 的 4/3 系数已由游戏内实测确认；
Golden Blend / Nosweat Nuggets / Sugarcrunch 的说明按游戏 tooltip 校正。
由于低平均 Limit 时普通材料时间是 5/15/30 分钟，×4/3 后会出现 6 分 40 秒这类零头，
结果按秒精确显示。

### 边练边喂（独立模式）

材料模式新增「边练边喂（允许训练解锁，按最短时间）」：

- 训练免费，可随时把某项当前值练到其当前 Limit；可喂材料等级由**当前 8 项 Limit 的最大值**
  决定，喂高 Limit 后会解锁更高等级材料；
- 目标改为**最短喂养总时间**（不是先最少素材）；使用加权 A* 搜索，限时 8 秒/状态数上限，
  结果会标注「未证明最优」；预算耗尽时会从进度最好的状态贪心补完；
- 结果同时展示训练步骤与喂养步骤；训练不计入喂养时间；
- Kibble 仍按填写数量参与，并随当前最高 Limit 动态使用最高可用档；
- 普通材料不套用旧模式「每行最多 20 个」的搜索边界（游戏本身没有这个限制），
  搜索规模由时间/状态预算控制。

例如 `1/10/30 × 8`（关闭 Kibble）按当前矩阵和时间表可找到约 **36 小时 36 分钟**的
10 次喂养方案（加权搜索，未证明最优）；手算的 44:36 对应其中一种较慢顺序，
允许 Lv20 过渡后还能进一步优于 44:36。

## Wynntils 坐骑导入

支持两种形式（两者等价）：

- **聊天栏形式**：在游戏内用 Wynntils 分享坐骑后复制到的那串「怪异字符」（Unicode 补充私有区 A/B 码位），后面可带 ` "名字"` 后缀；
- **Base64 形式**：同样字节的 Base64 编码。

解析逻辑位于 `mount-codec.js`，依据 Wynntils 官方 [ENCODING_STANDARD.md](https://github.com/Wynntils/Wynntils/blob/HEAD/docs/ENCODING_STANDARD.md)。
官方文档只定义了 v4（版本字节 `0x03`）；本工具接受版本字节 `0x00`–`0x03`，并按 v4 的坐骑块布局解析：

| 块 | id | 说明 |
|----|----|------|
| Start | `0x00` | 版本字节 |
| Type | `0x01` | 物品类型，坐骑为 `0x05` |
| Mount Type | `0x10` | 0 Horse / 1 Wyvern / 2 Adasaur |
| Mount Potential | `0x11` | varint（zigzag） |
| Mount Color | `0x12` | 主色、副色 id（可选块） |
| Mount Energy | `0x13` | 当前 / 最大能量 |
| Mount Stats | `0x14` | 每项属性的当前值与上限 |
| Mount Stats Max | `0x15` | 估算标记 + 每项属性的最大值 |
| End | `0xFF` | 结束 |

坐骑的 **Jump Height**（非 Wyvern）会映射到规划表的 **Altitude** 一栏。

### 校验策略

解析时按官方 Mount Checks 处理，分两类：

- **拒绝导入**（数据不可能由正常游戏产生）：物品类型不是坐骑、缺必需块、属性数量/集合不符、
  数值越界（属性 `0-10000`、潜力 `0-80000`）、`current > cap > max`、颜色出现在该坐骑不允许的槽位。
- **仅提示、仍导入**（不影响规划计算）：潜力与属性上限之和不一致、最大值为游戏内估算值、
  颜色 id 不在内置颜色表里（按规范视为 unknown）。

颜色表是内置的静态副本；Wynntils 新增颜色时会被当作 unknown 处理并给出提示，不会阻塞导入。

## 测试

```bash
node tests/codec.test.js        # Wynntils 坐骑编码解码
node tests/share-link.test.js   # 分享链接编解码（含旧格式兼容）
node tests/feeding-time.test.js # 喂养时间表、Max 截断、顺序最优性（含穷举对拍）
node tests/train-planner.test.js # 边练边喂模式（训练解锁、步骤合法性、超时回退）
```

测试向量由 `tests/fixtures/generate-vectors.py` 独立生成（直接依据 Wynntils 规范实现，与被测 JS 解码器互不共享代码），因此两边的结果一致具有交叉验证意义：

```bash
python3 tests/fixtures/generate-vectors.py   # 重新生成 mount-vectors.json
```

覆盖范围：8 个合法向量（Horse / Wyvern / Adasaur、奇数补位字节、varint 大数值、零值与边界）、6 个必须拒绝的非法向量，以及 Wynntils 官方 `TestEncodedByteBuffer` 的文本层用例。

## 部署提示

分享链接格式已在 `v2-` 前缀处变更：**新版链接需要新版页面才能打开**。
旧版页面（浏览器缓存的 `app.js`）遇到新链接不会崩溃，但会把 `v2-…` 当成旧格式解析，
得到错误的数值。因此 `index.html` 里的 `styles.css` 与五个脚本都带版本查询串
（当前为 `?v=9`）；**改动这些静态资源后需要同步提升该版本号**，否则用户可能继续使用旧缓存。

另外，`share-link.js`、`feeding-time.js` 与 `train-planner.js` 是新增文件，必须一并提交：
缺少 `share-link.js` 会让带 hash 打开页面因 `ShareLink is not defined` 而初始化中断，
缺少另外两个会分别导致时间/顺序显示为「无」或边练边喂模式无法使用。

## 历史

早期版本使用 Tesseract.js 对游戏截图做 OCR 识别；该方案识别准确率有限且体积较大，现已移除，改为解析 Wynntils 的坐骑编码。
