#!/usr/bin/env node
/**
 * 棱镜 MBTI Pro（v2）数据与计分校验（无依赖，可直接用于 pre-commit / CI）
 *
 * 用法：
 *   node tools/check-data.js                 # 默认读取项目根目录的 data.js、data-deep.js、app.js
 *   node tools/check-data.js path/to/data.js # 显式指定 data.js（同目录需有 data-deep.js 与 app.js）
 *
 * 校验内容：
 *   1. 题库结构：5 维（EI/SN/TF/JP/AT）、22 facet（与 PRD 表一一对应）、70 题
 *      （66 道计分题 + 2 对一致性配对题）、每 facet 3 题且至少 1 道反向题、
 *      一页一题共 70 屏（每题独立一屏）、同一 facet 的 3 题互不相邻、
 *      配对题不相邻且不同屏。
 *   2. 基础类型文案：MBTI_TYPES 恰好 16 型、字段完整、描述 150–320 字；TYPE_ORDER 合法。
 *   3. 计分引擎公式用例（直接加载 app.js 的 PrismScoring）：
 *      facet / 维度百分比公式、百分比合计 100、强度分档边界、双倾向标注、
 *      一致性指数 D 的两种措辞模式与高/中/低等级、反向题计分、
 *      配对题不参与维度/facet 计分。
 *   4. 真实答题向量：构造 32 种类型（16 × A/T）各一组答案，逐一验证可达；
 *      构造边界/双倾向/一致性低场景验证结果对象。
 *   5. MBTI_DEEP 完整性：22 facets、identity A/T、16 types × 5 段均非空，
 *      并检查 PRD §5 的字数范围与禁用表述（官方机构类、医疗/诊断类、绝对化类）；
 *      禁用词扫描同时覆盖 data.js 的 MBTI_TYPES（name / nickname / desc）、
 *      QUESTIONS[].text 与 DIMENSIONS 的 title / leftName / rightName / leftHint / rightHint。
 *
 * 有问题时打印清单并以退出码 1 结束。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const dataPath = path.resolve(process.argv[2] || path.join(__dirname, '..', 'data.js'));
const baseDir = path.dirname(dataPath);
const appPath = path.join(baseDir, 'app.js');
const deepPath = path.join(baseDir, 'data-deep.js');

const problems = [];
let checksRun = 0;
function fail(msg) {
  problems.push(msg);
}
function check(cond, msg) {
  checksRun += 1;
  if (!cond) fail(msg);
  return Boolean(cond);
}

let dataSrc;
let appSrc;
let deepSrc = null;
try {
  dataSrc = fs.readFileSync(dataPath, 'utf8');
  appSrc = fs.readFileSync(appPath, 'utf8');
  if (fs.existsSync(deepPath)) {
    deepSrc = fs.readFileSync(deepPath, 'utf8');
  }
} catch (err) {
  console.error('无法读取文件：' + err.message);
  process.exit(1);
}

let ctx;
try {
  // data.js / data-deep.js 是浏览器脚本（顶层 const，不导出）；app.js 在无 document 时只注册 PrismScoring。
  const bundle = dataSrc + '\n' + (deepSrc || '') + '\n' + appSrc +
    '\n;return {' +
    ' DIMENSIONS: DIMENSIONS, FACETS: FACETS, QUESTIONS: QUESTIONS, MBTI_TYPES: MBTI_TYPES, TYPE_ORDER: TYPE_ORDER,' +
    ' MBTI_DEEP: (typeof MBTI_DEEP !== "undefined" ? MBTI_DEEP : null), PrismScoring: globalThis.PrismScoring' +
    ' };';
  ctx = new Function(bundle)();
} catch (err) {
  console.error('无法加载脚本：' + err.message);
  process.exit(1);
}

const { DIMENSIONS, FACETS, QUESTIONS, MBTI_TYPES, TYPE_ORDER, MBTI_DEEP, PrismScoring } = ctx;

if (!PrismScoring || typeof PrismScoring.computeResult !== 'function') {
  console.error('无法从 app.js 取得 PrismScoring 计分引擎');
  process.exit(1);
}

/* 文案禁用词扫描：覆盖 MBTI_TYPES 与 MBTI_DEEP 的全部文案字段 */
const BANNED_PATTERNS = [
  ['官方机构类禁用表述', /官方\s*MBTI/i],
  ['医疗/诊断类禁用表述', /诊断|治疗|治愈|抑郁症|焦虑症|人格障碍|精神障碍|精神疾病|心理疾病|处方|药物|临床|病态|医疗建议/],
  ['绝对化禁用表述', /天生|注定|绝对(?:化)?|百分之百|必然|永远不会|从来不会/]
];

function scanCopyText(label, text) {
  if (typeof text !== 'string') return;
  BANNED_PATTERNS.forEach(function (item) {
    check(!item[1].test(text), label + ' 含' + item[0] + '：' + text.slice(0, 30));
  });
}

/* ======================================================================
 * 1. 维度、facet 与题库结构
 * ==================================================================== */

const EXPECTED_DIMS = [
  { key: 'EI', left: 'E', right: 'I' },
  { key: 'SN', left: 'S', right: 'N' },
  { key: 'TF', left: 'T', right: 'F' },
  { key: 'JP', left: 'J', right: 'P' },
  { key: 'AT', left: 'A', right: 'T' }
];

