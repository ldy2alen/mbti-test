#!/usr/bin/env node
/**
 * MBTI Pro v2 心理测量学分析工具（Node，无第三方依赖）
 *
 * 用法：
 *   node tools/psychometrics.js <responses.json> [选项]
 *
 * 选项：
 *   --data <path>    指定 data.js 路径（默认：脚本上一级目录的 data.js）
 *   --min-n <number> 样本量参考阈值（默认 30；低于此值标注“样本不足”，但仍展示可计算值）
 *   --json           以 JSON 格式输出分析报告到 stdout
 *   --out <path>     同时把 JSON 报告写入文件
 *   --help, -h       显示帮助
 *
 * 输入作答 JSON schema（后端一号定义，见 docs/psychometrics.md）：
 *   {
 *     "version": 2,
 *     "responses": [
 *       { "id": "anon-1", "submittedAt": "2026-12-19T08:00:00Z", "answers": { "q1": 5, "q2": 2 } }
 *     ]
 *   }
 *   - 题 id 以 data.js 中每道题的 id 为准；作答值为 1–5 的整数。
 *   - 若顶层带 "synthetic": true（或任一条作答带 synthetic: true），报告会显著标注“合成/模拟数据，非真实样本”。
 *
 * 说明：
 *   - data.js 是浏览器全局脚本（顶层 const，无 module.exports），这里用 new Function 载入。
 *   - 一致性配对题（consistencyPair）只做校验，不计入任何维度/facet 的信度分析。
 *   - 每个量表（维度/facet）采用“该量表题目全部作答”的完整作答（complete-case）；各量表 n 可能不同。
 *   - n < 2 或方差为 0 时返回 null（输出为“—（不可计算）”），绝不除零；n=0 时提示“样本不足”。
 */

'use strict';

const fs = require('fs');
const path = require('path');

const EPS = 1e-12;

/* ------------------------------------------------------------------ *
 * PRD v2 规范元数据（维度与 22 个 facet；若 data.js 提供维度标题/名称则以 data.js 覆盖）
 * ------------------------------------------------------------------ */

const PRD_DIMENSIONS = [
  { key: 'EI', title: '能量方向', left: 'E', right: 'I', leftName: '外向', rightName: '内向' },
  { key: 'SN', title: '信息获取', left: 'S', right: 'N', leftName: '实感', rightName: '直觉' },
  { key: 'TF', title: '决策方式', left: 'T', right: 'F', leftName: '思考', rightName: '情感' },
  { key: 'JP', title: '生活方式', left: 'J', right: 'P', leftName: '判断', rightName: '感知' },
  { key: 'AT', title: '心态（Identity）', left: 'A', right: 'T', leftName: '坚定', rightName: '敏感' }
];

const PRD_FACETS = [
  { id: 'social_initiative', name: '社交主动', pole: 'E', dim: 'EI' },
  { id: 'expressiveness', name: '表达互动', pole: 'E', dim: 'EI' },
  { id: 'solitude_need', name: '独处充电', pole: 'I', dim: 'EI' },
  { id: 'stimulation_seek', name: '新鲜刺激', pole: 'E', dim: 'EI' },
  { id: 'social_battery', name: '人群续航', pole: 'E', dim: 'EI' },

  { id: 'concrete_practical', name: '具体务实', pole: 'S', dim: 'SN' },
  { id: 'imagination', name: '想象联想', pole: 'N', dim: 'SN' },
  { id: 'abstract_thinking', name: '抽象思考', pole: 'N', dim: 'SN' },
  { id: 'experience_reliance', name: '经验依赖', pole: 'S', dim: 'SN' },
  { id: 'possibility_focus', name: '可能性关注', pole: 'N', dim: 'SN' },

  { id: 'logic_analysis', name: '逻辑分析', pole: 'T', dim: 'TF' },
  { id: 'fairness_principles', name: '原则公正', pole: 'T', dim: 'TF' },
  { id: 'empathy_care', name: '共情关怀', pole: 'F', dim: 'TF' },
  { id: 'values_alignment', name: '价值取向', pole: 'F', dim: 'TF' },
  { id: 'conflict_directness', name: '直接坦率', pole: 'T', dim: 'TF' },

  { id: 'planning', name: '计划性', pole: 'J', dim: 'JP' },
  { id: 'orderliness', name: '条理性', pole: 'J', dim: 'JP' },
  { id: 'closure_need', name: '确定需求', pole: 'J', dim: 'JP' },
  { id: 'flexibility', name: '灵活性', pole: 'P', dim: 'JP' },
  { id: 'spontaneity', name: '临场应变', pole: 'P', dim: 'JP' },

  { id: 'confidence_resilience', name: '自信抗压', pole: 'A', dim: 'AT' },
  { id: 'emotional_sensitivity', name: '情绪敏感', pole: 'T', dim: 'AT' }
];

