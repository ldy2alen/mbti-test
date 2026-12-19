# 棱镜 MBTI Pro（v2.1）· 五维人格探索量表

一个纯前端的自我探索测试静态网站。中文界面，移动端优先，无构建、无运行时依赖，双击 `index.html` 即可使用。v2.1 完成了 Gemini 风格的全站视觉重做（干净浅色、大量留白、柔和圆角卡片与 pill 按钮、蓝紫粉渐变点缀），并把答题改为一页一题（共 70 屏）。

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

## 玩法与功能（v2.1）

- **首页**：介绍 70 题（一页一题）/ 5 级量表 / 约 10 分钟 / 5 个维度与 22 个子维度；保留「开始测试」「继续上次测试」「查看上次结果」「清除进度」。
- **5 级量表**：每题从「非常不同意 / 不同意 / 不确定 / 同意 / 非常同意」中选择（作答值 1–5）。
- **一页一题答题**：共 70 屏，每屏 1 题。
  - 顶部显示「第 N / 70 题」、已答数与进度条；大号题干；5 个大号触控选项卡片（原生单选语义，`role="radiogroup"` + `aria-labelledby`）。
  - **首次作答**：短暂反馈约 360ms（符合 300–450ms）后自动进入下一题，焦点移到新题题干。
  - **末题**：作答后不自动跳走，启用并聚焦「查看结果」按钮，由你明确点击查看结果。
  - **上一题 / 回退**：保留已选项；回去改答已答过的题后**停留在当前题**，用「下一题」继续；未作答当前题时「下一题」禁用，键盘 `→` 也会给出提示而不会跳过。
  - **键盘**：`1`–`5` 选择当前题答案；`←` / `→` 上一题 / 下一题；末题 `→` 将焦点移到「查看结果」。页面底部的键盘提示与实际行为一致。按住数字键产生的系统重复 `keydown`（`event.repeat`）会被忽略，不会在自动跳题后继续为后续题作答；`←` / `→` 的重复按键保持可翻题。键盘改答时若焦点在选项组内，焦点会跟随到新选中的单选输入，随后按 Space 不会改回旧值。
  - 切题后焦点移到题干（`:focus-visible` 可见焦点环），自动进入下一题后由读屏播报题干。
- **进度保留**：答案数组、当前题号（`current`，0–69）与完成状态写入 `localStorage`；刷新后从当前题续答；返回首页后可「继续上次测试（已答 X / 70）」或「查看上次结果」；答题页与首页可「清除进度」。
- **计分**：5 个维度 = EI、SN、TF、JP 四个经典维度 + AT 心态（A 坚定 / T 敏感），22 个 facet 各 3 道计分题，另加 2 对一致性配对题，共 70 题。
  - 每个 facet 至少 1 道反向题（当前题库恰好每 facet 1 道，共 22/66 ≈ 1/3）。
  - 维度与 facet 百分比、强度分档（双倾向 / 轻微 / 中等 / 明显）、类型码（如 `ENTJ-A`、`ENTJ-T`，32 型）与一致性指数严格按 PRD §2 计算，详见 [`docs/methodology.html`](docs/methodology.html)（源文档 [`docs/methodology.md`](docs/methodology.md)）。计分逻辑在 v2.1 中未改动。
  - 某维度为「双倾向」时不隐藏百分比，并标注「双倾向：略偏 X，可归为 X 型」。
  - 一致性指数 `D`（0–8）：`D ≤ 1` 高、`2–3` 中、`≥ 4` 低；低时提示「作答一致性偏低，结果可能有波动，建议重测」，但不阻断出结果。
- **结果页 · 免费层**：类型码（含 `-A` / `-T` 后缀）、基础类型名与昵称、约 200 字基础描述、5 个维度的百分比条/强度分档/双倾向标注、一致性指数（含低一致性提示）、解锁入口、「全部 16 种基础类型」列表（当前项带 `aria-current="true"`）。
- **结果页 · 高级层（演示解锁）**：解锁后展示来自 `data-deep.js`（全局 `MBTI_DEEP`）的内容：
  - 22 个子维度的百分比、偏侧标注与解读（按维度分组）；
  - 类型深度内容 5 段：职业方向、成长建议、关系与沟通、学习与工作风格、压力与能量管理；
  - Identity A / T 说明；
  - 双倾向解读。
