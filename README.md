# 棱镜 MBTI Pro（v2）· 五维人格探索量表

一个纯前端的自我探索测试静态网站。中文界面，移动端优先，无构建、无运行时依赖，双击 `index.html` 即可使用。

> 本测试**基于 MBTI 理论**，是非官方测试，与 MBTI 官方机构无关，也不是科学诊断或医疗建议。完整量表设计、计分规则与声明见可阅读版 [`docs/methodology.html`](docs/methodology.html)（源文档 [`docs/methodology.md`](docs/methodology.md)）；心理测量学工具与常模建设方案见 [`docs/psychometrics.md`](docs/psychometrics.md)（当前无真实常模，详见文档）。

## 如何打开

**方式一：直接双击**

双击 `index.html`，用 Chrome、Edge、Safari 或 Firefox 等现代浏览器打开即可。页面不依赖网络、后端或构建步骤。`data.js`、`data-deep.js`、`app.js`、`styles.css` 需与 `index.html` 放在同一目录。

> 个别浏览器会限制 `file://` 页面使用 `localStorage`。如果刷新后进度或解锁状态没有保留，改用本地静态服务器即可。

**方式二：本地静态服务器**

在本目录执行：

```bash
python -m http.server 8000
```

然后访问 <http://localhost:8000>。也可以使用任意静态文件服务器，不需要安装依赖。

## 玩法与功能（v2）

- **首页**：介绍 70 题 / 5 级量表 / 约 10 分钟 / 5 个维度与 22 个子维度；保留「开始测试」「继续上次测试」「查看上次结果」「清除进度」。
- **5 级量表**：每题从「非常不同意 / 不同意 / 不确定 / 同意 / 非常同意」中选择（作答值 1–5）。
- **分页答题**：每页 5 题，共 14 页。显示进度条、页码（如 `第 3 / 14 页`）与题号范围（如 `11–15 / 70`）。
  - 「下一页」前必须答完本页；有未答题时提示具体题号（如「本页还有 2 题未作答：第 6、8 题」），不翻页。
  - 可以点「上一页」回去修改答案，修改后会重新计分。
  - 每页答完后不会自动跳页，由你点击按钮翻页。
  - 键盘：Tab 聚焦选项后用方向键选择（原生单选组），也可按数字键 `1`–`5` 为当前聚焦/正在作答的题目选择；键盘作答不会自动跳页。
- **进度保留**：答案、当前页与完成状态写入 `localStorage`；刷新后自动续答；返回首页后可「继续上次测试」或「查看上次结果」；答题页右上角可「清除进度」。
- **计分**：5 个维度 = EI、SN、TF、JP 四个经典维度 + AT 心态（A 坚定 / T 敏感），22 个 facet 各 3 道计分题，另加 2 对一致性配对题，共 70 题。
  - 每个 facet 至少 1 道反向题（当前题库恰好每 facet 1 道，共 22/66 ≈ 1/3）。
  - 维度与 facet 百分比、强度分档（双倾向 / 轻微 / 中等 / 明显）、类型码（如 `ENTJ-A`、`ENTJ-T`，32 型）与一致性指数严格按 PRD §2 计算，详见 [`docs/methodology.html`](docs/methodology.html)（源文档 [`docs/methodology.md`](docs/methodology.md)）。
  - 某维度为「双倾向」时不隐藏百分比，并标注「双倾向：略偏 X，可归为 X 型」。
  - 一致性指数 `D`（0–8）：`D ≤ 1` 高、`2–3` 中、`≥ 4` 低；低时提示「作答一致性偏低，结果可能有波动，建议重测」，但不阻断出结果。
- **结果页 · 免费层**：类型码（含 `-A` / `-T` 后缀）、基础类型名与昵称、约 200 字基础描述、5 个维度的百分比条/强度分档/双倾向标注、一致性指数（含低一致性提示）、解锁入口、「全部 16 种基础类型」列表。
- **结果页 · 高级层（演示解锁）**：解锁后展示来自 `data-deep.js`（全局 `MBTI_DEEP`）的内容：
  - 22 个子维度的百分比、偏侧标注与解读（按维度分组）；
  - 类型深度内容 5 段：职业方向、成长建议、关系与沟通、学习与工作风格、压力与能量管理；
  - Identity A / T 说明；
  - 双倾向解读。