/* ------------------------------------------------------------------ *
 * 命令行参数
 * ------------------------------------------------------------------ */

function parseArgs(argv) {
  const opts = {
    responses: null,
    data: path.join(__dirname, '..', 'data.js'),
    minN: 30,
    json: false,
    out: null,
    help: false
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--json') {
      opts.json = true;
    } else if (arg === '--data') {
      opts.data = requireValue(argv, ++i, '--data');
    } else if (arg === '--out') {
      opts.out = requireValue(argv, ++i, '--out');
    } else if (arg === '--min-n') {
      const v = Number(requireValue(argv, ++i, '--min-n'));
      if (!Number.isFinite(v) || v < 2) throw new Error('--min-n 需要 ≥ 2 的数字。');
      opts.minN = Math.floor(v);
    } else if (arg.startsWith('-')) {
      throw new Error('未知选项：' + arg + '（用 --help 查看用法）');
    } else if (!opts.responses) {
      opts.responses = arg;
    } else {
      throw new Error('多余的位置参数：' + arg);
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
    'MBTI Pro v2 心理测量学分析工具（Node，无依赖）',
    '',
    '用法：',
    '  node tools/psychometrics.js <responses.json> [--data data.js] [--min-n 30] [--json] [--out report.json]',
    '',
    '输出：',
    '  - 作答数 n（以及各量表完整作答 n）',
    '  - 各维度 / 各 facet：Cronbach\'s α、校正题总相关（item-rest correlation）、奇偶分半信度（Spearman-Brown 校正）',
    '  - 五个维度之间的 Pearson 相关（成对完整样本）',
    '  - n=0 或 n<2 时提示“样本不足”，不除零；数值不可计算时显示 “—”',
    '',
    '选项：',
    '  --data <path>     指定 data.js 路径（默认脚本上一级目录）',
    '  --min-n <number>  样本量参考阈值（默认 30），低于阈值标注“样本不足”',
    '  --json            以 JSON 输出到 stdout',
    '  --out <path>      同时写出 JSON 报告文件',
    '  -h, --help        显示本帮助'
  ].join('\n'));
}

/* ------------------------------------------------------------------ *
 * 载入 data.js 与构建题目/维度/facet 元数据
 * ------------------------------------------------------------------ */

function loadDataJs(dataPath) {
  let src;
  try {
    src = fs.readFileSync(dataPath, 'utf8');
  } catch (err) {
    throw new Error('无法读取 data.js：' + dataPath + '（' + err.message + '）');
  }
  let ctx;
  try {
    // data.js 为浏览器全局脚本（顶层 const）。只求值常量，不执行任何 DOM 代码。
    ctx = new Function(
      src.replace(/^﻿/, '') + '\n;return {' +
      'QUESTIONS: typeof QUESTIONS !== "undefined" ? QUESTIONS : null,' +
      'DIMENSIONS: typeof DIMENSIONS !== "undefined" ? DIMENSIONS : null,' +
      'FACETS: typeof FACETS !== "undefined" ? FACETS : null' +
      '};'
    )();
  } catch (err) {
    throw new Error('无法解析 data.js（按浏览器全局脚本执行失败）：' + err.message);
  }
  return ctx;
}

function normalizeQuestions(raw) {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (raw && typeof raw === 'object') {
    return Object.keys(raw).map(function (k) {
      const q = raw[k];
      if (q && typeof q === 'object') {
        return Object.assign({ id: q.id || k }, q);
      }
      return null;
    }).filter(Boolean);
  }
  return [];
}

function buildDimensions(ctx, warnings) {
  const dims = PRD_DIMENSIONS.map(function (d) { return Object.assign({}, d); });
  const dimByKey = new Map(dims.map(function (d) { return [d.key, d]; }));
  if (Array.isArray(ctx.DIMENSIONS)) {
    ctx.DIMENSIONS.forEach(function (d) {
      if (!d || typeof d !== 'object') return;
      let target = null;
      const keys = [d.key, d.id, d.code, d.dim, (d.left && d.right) ? String(d.left) + String(d.right) : null]
        .filter(Boolean)
        .map(function (k) { return String(k).toUpperCase(); });
      for (const k of keys) {
        if (dimByKey.has(k)) { target = dimByKey.get(k); break; }
      }
      if (!target && d.left && d.right) {
        target = dims.find(function (x) { return x.left === d.left && x.right === d.right; }) || null;
      }
      if (!target) {
        warnings.push('data.js 的 DIMENSIONS 中存在未识别的维度（' +
          (d.key || d.id || (d.left || '?') + '/' + (d.right || '?')) +
          '），已按 PRD 的 5 维结构忽略。');
        return;
      }
      if (d.title) target.title = d.title;
      if (d.leftName) target.leftName = d.leftName;
      if (d.rightName) target.rightName = d.rightName;
    });
  }
  return { dims, dimByKey };
}

function normalizeDimKey(v) {
  if (v === undefined || v === null || v === '') return null;
  return String(v).trim().toUpperCase();
}

