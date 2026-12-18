# MBTI Pro（v2 高成本版）需求规格

版本：v2 · 2026-12-19 · 产品经理
状态：已定稿，直接执行，无需再确认。本文是唯一规格来源，各角色按“文件归属”只改自己的文件。

## 0. 背景与目标

现状：v1 为 28 题、二选一、四维等权累加的纯前端静态站（已部署在 https://ldy2alen.github.io/mbti-test/ ，仓库 ldy2alen/mbti-test）。

目标：按调研结论升级为“高成本版”——更细的量表与维度、边界/一致性处理、免费 + 高级分层报告、公开方法论与心理测量学工具（效度与常模建设路线）。

非目标（本轮不做，已决策）：
- 不做真实支付通道、账号体系、服务端；保持纯静态站，保留 GitHub Pages 部署。
- 不编造真实常模/信度数据；常模采样由工具与文档支撑，当前状态如实写“建设中”。
- 不复制任何外部站点文案；所有题目与文案原创。

## 1. 量表与题库（v2）

- 5 级量表：非常不同意 / 不同意 / 不确定 / 同意 / 非常同意（答题值 1–5，计分用 a = value − 3 ∈ [-2, 2]）。
- 5 个维度：EI、SN、TF、JP 四个经典维度 + 第 5 维 AT（心态/Identity：A 坚定 / T 敏感，类型码后缀如 `ENTJ-A` / `ENTJ-T`）。
- 22 个 facet：

| 维度 | facet id | 中文名 | 偏向字母(pole) |
|---|---|---|---|
| EI | social_initiative | 社交主动 | E |
| EI | expressiveness | 表达互动 | E |
| EI | solitude_need | 独处充电 | I |
| EI | stimulation_seek | 新鲜刺激 | E |
| EI | social_battery | 人群续航 | E |
| SN | concrete_practical | 具体务实 | S |
| SN | imagination | 想象联想 | N |
| SN | abstract_thinking | 抽象思考 | N |
| SN | experience_reliance | 经验依赖 | S |
| SN | possibility_focus | 可能性关注 | N |
| TF | logic_analysis | 逻辑分析 | T |
| TF | fairness_principles | 原则公正 | T |
| TF | empathy_care | 共情关怀 | F |
| TF | values_alignment | 价值取向 | F |
| TF | conflict_directness | 直接坦率 | T |
| JP | planning | 计划性 | J |
| JP | orderliness | 条理性 | J |
| JP | closure_need | 确定需求 | J |
| JP | flexibility | 灵活性 | P |
| JP | spontaneity | 临场应变 | P |
| AT | confidence_resilience | 自信抗压 | A |
| AT | emotional_sensitivity | 情绪敏感 | T |

- 题量：每个 facet 3 题 = 66 道计分题；另加 2 对一致性配对题（4 道，不参与计分，见 §2）= **共 70 题**。
- 反向题：每个 facet 的 3 题中至少 1 题为反向表述（题干语义与 facet.pole 相反，计分时取反），整体约 1/3。
- 一致性配对题：2 对，每对用一正一反（或等价改述）两种措辞问同一命题，放在不相邻位置；其作答差异只用于一致性指数。
- 题目数据结构（`data.js`）：每道计分题含 `id`、`text`、`facet`、`reversed`（true/false）；一致性题标 `consistencyPair: 1|2`（不设 facet）。题序打乱（同一 facet 的 3 题分散，不在同一页）。

## 2. 计分引擎（v2）

约定：
- 每题作答 value ∈ {1..5}；a = value − 3（同意为正）。
- 对每个 facet：`signed = reversed ? -a : a`（signed 为正表示偏向 facet.pole）。
- **facet 百分比**：`S_f = Σ signed`（3 题上限 |S_f| ≤ 6）；`facetPct = round((S_f + 2*n) / (4*n) * 100)`，n = 3。50 为中性，>50 偏 facet.pole，<50 偏对侧。|facetPct-50| ≤ 5 显示“均衡”。
- **维度百分比**：对维度内每题，`dir = (facet.pole === dim.left) ? +1 : -1`，`axis = signed * dir`（正=偏左极）；`S_d = Σ axis`，N_d = 该维度计分题数（EI/SN/TF/JP 各 15，AT 为 6）；`leftPct = round((S_d + 2*N_d) / (4*N_d) * 100)`，`rightPct = 100 - leftPct`。
- **类型字母**：`leftPct >= 50` 取左极，否则取右极；四个经典维度按 EI→SN→TF→JP 拼 4 字母，AT 取 A/T，追加为后缀：`ENTJ-A`。
- **强度分档**（按 |leftPct − 50|）：≤5 `双倾向`；6–15 `轻微`；16–30 `中等`；>30 `明显`。
- **边界/混合提示**：某维度为“双倾向”时，结果页标注“双倾向：略偏 X，可归为 X 型”，不隐藏百分比。
- **一致性指数**：每对配对题取 `d = |a1 + a2|`（一正一反措辞时；同向措辞则取 |a1 − a2|），两对之和 D ∈ 0..8：D≤1 高；2–3 中；≥4 低。低时结果页提示“作答一致性偏低，结果可能有波动，建议重测”（不阻断出结果）。配对题不计入任何维度/facet。
- 结果对象至少包含：`code`（含 -A/-T 后缀）、`baseCode`（4 字母）、`identity`（A/T）、`dims[]`（每维 leftPct/rightPct/band/blend）、`facets[]`（每个 facet 的 pct/pole/name）、`consistency {level, score}`、`info`。
- localStorage 使用新 key（如 `prism-mbti-state-v2`），旧 v1 数据不迁移。

## 3. 答题与结果界面