const EXPECTED_FACETS = [
  ['social_initiative', 'EI', '社交主动', 'E'],
  ['expressiveness', 'EI', '表达互动', 'E'],
  ['solitude_need', 'EI', '独处充电', 'I'],
  ['stimulation_seek', 'EI', '新鲜刺激', 'E'],
  ['social_battery', 'EI', '人群续航', 'E'],
  ['concrete_practical', 'SN', '具体务实', 'S'],
  ['imagination', 'SN', '想象联想', 'N'],
  ['abstract_thinking', 'SN', '抽象思考', 'N'],
  ['experience_reliance', 'SN', '经验依赖', 'S'],
  ['possibility_focus', 'SN', '可能性关注', 'N'],
  ['logic_analysis', 'TF', '逻辑分析', 'T'],
  ['fairness_principles', 'TF', '原则公正', 'T'],
  ['empathy_care', 'TF', '共情关怀', 'F'],
  ['values_alignment', 'TF', '价值取向', 'F'],
  ['conflict_directness', 'TF', '直接坦率', 'T'],
  ['planning', 'JP', '计划性', 'J'],
  ['orderliness', 'JP', '条理性', 'J'],
  ['closure_need', 'JP', '确定需求', 'J'],
  ['flexibility', 'JP', '灵活性', 'P'],
  ['spontaneity', 'JP', '临场应变', 'P'],
  ['confidence_resilience', 'AT', '自信抗压', 'A'],
  ['emotional_sensitivity', 'AT', '情绪敏感', 'T']
];

check(Array.isArray(DIMENSIONS) && DIMENSIONS.length === 5, 'DIMENSIONS 应为 5 个维度（EI/SN/TF/JP/AT）');
EXPECTED_DIMS.forEach(function (expected, idx) {
  const dim = DIMENSIONS[idx] || {};
  check(dim.key === expected.key, '第 ' + (idx + 1) + ' 个维度 key 应为 ' + expected.key + '，实际为 ' + dim.key);
  check(dim.left === expected.left && dim.right === expected.right,
    '维度 ' + expected.key + ' 两端应为 ' + expected.left + '/' + expected.right);
  ['title', 'leftName', 'rightName', 'leftHint', 'rightHint'].forEach(function (field) {
    check(typeof dim[field] === 'string' && dim[field].trim().length > 0,
      '维度 ' + expected.key + ' 缺少字段 ' + field);
    scanCopyText('DIMENSIONS.' + expected.key + '.' + field, dim[field]);
  });
});

const dimByKey = {};
DIMENSIONS.forEach(function (d) { dimByKey[d.key] = d; });

check(Array.isArray(FACETS) && FACETS.length === 22, 'FACETS 应为 22 个 facet');
const facetById = {};
FACETS.forEach(function (f) {
  check(typeof f.id === 'string' && f.id.length > 0, 'facet 缺少 id');
  check(!facetById[f.id], 'facet id 重复：' + f.id);
  facetById[f.id] = f;
  check(Boolean(dimByKey[f.dim]), 'facet ' + f.id + ' 的 dim=' + f.dim + ' 不属于任何维度');
  const dim = dimByKey[f.dim];
  if (dim) {
    check(f.pole === dim.left || f.pole === dim.right,
      'facet ' + f.id + ' 的 pole=' + f.pole + ' 不属于维度 ' + f.dim + ' 的两端');
  }
});

EXPECTED_FACETS.forEach(function (expected) {
  const f = facetById[expected[0]];
  if (!f) {
    fail('缺少 facet ' + expected[0]);
    return;
  }
  check(f.dim === expected[1], 'facet ' + expected[0] + ' 维度应为 ' + expected[1] + '，实际 ' + f.dim);
  check(f.name === expected[2], 'facet ' + expected[0] + ' 中文名应为 ' + expected[2] + '，实际 ' + f.name);
  check(f.pole === expected[3], 'facet ' + expected[0] + ' pole 应为 ' + expected[3] + '，实际 ' + f.pole);
});
check(Object.keys(facetById).length === 22 && FACETS.every(function (f) {
  return EXPECTED_FACETS.some(function (e) { return e[0] === f.id; });
}), '存在 PRD facet 表之外的 facet');

const SCREEN_SIZE = 1; // v2.1：一页一题，每题单独一屏
const TOTAL = QUESTIONS.length;
const SCREENS = Math.ceil(TOTAL / SCREEN_SIZE);
check(TOTAL === 70, '题目总数应为 70，实际为 ' + TOTAL);
check(SCREENS === 70, '屏数应为 70（一页一题，每题一屏），实际为 ' + SCREENS);

const ids = new Set();
const facetCounts = {};
const facetReversed = {};
const facetIndexes = {};
const pairItems = {};
let scoredCount = 0;
let reversedScored = 0;