function describeValue(v) {
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'string') return '字符串 ' + JSON.stringify(v);
  if (typeof v === 'boolean' || typeof v === 'number') return typeof v + ' ' + String(v);
  return typeof v;
}

function collectDataFacetMeta(ctx) {
  const out = new Map();

  function record(id, meta, parentDim) {
    if (typeof id !== 'string' || !id) return;
    if (!meta || typeof meta !== 'object') meta = {};
    let entry = out.get(id);
    if (!entry) {
      entry = { id: id, name: null, pole: null, declaredDims: [], parentDims: [] };
      out.set(id, entry);
    }
    if (meta.name && !entry.name) entry.name = meta.name;
    if (meta.pole && !entry.pole) entry.pole = meta.pole;
    const declared = normalizeDimKey(meta.dim || meta.dimension);
    if (declared) entry.declaredDims.push(declared);
    const parent = normalizeDimKey(parentDim);
    if (parent) entry.parentDims.push(parent);
  }

  function add(f, parentDim) {
    if (!f) return;
    if (Array.isArray(f)) {
      f.forEach(function (x) { add(x, parentDim); });
      return;
    }
    if (typeof f !== 'object') return;
    const hasId = f.id || f.facet || f.key;
    if (!hasId) {
      // 可能为 { facetId: { name, pole, dim } } 或 { facetId: '名称' } 形式
      Object.keys(f).forEach(function (k) {
        const v = f[k];
        if (v && typeof v === 'object') record(k, v, parentDim);
        else if (typeof v === 'string') record(k, { name: v }, parentDim);
      });
      return;
    }
    record(f.id || f.facet || f.key, f, parentDim);
  }

  if (ctx.FACETS) add(ctx.FACETS, null);
  if (Array.isArray(ctx.DIMENSIONS)) {
    ctx.DIMENSIONS.forEach(function (d) {
      if (!d || !d.facets) return;
      const dk = d.key || d.id || d.code || (d.left && d.right ? d.left + d.right : null);
      add(d.facets, normalizeDimKey(dk));
    });
  }

  out.forEach(function (entry) {
    entry.declaredDims = Array.from(new Set(entry.declaredDims));
    entry.parentDims = Array.from(new Set(entry.parentDims));
    // 兼容旧字段名：parentDim 优先取“被列在哪个维度下”，dim 取该 facet 自己声明的 dim
    entry.parentDim = entry.parentDims[0] || entry.declaredDims[0] || null;
    entry.dim = entry.declaredDims[0] || null;
    entry.dimension = entry.dim;
  });

  return out;
}

