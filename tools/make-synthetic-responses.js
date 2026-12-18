#!/usr/bin/env node
/**
 * MBTI Pro v2 合成作答数据生成器（Node，无第三方依赖）
 *
 * ⚠ 本脚本生成的是“合成/模拟数据，非真实样本”（synthetic/mock data）。
 *   用途：在没有真实作答数据时跑通 tools/psychometrics.js 分析管线、验证计算实现。
 *   不得把基于此数据的任何输出写成真实信度、真实常模或真实用户统计结论。
 *   生成的 JSON 顶层与每条作答均带 "synthetic": true 与明确警示文字；
 *   psychometrics.js 读取时会检测到并显著标注。
 *
 * 用法：
 *   node tools/make-synthetic-responses.js [选项]
 *
 * 选项：
 *   --out <path>     输出文件（默认：tools/synthetic-responses.json）
 *   --n <number>     生成作答人数（默认 120）
 *   --seed <number>  随机种子，保证可复现（默认 42）
 *   --data <path>    指定 data.js 路径（默认：脚本上一级目录的 data.js）
 *   --help, -h       显示帮助
 *
 * 数据生成模型（仅用于模拟合理相关结构，不宣称任何心理测量学真实性）：
 *   - 每个维度为每位“合成作答者”抽取一个维度潜在因子 g ~ N(0,1)；
 *   - 每个 facet 的潜在特质 θ = 0.6·g·s + 0.8·ε（ε ~ N(0,1)；s 在 facet 极点等于维度左极时为 +1，否则为 -1，使同维度各 facet 对齐、facets 间存在弱到中度相关）；
 *   - 该 facet 下每题的倾向 = 0.95·θ + 噪声 N(0, 0.9)，再按是否反向题映射到 1–5；
 *   - 一致性配对题：同一对共享一个命题倾向，按“一正一反”措辞取向加入独立噪声；
 *   - 作答值四舍五入并截断到 1–5。
 */

'use strict';

const fs = require('fs');
const path = require('path');

// PRD v2 §1 的 facet → 维度归属与偏向极点（仅用于合成数据的相关结构建模）
const FACET_META = {
  social_initiative: { dim: 'EI', pole: 'E' }, expressiveness: { dim: 'EI', pole: 'E' },
  solitude_need: { dim: 'EI', pole: 'I' }, stimulation_seek: { dim: 'EI', pole: 'E' },
  social_battery: { dim: 'EI', pole: 'E' },
  concrete_practical: { dim: 'SN', pole: 'S' }, imagination: { dim: 'SN', pole: 'N' },
  abstract_thinking: { dim: 'SN', pole: 'N' }, experience_reliance: { dim: 'SN', pole: 'S' },
  possibility_focus: { dim: 'SN', pole: 'N' },
  logic_analysis: { dim: 'TF', pole: 'T' }, fairness_principles: { dim: 'TF', pole: 'T' },
  empathy_care: { dim: 'TF', pole: 'F' }, values_alignment: { dim: 'TF', pole: 'F' },
  conflict_directness: { dim: 'TF', pole: 'T' },
  planning: { dim: 'JP', pole: 'J' }, orderliness: { dim: 'JP', pole: 'J' },
  closure_need: { dim: 'JP', pole: 'J' }, flexibility: { dim: 'JP', pole: 'P' },
  spontaneity: { dim: 'JP', pole: 'P' },
  confidence_resilience: { dim: 'AT', pole: 'A' }, emotional_sensitivity: { dim: 'AT', pole: 'T' }
};
// 各维度左极字母（维度因子正方向对齐左极）
const DIM_LEFT = { EI: 'E', SN: 'S', TF: 'T', JP: 'J', AT: 'A' };

function parseArgs(argv) {
  const opts = {
    out: path.join(__dirname, 'synthetic-responses.json'),
    n: 120,
    seed: 42,
    data: path.join(__dirname, '..', 'data.js'),
    help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--out') {
      opts.out = requireValue(argv, ++i, '--out');
    } else if (arg === '--n') {
      const v = Number(requireValue(argv, ++i, '--n'));
      if (!Number.isInteger(v) || v < 0 || v > 100000) throw new Error('--n 需要 0–100000 的整数。');
      opts.n = v;
    } else if (arg === '--seed') {
      const v = Number(requireValue(argv, ++i, '--seed'));
      if (!Number.isFinite(v)) throw new Error('--seed 需要数字。');
      opts.seed = Math.floor(v);
    } else if (arg === '--data') {
      opts.data = requireValue(argv, ++i, '--data');
    } else {
      throw new Error('未知参数：' + arg + '（用 --help 查看用法）');
    }
  }
  return opts;
}

