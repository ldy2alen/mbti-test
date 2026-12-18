# 量表设计与计分方法（v2）

版本：v2 · 2026-12-19
对应站点：棱镜 MBTI Pro（`index.html` + `app.js` + `data.js` + `data-deep.js`）
在线阅读版：[`methodology.html`](methodology.html)（本文为 Markdown 源文档）

> **重要声明**：本量表是**基于 MBTI 理论的自我探索工具**，是非官方测试，与 MBTI 官方机构无关，也不构成心理诊断、医疗建议或任何形式的人才测评结论。它没有经过常模标准化，当前不提供信度、效度或人群常模数值（常模与信度建设路线见 [`docs/psychometrics.md`](psychometrics.md)，当前状态如实为“建设中”）。结果只描述你此刻的作答偏好，会随情境、状态与经历变化。

## 1. 量表设计

### 1.1 作答方式

- 采用 **5 级 Likert 量表**：`1 非常不同意 / 2 不同意 / 3 不确定 / 4 同意 / 5 非常同意`。
- 每题作答值 `value ∈ {1,2,3,4,5}`，计分时转换为相对中性的分数：

  ```text
  a = value - 3   ∈ [-2, 2]
  ```

  `a > 0` 表示同意题干表述，`a < 0` 表示不同意，`a = 0` 为不确定。

- 题目全部原创，按 5 个维度、22 个子维度（facet）设计，共 **70 题**：
  - **66 道计分题**：每个 facet 3 题；
  - **4 道一致性配对题**（2 对）：不参与任何维度或 facet 计分。
- 每页 5 题，共 14 页；同一 facet 的 3 道题分散在不同页，避免连续同质作答；2 对一致性题放在相距较远、不相邻的位置与不同页。

### 1.2 五个维度

| 维度 key | 名称 | 左极 | 右极 | 含义 |
|---|---|---|---|---|
| `EI` | 能量方向 | E 外向 | I 内向 | 在人群与交流里充电，还是在独处与沉淀里充电 |
| `SN` | 信息获取 | S 实感 | N 直觉 | 相信具体事实与经验，还是留意可能性与言外之意 |
| `TF` | 决策方式 | T 思考 | F 情感 | 先看逻辑与结果，还是先看人的感受与关系 |
| `JP` | 生活方式 | J 判断 | P 感知 | 喜欢清楚的结构与收尾，还是开放的空间与弹性 |
| `AT` | 心态韧性（Identity） | A 坚定 | T 敏感 | 面对压力更稳、相信自己的判断，还是对情绪与评价更敏锐 |

前四个经典维度拼成 4 字母基础类型（`baseCode`）；第五维 `AT` 以 `-A` / `-T` 后缀追加，共 **16 × 2 = 32 种类型码**，例如 `ENTJ-A`、`ENTJ-T`。

### 1.3 二十二个子维度（facet）

每个 facet 有明确的归属维度与偏向字母（`pole`）。3 道题中**至少 1 道为反向表述**（`reversed: true`，语义与 `pole` 相反，计分时取反），整套题库恰好每个 facet 1 道反向题，共 22/66 ≈ 1/3。

| 维度 | facet id | 中文名 | 偏向字母 |
|---|---|---|---|
| EI | `social_initiative` | 社交主动 | E |
| EI | `expressiveness` | 表达互动 | E |
| EI | `solitude_need` | 独处充电 | I |
| EI | `stimulation_seek` | 新鲜刺激 | E |
| EI | `social_battery` | 人群续航 | E |
| SN | `concrete_practical` | 具体务实 | S |
| SN | `imagination` | 想象联想 | N |
| SN | `abstract_thinking` | 抽象思考 | N |
| SN | `experience_reliance` | 经验依赖 | S |
| SN | `possibility_focus` | 可能性关注 | N |
| TF | `logic_analysis` | 逻辑分析 | T |
| TF | `fairness_principles` | 原则公正 | T |
| TF | `empathy_care` | 共情关怀 | F |
| TF | `values_alignment` | 价值取向 | F |
| TF | `conflict_directness` | 直接坦率 | T |
| JP | `planning` | 计划性 | J |
| JP | `orderliness` | 条理性 | J |
| JP | `closure_need` | 确定需求 | J |
| JP | `flexibility` | 灵活性 | P |
| JP | `spontaneity` | 临场应变 | P |
| AT | `confidence_resilience` | 自信抗压 | A |
| AT | `emotional_sensitivity` | 情绪敏感 | T |