function buildModel(ctx, warnings) {
  const rawQuestions = normalizeQuestions(ctx.QUESTIONS);
  if (!rawQuestions.length) throw new Error('data.js 中没有 QUESTIONS 题目数据。');

  const missingId = rawQuestions.filter(function (q) {
    return !q || typeof q.id !== 'string' || !q.id.trim();
  }).length;
  const facetCount = rawQuestions.filter(function (q) { return q && typeof q.facet === 'string' && q.facet; }).length;
  if (missingId > 0 || facetCount === 0) {
    throw new Error(
      '当前 data.js 不是 v2 题库结构：共 ' + rawQuestions.length + ' 题，' +
      (missingId > 0 ? missingId + ' 题缺少 id 字段；' : '') +
      '带 facet 字段的题目数为 ' + facetCount + '。\n' +
      'psychometrics.js 需要 PRD v2 的 70 题结构（计分题含 id/text/facet/reversed，一致性题含 consistencyPair）。\n' +
      '请在前端1号完成 data.js v2 题库更新后重试。'
    );
  }

  const seenIds = new Set();
  rawQuestions.forEach(function (q) {
    if (seenIds.has(q.id)) throw new Error('data.js 中存在重复题目 id：' + q.id);
    seenIds.add(q.id);
  });

  const { dims, dimByKey } = buildDimensions(ctx, warnings);
  const facetMeta = new Map(PRD_FACETS.map(function (f) { return [f.id, Object.assign({}, f)]; }));
  const dataFacets = collectDataFacetMeta(ctx);

  // 允许 data.js 的 facet 元数据补充名称（仅当 id 匹配 PRD 表时；pole/dim 以 PRD 表为准，不一致时告警）
  facetMeta.forEach(function (meta, id) {
    const info = dataFacets.get(id);
    if (!info) return;
    if (info.name) meta.name = info.name;
    if (info.pole && info.pole !== meta.pole) {
      warnings.push('facet ' + id + ' 在 data.js 元数据中的 pole=' + info.pole +
        '，与 PRD 表（' + meta.pole + '）不一致；分析按 PRD 表处理。');
    }
    info.declaredDims.forEach(function (dimVal) {
      if (dimVal !== meta.dim) {
        warnings.push('facet ' + id + ' 在 data.js 元数据中的 dim=' + dimVal +
          '，与 PRD 表归属维度 ' + meta.dim + ' 不一致；分析按 PRD 表处理。');
      }
    });
    info.parentDims.forEach(function (dimVal) {
      if (dimVal !== meta.dim) {
        warnings.push('facet ' + id + ' 在 data.js 的 DIMENSIONS.facets 中被列在维度 ' + dimVal +
          ' 下，与 PRD 表归属维度 ' + meta.dim + ' 不一致；分析按 PRD 表处理。');
      }
    });
  });

  const scored = [];
  const byFacet = new Map();
  const consistencyPairs = new Map();
  let consistencyCount = 0;

  rawQuestions.forEach(function (q) {
    if (q.consistencyPair !== undefined && q.consistencyPair !== null) {
      if (q.facet) {
        warnings.push('题目 ' + q.id + ' 同时含 facet 与 consistencyPair，按一致性配对题处理，不计入计分。');
      }
      const key = String(q.consistencyPair);
      if (!consistencyPairs.has(key)) consistencyPairs.set(key, []);
      consistencyPairs.get(key).push(q.id);
      consistencyCount++;
      return;
    }
    if (typeof q.facet !== 'string' || !q.facet) {
      warnings.push('题目 ' + q.id + ' 既无 facet 也无 consistencyPair，已忽略。');
      return;
    }
    if (!facetMeta.has(q.facet)) {
      // 尝试从 data.js 元数据补充未知 facet
      const info = dataFacets.get(q.facet);
      if (info && info.parentDims.length && info.declaredDims.length) {
        const allDims = Array.from(new Set(info.parentDims.concat(info.declaredDims)));
        if (allDims.length > 1) {
          warnings.push('未知 facet "' + q.facet + '" 在 data.js 元数据中维度归属不一致（parent=' +
            info.parentDims.join('/') + '，dim=' + info.declaredDims.join('/') + '）。');
        }
      }
      const dimKey = info ? info.parentDim : null;
      const pole = info && info.pole;
      if (dimKey && dimByKey.has(dimKey) && pole &&
          (pole === dimByKey.get(dimKey).left || pole === dimByKey.get(dimKey).right)) {
        facetMeta.set(q.facet, {
          id: q.facet,
          name: (info && info.name) || q.facet,
          pole: pole,
          dim: dimKey,
          unlisted: true
        });
        warnings.push('发现 PRD 22 个 facet 表之外的 facet "' + q.facet + '"（已从 data.js 元数据补充归属 ' +
          dimKey + '，pole=' + pole + '）。');
      } else {
        warnings.push('计分题 ' + q.id + ' 的 facet "' + q.facet + '" 不在 PRD 22 个 facet 表中且缺少可用元数据，已跳过该题。');
        return;
      }
    }
    if (typeof q.reversed !== 'boolean') {
      warnings.push('计分题 ' + q.id + ' 的 reversed 字段不是布尔值（实际为 ' + describeValue(q.reversed) +
        '），无法确定计分方向，已跳过该题。');
      return;
    }
    const item = { id: q.id, facet: q.facet, reversed: q.reversed };
    scored.push(item);
    if (!byFacet.has(q.facet)) byFacet.set(q.facet, []);
    byFacet.get(q.facet).push(item);
  });

  // 校验 facet 题目数量与反向题
  facetMeta.forEach(function (meta, id) {
    const qs = byFacet.get(id) || [];
    if (qs.length !== 3) {
      warnings.push('facet ' + id + '（' + meta.name + '）有 ' + qs.length + ' 道计分题（PRD 要求每个 facet 3 题）。');
    }
    if (qs.length > 0 && !qs.some(function (q) { return q.reversed; })) {
      warnings.push('facet ' + id + '（' + meta.name + '）没有反向题（PRD 要求每个 facet 至少 1 题反向）。');
    }
  });

  // 校验一致性配对
  if (consistencyPairs.size !== 2) {
    warnings.push('一致性配对题组数量为 ' + consistencyPairs.size + '（PRD 要求 2 对）。');
  }
  consistencyPairs.forEach(function (ids, key) {
    if (ids.length !== 2) {
      warnings.push('一致性配对 ' + key + ' 含 ' + ids.length + ' 题（应为 2 题）。');
    }
  });

  return {
    rawQuestions: rawQuestions,
    scored: scored,
    byFacet: byFacet,
    facetMeta: facetMeta,
    dims: dims,
    dimByKey: dimByKey,
    consistencyPairs: consistencyPairs,
    consistencyCount: consistencyCount,
    knownIds: seenIds
  };
}

/* ------------------------------------------------------------------ *
 * 载入作答 JSON 与校验
 * ------------------------------------------------------------------ */

