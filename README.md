# Mount Planner (WynnCraft)

WynnCraft 坐骑属性规划小工具：根据当前坐骑的 `Level / Limit / Max` 计算升满所需的最少素材。

## 使用

直接用浏览器打开 `index.html` 即可（纯静态页面，无需构建或服务器）。

1. 在左侧属性表填写 8 项属性的 **Level / Limit / Max**；
2. 也可以直接在右侧「**Wynntils 坐骑导入**」框中粘贴 Wynntils 分享的坐骑编码，自动填充整张表；
3. 选择材料模式后点击「计算最少素材」。

支持用「复制链接」把当前配置生成分享链接。

## Wynntils 坐骑导入

支持两种形式（两者等价）：

- **聊天栏形式**：在游戏内用 Wynntils 分享坐骑后复制到的那串「怪异字符」（Unicode 补充私有区 A/B 码位），后面可带 ` "名字"` 后缀；
- **Base64 形式**：同样字节的 Base64 编码。

解析逻辑位于 `mount-codec.js`，依据 Wynntils 官方 [ENCODING_STANDARD.md](https://github.com/Wynntils/Wynntils/blob/HEAD/docs/ENCODING_STANDARD.md)（编码版本 1–4，当前为 v4）：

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

## 测试

```bash
node tests/codec.test.js
```

测试向量由 `tests/fixtures/generate-vectors.py` 独立生成（直接依据 Wynntils 规范实现，与被测 JS 解码器互不共享代码），因此两边的结果一致具有交叉验证意义：

```bash
python3 tests/fixtures/generate-vectors.py   # 重新生成 mount-vectors.json
```

覆盖范围：8 个合法向量（Horse / Wyvern / Adasaur、奇数补位字节、varint 大数值、零值与边界）、5 个必须拒绝的非法向量、1 个只告警不拒绝的向量，以及 Wynntils 官方 `TestEncodedByteBuffer` 的文本层用例。

## 历史

早期版本使用 Tesseract.js 对游戏截图做 OCR 识别；该方案识别准确率有限且体积较大，现已移除，改为解析 Wynntils 的坐骑编码。