- 首页：更新文案（70 题 / 5 级量表 / 约 10 分钟 / 5 维 22 子维度）；保留 开始测试 / 继续上次测试 / 查看上次结果 / 清除进度。
- 答题：每页 5 题、共 14 页；每题 5 级单选；进度条 + 页码/题号；上一页/下一页，下一页前须本页答完（提示未答题号）；回来改答重新计分；刷新续答继续保留。可选键盘操作，键盘不自动跳页。
- 结果页——**免费层**：类型码 + 类型名 + 昵称；5 个维度百分比条/强度/双倾向标注；一致性指数（低时提示）；约 200 字基础类型描述（原 16 型文案可复用/微调）；“解锁完整报告”入口。
- 结果页——**高级层（演示解锁）**：22 个 facet 百分比与解读（按维度分组）；类型深度内容 5 段：职业方向 `/career`、成长建议 `/growth`、关系与沟通 `/relationship`、学习与工作风格 `/learning`、压力与能量管理 `/stress`；Identity A/T 说明；双倾向解读。内容来自 `data-deep.js`。
- 演示解锁：入口按钮弹出说明“演示环境，不产生真实扣费”，确认后本地保存解锁状态（localStorage），刷新后保持；代码里把解锁入口封装成单独函数/模块边界，便于将来替换真实支付。
- 分享文案：保留复制分享（含类型码、四维百分比等），失败时保留 v1 的可全选兜底弹窗。
- 复用 v1 的可访问性标准：文本对比度 ≥4.5:1、控件边框 ≥3:1、focus 可见、390/360/1280 无横向滚动、控制台零报错、file:// 与 http 均可用。

## 4. 文件归属（只改自己的文件，不做 git 操作）

| 角色 | 负责文件 |
|---|---|
| 前端1号 | `index.html`、`styles.css`、`app.js`、`data.js`（题库与 16 型基础文案）、`tools/check-data.js`、`README.md`、`docs/methodology.md`（量表设计、计分规则、边界/一致性规则、非官方/非诊断声明） |
| 前端2号 | 新增 `data-deep.js`（高级层全部文案，全局对象 `MBTI_DEEP`，见 §5） |
| 后端一号 | 新增 `tools/psychometrics.js`、`tools/make-synthetic-responses.js`、`docs/psychometrics.md`（方法学、效度/常模建设方案、匿名采集方案；不写真实数值，不编造样本） |

冲突约束：任何人不得改别人名下的文件；如需要对方改动，汇报给产品经理协调。前端1号接入 `data-deep.js` 时按 §5 契约引用（文件未就绪期间可用占位/容错，最终必须接入真实数据并验证）。

## 5. `data-deep.js` 契约（前端2号产出）

```js
const MBTI_DEEP = {
  facets: {
    social_initiative: { name: '社交主动', desc: '……' },
    // 共 22 个 key，与 §1 facet 表一一对应
  },
  identity: {
    A: { name: '坚定型', desc: '……' },
    T: { name: '敏感型', desc: '……' }
  },
  types: {
    ENTJ: { career: '……', growth: '……', relationship: '……', learning: '……', stress: '……' },
    // 16 个基础类型（四字母）全部齐全
  }
};
```
文案要求：原创中文；不复制任何外部站点或书籍文本；facet desc 40–80 字，类型每段 120–220 字，identity 80–140 字；事实性/解释性表述，避免绝对化、医疗诊断、歧视性表述；不得出现“官方 MBTI”表述（统一称“基于 MBTI 理论的自我探索量表”）。

## 6. 心理测量学工具与文档（后端一号产出）

- `tools/psychometrics.js`（Node 无依赖）：读取作答 JSON 与 `data.js` 题目元数据，输出 n、各维度/各 facet 的 Cronbach's α、题总相关、分半信度（Spearman-Brown）、维度间相关等；n=0/样本过小时给出“样本不足”提示不除零。作答 JSON schema 由后端一号定义并写入文档，例如：
  `{ "version": 2, "responses": [ { "id": "anon-1", "submittedAt": "ISO 时间", "answers": { "q1": 5, "q2": 2, ... } } ] }`
  读取 `data.js` 元数据可用 `new Function(code + '; return {QUESTIONS, DIMENSIONS};')()` 等方式（data.js 为浏览器全局 const，无 module.exports）。
- `tools/make-synthetic-responses.js`：生成带明确“合成/模拟数据，非真实样本”标注的测试作答文件，用于跑通分析管线；不得把合成结果写成真实信度。
- `docs/psychometrics.md`：方法说明（α 公式、分半、题总相关、维度相关）、当前状态（真实常模 n=0，仅合成数据演示）、常模建设与匿名数据采集方案（同意、去标识、字段、后续后端接口预留、分阶段 N 目标）、伦理与免责声明。
- README 中由前端1号链接 `docs/methodology.md` 与 `docs/psychometrics.md`。

## 7. 校验与验收

- `tools/check-data.js` 升级：70 题总数、22 facet 各 3 题、每个 facet ≥1 反向题、一致性配对题 2 对且成对措辞相反/等价、facet 与维度归属一致、32 种类型组合（16×A/T）均可达、百分比合计 100、边界分档/双倾向/一致性等级公式用例通过；并校验 `MBTI_DEEP` 完整性（22 facets、16 types×5 段、identity A/T 非空）。
- 前端1号自测 → 前端2号独立 QA（真实浏览器多视口、全流程、改答、续答、双倾向、一致性低场景、演示解锁与刷新保持、无横向滚动、控制台无报错）→ 审查一号代码/文案/合规审查 → 问题回流修复 → 复审通过后，由产品经理安排部署到现有 GitHub Pages。
- 交付物：站点 v2（同仓库更新）、更新后的 README、`docs/methodology.md`、`docs/psychometrics.md`、工具脚本、QA 与审查结论。