function loadResponses(responsesPath) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(responsesPath, 'utf8').replace(/^﻿/, ''));
  } catch (err) {
    throw new Error('无法读取或解析作答 JSON：' + responsesPath + '（' + err.message + '）');
  }
  const warnings = [];
  let list;
  if (Array.isArray(raw)) {
    list = raw;
    warnings.push('作答 JSON 顶层为数组；建议使用 { "version": 2, "responses": [...] } 包装格式。');
  } else if (raw && Array.isArray(raw.responses)) {
    list = raw.responses;
  } else {
    throw new Error('作答 JSON 格式不正确：应为 { "version": 2, "responses": [ ... ] }。');
  }
  const synthetic = (raw && raw.synthetic === true) ||
    list.some(function (r) { return r && r.synthetic === true; });
  const warningText = raw && typeof raw.warning === 'string' ? raw.warning : null;
  if (raw && raw.version !== undefined && Number(raw.version) !== 2) {
    warnings.push('作答 JSON 的 version=' + raw.version + '（期望 2）。');
  }
  return {
    raw: raw,
    list: list,
    synthetic: synthetic,
    warningText: warningText,
    loadWarnings: warnings
  };
}

function parseAnswers(list, knownIds, warnings) {
  const valid = [];
  const unknownKeys = new Set();
  let invalidValues = 0;
  let malformed = 0;
  let blank = 0;
  const duplicateIds = new Set();
  const seenResponseIds = new Set();

  list.forEach(function (r) {
    const map = new Map();
    if (!r || typeof r !== 'object' || !r.answers || typeof r.answers !== 'object' || Array.isArray(r.answers)) {
      malformed++;
      valid.push(map);
      return;
    }
    if (typeof r.id === 'string' && r.id) {
      if (seenResponseIds.has(r.id)) duplicateIds.add(r.id);
      seenResponseIds.add(r.id);
    }
    let kept = 0;
    Object.keys(r.answers).forEach(function (k) {
      const v = r.answers[k];
      if (!knownIds.has(k)) {
        unknownKeys.add(k);
        return;
      }
      if (!Number.isInteger(v) || v < 1 || v > 5) {
        invalidValues++;
        return;
      }
      map.set(k, v);
      kept++;
    });
    if (kept === 0) blank++;
    valid.push(map);
  });

  if (unknownKeys.size) {
    warnings.push('作答中出现 data.js 未定义的题目 id（已忽略）：' +
      Array.from(unknownKeys).slice(0, 10).join(', ') + (unknownKeys.size > 10 ? ' 等共 ' + unknownKeys.size + ' 个' : ''));
  }
  if (invalidValues > 0) warnings.push('出现 ' + invalidValues + ' 个非法作答值（非 1–5 整数，已按缺失处理）。');
  if (malformed > 0) warnings.push('有 ' + malformed + ' 条作答记录缺少 answers 对象（已按缺失处理）。');
  if (blank > 0) warnings.push('有 ' + blank + ' 条作答记录没有任何有效题目答案。');
  if (duplicateIds.size > 0) warnings.push('作答中存在重复的 id：' + Array.from(duplicateIds).slice(0, 5).join(', '));

  return { valid: valid, malformed: malformed, invalidValues: invalidValues };
}

/* ------------------------------------------------------------------ *
 * 统计函数（全部做除零/方差为零保护，不可计算返回 null）
 * ------------------------------------------------------------------ */

function variance(arr) {
  const n = arr.length;
  if (n < 2) return null;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += arr[i];
  const m = sum / n;
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - m;
    ss += d * d;
  }
  return ss / (n - 1);
}

function pearson(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 2) return null;
  let ma = 0, mb = 0;
  for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; }
  ma /= n; mb /= n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    const da = a[i] - ma, db = b[i] - mb;
    sxx += da * da; syy += db * db; sxy += da * db;
  }
  if (sxx <= EPS || syy <= EPS) return null;
  return sxy / Math.sqrt(sxx * syy);
}

function cronbachAlpha(cols) {
  const k = cols.length;
  if (k < 2) return null;
  const n = cols[0].length;
  if (n < 2) return null;
  const itemVars = cols.map(variance);
  if (itemVars.some(function (v) { return v === null || !Number.isFinite(v); })) return null;
  const totals = new Array(n).fill(0);
  for (let j = 0; j < k; j++) {
    const col = cols[j];
    for (let i = 0; i < n; i++) totals[i] += col[i];
  }
  const totalVar = variance(totals);
  if (totalVar === null || !(totalVar > EPS)) return null;
  let sumItemVar = 0;
  for (let j = 0; j < k; j++) sumItemVar += itemVars[j];
  return (k / (k - 1)) * (1 - sumItemVar / totalVar);
}

/**
 * 奇偶分半（odd-even split）+ Spearman-Brown 校正。
 * 题目按原顺序编号，第 1、3、5… 题组成前半，第 2、4、6… 题组成后半。
 * 3 题 facet 的两半题数不等（2 题 vs 1 题），使用不等长度的 Spearman-Brown 形式：
 *   r_SB = (k^2 / (k1*k2)) * r12 * s1 * s2 / (s1^2 + s2^2 + 2*r12*s1*s2)
 * k1 = k2 时退化为 2*r12/(1+r12)（当 s1 = s2）。
 */
