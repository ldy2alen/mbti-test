# 棱镜 MBTI · 四维人格测试

一个纯前端的 MBTI 人格测试静态网站。中文界面，移动端优先，双击 `index.html` 即可使用。

## 如何打开

**方式一：直接双击**

双击 `index.html`，用 Chrome、Edge、Safari 或 Firefox 等现代浏览器打开即可。页面不依赖网络、后端或构建步骤。

> 个别浏览器会限制 `file://` 页面使用 `localStorage`。如果刷新后进度没有保留，改用本地静态服务器即可。

**方式二：本地静态服务器**

在本目录执行：

```bash
python -m http.server 8000
```

然后访问 <http://localhost:8000>。也可以使用任意静态文件服务器，不需要安装依赖。

## 功能

- **首页**：产品简介、四个维度的说明、开始测试 / 继续上次测试 / 查看上次结果。
- **答题**：共 28 题，E/I、S/N、T/F、J/P 四个维度各 7 题，按维度交错排列。一题一屏，A/B 二选一，显示进度条与题号（如 `05 / 28`）。鼠标选择后约 600ms 自动进入下一题。
- **回退与修改**：可以点「上一题」或按 `←` 返回，之前的选择会保留，修改后重新计分。
- **键盘操作**：答题页按 `A` / `B` 或 `1` / `2` 选择；键盘选择后停留在当前题，按 `←` / `→` 或点按钮翻题。
- **计分**：每个维度按选择累计，取多数一侧组成 4 字母类型；结果页显示四个维度的百分比条，两侧标签带字母、中文名称与百分比。
- **结果**：覆盖全部 16 种类型，每种包含类型码、类型名、昵称和约 200 字中文描述；可展开查看全部 16 种类型，当前类型高亮。
- **分享**：复制包含类型、四维百分比和当前页面链接的分享文案；优先使用 `navigator.clipboard`，不可用时降级到 `document.execCommand('copy')`，两者都失败时弹出已自动选中的手动复制对话框。
- **进度保留**：答案与当前题号写入 `localStorage`，刷新后继续；答题页右上角提供「清除进度」，重新测试也会重置。
- **响应式**：以 360–430px 宽度为主设计，桌面端内容居中显示；无横向滚动。
- **可访问性**：按钮语义、`aria-pressed`、进度条 `aria-valuenow`、可见焦点样式、`prefers-reduced-motion` 降级。

## 目录结构

```text
mbti-test/
├── index.html          页面结构：首页 / 答题页 / 结果页三个视图
├── styles.css          全部样式、响应式布局与动效
├── data.js             28 道题目、四个维度、16 型文案与类型顺序
├── app.js              视图切换、答题流程、计分、localStorage、复制分享
├── tools/check-data.js 数据一致性校验脚本（无依赖）
├── README.md
└── screenshots/        验收截图
    ├── 01-home.png
    ├── 01-home-full.png
    ├── 02-quiz.png
    ├── 03-result.png
    ├── 03-result-full.png
    ├── 04-result-all-types.png
    ├── 05-desktop-home.png
    ├── 06-desktop-quiz.png
    └── 07-desktop-result.png
```

## 数据组织

所有内容都在 `data.js` 中，不硬编码在 DOM 里：

- `QUESTIONS`：28 个题目对象，每项含 `text` 和两个选项；选项的 `pole` 表示它计入哪个字母。
- `DIMENSIONS`：四个维度的字母、中文名称、简短说明，同时决定结果类型的字母顺序。
- `MBTI_TYPES`：16 种类型的 `name`（类型名）、`nickname`（昵称）、`desc`（描述）。
- `TYPE_ORDER`：结果页「全部 16 种类型」列表的展示顺序。

首页题量、进度条初始值、`aria-valuemax` 与页面描述均由 `QUESTIONS.length` 动态写入，修改题量后无需同步静态文案。

计分规则：每个维度 7 题，选择对应字母即得 1 分，多数一侧成为该维度的字母；百分比为 `四舍五入(该侧得分 / 7 × 100)`。7 为奇数，不会出现 50% 平票。

## 数据校验脚本

`tools/check-data.js` 是一个无依赖的 Node 脚本，用于检查题目与类型数据的一致性：每题两个选项且 `pole` 同维互异、四维各 7 题、16 型及文案完整、8^4 = 4096 种计分组合无平票且全部类型可达。检查失败时以退出码 1 结束，适合放进 pre-commit 或 CI。

```bash
node tools/check-data.js                 # 默认读取项目根目录的 data.js
node tools/check-data.js path/to/data.js # 显式指定数据文件
```

当前输出：

```text
数据校验通过：28 题 / 4 维 / 16 型，计分矩阵无平票，全部类型可达。
```

pre-commit 示例（说明性，不需要额外安装依赖）：

```bash
# .git/hooks/pre-commit（或 husky 的 pre-commit 命令）
node tools/check-data.js || exit 1
```

## 本地存储

| Key | 作用 |
| --- | --- |
| `prism-mbti-state-v1` | 当前答案数组、题号、是否已完成 |
| `prism-mbti-quizzing-v1` | 当前标签页是否处于答题流程，用于刷新后回到答题页 |

点击答题页的「清除进度」或结果页的「重新测试」会重置本地状态。`file://` 与 `http://` 属于不同来源，两种方式打开时进度互不相通。

## 验收记录

- 在 Chromium（Orca 内置浏览器）中完整答完 28 题并得到结果页，控制台无报错。
- 以真实答题向量验证了 `ENTJ`、`INFJ` 的类型与百分比，并抽查了 `ESFJ`、`ESTP` 的结果展示；另用脚本按四个维度各 4/3 的多数组合遍历，16 种类型均可由真实题目答案得到。
- 复制按钮已验证：`navigator.clipboard` 路径与移除 Clipboard API 后的 `execCommand` 降级路径都能写入剪贴板，并显示「分享文案已复制」。
- 390×844 移动视口下，首页、答题页、结果页的 `scrollWidth` 均为 390，无横向滚动。
- 刷新后进度保留，回退可修改答案，重新测试会清除旧答案。

截图均为实际运行页面：

- `screenshots/01-home.png` — 移动端首页
- `screenshots/02-quiz.png` — 移动端答题页（第 5 题）
- `screenshots/03-result.png` — 移动端结果页
- `screenshots/01-home-full.png`、`03-result-full.png`、`04-result-all-types.png` — 完整长截图与展开的 16 型列表
- `screenshots/05-desktop-home.png`、`06-desktop-quiz.png`、`07-desktop-result.png` — 1280px 桌面端

## 已知限制

- MBTI 是一种自我了解的框架，不是科学诊断；结果只代表此刻的偏好，不能替代专业心理评估。
- 纯静态站点没有后端，答案只保存在当前浏览器；换设备或清理浏览器数据后不会同步。
- 分享文案中的链接来自当前页面地址。直接双击打开时是本地 `file://` 路径，不适合发给别人；部署到任意静态托管后即可分享。
- 剪贴板 API 需要安全上下文或浏览器授权；被拒绝时会自动使用 `execCommand` 降级方案，两者都不可用时会弹出已自动选中的手动复制对话框。
- 极旧的浏览器可能不支持 `svh`、`clamp()` 等现代 CSS；页面在近年 Chrome、Edge、Safari、Firefox 中测试正常。