- **演示解锁**：点击「解锁完整报告」弹出说明「演示环境，不产生真实扣费」，确认后在本地保存解锁状态（`localStorage`），刷新后保持。解锁逻辑封装在 `app.js` 的 `UnlockService` 对象中（`requestUnlock` / `unlock` / `isUnlocked`），将来接入真实支付时替换其内部实现即可。
  - 如 `data-deep.js` 缺失或未加载，页面不会抛错：高级层会显示降级提示，并仍展示本次计算的 22 个子维度百分比。
- **分享**：复制包含类型码、五维百分比、一致性等级与页面链接的分享文案；优先 `navigator.clipboard`，失败降级到 `document.execCommand('copy')`，两者都失败时弹出已自动全选的手动复制对话框。
- **视觉与设计 token（v2.1）**：
  - 方向：参考 Gemini 公开界面与 Material 3 Expressive 的浅色、留白、柔和圆角与 pill 按钮；只借鉴风格，全部图形、图标与文案均为原创，不使用 Google / Gemini 商标、logo 或版权素材。
  - 颜色：背景 `#faf9fb`、表面 `#ffffff`、柔面 `#f6f4fb`、主文字 `#1f1f1f`、次文字 `#444746`、辅助文字 `#5c5f6b`、主色 `#0b57d0`（悬停 `#0842a0`）、控件边框 `#747786`、淡分隔线 `#e6e3ef`、焦点环 `#0b57d0`、危险 `#b3261e` / `#8c1d18`。
  - 渐变点缀：文字/强调 `linear-gradient(112deg, #0b57d0, #7134d6, #b3204a)`；进度条与装饰 `linear-gradient(90deg, #1a73e8, #8a4ddb, #d24b78)`；柔和表面 `linear-gradient(135deg, #eff4ff, #f4efff, #fff1f5)`，仅用于小面积强调。
  - 圆角：卡片 24px、大容器 28px、选项 18px、小元素 14px、按钮与标签 pill（999px）。
  - 间距刻度：4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48 / 64px。
  - 字体层级：系统无衬线栈（含 PingFang SC / Noto Sans SC / Microsoft YaHei）；首页大标题 clamp(42–84px)、区块标题 26–36px、题目 21–29px、正文 15–17px、辅助 12.5–13.5px。
  - 阴影：`0 1px 2px rgba(31,31,31,.05), 0 1px 3px rgba(31,31,31,.04)`（轻）与 `0 4px 18px rgba(31,31,31,.06)`（卡片）；弹窗 `0 20px 56px rgba(31,31,31,.16)`。
  - 动效：视图/题目淡入上移 0.30–0.34s、进度条 0.32s、选中反馈 0.34s，统一 `cubic-bezier(.2,.7,.2,1)`；`prefers-reduced-motion: reduce` 下全部动画与过渡降到 0.01ms。
- **可访问性与响应式**：原生单选组语义与 `role="radiogroup"`、`role="progressbar"`（`aria-valuenow/valuemax/valuetext`）、题目状态 `role="status"` 实时播报、可见焦点、`role="img"` 坐标条、dialog 焦点陷阱与 Esc 回焦、文本对比度 ≥ 4.5:1、控件边框/焦点 ≥ 3:1、`prefers-reduced-motion` 降级；360 / 390 / 1280 宽度无横向滚动；`file://` 与本地 `http://` 均可直接打开。

## 目录结构

```text
mbti-test/
├── index.html                 页面结构：首页 / 答题页（一页一题） / 结果页（免费层 + 高级层）
├── styles.css                 全部样式、设计 token、响应式布局与动效
├── data.js                    v2 题库（70 题 / 5 维 / 22 facet）、16 型基础文案与类型顺序
├── data-deep.js               高级层文案（全局 const MBTI_DEEP；前端2号维护）
├── app.js                     计分引擎（PrismScoring，纯函数）+ 一页一题流程、存储、解锁、分享
├── docs/
│   ├── methodology.html       可阅读版方法说明（样式与站点一致，站内链接指向此文件）
│   ├── docs.css               方法页专用样式（同目录引用，保证 file:// 下可加载）
│   ├── methodology.md         量表设计、计分规则、边界/一致性规则、非官方/非诊断声明（Markdown 源文档）
│   ├── psychometrics.md       心理测量学方法、工具用法、常模建设方案（后端一号维护）
│   ├── PRD-v2.md              v2 需求规格（其余内容继续有效）
│   └── PRD-v2.1.md            v2.1 变更规格（视觉重做 + 一页一题）
├── tools/
│   ├── check-data.js          数据与计分校验脚本（无依赖；已同步一页一题 70 屏断言）
│   ├── psychometrics.js       心理测量学分析工具（后端一号维护，无依赖）
│   ├── make-synthetic-responses.js  合成作答数据生成器（后端一号维护；仅用于跑通管线）
│   └── synthetic-responses.json     合成示例数据（非真实样本）
├── screenshots/
│   ├── 01-home.png …           v1 历史截图（保留作历史对照）
│   └── v2.1/                   v2.1 多视口截图（390 / 360 / 1280 × 首页 / 答题 / 结果免费与高级 / 弹窗 / 方法页）
├── README.md
```