function splitHalf(cols) {
  const k = cols.length;
  if (k < 2) return null;
  const n = cols[0].length;
  if (n < 2) return null;
  const idxA = [], idxB = [];
  for (let j = 0; j < k; j++) (j % 2 === 0 ? idxA : idxB).push(j);
  const k1 = idxA.length, k2 = idxB.length;
  const sumCols = function (idxs) {
    const out = new Array(n).fill(0);
    idxs.forEach(function (j) {
      const col = cols[j];
      for (let i = 0; i < n; i++) out[i] += col[i];
    });
    return out;
  };
  const A = sumCols(idxA), B = sumCols(idxB);
  const varA = variance(A), varB = variance(B);
  let r12 = null, sb = null;
  if (varA !== null && varB !== null && varA > EPS && varB > EPS) {
    const s1 = Math.sqrt(varA), s2 = Math.sqrt(varB);
    r12 = pearson(A, B);
    if (r12 !== null) {
      const denom = varA + varB + 2 * r12 * s1 * s2;
      if (denom > EPS) {
        sb = (k * k / (k1 * k2)) * r12 * s1 * s2 / denom;
      }
    }
  }
  return {
    method: 'odd-even',
    halfItemCounts: [k1, k2],
    r12: r12,
    spearmanBrown: sb
  };
}

function correctedItemTotalCorrelations(cols) {
  const k = cols.length;
  const n = k ? cols[0].length : 0;
  if (n < 2) return cols.map(function () { return null; });
  const totals = new Array(n).fill(0);
  for (let j = 0; j < k; j++) {
    for (let i = 0; i < n; i++) totals[i] += cols[j][i];
  }
  return cols.map(function (item) {
    const rest = new Array(n);
    for (let i = 0; i < n; i++) rest[i] = totals[i] - item[i];
    return pearson(item, rest);
  });
}

/* ------------------------------------------------------------------ *
 * 计分矩阵与量表分析
 * ------------------------------------------------------------------ */

function facetItemDefs(model, facetId) {
  const qs = model.byFacet.get(facetId) || [];
  return qs.map(function (q) {
    // 对齐到 facet.pole：正向题 +1，反向题 -1（a = value - 3）
    return { id: q.id, facet: q.facet, sign: q.reversed ? -1 : 1 };
  });
}

function dimItemDefs(model, dimKey) {
  const dim = model.dimByKey.get(dimKey);
  const items = [];
  model.scored.forEach(function (q) {
    const fm = model.facetMeta.get(q.facet);
    if (!fm || fm.dim !== dimKey) return;
    // PRD：dir = (facet.pole === dim.left) ? +1 : -1；axis = signed * dir（正 = 偏左极）
    const dir = fm.pole === dim.left ? 1 : -1;
    items.push({
      id: q.id,
      facet: q.facet,
      sign: (q.reversed ? -1 : 1) * dir
    });
  });
  return items;
}

function rowsFromItemDefs(items, validAnswers) {
  const rows = [];
  if (!items.length) return rows;
  validAnswers.forEach(function (ans) {
    let complete = true;
    for (const it of items) {
      if (!ans.has(it.id)) { complete = false; break; }
    }
    if (!complete) return;
    rows.push(items.map(function (it) { return it.sign * (ans.get(it.id) - 3); }));
  });
  return rows;
}

function toColumns(rows, k) {
  const cols = Array.from({ length: k }, function () { return []; });
  rows.forEach(function (r) {
    for (let j = 0; j < k; j++) cols[j].push(r[j]);
  });
  return cols;
}

function analyzeScale(itemDefs, cols, minN) {
  const n = cols.length ? cols[0].length : 0;
  const result = {
    itemCount: itemDefs.length,
    n: n,
    sampleSufficient: n >= minN,
    alpha: null,
    splitHalf: null,
    itemTotal: []
  };
  if (itemDefs.length >= 2 && n >= 2) {
    result.alpha = cronbachAlpha(cols);
    result.splitHalf = splitHalf(cols);
  }
  const its = (itemDefs.length > 0 && n >= 2) ? correctedItemTotalCorrelations(cols) : itemDefs.map(function () { return null; });
  result.itemTotal = itemDefs.map(function (d, j) {
    const row = { id: d.id };
    if (d.facet) row.facet = d.facet;
    row.r = its[j];
    return row;
  });
  return result;
}