维度计分题数：`EI / SN / TF / JP` 各 15 题（5 个 facet × 3），`AT` 为 6 题（2 个 facet × 3）。

### 1.4 一致性配对题

- 2 对、共 4 题，标记 `consistencyPair: 1 | 2`，**不设 facet**，不参与任何维度/facet 计分。
- 每对用一正一反（或等价改述）两种措辞询问同一命题，放在不相邻、不同页的位置：
  - 第 1 对：`q4`（正向，`reversed: false`）与 `q46`（反向，`reversed: true`）；
  - 第 2 对：`q18`（正向）与 `q68`（反向）。
- 它们只用于计算一致性指数，用来提示作答是否前后一致，不影响类型码与各维度百分比。

## 2. 计分规则

计分引擎实现于 `app.js` 的 `PrismScoring`（纯函数，无 DOM 依赖），`tools/check-data.js` 直接加载同一份引擎做公式与场景校验。

### 2.1 单题与 facet

对每道计分题：

```text
a      = value - 3                          // -2 .. 2
signed = reversed ? -a : a                  // 正 = 偏向 facet.pole
```

对每个 facet（`n = 3`）：

```text
S_f      = Σ signed                         // 范围 [-6, 6]
facetPct = round((S_f + 2n) / (4n) × 100)   // 0 .. 100
```

- `facetPct = 50` 为中性；`> 50` 偏向 `facet.pole`，`< 50` 偏向对侧。
- `|facetPct - 50| ≤ 5` 显示为“均衡”。

### 2.2 维度

对维度内每道计分题，按 facet 的 `pole` 相对维度左极取方向：

```text
dir   = (facet.pole === dim.left) ? +1 : -1
axis  = signed × dir                        // 正 = 偏向维度左极
S_d   = Σ axis
N_d   = 该维度计分题数（EI/SN/TF/JP = 15，AT = 6）
leftPct  = round((S_d + 2·N_d) / (4·N_d) × 100)   // 0 .. 100
rightPct = 100 - leftPct
```

### 2.3 类型字母与类型码

- 每个维度：`leftPct >= 50` 取左极字母，否则取右极（`leftPct = 50` 时确定性取左极，避免随机）。
- 四个经典维度按 `EI → SN → TF → JP` 拼接为 `baseCode`（4 字母）。
- `AT` 维：`leftPct >= 50` 取 `A`，否则取 `T`，作为后缀：`code = baseCode + '-' + identity`，如 `ENTJ-A`。
- 全部 32 种组合（16 基础 × A/T）均可达，由 `tools/check-data.js` 用真实答题向量逐一验证。

### 2.4 强度分档

按 `|leftPct - 50|` 划分：

| `|leftPct - 50|` | 分档 |
|---|---|
| ≤ 5 | 双倾向 |
| 6 – 15 | 轻微 |
| 16 – 30 | 中等 |
| > 30 | 明显 |

分档只描述本次作答中两侧差距的大小，不代表能力高低，也不是临床意义的分界。

### 2.5 结果对象

`PrismScoring.computeResult(answers)` 返回的结果对象至少包含：

```js
{
  code, baseCode, identity,
  dims: [{ key, title, left, right, leftName, rightName,
           leftPct, rightPct, letter, band, bandKey, blend, blendNote }],
  facets: [{ id, name, dim, pole, pct, band, leanPole }],
  consistency: { score, max, level, low, pairs },
  info: { name, nickname, desc }
}
```

其中 `band` 为中文分档名（双倾向 / 轻微 / 中等 / 明显），`blend` 为布尔值，`blendNote` 为双倾向标注文本。

## 3. 边界与双倾向规则

- 当某维度为“双倾向”（`|leftPct - 50| ≤ 5`）时：
  - **不隐藏百分比**，仍照常展示两侧百分比与强度分档；
  - 结果页标注固定格式：`双倾向：略偏 X，可归为 X 型`，其中 `X` 是按 `leftPct >= 50` 规则取到的字母；
  - 高级报告中的“双倾向解读”会说明两侧偏好接近、可能随情境切换，并提示不必把自己固定在一边。