QUESTIONS.forEach(function (q, idx) {
  const no = 'Q' + (idx + 1);
  check(typeof q.id === 'string' && q.id.length > 0, no + ' 缺少 id');
  check(!ids.has(q.id), no + ' 的 id 重复：' + q.id);
  ids.add(q.id);
  check(typeof q.text === 'string' && q.text.trim().length > 0, no + ' 缺少题干');
  scanCopyText(no + '.text', q.text);
  check(typeof q.reversed === 'boolean', no + ' 缺少布尔型 reversed 字段');
  check(typeof q.consistencyPair === 'undefined' || q.consistencyPair === 1 || q.consistencyPair === 2,
    no + ' 的 consistencyPair 只能为 1 或 2');

  const screen = Math.floor(idx / SCREEN_SIZE);
  if (q.consistencyPair) {
    check(typeof q.facet === 'undefined', no + ' 是一致性配对题，不应设置 facet');
    const key = String(q.consistencyPair);
    if (!pairItems[key]) pairItems[key] = [];
    pairItems[key].push({ idx: idx, q: q, screen: screen });
    return;
  }

  check(typeof q.facet === 'string' && Boolean(facetById[q.facet]), no + ' 的 facet=' + q.facet + ' 不存在');
  if (!facetById[q.facet]) return;
  scoredCount += 1;
  if (q.reversed) reversedScored += 1;
  facetCounts[q.facet] = (facetCounts[q.facet] || 0) + 1;
  if (q.reversed) facetReversed[q.facet] = (facetReversed[q.facet] || 0) + 1;
  if (!facetIndexes[q.facet]) facetIndexes[q.facet] = [];
  facetIndexes[q.facet].push(idx);
});

check(scoredCount === 66, '计分题应为 66 道，实际为 ' + scoredCount);
check(scoredCount + 4 === TOTAL, '一致性配对题应为 4 道（2 对），总计 70 题');
const reversedRatio = scoredCount ? reversedScored / scoredCount : 0;
check(reversedRatio >= 0.28 && reversedRatio <= 0.38,
  '反向题占比应约为 1/3，实际 ' + reversedScored + '/' + scoredCount + '（' + reversedRatio.toFixed(3) + '）');

FACETS.forEach(function (f) {
  const count = facetCounts[f.id] || 0;
  check(count === 3, 'facet ' + f.id + '（' + f.name + '）题目数为 ' + count + '（应为 3）');
  check((facetReversed[f.id] || 0) >= 1, 'facet ' + f.id + '（' + f.name + '）缺少反向题');
  const indexes = facetIndexes[f.id] || [];
  for (let i = 1; i < indexes.length; i++) {
    check(indexes[i] - indexes[i - 1] > 1,
      'facet ' + f.id + ' 的两道题相邻（第 ' + (indexes[i - 1] + 1) + ' 题与第 ' + (indexes[i] + 1) + ' 题）');
  }
});

// 一致性配对题：2 对，每对 2 题，不成对相邻/同屏
const pairKeys = Object.keys(pairItems).sort();
check(pairKeys.length === 2 && pairKeys.join(',') === '1,2', '应恰好有 2 对一致性配对题（1、2）');
pairKeys.forEach(function (key) {
  const items = pairItems[key];
  check(items.length === 2, '一致性配对题第 ' + key + ' 对应为 2 题，实际 ' + items.length);
  if (items.length !== 2) return;
  const distance = Math.abs(items[0].idx - items[1].idx);
  check(distance > 1, '一致性配对题第 ' + key + ' 对位置相邻（' + items[0].idx + ', ' + items[1].idx + '）');
  check(items[0].screen !== items[1].screen, '一致性配对题第 ' + key + ' 对位于同一屏（第 ' + (items[0].screen + 1) + ' 屏）');
  // 成对措辞须为不同表述；一正一反用 opposite（d=|a1+a2|），同向等价用 same（d=|a1-a2|）
  check(items[0].q.text !== items[1].q.text, '一致性配对题第 ' + key + ' 对两题措辞完全相同');
  check(items[0].q.text.trim().length >= 4 && items[1].q.text.trim().length >= 4,
    '一致性配对题第 ' + key + ' 对题干过短');
  // 极性决定 d 的算法：一正一反用 |a1+a2|，同向措辞用 |a1-a2|，两种模式均由计分用例覆盖。
});

// 一页一题：70 道题各自独立一屏（每屏恰好 1 题，共 70 屏）
for (let s = 0; s < SCREENS; s++) {
  const n = QUESTIONS.slice(s * SCREEN_SIZE, (s + 1) * SCREEN_SIZE).length;
  check(n === 1, '第 ' + (s + 1) + ' 屏题数为 ' + n + '（应为 1）');
}

/* ======================================================================
 * 2. 基础类型文案
 * ==================================================================== */

const combos = [];
(function rec(i, acc) {
  if (i === EXPECTED_DIMS.length - 1) { combos.push(acc); return; } // 前 4 维生成基础类型
  rec(i + 1, acc + EXPECTED_DIMS[i].left);
  rec(i + 1, acc + EXPECTED_DIMS[i].right);
})(0, '');

check(Object.keys(MBTI_TYPES).length === 16, 'MBTI_TYPES 有 ' + Object.keys(MBTI_TYPES).length + ' 项（应为 16）');
combos.forEach(function (code) {
  const t = MBTI_TYPES[code];
  if (!t) { fail('缺少基础类型 ' + code); return; }
  ['name', 'nickname', 'desc'].forEach(function (field) {
    check(typeof t[field] === 'string' && t[field].trim().length > 0, code + ' 缺少 ' + field);
    scanCopyText(code + '.' + field, t[field]);
  });
  if (t.desc) {
    check(t.desc.length >= 150 && t.desc.length <= 320,
      code + ' 描述长度 ' + t.desc.length + '，超出 150–320 字');
  }
});
Object.keys(MBTI_TYPES).forEach(function (code) {
  check(combos.indexOf(code) !== -1, '多余的基础类型键 ' + code);
});
check(Array.isArray(TYPE_ORDER) && TYPE_ORDER.length === 16 && new Set(TYPE_ORDER).size === 16,
  'TYPE_ORDER 应为 16 个唯一基础类型码');