- **演示解锁**：点击「解锁完整报告」弹出说明「演示环境，不产生真实扣费」，确认后在本地保存解锁状态（`localStorage`），刷新后保持。解锁逻辑封装在 `app.js` 的 `UnlockService` 对象中（`requestUnlock` / `unlock` / `isUnlocked`），将来接入真实支付时替换其内部实现即可。
  - 如 `data-deep.js` 缺失或未加载，页面不会抛错：高级层会显示降级提示，并仍展示本次计算的 22 个子维度百分比。
- **分享**：复制包含类型码、五维百分比、一致性等级与页面链接的分享文案；优先 `navigator.clipboard`，失败降级到 `document.execCommand('copy')`，两者都失败时弹出已自动全选的手动复制对话框。
- **可访问性与响应式**：语义化按钮与原生单选组、`aria-pressed`/`aria-labelledby`/`role="group"`、进度条 `aria-valuenow/valuetext`、可见焦点样式、文本对比度 ≥ 4.5:1、控件边框 ≥ 3:1、`prefers-reduced-motion` 降级；360 / 390 / 1280 宽度无横向滚动；`file://` 与本地 `http://` 均可直接打开。

## 目录结构

```text
mbti-test/
├── index.html                 页面结构：首页 / 答题页 / 结果页（免费层 + 高级层）
├── styles.css                 全部样式、响应式布局与动效
├── data.js                    v2 题库（70 题 / 5 维 / 22 facet）、16 型基础文案与类型顺序
├── data-deep.js               高级层文案（全局 const MBTI_DEEP；前端2号维护）
├── app.js                     计分引擎（PrismScoring，纯函数）+ 页面流程、存储、解锁、分享
├── docs/
│   ├── methodology.html       可阅读版方法说明（样式与站点一致，站内链接指向此文件）
│   ├── docs.css               方法页专用样式（同目录引用，保证 file:// 下可加载）
│   ├── methodology.md         量表设计、计分规则、边界/一致性规则、非官方/非诊断声明（Markdown 源文档）
│   ├── psychometrics.md       心理测量学方法、工具用法、常模建设方案（后端一号维护）
│   └── PRD-v2.md              需求规格
├── tools/
│   ├── check-data.js          数据与计分校验脚本（无依赖）
│   ├── psychometrics.js       心理测量学分析工具（后端一号维护，无依赖）
│   ├── make-synthetic-responses.js  合成作答数据生成器（后端一号维护；仅用于跑通管线）
│   └── synthetic-responses.json     合成示例数据（非真实样本）
├── README.md
└── screenshots/               v1 历史截图（v2 界面以实际运行页面为准）
```

## 数据组织

### `data.js`

- `DIMENSIONS`：5 个维度（`key`、`title`、`left`/`right`、中文名与提示）。`EI`、`SN`、`TF`、`JP` 组成基础类型字母，`AT` 生成 `-A`/`-T` 后缀。
- `FACETS`：22 个 facet（`id`、`dim`、`name`、`pole`）。
- `QUESTIONS`：70 道题目，按最终展示顺序排列：
  - 计分题：`{ id, text, facet, reversed }`；每个 facet 3 题，至少 1 题 `reversed: true`；
  - 一致性配对题：`{ id, text, consistencyPair: 1|2, reversed }`，不设 `facet`，不计入任何维度/facet；
  - 同一 facet 的 3 题分散在不同页，2 对一致性题分别位于不相邻、不同页的位置。
- `MBTI_TYPES`：16 种基础类型的 `name`、`nickname`、`desc`。
- `TYPE_ORDER`：结果页「全部 16 种基础类型」的展示顺序。

### `data-deep.js`（全局 `const MBTI_DEEP`）