function requireValue(argv, idx, flag) {
  if (idx >= argv.length || argv[idx] === undefined) throw new Error(flag + ' 缺少参数值。');
  return argv[idx];
}

function usage() {
  console.log([
    'MBTI Pro v2 合成作答数据生成器（Node，无依赖）',
    '',
    '⚠ 生成的是合成/模拟数据，非真实样本；仅用于跑通分析管线。',
    '',
    '用法：',
    '  node tools/make-synthetic-responses.js [--out tools/synthetic-responses.json] [--n 120] [--seed 42] [--data data.js]',
    '',
    '选项：',
    '  --out <path>     输出文件路径（默认 tools/synthetic-responses.json）',
    '  --n <number>     作答人数（默认 120）',
    '  --seed <number>  随机种子（默认 42）',
    '  --data <path>    data.js 路径（默认脚本上一级目录）',
    '  -h, --help       显示本帮助'
  ].join('\n'));
}

function loadDataJs(dataPath) {
  let src;
  try {
    src = fs.readFileSync(dataPath, 'utf8');
  } catch (err) {
    throw new Error('无法读取 data.js：' + dataPath + '（' + err.message + '）');
  }
  let ctx;
  try {
    ctx = new Function(
      src.replace(/^﻿/, '') + '\n;return {' +
      'QUESTIONS: typeof QUESTIONS !== "undefined" ? QUESTIONS : null' +
      '};'
    )();
  } catch (err) {
    throw new Error('无法解析 data.js（按浏览器全局脚本执行失败）：' + err.message);
  }
  let questions = ctx.QUESTIONS;
  if (questions && !Array.isArray(questions) && typeof questions === 'object') {
    questions = Object.keys(questions).map(function (k) {
      const q = questions[k];
      return Object.assign({ id: (q && q.id) || k }, q);
    });
  }
  if (!Array.isArray(questions) || !questions.length) {
    throw new Error('data.js 中没有 QUESTIONS 题目数据。');
  }
  const missingId = questions.filter(function (q) { return !q || typeof q.id !== 'string' || !q.id.trim(); }).length;
  const facetCount = questions.filter(function (q) { return q && typeof q.facet === 'string' && q.facet; }).length;
  if (missingId > 0 || facetCount === 0) {
    throw new Error(
      '当前 data.js 不是 v2 题库结构：共 ' + questions.length + ' 题，' +
      (missingId > 0 ? missingId + ' 题缺少 id 字段；' : '') +
      '带 facet 字段的题目数为 ' + facetCount + '。\n' +
      'make-synthetic-responses.js 需要 PRD v2 的 70 题结构（计分题含 id/facet/reversed，一致性题含 consistencyPair）。\n' +
      '请在前端1号完成 data.js v2 题库更新后重试，或用 --data 指定 v2 的 data.js。'
    );
  }
  const seen = new Set();
  questions.forEach(function (q) {
    if (seen.has(q.id)) throw new Error('data.js 中存在重复题目 id：' + q.id);
    seen.add(q.id);
  });
  const badReversed = questions.filter(function (q) {
    if (!q || typeof q.facet !== 'string' || !q.facet) return false;
    if (q.consistencyPair !== undefined && q.consistencyPair !== null) return false;
    return typeof q.reversed !== 'boolean';
  });
  if (badReversed.length) {
    throw new Error(
      'data.js 中有 ' + badReversed.length + ' 道计分题的 reversed 字段不是布尔值：' +
      badReversed.slice(0, 10).map(function (q) {
        return q.id + '（' + (q.reversed === undefined ? 'undefined' : typeof q.reversed + ' ' + JSON.stringify(q.reversed)) + '）';
      }).join('、') +
      (badReversed.length > 10 ? ' 等' : '') +
      '。无法确定计分方向，请先修复题库后再生成合成数据。'
    );
  }
  return questions;
}

/* ------------------------------------------------------------------ *
 * 确定性伪随机数（mulberry32）与正态抽样（Box-Muller）
 * ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function clampAnswer(x) {
  if (x < 1) return 1;
  if (x > 5) return 5;
  return x;
}

/* ------------------------------------------------------------------ *
 * 生成
 * ------------------------------------------------------------------ */