if (Array.isArray(TYPE_ORDER)) {
  TYPE_ORDER.forEach(function (code) {
    check(combos.indexOf(code) !== -1, 'TYPE_ORDER 含未知类型 ' + code);
  });
}

/* ======================================================================
 * 3. 计分公式用例（直接调用 app.js 的 PrismScoring）
 * ==================================================================== */

const S = PrismScoring;

// 3.1 facet 百分比公式：round((S_f + 2n) / (4n) * 100)，n=3
check(S.facetPct(6, 3) === 100, 'facetPct(6,3) 应为 100');
check(S.facetPct(-6, 3) === 0, 'facetPct(-6,3) 应为 0');
check(S.facetPct(0, 3) === 50, 'facetPct(0,3) 应为 50');
check(S.facetPct(1, 3) === 58, 'facetPct(1,3) 应为 58');
check(S.facetPct(-1, 3) === 42, 'facetPct(-1,3) 应为 42');
check(S.facetPct(2, 3) === 67, 'facetPct(2,3) 应为 67');
check(S.facetPct(-2, 3) === 33, 'facetPct(-2,3) 应为 33');
check(S.facetPct(3, 3) === 75, 'facetPct(3,3) 应为 75');
check(S.facetPct(-3, 3) === 25, 'facetPct(-3,3) 应为 25');

// 3.2 维度百分比公式与合计 100
check(S.dimLeftPct(0, 15) === 50, 'dimLeftPct(0,15) 应为 50');
check(S.dimLeftPct(30, 15) === 100, 'dimLeftPct(30,15) 应为 100');
check(S.dimLeftPct(-30, 15) === 0, 'dimLeftPct(-30,15) 应为 0');
check(S.dimLeftPct(-3, 15) === 45, 'dimLeftPct(-3,15) 应为 45');
check(S.dimLeftPct(3, 15) === 55, 'dimLeftPct(3,15) 应为 55');
check(S.dimLeftPct(0, 6) === 50, 'dimLeftPct(0,6) 应为 50');
check(S.dimLeftPct(6, 6) === 75, 'dimLeftPct(6,6) 应为 75');
check(S.dimLeftPct(-12, 6) === 0, 'dimLeftPct(-12,6) 应为 0');
for (let n = 1; n <= 30; n++) {
  for (let sum = -2 * n; sum <= 2 * n; sum++) {
    const left = S.dimLeftPct(sum, n);
    const right = 100 - left;
    if (left < 0 || left > 100 || right < 0 || right > 100 || left + right !== 100) {
      fail('百分比合计异常：n=' + n + ', sum=' + sum + ' → ' + left + '/' + right);
      sum = 2 * n + 1;
    }
  }
}

// 3.3 强度分档边界：≤5 双倾向；6–15 轻微；16–30 中等；>30 明显
[
  [0, '双倾向'], [5, '双倾向'], [6, '轻微'], [15, '轻微'],
  [16, '中等'], [30, '中等'], [31, '明显'], [50, '明显']
].forEach(function (item) {
  const actual = S.bandFromDiff(item[0]);
  check(actual.label === item[1], 'bandFromDiff(' + item[0] + ') 应为 ' + item[1] + '，实际 ' + actual.label);
  const pct = 50 + item[0];
  check(S.bandForPct(pct).label === item[1], 'bandForPct(' + pct + ') 应为 ' + item[1]);
  check(S.bandForPct(100 - pct).label === item[1], 'bandForPct(' + (100 - pct) + ') 应为 ' + item[1]);
});

// 3.4 双倾向标注格式
check(S.blendNoteFor('E') === '双倾向：略偏 E，可归为 E 型', '双倾向标注格式不符（E）');
check(S.blendNoteFor('T') === '双倾向：略偏 T，可归为 T 型', '双倾向标注格式不符（T）');

// 3.5 一致性等级：D≤1 高；2–3 中；≥4 低
check(S.consistencyLevel(0) === '高' && S.consistencyLevel(1) === '高', '一致性 D=0/1 应为高');
check(S.consistencyLevel(2) === '中' && S.consistencyLevel(3) === '中', '一致性 D=2/3 应为中');
[4, 5, 6, 7, 8].forEach(function (d) {
  check(S.consistencyLevel(d) === '低', '一致性 D=' + d + ' 应为低');
});

/* ======================================================================
 * 4. 真实答题向量：32 型可达、边界/双倾向、一致性低、配对题不计分
 * ==================================================================== */

const N_BY_DIM = {};
DIMENSIONS.forEach(function (d) { N_BY_DIM[d.key] = 0; });
const QUESTIONS_BY_DIM = {};
DIMENSIONS.forEach(function (d) { QUESTIONS_BY_DIM[d.key] = []; });
QUESTIONS.forEach(function (q, idx) {
  if (!q.facet) return;
  const dimKey = facetById[q.facet].dim;
  N_BY_DIM[dimKey] += 1;
  QUESTIONS_BY_DIM[dimKey].push(idx);
});
EXPECTED_DIMS.forEach(function (d) {
  const expectedN = d.key === 'AT' ? 6 : 15;
  check(N_BY_DIM[d.key] === expectedN, '维度 ' + d.key + ' 计分题数应为 ' + expectedN + '，实际 ' + N_BY_DIM[d.key]);
});

