#!/usr/bin/env node
/**
 * MBTI 数据一致性校验（无依赖，可直接用于 pre-commit / CI）
 *
 * 用法：
 *   node tools/check-data.js                 # 默认读取本脚本上一级目录的 data.js
 *   node tools/check-data.js path/to/data.js # 也可显式指定
 *
 * 校验内容：
 *   - DIMENSIONS 四个维度字段完整
 *   - 每题选项为 2 个；两个选项的 pole 属于同一维度且互不相同
 *   - 由选项 pole 反推每题所属维度（不依赖 QUESTIONS 里可选的 dim 字段）；
 *     若存在 dim 字段，则与反推结果核对
 *   - 每个维度恰好 7 题（奇数次，避免平票）
 *   - MBTI_TYPES 恰好 16 型、字段完整、描述 150–320 字、无多余键
 *   - TYPE_ORDER 为 16 个唯一类型码且都在 16 型内
 *   - 穷举每维 0–7 分的 8^4 = 4096 种计分组合：无平票、16 型全部可达
 *
 * 有问题时打印清单并以退出码 1 结束。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const dataPath = path.resolve(process.argv[2] || path.join(__dirname, '..', 'data.js'));

let ctx;
try {
  const src = fs.readFileSync(dataPath, 'utf8');
  // data.js 是浏览器脚本（顶层 const，不导出）。这里只取常量，不执行任何 DOM 代码。
  ctx = new Function(src + '\n;return { DIMENSIONS, QUESTIONS, MBTI_TYPES, TYPE_ORDER };')();
} catch (err) {
  console.error('无法加载 ' + dataPath + '：' + err.message);
  process.exit(1);
}

const { DIMENSIONS, QUESTIONS, MBTI_TYPES, TYPE_ORDER } = ctx;
const problems = [];
const dimIds = [];
const dimCounts = [];

if (!Array.isArray(DIMENSIONS) || DIMENSIONS.length !== 4) problems.push('DIMENSIONS 应为 4 个维度');
if (!Array.isArray(QUESTIONS)) problems.push('QUESTIONS 不是数组');

DIMENSIONS.forEach(function (dim, idx) {
  ['title', 'left', 'right', 'leftName', 'rightName', 'leftHint', 'rightHint'].forEach(function (field) {
    if (!dim[field]) problems.push('第 ' + (idx + 1) + ' 个维度（' + (dim.key || dim.left + '/' + dim.right) + '）缺少字段 ' + field);
  });
  dimIds.push(dim.left + '/' + dim.right);
  dimCounts.push(0);
});

function dimIndexForLetter(letter) {
  return DIMENSIONS.findIndex(function (dim) {
    return letter === dim.left || letter === dim.right;
  });
}

QUESTIONS.forEach(function (q, i) {
  const no = 'Q' + (i + 1);
  if (!q.text) problems.push(no + ' 缺少题干');
  if (!Array.isArray(q.options) || q.options.length !== 2) {
    problems.push(no + ' 选项数量不是 2');
    return;
  }
  q.options.forEach(function (o, k) {
    if (!o || !o.text) problems.push(no + ' 选项 ' + k + ' 缺少文案');
  });

  const poles = q.options.map(function (o) { return o && o.pole; });
  const dimIndex = dimIndexForLetter(poles[0]);
  if (dimIndex === -1) {
    problems.push(no + ' 选项 0 的 pole=' + poles[0] + ' 不属于任何维度');
    return;
  }
  if (dimIndexForLetter(poles[1]) !== dimIndex) {
    problems.push(no + ' 两个选项分属不同维度（' + poles[0] + ' / ' + poles[1] + '）');
    return;
  }
  dimCounts[dimIndex] += 1;

  if (poles[0] === poles[1]) problems.push(no + ' 两个选项 pole 相同：' + poles[0]);

  // dim 字段是可选元数据；存在时用选项 pole 反推的维度核对它
  if (q.dim) {
    const inferred = DIMENSIONS[dimIndex].left + DIMENSIONS[dimIndex].right;
    if (q.dim !== inferred) problems.push(no + ' 的 dim=' + q.dim + '，但选项 pole 推出的是 ' + inferred);
  }
});

DIMENSIONS.forEach(function (dim, idx) {
  const n = dimCounts[idx];
  if (n !== 7) problems.push('维度 ' + dimIds[idx] + ' 题目数为 ' + n + '（应为 7）');
  if (n % 2 !== 1) problems.push('维度 ' + dimIds[idx] + ' 题目数为偶数，会出现平票');
});

// 由维度顺序生成全部 16 种类型码
const combos = [];
(function rec(i, acc) {
  if (i === DIMENSIONS.length) { combos.push(acc); return; }
  rec(i + 1, acc + DIMENSIONS[i].left);
  rec(i + 1, acc + DIMENSIONS[i].right);
})(0, '');

if (Object.keys(MBTI_TYPES).length !== 16) {
  problems.push('MBTI_TYPES 有 ' + Object.keys(MBTI_TYPES).length + ' 项（应为 16）');
}
combos.forEach(function (code) {
  const t = MBTI_TYPES[code];
  if (!t) { problems.push('缺少类型 ' + code); return; }
  ['name', 'nickname', 'desc'].forEach(function (f) {
    if (!t[f]) problems.push(code + ' 缺少 ' + f);
  });
  if (t.desc && (t.desc.length < 150 || t.desc.length > 320)) {
    problems.push(code + ' 描述长度 ' + t.desc.length + '，超出 150–320 字');
  }
});
Object.keys(MBTI_TYPES).forEach(function (code) {
  if (combos.indexOf(code) === -1) problems.push('多余的类型键 ' + code);
});
if (!Array.isArray(TYPE_ORDER) || TYPE_ORDER.length !== 16 || new Set(TYPE_ORDER).size !== 16) {
  problems.push('TYPE_ORDER 不是 16 个唯一类型码');
}
TYPE_ORDER.forEach(function (code) {
  if (combos.indexOf(code) === -1) problems.push('TYPE_ORDER 含未知类型 ' + code);
});

// 计分矩阵：每维 0–7 分，穷举 8^4 = 4096 种组合（与 app.js 的选字母规则一致：left >= right 选左）
const reachable = new Set();
let ties = 0;
for (let a = 0; a <= 7; a++) {
  for (let b = 0; b <= 7; b++) {
    for (let c = 0; c <= 7; c++) {
      for (let e = 0; e <= 7; e++) {
        const leftScores = [a, b, c, e];
        let code = '';
        DIMENSIONS.forEach(function (dim, idx) {
          const left = leftScores[idx];
          const right = 7 - left;
          const leftPct = Math.round((left / 7) * 100);
          if (leftPct + (100 - leftPct) !== 100) ties += 1;
          if (leftPct === 50) ties += 1;
          code += left >= right ? dim.left : dim.right;
        });
        reachable.add(code);
      }
    }
  }
}
if (ties !== 0) problems.push('存在 ' + ties + ' 个会平票/百分比异常的计分组合');
combos.forEach(function (code) {
  if (!reachable.has(code)) problems.push('类型 ' + code + ' 无法由答题结果得到');
});

if (problems.length) {
  console.error('数据校验失败（' + problems.length + ' 项）：');
  problems.forEach(function (p) { console.error(' - ' + p); });
  process.exitCode = 1;
} else {
  console.log('数据校验通过：' + QUESTIONS.length + ' 题 / ' + DIMENSIONS.length + ' 维 / ' + combos.length + ' 型，计分矩阵无平票，全部类型可达。');
}