## 数据组织

### `data.js`

- `DIMENSIONS`：5 个维度（`key`、`title`、`left`/`right`、中文名与提示）。`EI`、`SN`、`TF`、`JP` 组成基础类型字母，`AT` 生成 `-A`/`-T` 后缀。
- `FACETS`：22 个 facet（`id`、`dim`、`name`、`pole`）。
- `QUESTIONS`：70 道题目，按最终展示顺序排列（一页一题，共 70 屏）：
  - 计分题：`{ id, text, facet, reversed }`；每个 facet 3 题，至少 1 题 `reversed: true`；
  - 一致性配对题：`{ id, text, consistencyPair: 1|2, reversed }`，不设 `facet`，不计入任何维度/facet；
  - 同一 facet 的 3 题互不相邻，2 对一致性题分别位于不相邻、相距较远的位置。
- `MBTI_TYPES`：16 种基础类型的 `name`、`nickname`、`desc`。
- `TYPE_ORDER`：结果页「全部 16 种基础类型」的展示顺序。

### `data-deep.js`（全局 `const MBTI_DEEP`）

按 PRD §5 契约提供高级层全部文案：`facets`（22 个 key 与 `FACETS` 一一对应，含 `name`、`desc`）、`identity.A/T`（`name`、`desc`）、`types`（16 个基础类型 × `career/growth/relationship/learning/stress` 五段）。本文件由前端2号维护，本仓库的 `tools/check-data.js` 会校验其完整性、字数范围与禁用表述。

## 本地存储

| Key | 位置 | 作用 |
| --- | --- | --- |
| `prism-mbti-state-v2` | `localStorage` | 答案数组、当前题号（`current`，0–69）、是否已完成 |
| `prism-mbti-quizzing-v2` | `sessionStorage` | 当前标签页是否处于答题流程，用于刷新后续答 |
| `prism-mbti-unlock-v2` | `localStorage` | 演示解锁状态（`'1'` 表示已解锁） |

- 使用全新的 v2 key，不迁移 v1（`prism-mbti-state-v1`）数据。
- 点击「清除进度」或结果页「重新测试」会重置作答状态；刷新页面时若仍在答题流程中，会从保存的当前题号续答。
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

1. 题库结构：70 题、66 计分题 + 2 对配对题、5 维、22 facet 与 PRD 表一一对应、每 facet 3 题且至少 1 道反向题、反向题占比约 1/3、一页一题共 70 屏（每屏恰好 1 题）、同一 facet 的 3 题互不相邻、配对题不相邻且不同屏。
2. 基础 16 型文案与 `TYPE_ORDER` 完整。
3. 直接加载 `app.js` 的 `PrismScoring` 验算公式：facet/维度百分比、百分比合计 100、强度分档边界、双倾向标注、一致性指数两种措辞模式与高/中/低等级、反向题计分、配对题不计入维度/facet。
4. 用真实答题向量构造 32 种类型（16 × A/T）各一组答案并逐一验证可达；构造边界/双倾向/一致性低场景验证结果对象。
5. `MBTI_DEEP` 完整性：22 facets、identity A/T、16 types × 5 段非空，字数范围（facet 40–80、identity 80–140、类型每段 120–220）。
6. 禁用词扫描：覆盖 `MBTI_TYPES`（name / nickname / desc）、`MBTI_DEEP` 全部文案字段、`QUESTIONS[].text` 与 `DIMENSIONS` 的 `title / leftName / rightName / leftHint / rightHint`，含官方机构类表述、轻量医疗/诊断词表与绝对化词表。