/** 为每个维度构造指定 S_d 的答案（axis = signed * dir，每题为 -2..2） */
function makeAnswers(dimSums, consistencyAnswers) {
  const answers = new Array(TOTAL).fill(3);
  DIMENSIONS.forEach(function (dim) {
    let remaining = dimSums[dim.key] || 0;
    QUESTIONS_BY_DIM[dim.key].forEach(function (idx) {
      const q = QUESTIONS[idx];
      const facet = facetById[q.facet];
      const dir = facet.pole === dim.left ? 1 : -1;
      const axis = Math.max(-2, Math.min(2, remaining));
      remaining -= axis;
      const signed = axis * dir;
      const a = q.reversed ? -signed : signed;
      answers[idx] = a + 3;
    });
  });
  if (consistencyAnswers) {
    Object.keys(consistencyAnswers).forEach(function (idx) {
      answers[Number(idx)] = consistencyAnswers[idx];
    });
  }
  return answers;
}

function setConsistency(answers, consistent, overrides) {
  // 默认高一致性：正向/反向措辞分别答 5 / 1（a1=+2, a2=-2 → d=0）
  QUESTIONS.forEach(function (q, idx) {
    if (!q.consistencyPair) return;
    answers[idx] = q.reversed ? 1 : 5;
  });
  if (overrides) {
    Object.keys(overrides).forEach(function (idx) { answers[Number(idx)] = overrides[Number(idx)]; });
  }
  return answers;
}

// 4.1 32 种类型（16 基础 × A/T）均可达
const reachableCodes = new Set();
combos.forEach(function (baseCode) {
  ['A', 'T'].forEach(function (identity) {
    const dimSums = {};
    for (let i = 0; i < 4; i++) {
      const dim = EXPECTED_DIMS[i];
      const letter = baseCode[i];
      // 左极取满 +2N，右极取满 -2N
      dimSums[dim.key] = letter === dim.left ? 2 * N_BY_DIM[dim.key] : -2 * N_BY_DIM[dim.key];
    }
    dimSums.AT = identity === 'A' ? 2 * N_BY_DIM.AT : -2 * N_BY_DIM.AT;
    const answers = setConsistency(makeAnswers(dimSums));
    const result = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
    const target = baseCode + '-' + identity;
    if (result.code !== target) {
      fail('类型 ' + target + ' 不可达：构造答案得到 ' + result.code);
    } else {
      reachableCodes.add(result.code);
      check(result.baseCode === baseCode, target + ' 的 baseCode 应为 ' + baseCode);
      check(result.identity === identity, target + ' 的 identity 应为 ' + identity);
      result.dims.forEach(function (d) {
        check(d.leftPct + d.rightPct === 100, target + ' 维度 ' + d.key + ' 百分比合计不为 100');
      });
      const expectedPct = identity === 'A' ? 100 : 0;
      const at = result.dims.filter(function (d) { return d.key === 'AT'; })[0];
      check(at && at.leftPct === expectedPct, target + ' 的 AT 左极百分比应为 ' + expectedPct);
    }
  });
});
check(reachableCodes.size === 32, '可达类型数应为 32，实际 ' + reachableCodes.size);

// 4.2 全部中立（全选 3）：50% / 双倾向 / 代码 ESTJ-A / 一致性高
(function () {
  const answers = setConsistency(makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 }));
  // 全选 3 时一致性答案也应回到 3
  const neutral = new Array(TOTAL).fill(3);
  const rNone = S.computeResult(neutral, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(rNone.code === 'ESTJ-A', '全中立 50% 时类型应为 ESTJ-A（leftPct>=50 取左极），实际 ' + rNone.code);
  rNone.dims.forEach(function (d) {
    check(d.leftPct === 50 && d.rightPct === 50, '全中立时维度 ' + d.key + ' 应各 50%');
    check(d.band === '双倾向' && d.blend === true, '全中立时维度 ' + d.key + ' 应为双倾向');
    check(d.blendNote === '双倾向：略偏 ' + d.left + '，可归为 ' + d.left + ' 型',
      '全中立时维度 ' + d.key + ' 双倾向标注不符：' + d.blendNote);
    check(d.count === (d.key === 'AT' ? 6 : 15), '维度 ' + d.key + ' 计分题数应为 15/6');
  });
  rNone.facets.forEach(function (f) {
    check(f.pct === 50, '全中立时 facet ' + f.id + ' 应为 50%');
  });
  check(rNone.consistency.score === 0 && rNone.consistency.level === '高', '全中立时一致性应为 D=0 高');
  check(rNone.info && rNone.info.name === MBTI_TYPES.ESTJ.name, '结果对象 info 应来自 MBTI_TYPES');

  const rPct = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(rPct.consistency.level === '高', '配对题按正向 5 / 反向 1 作答时一致性应为高');
})();