- 50% 时按“左极优先”的确定性规则归为左极，保证同一份答案每次得到同一结果，同时在页面上明确标注为双倾向，避免把边界结果误读为明确偏好。
- 百分比使用四舍五入（`Math.round`），因此相邻答案可能得到相同百分比；这是量表粒度的自然结果。
- 边界结果常见于真实作答，不应被当作“测不准”或“有缺陷”；它只是提示该维度两侧差距较小。

## 4. 一致性指数规则

配对题不参与任何维度或 facet 计分，仅计算一致性指数：

- 对第 `i` 对配对题，取两题作答转换值 `a1, a2`：
  - **一正一反措辞**（两题 `reversed` 极性不同）：`d = |a1 + a2|`（一致作答时一正一负相抵为 0）；
  - **同向措辞**（两题 `reversed` 极性相同）：`d = |a1 - a2|`（一致作答时两者相近，差值为 0）。
- 每对 `d ∈ [0, 4]`；两对之和为一致性指数 `D = d1 + d2 ∈ [0, 8]`。
- 等级划分：

| `D` | 等级 | 结果页提示 |
|---|---|---|
| 0 – 1 | 高 | 前后作答一致，结果较稳定 |
| 2 – 3 | 中 | 前后作答基本一致，个别配对题略有出入 |
| ≥ 4 | 低 | **作答一致性偏低，结果可能有波动，建议重测。** |

- 一致性偏低时**不阻断出结果**，也不修改类型码或百分比；仅在结果页给出提示，建议在状态平稳时重测。
- 一致性指数是作答质量的粗略提示，不是信度/效度指标，也不能用于判断作答是否“真实”。

## 5. 数据与隐私

- 纯静态站点，答案、进度、演示解锁状态仅保存在当前浏览器的 `localStorage`，不上传任何服务器。
- 本地存储 key：
  - `prism-mbti-state-v2`：答案数组、当前页、是否已完成；
  - `prism-mbti-quizzing-v2`：当前标签页是否处于答题流程（`sessionStorage`）；
  - `prism-mbti-unlock-v2`：演示解锁状态（仅本地）。
- 不迁移 v1 的旧数据。`file://` 与 `http://` 属于不同来源，进度互不相通。
- 演示解锁只做本地状态记录，不产生真实扣费；将来接入真实支付时替换 `UnlockService.requestUnlock / unlock` 的内部实现即可。清除进度 / 重新测试均保留演示解锁状态（购买语义，不重置）。

## 6. 局限性与非官方 / 非诊断声明

- **非官方**：本量表依据 MBTI 理论框架自行编写题目与文案，与 Myers-Briggs 类型指标（MBTI®）的官方机构、题目或评分体系无关联，也不代表官方结论；统一称为“基于 MBTI 理论的自我探索量表”。
- **非诊断**：本测试不是心理测量诊断工具，不能用于诊断人格障碍、情绪或精神健康问题，也不能替代专业心理咨询、医疗评估。
- **非人才决策依据**：结果不适合作为招聘、晋升、筛选或任何影响个人权益的决策依据。
- **无真实常模/信度数据**：当前没有真实人群常模、重测信度或效度证据，不提供任何编造的数值；心理测量学分析工具与常模建设方案见 [`docs/psychometrics.md`](psychometrics.md)，真实常模状态为“建设中（n = 0）”，现有示例数据均为合成数据。
- **情境性**：人格偏好不是固定标签；同一人在不同时间、不同情境下作答可能得到不同结果。
- **文案性质**：结果页与高级报告中的描述属于解释性、启发性的自我反思材料，不是事实断言或绝对化评价。

## 7. 可复现校验

```bash
node tools/check-data.js
```

该脚本会校验题库结构（70 题 / 22 facet / 反向题 / 配对题 / 分页分散）、基础 16 型文案、计分公式与边界/一致性/双倾向用例、32 型可达性，以及 `data-deep.js` 中 `MBTI_DEEP` 的完整性，全部通过时退出码为 0。