当前输出（退出码 0）：

```text
数据校验通过：70 题（66 计分题 + 4 配对题，一页一题共 70 屏）/ 5 维 / 22 facet / 32 型全部可达；分档、双倾向、一致性公式与场景用例通过；MBTI_DEEP 完整性通过（22 facets / 16 types × 5 段 / identity A、T）；禁用词扫描覆盖 MBTI_TYPES、MBTI_DEEP、QUESTIONS[].text 与 DIMENSIONS 文案（含医疗/绝对化词表）。共执行 2497 项检查。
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

## 自测与验收记录（v2.1，2026-12-19）

- `node tools/check-data.js`：退出码 0，2497 项检查通过（含 70 屏一页一题、同一 facet 不相邻、32 型可达、分档/双倾向/一致性、`MBTI_DEEP` 完整性与禁用词扫描）。
- **一页一题全流程实测（Chrome 158 headless，本地 http 与 file:// 各测一轮，46/46 断言通过）**：
  - 首次作答自动进入下一题：实测耗时约 370ms（多次运行 370–371ms，目标 300–450ms；代码常量 `ADVANCE_DELAY = 360`）；约 120ms 时仍停留在当前题并可见选中反馈；切题后焦点落在题干 `#questionText`。
  - 末题作答后停留第 70 题 800ms 以上不跳走，「查看结果」由禁用变为可用并获得焦点；点击后进入结果页并生成类型码（免费层显示、高级层隐藏，焦点落在类型码）。
  - 上一题回退保留已选项；改答后停留当前题并提示「已更新答案」；点击「下一题」或 `→` 继续。未作答当前题时「下一题」禁用，`→` 提示「请先为本题选择答案」且不跳题。
  - 键盘 `1`–`5` 选择并触发自动跳题；`←` / `→` 翻题；提示文案与实际行为一致（含末题「查看结果」说明）。
  - 刷新续答：答完第 1–2 题停在第 3 题时刷新，恢复为第 3 / 70 题（`current=2`）且已答 2 / 70；清除 `sessionStorage` 后首页显示「继续上次测试（已答 2 / 70）」，点击回到第 3 题。
  - 演示解锁：确认弹窗写入 `prism-mbti-unlock-v2`，刷新后保持并展示 22 个 facet、5 段深度内容；「清除进度」清空答题状态但保留解锁状态；「重新测试」同样不重置解锁。
  - 快照防御：构造第 11 题缺失但其余已答的状态点击「查看结果」，跳回第 11 题并提示「还有 1 题未作答」，不产生结果。
- **多视口截图（`screenshots/v2.1/`）**：390 / 360 / 1280 各自包含 `home`、`quiz`、`result-free`、`result-advanced`、`unlock-dialog`、`copy-dialog`、`docs` 共 7 张，合计 21 张。覆盖首页、答题（含选中态）、结果免费层、结果高级层、解锁弹窗、复制兜底弹窗与方法页。
- **无横向滚动（口径：视口内容宽 `document.documentElement.clientWidth`）**：桌面滚动条存在时 `window.innerWidth` 包含滚动条宽度，因此统一用 `clientWidth` 判断横向溢出（`scrollWidth <= clientWidth`）。Chrome 158 headless 实测（未隐藏滚动条）：390 与 360 视口共 14 个状态 `clientWidth = scrollWidth = 390/360`；1280 视口下答题页无纵向滚动时 `clientWidth = scrollWidth = 1280`，其余 6 个有纵向滚动的状态 `clientWidth = scrollWidth = 1265`（15px 滚动条），21/21 个状态 `scrollWidth === clientWidth`、无横向滚动；360 宽度下 5 个选项卡片文字均在按钮内、无溢出。
- **对比度实测（Chrome 158 计算样式 + WCAG 相对亮度公式）**：
  - 正文/标题：主文字 `#1f1f1f` / 背景 `#faf9fb` 15.70:1；次文字 `#444746` / `#faf9fb` 8.95:1；辅助文字 `#5c5f6b` / `#faf9fb` 6.06:1；链接 `#0b57d0` / `#faf9fb` 6.08:1；主按钮白字 / `#0b57d0` 6.39:1（悬停 9.14:1）；低一致性提示 `#8c1d18` / `#fce8e6` 7.74:1；选中选项文字 / 选中底色 ≥ 14.75:1；高级层 facet 解读 `#444746` / `#f6f4fb` 8.61:1。
  - 控件边框与焦点：控件边框 `#747786` 对白底 4.44:1、对页面底 4.23:1、答题选项边框实测 4.44:1；焦点环 `#0b57d0` 对白底 6.39:1、对页面底 6.08:1；选中数字白字 / `#0b57d0` 6.39:1（均 ≥ 3:1）。