// 4.3 边界/双倾向场景：EI=45%（双倾向，略偏 I）、AT=75%（轻微，偏 A）、TF=50%（双倾向）
(function () {
  const dimSums = { EI: -3, SN: 30, TF: 0, JP: -9, AT: 6 };
  const answers = setConsistency(makeAnswers(dimSums));
  const result = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  const byKey = {};
  result.dims.forEach(function (d) { byKey[d.key] = d; });

  check(byKey.EI.leftPct === 45 && byKey.EI.rightPct === 55, 'EI 场景应为 45/55，实际 ' + byKey.EI.leftPct + '/' + byKey.EI.rightPct);
  check(byKey.EI.band === '双倾向' && byKey.EI.blend === true, 'EI 45% 应为双倾向');
  check(byKey.EI.letter === 'I', 'EI 45% 应取右极 I');
  check(byKey.EI.blendNote === '双倾向：略偏 I，可归为 I 型', 'EI 双倾向标注不符：' + byKey.EI.blendNote);

  check(byKey.SN.leftPct === 100 && byKey.SN.band === '明显' && byKey.SN.blend === false, 'SN 100% 应为明显且非双倾向');
  check(byKey.SN.blendNote === '', '非双倾向维度不应有 blendNote');
  check(byKey.TF.leftPct === 50 && byKey.TF.band === '双倾向' && byKey.TF.letter === 'T', 'TF 50% 应为双倾向、取左极 T');
  check(byKey.JP.leftPct === 35 && byKey.JP.band === '轻微', 'JP 35% 应为轻微（差值 15），实际 ' + byKey.JP.band);
  check(byKey.AT.leftPct === 75 && byKey.AT.band === '中等' && byKey.AT.letter === 'A', 'AT 75% 应为中等（差值 25）、偏 A');

  check(result.code === 'ISTP-A', '边界场景类型应为 ISTP-A（I/S/T/P/A），实际 ' + result.code);
})();

// 4.4 分档边界真实得分：轻微下限与双倾向上限（EI 44%/45%、56%/55% 可由整数和取得）
(function () {
  // EI S_d=-3 → 45%（双倾向）；S_d=-4 → 43%（轻微）；S_d=4 → 57%（轻微）；S_d=5 → 58%（轻微）
  const cases = [
    [-3, 45, '双倾向'],
    [-4, 43, '轻微'],
    [4, 57, '轻微'],
    [5, 58, '轻微']
  ];
  cases.forEach(function (c) {
    const answers = setConsistency(makeAnswers({ EI: c[0], SN: 0, TF: 0, JP: 0, AT: 0 }));
    const result = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
    const ei = result.dims[0];
    check(ei.leftPct === c[1], 'EI 场景 S=' + c[0] + ' 应为 ' + c[1] + '%，实际 ' + ei.leftPct);
    check(ei.band === c[2], 'EI 场景 ' + c[1] + '% 应为 ' + c[2] + '，实际 ' + ei.band);
  });
  // 中等/明显边界：N=15，S_d=9 → 65%（轻微）；S_d=10 → 67%（中等）；S_d=19 → 82%（明显）
  [
    [9, 65, '轻微'],
    [10, 67, '中等'],
    [19, 82, '明显']
  ].forEach(function (c) {
    const answers = setConsistency(makeAnswers({ EI: 0, SN: c[0], TF: 0, JP: 0, AT: 0 }));
    const result = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
    const sn = result.dims[1];
    check(sn.leftPct === c[1], 'SN 场景 S=' + c[0] + ' 应为 ' + c[1] + '%，实际 ' + sn.leftPct);
    check(sn.band === c[2], 'SN 场景 ' + c[1] + '% 应为 ' + c[2] + '，实际 ' + sn.band);
  });
})();