按 PRD §5 契约提供高级层全部文案：`facets`（22 个 key 与 `FACETS` 一一对应，含 `name`、`desc`）、`identity.A/T`（`name`、`desc`）、`types`（16 个基础类型 × `career/growth/relationship/learning/stress` 五段）。本文件由前端2号维护，本仓库的 `tools/check-data.js` 会校验其完整性、字数范围与禁用表述。

## 本地存储

| Key | 位置 | 作用 |
| --- | --- | --- |
| `prism-mbti-state-v2` | `localStorage` | 答案数组、当前页、是否已完成 |
| `prism-mbti-quizzing-v2` | `sessionStorage` | 当前标签页是否处于答题流程，用于刷新后续答 |
| `prism-mbti-unlock-v2` | `localStorage` | 演示解锁状态（`'1'` 表示已解锁） |

- 使用全新的 v2 key，不迁移 v1（`prism-mbti-state-v1`）数据。
- 点击「清除进度」或结果页「重新测试」会重置作答状态。
- **产品决策（购买语义）**：演示解锁状态在「清除进度」/「重新测试」后均**保留**，不随作答进度重置；如需重新体验未解锁状态，可在浏览器开发者工具中删除 `prism-mbti-unlock-v2`。
- `file://` 与 `http://` 属于不同来源，两种方式打开时进度与解锁状态互不相通。

## 脚本用法

所有脚本均为 Node 无第三方依赖，需 Node.js 16+。

### 数据与计分校验

```bash
node tools/check-data.js                 # 默认读取项目根目录的 data.js、data-deep.js、app.js
node tools/check-data.js path/to/data.js # 显式指定 data.js（同目录需有 data-deep.js 与 app.js）
```

校验内容：

1. 题库结构：70 题、66 计分题 + 2 对配对题、5 维、22 facet 与 PRD 表一一对应、每 facet 3 题且至少 1 道反向题、反向题占比约 1/3、同一 facet 分散在不同页、配对题不相邻且不同页。
2. 基础 16 型文案与 `TYPE_ORDER` 完整。
3. 直接加载 `app.js` 的 `PrismScoring` 验算公式：facet/维度百分比、百分比合计 100、强度分档边界、双倾向标注、一致性指数两种措辞模式与高/中/低等级、反向题计分、配对题不计入维度/facet。
4. 用真实答题向量构造 32 种类型（16 × A/T）各一组答案并逐一验证可达；构造边界/双倾向/一致性低场景验证结果对象。
5. `MBTI_DEEP` 完整性：22 facets、identity A/T、16 types × 5 段非空，字数范围（facet 40–80、identity 80–140、类型每段 120–220）。
6. 禁用词扫描：覆盖 `MBTI_TYPES`（name / nickname / desc）、`MBTI_DEEP` 全部文案字段、`QUESTIONS[].text` 与 `DIMENSIONS` 的 `title / leftName / rightName / leftHint / rightHint`，含官方机构类表述、轻量医疗/诊断词表与绝对化词表。

当前输出（退出码 0）：

```text
数据校验通过：70 题（66 计分题 + 4 配对题）/ 5 维 / 22 facet / 32 型全部可达；分档、双倾向、一致性公式与场景用例通过；MBTI_DEEP 完整性通过（22 facets / 16 types × 5 段 / identity A、T）；禁用词扫描覆盖 MBTI_TYPES、MBTI_DEEP、QUESTIONS[].text 与 DIMENSIONS 文案（含医疗/绝对化词表）。共执行 2419 项检查。
```

pre-commit 示例（说明性，不需要额外安装依赖）：

```bash
# .git/hooks/pre-commit
node tools/check-data.js || exit 1
```

### 心理测量学工具（后端一号维护）

```bash
# 生成明确标注“合成/模拟数据，非真实样本”的测试作答（默认 120 人，seed 42）
node tools/make-synthetic-responses.js --out tools/synthetic-responses.json --n 120 --seed 42

# 对作答 JSON 计算 Cronbach's α、题总相关、分半信度、维度间相关等
node tools/psychometrics.js tools/synthetic-responses.json
node tools/psychometrics.js tools/synthetic-responses.json --json --out report.json
```