function buildReport(model, loaded, validAnswers, minN) {
  const warnings = [];
  const report = {
    tool: 'tools/psychometrics.js',
    schema: 'mbti-pro-v2-psychometrics-report',
    generatedAt: new Date().toISOString(),
    synthetic: loaded.synthetic === true,
    dataSource: loaded.synthetic ? 'synthetic' : 'unspecified',
    responseCount: loaded.list.length,
    validResponseCount: validAnswers.valid.filter(function (m) { return m.size > 0; }).length,
    minSampleThreshold: minN,
    sampleStatus: 'ok',
    metadata: {
      questionCount: model.rawQuestions.length,
      scoredQuestionCount: model.scored.length,
      consistencyQuestionCount: model.consistencyCount,
      consistencyPairCount: model.consistencyPairs.size,
      facetCount: model.facetMeta.size,
      dimensionCount: model.dims.length
    },
    warnings: warnings,
    dimensions: [],
    facets: [],
    dimensionCorrelations: []
  };

  if (report.validResponseCount === 0) {
    report.sampleStatus = 'empty';
    warnings.push('样本不足（n = 0）：无有效作答记录，未计算任何统计量（不执行除法）。');
  } else if (report.validResponseCount < minN) {
    report.sampleStatus = 'insufficient';
    warnings.push('样本不足（有效作答 n = ' + report.validResponseCount + ' < ' + minN +
      '）：以下数值仅可视为管线演示，不应解读为稳定信度估计。');
  }

  // 维度
  model.dims.forEach(function (dim) {
    const itemDefs = dimItemDefs(model, dim.key);
    const rows = rowsFromItemDefs(itemDefs, validAnswers.valid);
    const cols = toColumns(rows, itemDefs.length);
    const stats = analyzeScale(itemDefs, cols, minN);
    report.dimensions.push(Object.assign({
      key: dim.key,
      title: dim.title,
      left: dim.left,
      right: dim.right,
      leftName: dim.leftName,
      rightName: dim.rightName
    }, stats));
  });

  // facet
  model.facetMeta.forEach(function (meta, id) {
    const itemDefs = facetItemDefs(model, id);
    const rows = rowsFromItemDefs(itemDefs, validAnswers.valid);
    const cols = toColumns(rows, itemDefs.length);
    const stats = analyzeScale(itemDefs, cols, minN);
    report.facets.push(Object.assign({
      id: id,
      name: meta.name,
      pole: meta.pole,
      dim: meta.dim
    }, stats));
  });

  // 维度间相关：维度总分（axis 合计）的 Pearson 相关，成对完整样本
  const dimScores = model.dims.map(function (dim) {
    const itemDefs = dimItemDefs(model, dim.key);
    return validAnswers.valid.map(function (ans) {
      if (!itemDefs.length) return null;
      let s = 0;
      for (const it of itemDefs) {
        if (!ans.has(it.id)) return null;
        s += it.sign * (ans.get(it.id) - 3);
      }
      return s;
    });
  });

  for (let i = 0; i < model.dims.length; i++) {
    for (let j = i + 1; j < model.dims.length; j++) {
      const xs = [], ys = [];
      const a = dimScores[i], b = dimScores[j];
      for (let r = 0; r < validAnswers.valid.length; r++) {
        if (a[r] !== null && b[r] !== null) {
          xs.push(a[r]);
          ys.push(b[r]);
        }
      }
      report.dimensionCorrelations.push({
        a: model.dims[i].key,
        b: model.dims[j].key,
        n: xs.length,
        r: pearson(xs, ys)
      });
    }
  }

  return report;
}

/* ------------------------------------------------------------------ *
 * 文本输出
 * ------------------------------------------------------------------ */

function fmt(x) {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  return x.toFixed(3);
}

