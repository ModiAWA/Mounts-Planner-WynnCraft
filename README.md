# Mount Planner (WynnCraft)

WynnCraft 坐骑属性规划小工具：根据当前坐骑的 `Level / Limit / Max` 计算升满所需的最少素材。

## 使用

直接用浏览器打开 `index.html` 即可（纯静态页面，无需构建或服务器）。

1. 在左侧属性表填写 8 项属性的 **Level / Limit / Max**；
2. 也可以直接在右侧「**Wynntils 坐骑导入**」框中粘贴 Wynntils 分享的坐骑编码，自动填充整张表；
3. 选择材料模式后点击「计算最少素材」。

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
```

测试向量由 `tests/fixtures/generate-vectors.py` 独立生成（直接依据 Wynntils 规范实现，与被测 JS 解码器互不共享代码），因此两边的结果一致具有交叉验证意义：

```bash
python3 tests/fixtures/generate-vectors.py   # 重新生成 mount-vectors.json
```

覆盖范围：8 个合法向量（Horse / Wyvern / Adasaur、奇数补位字节、varint 大数值、零值与边界）、6 个必须拒绝的非法向量，以及 Wynntils 官方 `TestEncodedByteBuffer` 的文本层用例。

## 部署提示

分享链接格式已在 `v2-` 前缀处变更：**新版链接需要新版页面才能打开**。
旧版页面（浏览器缓存的 `app.js`）遇到新链接不会崩溃，但会把 `v2-…` 当成旧格式解析，
得到错误的数值。因此 `index.html` 里的 `styles.css` 与三个脚本都带版本查询串
（当前为 `?v=4`）；**改动这些静态资源后需要同步提升该版本号**，否则用户可能继续使用旧缓存。

另外，`share-link.js` 是新增文件，必须一并提交，否则带 hash 打开页面会因
`ShareLink is not defined` 而初始化中断。

## 历史

早期版本使用 Tesseract.js 对游戏截图做 OCR 识别；该方案识别准确率有限且体积较大，现已移除，改为解析 Wynntils 的坐骑编码。