> 当前真实常模样本量为 0，`tools/synthetic-responses.json` 是**合成/模拟数据**，仅用于跑通分析管线；基于合成数据的任何数值都不得当作真实信度或常模。方法与 schema 见 [`docs/psychometrics.md`](docs/psychometrics.md)。

## 自测与验收记录（v2）

- `node tools/check-data.js` 退出码 0，共 2419 项检查通过（含 32 型可达、分档/双倾向/一致性公式与真实向量场景、MBTI_DEEP 完整性、MBTI_TYPES / MBTI_DEEP / QUESTIONS[].text / DIMENSIONS 禁用词扫描）。
- 真实浏览器（Chrome 158 headless）自动化流程验证：
  - 首页 → 答题 14 页 → 结果页完整流程可用；未答完「下一页」提示未答题号且不翻页；填空后无自动跳页。
  - 刷新续答保留答案与页码；回退改答后重新计分（JP 由 57% 轻微 → 50% 双倾向）。
  - 双倾向 + 低一致性场景：4 个维度标注「双倾向：略偏 X，可归为 X 型」，一致性 `D = 4` 显示「低」与「作答一致性偏低，结果可能有波动，建议重测」，不阻断结果。
  - 演示解锁：取消不改变状态；确认后写入 `prism-mbti-unlock-v2`，刷新后保持；高级层展示 22 个 facet 解读、5 段深度内容、Identity 说明与双倾向解读，内容来自 `data-deep.js`。
  - 分享失败兜底弹窗自动全选可复制文案；清除进度不影响解锁状态。
  - 360 / 390 / 1280 视口下首页、答题页、结果页（免费层与高级层）`scrollWidth` 均等于视口宽度，无横向滚动、无越界元素。
  - `file://` 与本地 `http://` 两种方式打开均完成全流程并零控制台报错。
- 对比度抽查：正文文本对 ≥ 5.0:1，主按钮白字/钴蓝 7.8:1，危险提示 7.1:1，控件边框对背景 4.0:1（均满足文本 ≥ 4.5:1、控件边框 ≥ 3:1）。
- 复审低优先项复测：345 / 360 / 390 宽度下答题页 25 个选项文字均在按钮内（345px 内容区单行显示、无溢出）且页面无横向滚动；解锁弹窗与复制兜底弹窗 Tab / Shift+Tab 在弹窗内循环、Esc 关闭并回焦触发按钮；未答完点下一页会高亮并聚焦首个缺失题目的可见文本。
- 复审 M-1 复测：`docs/methodology.html` 改为引用同目录 `docs.css`（不再跨父目录引用 `../styles.css`）。在 `file://` 与 `http://` 两种方式下，390 / 360 / 1280 视口均确认 `docs.css` 生效（背景、标题、提示框、表格与代码块样式正常）、`scrollWidth` 等于视口宽度、无横向滚动、控制台零报错。

## 已知限制

- MBTI 是一种自我了解的框架，不是科学诊断；本测试是非官方测试，与 MBTI 官方机构无关，也不能替代专业心理评估。
- 当前没有真实常模、重测信度或效度数据（真实样本 n = 0）；`docs/psychometrics.md` 描述建设方案与工具。
- 纯静态站点没有后端，答案、进度与演示解锁状态只保存在当前浏览器；换设备或清理浏览器数据后不会同步。
- 演示解锁仅用于展示信息架构，不产生真实扣费，也不代表真实付费产品已上线。
- 分享文案中的链接来自当前页面地址。直接双击打开时是本地 `file://` 路径，不适合发给别人；部署到任意静态托管后即可分享。
- 剪贴板 API 需要安全上下文或浏览器授权；被拒绝时会自动使用 `execCommand` 降级方案，两者都不可用时会弹出已自动选中的手动复制对话框。
- 极旧的浏览器可能不支持 `svh`、`clamp()`、`<dialog>` 等现代特性；页面在近年 Chrome、Edge、Safari、Firefox 中测试正常。