// 4.5 一致性指数场景（真实配对题索引）
(function () {
  const pairIdx = {};
  Object.keys(pairItems).forEach(function (k) {
    pairIdx[k] = pairItems[k].map(function (it) { return it.idx; }).sort(function (a, b) { return a - b; });
  });
  const pair1 = pairIdx['1'];
  const pair2 = pairIdx['2'];
  // 保证配对题顺序中第一题为正向、第二题为反向（生成器如此，但也按极性通用处理）
  function polarityOrder(idx) {
    const first = QUESTIONS[idx[0]].reversed ? idx[1] : idx[0];
    const second = first === idx[0] ? idx[1] : idx[0];
    return { positive: first, negative: second };
  }
  const p1 = polarityOrder(pair1);
  const p2 = polarityOrder(pair2);

  // 高：D=1（pair1: +2 与 -1 → |1|=1；pair2: +2 与 -2 → 0）
  const highAnswers = makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 });
  setConsistency(highAnswers);
  highAnswers[p1.positive] = 5; // a=+2
  highAnswers[p1.negative] = 2; // a=-1 → |2+(-1)|=1
  let r = S.computeResult(highAnswers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(r.consistency.score === 1 && r.consistency.level === '高', '一致性场景 D=1 应为高，实际 D=' + r.consistency.score + ' ' + r.consistency.level);

  // 中：D=2（pair1: +2 与 0 → 2）
  const midAnswers = makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 });
  setConsistency(midAnswers);
  midAnswers[p1.positive] = 5; // +2
  midAnswers[p1.negative] = 3; // 0 → 2
  r = S.computeResult(midAnswers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(r.consistency.score === 2 && r.consistency.level === '中', '一致性场景 D=2 应为中，实际 D=' + r.consistency.score + ' ' + r.consistency.level);

  // 中：D=3（pair1 2 + pair2 1）
  const mid3Answers = makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 });
  setConsistency(mid3Answers);
  mid3Answers[p1.positive] = 5; // +2
  mid3Answers[p1.negative] = 3; // 0 → 2
  mid3Answers[p2.positive] = 5; // +2
  mid3Answers[p2.negative] = 2; // -1 → 1
  r = S.computeResult(mid3Answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(r.consistency.score === 3 && r.consistency.level === '中', '一致性场景 D=3 应为中，实际 D=' + r.consistency.score + ' ' + r.consistency.level);

  // 低：D=4（pair1 正向与反向都选 5 → a1=+2, a2=+2 → d=4；pair2 一致 → 0）
  const lowAnswers = makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 });
  setConsistency(lowAnswers);
  lowAnswers[p1.positive] = 5;
  lowAnswers[p1.negative] = 5;
  r = S.computeResult(lowAnswers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(r.consistency.score === 4 && r.consistency.level === '低' && r.consistency.low === true,
    '一致性低场景 D=4 应为低，实际 D=' + r.consistency.score + ' ' + r.consistency.level);

  // 极端：两对都强烈矛盾 → D=8
  const maxAnswers = makeAnswers({ EI: 0, SN: 0, TF: 0, JP: 0, AT: 0 });
  setConsistency(maxAnswers);
  maxAnswers[p1.positive] = 5; maxAnswers[p1.negative] = 5;
  maxAnswers[p2.positive] = 5; maxAnswers[p2.negative] = 5;
  r = S.computeResult(maxAnswers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(r.consistency.score === 8 && r.consistency.level === '低', '一致性 D=8 应为低');

  // 配对题不参与任何维度/facet 计分：仅修改配对题答案，维度与 facet 结果保持不变
  const base = setConsistency(makeAnswers({ EI: 3, SN: -2, TF: 5, JP: -4, AT: 2 }));
  const baseResult = S.computeResult(base, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  const changed = base.slice();
  changed[p1.positive] = 1; changed[p1.negative] = 1; changed[p2.positive] = 1; changed[p2.negative] = 1;
  const changedResult = S.computeResult(changed, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  check(changedResult.code === baseResult.code, '修改配对题答案不应改变类型码');
  baseResult.dims.forEach(function (d, i) {
    check(changedResult.dims[i].leftPct === d.leftPct, '修改配对题答案不应改变维度 ' + d.key + ' 百分比');
  });
  baseResult.facets.forEach(function (f, i) {
    check(changedResult.facets[i].pct === f.pct, '修改配对题答案不应改变 facet ' + f.id + ' 百分比');
  });
  check(changedResult.consistency.score !== baseResult.consistency.score, '修改配对题答案应改变一致性分数');

  // 同向措辞模式的 d = |a1 - a2|（直接对引擎函数做单元测试）
  const fakeQuestions = [
    { id: 'p1a', consistencyPair: 1, reversed: false },
    { id: 'p1b', consistencyPair: 1, reversed: false }
  ];
  const sameDir = S.computeConsistency([5, 2], fakeQuestions); // a1=2, a2=-1 → |2-(-1)|=3
  check(sameDir.score === 3, '同向措辞配对题 d 应为 |a1-a2|=3，实际 ' + sameDir.score);
  const sameDir2 = S.computeConsistency([5, 4], fakeQuestions); // a1=2, a2=1 → 1
  check(sameDir2.score === 1 && sameDir2.level === '高', '同向措辞配对题 d 应为 |a1-a2|=1');
})();

// 4.6 反向题计分验证：某 facet 三题全选 5 → 两正一反，S_f = 2 + 2 - 2 = 2 → 67%
(function () {
  const answers = new Array(TOTAL).fill(3);
  const targetFacet = 'social_initiative';
  QUESTIONS.forEach(function (q, idx) {
    if (q.facet === targetFacet) answers[idx] = 5;
  });
  const result = S.computeResult(answers, { questions: QUESTIONS, dimensions: DIMENSIONS, facets: FACETS, types: MBTI_TYPES });
  const facet = result.facets.filter(function (f) { return f.id === targetFacet; })[0];
  check(facet && facet.pct === 67, '反向题验证：facet 三题全选 5 应得 67%，实际 ' + (facet ? facet.pct : 'N/A'));
  check(facet && facet.pole === 'E' && facet.band === '偏 E', 'facet 67% 应偏向 E');
  const ei = result.dims.filter(function (d) { return d.key === 'EI'; })[0];
  // S_d = +2，N=15 → round((2+30)/60*100)=53
  check(ei && ei.leftPct === 53, '反向题验证：EI 维度应得 53%，实际 ' + (ei ? ei.leftPct : 'N/A'));
})();

/* ======================================================================
 * 5. MBTI_DEEP 完整性（PRD §5）
 * ==================================================================== */

let deepLoaded = false;
if (!deepSrc || !MBTI_DEEP) {
  fail('缺少 data-deep.js 或未定义全局 const MBTI_DEEP（结果页高级层内容依赖它）');
} else {
  deepLoaded = true;
  const deep = MBTI_DEEP;

  // 5.1 facets：22 个 key 与 FACETS 一一对应，name / desc 非空，desc 40–80 字
  check(deep.facets && typeof deep.facets === 'object' && !Array.isArray(deep.facets), 'MBTI_DEEP.facets 应为对象');
  const deepFacetKeys = deep.facets ? Object.keys(deep.facets) : [];
  check(deepFacetKeys.length === 22, 'MBTI_DEEP.facets 应有 22 个 key，实际 ' + deepFacetKeys.length);
  EXPECTED_FACETS.forEach(function (expected) {
    const id = expected[0];
    const item = deep.facets ? deep.facets[id] : null;
    if (!item) { fail('MBTI_DEEP.facets 缺少 ' + id); return; }
    check(typeof item.name === 'string' && item.name.trim().length > 0, 'MBTI_DEEP.facets.' + id + ' 缺少 name');
    check(item.name === expected[2], 'MBTI_DEEP.facets.' + id + '.name 应为 ' + expected[2] + '，实际 ' + item.name);
    check(typeof item.desc === 'string' && item.desc.trim().length > 0, 'MBTI_DEEP.facets.' + id + ' 缺少 desc');
    scanCopyText('MBTI_DEEP.facets.' + id + '.name', item.name);
    scanCopyText('MBTI_DEEP.facets.' + id + '.desc', item.desc);
    if (typeof item.desc === 'string') {
      check(item.desc.length >= 40 && item.desc.length <= 80,
        'MBTI_DEEP.facets.' + id + '.desc 长度 ' + item.desc.length + '，超出 40–80 字');
    }
  });
  deepFacetKeys.forEach(function (k) {
    check(Boolean(facetById[k]), 'MBTI_DEEP.facets 含未知 key ' + k);
  });

  // 5.2 identity：A / T 非空，desc 80–140 字
  check(deep.identity && typeof deep.identity === 'object', 'MBTI_DEEP.identity 应为对象');
  ['A', 'T'].forEach(function (key) {
    const item = deep.identity ? deep.identity[key] : null;
    if (!item) { fail('MBTI_DEEP.identity 缺少 ' + key); return; }
    check(typeof item.name === 'string' && item.name.trim().length > 0, 'MBTI_DEEP.identity.' + key + ' 缺少 name');
    check(typeof item.desc === 'string' && item.desc.trim().length > 0, 'MBTI_DEEP.identity.' + key + ' 缺少 desc');
    scanCopyText('MBTI_DEEP.identity.' + key + '.name', item.name);
    scanCopyText('MBTI_DEEP.identity.' + key + '.desc', item.desc);
    if (typeof item.desc === 'string') {
      check(item.desc.length >= 80 && item.desc.length <= 140,
        'MBTI_DEEP.identity.' + key + '.desc 长度 ' + item.desc.length + '，超出 80–140 字');
    }
  });
  if (deep.identity) {
    Object.keys(deep.identity).forEach(function (k) {
      check(k === 'A' || k === 'T', 'MBTI_DEEP.identity 含多余的键 ' + k);
    });
  }

  // 5.3 types：16 个基础类型 × 5 段非空，每段 120–220 字
  const DEEP_SECTIONS = ['career', 'growth', 'relationship', 'learning', 'stress'];
  check(deep.types && typeof deep.types === 'object', 'MBTI_DEEP.types 应为对象');
  const deepTypeKeys = deep.types ? Object.keys(deep.types) : [];
  check(deepTypeKeys.length === 16, 'MBTI_DEEP.types 应有 16 个基础类型，实际 ' + deepTypeKeys.length);
  combos.forEach(function (code) {
    const item = deep.types ? deep.types[code] : null;
    if (!item) { fail('MBTI_DEEP.types 缺少 ' + code); return; }
    DEEP_SECTIONS.forEach(function (section) {
      const text = item[section];
      check(typeof text === 'string' && text.trim().length > 0, 'MBTI_DEEP.types.' + code + ' 缺少 ' + section);
      scanCopyText('MBTI_DEEP.types.' + code + '.' + section, text);
      if (typeof text === 'string') {
        check(text.length >= 120 && text.length <= 220,
          'MBTI_DEEP.types.' + code + '.' + section + ' 长度 ' + text.length + '，超出 120–220 字');
      }
    });
    Object.keys(item).forEach(function (k) {
      check(DEEP_SECTIONS.indexOf(k) !== -1, 'MBTI_DEEP.types.' + code + ' 含多余的段 ' + k);
    });
  });
  deepTypeKeys.forEach(function (code) {
    check(combos.indexOf(code) !== -1, 'MBTI_DEEP.types 含未知类型 ' + code);
  });
}

/* ======================================================================
 * 输出
 * ==================================================================== */

if (problems.length) {
  console.error('数据校验失败（' + problems.length + ' 项，共执行 ' + checksRun + ' 项检查）：');
  problems.forEach(function (p) { console.error(' - ' + p); });
  process.exitCode = 1;
} else {
  console.log('数据校验通过：' + TOTAL + ' 题（' + scoredCount + ' 计分题 + 4 配对题，一页一题共 ' + SCREENS + ' 屏）/ ' +
    DIMENSIONS.length + ' 维 / ' + FACETS.length + ' facet / 32 型全部可达；' +
    '分档、双倾向、一致性公式与场景用例通过；MBTI_DEEP ' +
    (deepLoaded ? '完整性通过（22 facets / 16 types × 5 段 / identity A、T）' : '未加载') +
    '；禁用词扫描覆盖 MBTI_TYPES、MBTI_DEEP、QUESTIONS[].text 与 DIMENSIONS 文案（含医疗/绝对化词表）。共执行 ' + checksRun + ' 项检查。');
}