- **可访问性专项**：`role="radiogroup"` + 原生 radio、`progressbar` 的 `aria-valuenow=1..70` / `valuemax=70` / `aria-valuetext`、`role="status"` 实时提示、16 型当前项 `aria-current="true"`；解锁弹窗 Tab / Shift+Tab 焦点循环且 Esc 关闭后回焦 `#unlockBtn`；`prefers-reduced-motion: reduce` 下动画与过渡时长实测 0.01ms；仅加载本地资源（http 25 个请求、file 22 个请求，外部请求 0）。
- **file:// 与 http 均可用**：两种方式均完成「首页 → 答题 → 自动跳题 → 刷新续答 → 结果页 → 演示解锁 → 方法页」并确认 `docs.css` 同目录加载生效（背景 `#faf9fb`、卡片圆角 28px、渐变提示框），控制台报错 0。
- v2 既有校验（计分公式、32 型可达、双倾向/低一致性、`MBTI_DEEP` 完整性、禁用词扫描、dialog 焦点陷阱、16 型当前项）全部继续通过；后端工具与 `data-deep.js` 未改动。
- **审查一号复审修复（2026-12-19）**：
  - **M-1**：`app.js` 数字键分支最前增加 `if (event.repeat) return;`（先于 `preventDefault` / `selectAnswer`）。合成 `repeat:true` 的 `keydown` 不写入答案、不启动自动跳题定时器（事件未被 `preventDefault`）；正常首次 `keydown` 仍作答并在约 370ms（实测 369.7–371.5ms）后跳题；按住数字键的后续 repeat 事件不会为 Q9 / Q10 写入答案；`←` / `→` 的 repeat 事件保持可翻题。
  - **低 3**：`syncChecked` 在 `activeElement` 属于选项组时把焦点移到新选中的 `input:checked`。键盘把 Q8 由 2 改为 5 后焦点落在 value=5 的 radio，随后按 Space 答案仍为 5；焦点在题干时数字键改答保持焦点在题干，不抢焦点。
  - **低 2**：`index.html` 不再硬编码 70（静态检索 0 处），进度文案改用 `data-question-count` 填充，`aria-valuemax` 由 `hydrateTotals()` 初始化；初始 DOM 实测显示「第 1 / 70 题」「已答 0 / 70」与 `aria-valuemax=70`。
  - **低 1**：见上方「无横向滚动」的 `clientWidth` 口径与 21 个状态实测数据。
  - **复审回归**：一页一题流程 46/46、复审专项 37/37、`node tools/check-data.js` 2497 项退出码 0、解锁/复制弹窗焦点循环、390/360/1280 无横向滚动、file:// 与 http 全流程、控制台 0 报错全部通过。

## 已知限制

- MBTI 是一种自我了解的框架，不是科学诊断；本测试是非官方测试，与 MBTI 官方机构无关，也不能替代专业心理评估。
- 当前没有真实常模、重测信度或效度数据（真实样本 n = 0）；`docs/psychometrics.md` 描述建设方案与工具。
- 纯静态站点没有后端，答案、进度与演示解锁状态只保存在当前浏览器；换设备或清理浏览器数据后不会同步。
- 演示解锁仅用于展示信息架构，不产生真实扣费，也不代表真实付费产品已上线。
- 分享文案中的链接来自当前页面地址。直接双击打开时是本地 `file://` 路径，不适合发给别人；部署到任意静态托管后即可分享。
- 剪贴板 API 需要安全上下文或浏览器授权；被拒绝时会自动使用 `execCommand` 降级方案，两者都不可用时会弹出已自动选中的手动复制对话框。
- 极旧的浏览器可能不支持 `svh`、`clamp()`、`<dialog>`、`background-clip: text` 等现代特性；不支持渐变文字时会回退为纯色主色，页面在近年 Chrome、Edge、Safari、Firefox 中测试正常。