function printTextReport(report, loaded, opts) {
  console.log('MBTI Pro v2 心理测量学分析');
  console.log('─'.repeat(64));
  console.log('作答文件：' + path.resolve(opts.responses));
  console.log('题库文件：' + path.resolve(opts.data));
  console.log('作答数：n = ' + report.responseCount +
    '（其中含有效作答的 ' + report.validResponseCount + ' 条）');
  if (report.synthetic) {
    console.log('⚠ 数据来源：合成/模拟数据，非真实样本！以下数值仅用于验证分析管线，不得作为真实信度或常模数据引用。');
    if (loaded.warningText) console.log('  文件声明：' + loaded.warningText);
  }
  console.log('题目元数据：' + report.metadata.questionCount + ' 题（' +
    report.metadata.scoredQuestionCount + ' 道计分题 / ' +
    report.metadata.consistencyQuestionCount + ' 道一致性配对题），' +
    report.metadata.facetCount + ' 个 facet，' +
    report.metadata.dimensionCount + ' 个维度');
  console.log('样本量参考阈值：min-n = ' + report.minSampleThreshold);

  if (report.sampleStatus === 'empty') {
    console.log('');
    console.log('样本不足（n = 0）：无有效作答记录，未计算任何信度统计量（不执行除法）。');
  } else if (report.sampleStatus === 'insufficient') {
    console.log('');
    console.log('样本不足（有效 n = ' + report.validResponseCount + ' < ' + report.minSampleThreshold +
      '）：以下数值仅作管线演示，不应解读为稳定信度估计。');
  }

  console.log('');
  console.log('一、维度信度（维度总分；axis 正方向对齐左极；complete-case）');
  report.dimensions.forEach(function (d) {
    console.log('  [' + d.key + ' ' + d.title + ' · ' + d.left + '/' + d.right + ' · ' +
      d.itemCount + ' 题 · n = ' + d.n + ']' + (d.sampleSufficient ? '' : ' 【样本不足】'));
    console.log('    Cronbach α = ' + fmt(d.alpha) +
      '；分半信度（奇偶折半，Spearman-Brown 校正）= ' + fmt(d.splitHalf && d.splitHalf.spearmanBrown) +
      '（r12 = ' + fmt(d.splitHalf && d.splitHalf.r12) + '）');
    const parts = d.itemTotal.map(function (it) {
      return it.id + '=' + fmt(it.r);
    });
    console.log('    题总相关（校正 item-rest）：' + (parts.length ? parts.join('  ') : '（无）'));
  });

  console.log('');
  console.log('二、facet 信度（3 题量表；complete-case）');
  report.facets.forEach(function (f) {
    console.log('  [' + f.id + ' ' + f.name + ' · ' + f.dim + '/' + f.pole + ' · ' +
      f.itemCount + ' 题 · n = ' + f.n + ']' + (f.sampleSufficient ? '' : ' 【样本不足】'));
    console.log('    Cronbach α = ' + fmt(f.alpha) +
      '；分半信度（奇偶折半，Spearman-Brown 校正）= ' + fmt(f.splitHalf && f.splitHalf.spearmanBrown) +
      '（r12 = ' + fmt(f.splitHalf && f.splitHalf.r12) + '）');
    const parts = f.itemTotal.map(function (it) {
      return it.id + '=' + fmt(it.r);
    });
    console.log('    题总相关（校正 item-rest）：' + (parts.length ? parts.join('  ') : '（无）'));
  });

  console.log('');
  console.log('三、维度间相关（Pearson r；成对完整样本）');
  const keys = report.dimensions.map(function (d) { return d.key; });
  const lookup = new Map();
  report.dimensionCorrelations.forEach(function (c) {
    lookup.set(c.a + '-' + c.b, c);
    lookup.set(c.b + '-' + c.a, c);
  });
  const header = '      ' + keys.map(function (k) { return k.padStart(8); }).join(' ');
  console.log(header);
  keys.forEach(function (ka) {
    const row = keys.map(function (kb) {
      if (ka === kb) return '1.000'.padStart(8);
      const c = lookup.get(ka + '-' + kb);
      return fmt(c ? c.r : null).padStart(8);
    });
    console.log('  ' + ka.padEnd(4) + row.join(' '));
  });
  const ns = report.dimensionCorrelations.map(function (c) { return c.n; });
  if (ns.length) {
    const minN = Math.min.apply(null, ns);
    const maxN = Math.max.apply(null, ns);
    console.log('  成对有效 n：' + (minN === maxN ? 'n = ' + minN : '最小 ' + minN + '，最大 ' + maxN));
  }

  if (report.warnings.length) {
    console.log('');
    console.log('提示与警告：');
    report.warnings.forEach(function (w) { console.log('  - ' + w); });
  }
  console.log('');
  console.log('注：α、分半信度与题总相关仅为经典测量理论下的内部一致性/区分度参考；' +
    '小样本、3 题短量表的结果波动大，不得单独作为心理测量学效度结论。详见 docs/psychometrics.md。');
}

/* ------------------------------------------------------------------ *
 * 主流程
 * ------------------------------------------------------------------ */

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
  if (!opts.responses) {
    console.error('错误：缺少作答 JSON 文件路径。');
    usage();
    process.exit(1);
  }

  try {
    const warnings = [];
    const ctx = loadDataJs(opts.data);
    const model = buildModel(ctx, warnings);
    const loaded = loadResponses(opts.responses);
    loaded.loadWarnings.forEach(function (w) { warnings.push(w); });
    const parsed = parseAnswers(loaded.list, model.knownIds, warnings);
    const report = buildReport(model, loaded, parsed, opts.minN);
    // 合并模型阶段与作答阶段的警告（样本不足警告在 buildReport 中追加）
    report.warnings = warnings.concat(report.warnings);

    if (opts.out) {
      fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
      fs.writeFileSync(opts.out, JSON.stringify(report, null, 2) + '\n', 'utf8');
    }

    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      printTextReport(report, loaded, opts);
      if (opts.out) console.log('JSON 报告已写入：' + path.resolve(opts.out));
    }
  } catch (err) {
    console.error('错误：' + err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  PRD_DIMENSIONS: PRD_DIMENSIONS,
  PRD_FACETS: PRD_FACETS,
  cronbachAlpha: cronbachAlpha,
  splitHalf: splitHalf,
  pearson: pearson,
  variance: variance
};