function generateQuestions(questions, n, seed) {
  const rng = mulberry32(seed);

  const facetItems = new Map();      // facet -> [question]
  const consistencyPairs = new Map(); // pair key -> [question]
  const others = [];
  questions.forEach(function (q) {
    if (q.consistencyPair !== undefined && q.consistencyPair !== null) {
      const key = String(q.consistencyPair);
      if (!consistencyPairs.has(key)) consistencyPairs.set(key, []);
      consistencyPairs.get(key).push(q);
    } else if (typeof q.facet === 'string' && q.facet) {
      if (!facetItems.has(q.facet)) facetItems.set(q.facet, []);
      facetItems.get(q.facet).push(q);
    } else {
      others.push(q);
    }
  });

  const responses = [];
  const baseTime = Date.parse('2026-01-01T00:00:00.000Z');

  for (let i = 0; i < n; i++) {
    const answers = {};

    // 维度级潜在因子（让同维度 facet 间有合理相关，而非完全独立）
    const dimFactors = { EI: gaussian(rng), SN: gaussian(rng), TF: gaussian(rng), JP: gaussian(rng), AT: gaussian(rng), _: gaussian(rng) };

    // facet 计分题（反向题映射为相反方向）
    facetItems.forEach(function (items, facet) {
      const meta = FACET_META[facet];
      const dimKey = meta ? meta.dim : '_';
      // 维度因子 g 正方向对齐维度左极；facet 极点若在右极则对其取反
      const poleSign = meta && meta.pole !== DIM_LEFT[meta.dim] ? -1 : 1;
      const theta = 0.6 * dimFactors[dimKey] * poleSign + 0.8 * gaussian(rng);
      items.forEach(function (q) {
        const towardPole = theta * 0.95 + gaussian(rng) * 0.9;
        const agreement = q.reversed ? -towardPole : towardPole;
        answers[q.id] = clampAnswer(Math.round(3 + agreement));
      });
    });

    // 一致性配对题（同对一正一反措辞，共享命题倾向 + 独立噪声）
    consistencyPairs.forEach(function (qs) {
      const theta = gaussian(rng) * 1.1;
      qs.forEach(function (q, idx) {
        const polarity = idx % 2 === 0 ? 1 : -1;
        const agreement = polarity * theta + gaussian(rng) * 0.5;
        answers[q.id] = clampAnswer(Math.round(3 + agreement));
      });
    });

    // 兜底：结构异常的题用弱随机作答，保证每个题 id 都有答案
    others.forEach(function (q) {
      answers[q.id] = clampAnswer(Math.round(3 + gaussian(rng) * 1.0));
    });

    // 按 data.js 题目顺序排列 answers 键
    const ordered = {};
    questions.forEach(function (q) { ordered[q.id] = answers[q.id]; });

    responses.push({
      id: 'synthetic-' + String(i + 1).padStart(4, '0'),
      synthetic: true,
      submittedAt: new Date(baseTime + i * 3600 * 1000).toISOString(),
      answers: ordered
    });
  }

  return {
    responses: responses,
    counts: {
      scored: questions.length - (function () {
        let c = 0;
        consistencyPairs.forEach(function (qs) { c += qs.length; });
        return c + others.length;
      })(),
      consistency: (function () {
        let c = 0;
        consistencyPairs.forEach(function (qs) { c += qs.length; });
        return c;
      })(),
      consistencyPairs: consistencyPairs.size,
      facets: facetItems.size,
      others: others.length
    }
  };
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error('错误：' + err.message);
    process.exit(1);
  }
  if (opts.help) {
    usage();
    return;
  }

  try {
    const questions = loadDataJs(opts.data);
    const generated = generateQuestions(questions, opts.n, opts.seed);

    const output = {
      version: 2,
      schema: 'mbti-pro-v2-responses',
      synthetic: true,
      warning: '合成/模拟数据，非真实样本（synthetic/mock data, NOT real human responses）。仅用于跑通与验证心理测量学分析管线，不得作为真实信度、常模或任何真实统计结论引用。',
      generator: 'tools/make-synthetic-responses.js',
      seed: opts.seed,
      n: opts.n,
      generatedAt: new Date().toISOString(),
      responses: generated.responses
    };

    const outPath = path.resolve(opts.out);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');

    console.log('已生成合成作答数据：' + outPath);
    console.log('  n = ' + opts.n + '，题目 ' + questions.length + '（计分 ' + generated.counts.scored +
      ' / 一致性配对 ' + generated.counts.consistency + '，' + generated.counts.consistencyPairs +
      ' 对），facet ' + generated.counts.facets + ' 个，seed = ' + opts.seed);
    if (generated.counts.others > 0) {
      console.log('  提示：有 ' + generated.counts.others + ' 道题既无 facet 也无 consistencyPair，已用随机值填充。');
    }
    console.log('⚠ 合成/模拟数据，非真实样本：仅用于验证分析管线，不得作为真实信度或常模引用。');
    console.log('下一步：node tools/psychometrics.js "' + outPath + '" --data "' + path.resolve(opts.data) + '"');
  } catch (err) {
    console.error('错误：' + err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  generateQuestions: generateQuestions,
  mulberry32: mulberry32
};
