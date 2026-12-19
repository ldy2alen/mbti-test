/* 棱镜 MBTI Pro（v2.1）—— 计分引擎与页面逻辑
 * 计分引擎为纯函数，不依赖 DOM，可在 Node 中通过 PrismScoring 复用（见 tools/check-data.js）。
 * 页面部分只在浏览器环境（存在 document）中初始化。
 * v2.1：答题改为「一页一题」（共 70 屏），首次作答短暂反馈后自动进入下一题，末题与改答停留当前题。
 */
(function (root) {
  'use strict';

  /* ======================================================================
   * 一、计分引擎（纯函数）
   * ==================================================================== */

  var SCALE = [
    { value: 1, label: '非常不同意' },
    { value: 2, label: '不同意' },
    { value: 3, label: '不确定' },
    { value: 4, label: '同意' },
    { value: 5, label: '非常同意' }
  ];

  var BAND_LABELS = {
    blend: '双倾向',
    slight: '轻微',
    moderate: '中等',
    clear: '明显'
  };

  var CONSISTENCY_LABELS = {
    high: '高',
    medium: '中',
    low: '低'
  };

  /** 按 |leftPct - 50| 分档：≤5 双倾向；6–15 轻微；16–30 中等；>30 明显 */
  function bandFromDiff(diff) {
    if (diff <= 5) return { key: 'blend', label: BAND_LABELS.blend };
    if (diff <= 15) return { key: 'slight', label: BAND_LABELS.slight };
    if (diff <= 30) return { key: 'moderate', label: BAND_LABELS.moderate };
    return { key: 'clear', label: BAND_LABELS.clear };
  }

  function bandForPct(pct) {
    return bandFromDiff(Math.abs(pct - 50));
  }

  /** facet 百分比：round((S_f + 2n) / (4n) * 100)，n 为该 facet 的计分题数（3） */
  function facetPct(sum, n) {
    if (!n) return 50;
    return Math.round(((sum + 2 * n) / (4 * n)) * 100);
  }

  /** 维度百分比：round((S_d + 2N_d) / (4N_d) * 100)，右极为 100 - 左极 */
  function dimLeftPct(sum, n) {
    if (!n) return 50;
    return Math.round(((sum + 2 * n) / (4 * n)) * 100);
  }

  /** 一致性指数等级：D≤1 高；2–3 中；≥4 低 */
  function consistencyLevel(score) {
    if (score <= 1) return CONSISTENCY_LABELS.high;
    if (score <= 3) return CONSISTENCY_LABELS.medium;
    return CONSISTENCY_LABELS.low;
  }

  function aOf(value) {
    return typeof value === 'number' && value >= 1 && value <= 5 ? value - 3 : 0;
  }

  function blendNoteFor(letter) {
    return '双倾向：略偏 ' + letter + '，可归为 ' + letter + ' 型';
  }

  /**
   * 计算一致性指数（配对题不计入任何维度/facet）。
   * 一正一反措辞：d = |a1 + a2|；同向措辞：d = |a1 - a2|；D = Σd。
   */
  function computeConsistency(answerList, questions) {
    var pairs = {};
    (questions || []).forEach(function (q, idx) {
      if (q.consistencyPair === 1 || q.consistencyPair === 2) {
        var key = String(q.consistencyPair);
        if (!pairs[key]) pairs[key] = [];
        pairs[key].push({ q: q, idx: idx });
      }
    });

    var total = 0;
    var details = [];
    Object.keys(pairs).sort().forEach(function (key) {
      var items = pairs[key];
      if (items.length !== 2) return;
      var a1 = aOf(answerList[items[0].idx]);
      var a2 = aOf(answerList[items[1].idx]);
      var opposite = Boolean(items[0].q.reversed) !== Boolean(items[1].q.reversed);
      var d = opposite ? Math.abs(a1 + a2) : Math.abs(a1 - a2);
      total += d;
      details.push({ pair: Number(key), diff: d, opposite: opposite });
    });

    var level = consistencyLevel(total);
    return {
      score: total,
      max: 8,
      level: level,
      low: level === CONSISTENCY_LABELS.low,
      pairs: details
    };
  }

  /**
   * 完整计分。返回：
   * { code, baseCode, identity, dims[], facets[], consistency{level,score}, info }
   * optional ctx: { questions, dimensions, facets, types }，缺省使用 data.js 全局。
   */
  function computeResult(answerList, ctx) {
    var data = ctx || {};
    var questions = data.questions || QUESTIONS;
    var dimensions = data.dimensions || DIMENSIONS;
    var facetsDef = data.facets || FACETS;
    var types = data.types || MBTI_TYPES;

    var facetMap = {};
    var facetSums = {};
    var facetCounts = {};
    facetsDef.forEach(function (f) {
      facetMap[f.id] = f;
      facetSums[f.id] = 0;
      facetCounts[f.id] = 0;
    });

    var dimMap = {};
    var dimSums = {};
    var dimCounts = {};
    dimensions.forEach(function (d) {
      dimMap[d.key] = d;
      dimSums[d.key] = 0;
      dimCounts[d.key] = 0;
    });

    questions.forEach(function (q, idx) {
      if (!q.facet) return; // 一致性配对题不参与计分
      var facet = facetMap[q.facet];
      if (!facet) return;
      var dim = dimMap[facet.dim];
      if (!dim) return;
      var a = aOf(answerList[idx]);
      var signed = q.reversed ? -a : a;
      facetSums[q.facet] += signed;
      facetCounts[q.facet] += 1;
      var dir = facet.pole === dim.left ? 1 : -1;
      dimSums[dim.key] += signed * dir;
      dimCounts[dim.key] += 1;
    });

    var facets = facetsDef.map(function (f) {
      var n = facetCounts[f.id] || 0;
      var sum = facetSums[f.id] || 0;
      var pct = facetPct(sum, n);
      var dim = dimMap[f.dim];
      var band = '均衡';
      var leanPole = '';
      if (Math.abs(pct - 50) > 5) {
        if (pct > 50) {
          leanPole = f.pole;
        } else {
          leanPole = dim && dim.left === f.pole ? dim.right : dim.left;
        }
        band = '偏 ' + leanPole;
      }
      return {
        id: f.id,
        name: f.name,
        dim: f.dim,
        pole: f.pole,
        pct: pct,
        band: band,
        leanPole: leanPole,
        score: sum
      };
    });

    var dims = dimensions.map(function (dim) {
      var n = dimCounts[dim.key] || 0;
      var sum = dimSums[dim.key] || 0;
      var leftPct = dimLeftPct(sum, n);
      var rightPct = 100 - leftPct;
      var letter = leftPct >= 50 ? dim.left : dim.right;
      var bandInfo = bandForPct(leftPct);
      var isBlend = bandInfo.key === 'blend';
      return {
        key: dim.key,
        title: dim.title,
        left: dim.left,
        right: dim.right,
        leftName: dim.leftName,
        rightName: dim.rightName,
        leftPct: leftPct,
        rightPct: rightPct,
        letter: letter,
        band: bandInfo.label,
        bandKey: bandInfo.key,
        blend: isBlend,
        blendNote: isBlend ? blendNoteFor(letter) : '',
        score: sum,
        count: n
      };
    });

    var classical = dims.filter(function (d) { return d.key !== 'AT'; });
    var baseCode = classical.map(function (d) { return d.letter; }).join('');
    var atDim = dims.filter(function (d) { return d.key === 'AT'; })[0];
    var identity = atDim ? atDim.letter : 'A';
    var code = baseCode + '-' + identity;

    return {
      code: code,
      baseCode: baseCode,
      identity: identity,
      dims: dims,
      facets: facets,
      consistency: computeConsistency(answerList, questions),
      info: types[baseCode] || { name: '未知类型', nickname: '', desc: '这个类型的文案暂时缺失。' }
    };
  }

  var PrismScoring = {
    SCALE: SCALE,
    BAND_LABELS: BAND_LABELS,
    CONSISTENCY_LABELS: CONSISTENCY_LABELS,
    bandFromDiff: bandFromDiff,
    bandForPct: bandForPct,
    facetPct: facetPct,
    dimLeftPct: dimLeftPct,
    consistencyLevel: consistencyLevel,
    blendNoteFor: blendNoteFor,
    computeConsistency: computeConsistency,
    computeResult: computeResult
  };
  root.PrismScoring = PrismScoring;

  // 非浏览器环境（如 Node 校验脚本）到此为止，不初始化 DOM。
  if (typeof document === 'undefined') return;

  /* ======================================================================
   * 二、页面逻辑（v2.1：一页一题、首次作答自动进入下一题、续答、演示解锁、分享）
   * ==================================================================== */

  var STORAGE_KEY = 'prism-mbti-state-v2';
  var SESSION_KEY = 'prism-mbti-quizzing-v2';
  var UNLOCK_KEY = 'prism-mbti-unlock-v2';
  var TOTAL = QUESTIONS.length;
  var ADVANCE_DELAY = 360; // 首次作答后的短暂反馈时长（约 300–450ms），随后自动进入下一题

  var SCALE_LABELS = {};
  SCALE.forEach(function (item) { SCALE_LABELS[item.value] = item.label; });

  var DEEP_SECTIONS = [
    { key: 'career', title: '职业方向' },
    { key: 'growth', title: '成长建议' },
    { key: 'relationship', title: '关系与沟通' },
    { key: 'learning', title: '学习与工作风格' },
    { key: 'stress', title: '压力与能量管理' }
  ];

  var IDENTITY_FALLBACK = {
    A: { name: '坚定型', desc: '' },
    T: { name: '敏感型', desc: '' }
  };

  function $(id) {
    return document.getElementById(id);
  }

  var viewHome = $('viewHome');
  var viewQuiz = $('viewQuiz');
  var viewResult = $('viewResult');
  var views = { home: viewHome, quiz: viewQuiz, result: viewResult };

  var brandBtn = $('brandBtn');
  var clearProgressBtn = $('clearProgressBtn');
  var startBtn = $('startBtn');
  var resumeBtn = $('resumeBtn');
  var dimList = $('dimList');

  var progressCount = $('progressCount');
  var progressAnswered = $('progressAnswered');
  var progressTrack = $('progressTrack');
  var progressFill = $('progressFill');
  var questionPanel = $('questionPanel');
  var questionCard = $('questionCard');
  var questionKicker = $('questionKicker');
  var questionText = $('questionText');
  var scaleGroup = $('scaleGroup');
  var quizStatus = $('quizStatus');
  var prevBtn = $('prevBtn');
  var nextBtn = $('nextBtn');

  var resultCode = $('resultCode');
  var resultName = $('resultName');
  var resultNickname = $('resultNickname');
  var resultIdentity = $('resultIdentity');
  var resultDesc = $('resultDesc');
  var consistencyBox = $('consistencyBox');
  var consistencyLevelEl = $('consistencyLevel');
  var consistencyScoreEl = $('consistencyScore');
  var consistencyNoteEl = $('consistencyNote');
  var spectrumList = $('spectrumList');
  var unlockSection = $('unlockSection');
  var unlockBtn = $('unlockBtn');
  var unlockNote = $('unlockNote');
  var advancedSection = $('advancedSection');
  var advancedTitle = $('advancedTitle');
  var advancedContent = $('advancedContent');
  var copyBtn = $('copyBtn');
  var retakeBtn = $('retakeBtn');
  var typeList = $('typeList');
  var toast = $('toast');
  var copyFallback = $('copyFallback');
  var fallbackText = $('fallbackText');
  var selectFallbackBtn = $('selectFallbackBtn');
  var closeFallbackBtn = $('closeFallbackBtn');
  var unlockDialog = $('unlockDialog');
  var confirmUnlockBtn = $('confirmUnlockBtn');
  var cancelUnlockBtn = $('cancelUnlockBtn');

  var answers = new Array(TOTAL).fill(null);
  var current = 0; // 当前题号（0–69）
  var completed = false;
  var advanceTimer = null;
  var lastResult = null;
  var toastTimer = null;
  var copyTimer = null;

  /* ---------- 存储 ---------- */

  function readStorage() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function writeStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        answers: answers,
        current: current,
        completed: completed
      }));
    } catch (err) {
      /* 隐私模式或存储已满时静默降级，不影响作答 */
    }
  }

  function setSession(on) {
    try {
      if (on) {
        sessionStorage.setItem(SESSION_KEY, '1');
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (err) {
      /* 某些浏览器在 file:// 下会限制 sessionStorage */
    }
  }

  function isSessionOn() {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch (err) {
      return false;
    }
  }

  function normalizeAnswers(raw) {
    if (!Array.isArray(raw) || raw.length !== TOTAL) return null;
    return raw.map(function (value) {
      return (typeof value === 'number' && value >= 1 && value <= 5 && Math.floor(value) === value) ? value : null;
    });
  }

  /* ---------- 演示解锁模块边界 ----------
   * 将来接入真实支付时，只需替换 UnlockService.requestUnlock / unlock 的内部实现，
   * 其余界面逻辑与调用点保持不变。
   */

  var UnlockService = {
    key: UNLOCK_KEY,
    isUnlocked: function () {
      try {
        return localStorage.getItem(UNLOCK_KEY) === '1';
      } catch (err) {
        return false;
      }
    },
    /** 解锁入口：当前为演示确认弹窗；真实支付在此发起下单/校验。 */
    requestUnlock: function () {
      openUnlockDialog();
    },
    /** 写入解锁状态（演示环境不产生任何扣费）。 */
    unlock: function () {
      try {
        localStorage.setItem(UNLOCK_KEY, '1');
      } catch (err) {
        /* 存储不可用时仅在本会话内解锁 */
      }
      return true;
    },
    reset: function () {
      try {
        localStorage.removeItem(UNLOCK_KEY);
      } catch (err) {
        /* 忽略 */
      }
    }
  };

  var unlocked = UnlockService.isUnlocked();

  /* ---------- 视图与通用 ---------- */

  function hasProgress() {
    return completed || answers.some(function (value) { return value !== null; });
  }

  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
    });
    document.body.dataset.view = name;
    clearProgressBtn.hidden = name === 'quiz' ? false : !(name === 'home' && hasProgress());

    var el = views[name];
    el.classList.remove('is-entering');
    void el.offsetWidth;
    el.classList.add('is-entering');
    window.scrollTo(0, 0);
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2200);
  }

  function getDeep() {
    try {
      if (typeof MBTI_DEEP !== 'undefined' && MBTI_DEEP) return MBTI_DEEP;
    } catch (err) {
      /* 忽略 */
    }
    return null;
  }

  function deepIdentity(identity) {
    var deep = getDeep();
    var fallback = IDENTITY_FALLBACK[identity] || { name: '', desc: '' };
    var item = deep && deep.identity ? deep.identity[identity] : null;
    return {
      name: (item && item.name) || fallback.name,
      desc: (item && item.desc) || ''
    };
  }

  /* ---------- 首页 ---------- */

  function renderDimensions() {
    if (!dimList) return;
    dimList.replaceChildren();
    DIMENSIONS.forEach(function (dim) {
      var facetCount = FACETS.filter(function (f) { return f.dim === dim.key; }).length;
      var row = document.createElement('div');
      row.className = 'dim-row';

      var head = document.createElement('div');
      head.className = 'dim-head';
      var letters = document.createElement('span');
      letters.className = 'dim-letters';
      letters.textContent = dim.left + ' / ' + dim.right;
      var title = document.createElement('span');
      title.className = 'dim-name';
      title.textContent = dim.title + ' · ' + facetCount + ' 个子维度';
      head.append(letters, title);

      var poles = document.createElement('div');
      poles.className = 'dim-poles';
      [[dim.leftName, dim.leftHint], [dim.rightName, dim.rightHint]].forEach(function (pair) {
        var item = document.createElement('span');
        var name = document.createElement('b');
        name.textContent = pair[0];
        item.append(name, document.createTextNode(pair[1]));
        poles.append(item);
      });

      row.append(head, poles);
      dimList.append(row);
    });
  }

  function updateHome() {
    var answered = answers.filter(function (value) { return value !== null; }).length;

    if (completed && answers.every(function (value) { return value !== null; })) {
      var result = computeResult(answers);
      startBtn.textContent = '重新测试';
      resumeBtn.hidden = false;
      resumeBtn.textContent = '查看上次结果（' + result.code + '）';
      return;
    }

    if (answered > 0) {
      startBtn.textContent = '重新开始';
      resumeBtn.hidden = false;
      resumeBtn.textContent = '继续上次测试（已答 ' + answered + ' / ' + TOTAL + '）';
      return;
    }

    startBtn.textContent = '开始测试';
    resumeBtn.hidden = true;
    resumeBtn.textContent = '';
  }

  /* ---------- 答题（一页一题） ---------- */

  function announce(message) {
    if (quizStatus) quizStatus.textContent = message || '';
  }

  function cancelAdvance() {
    if (advanceTimer) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
    if (scaleGroup) {
      scaleGroup.classList.remove('is-advancing');
      Array.prototype.forEach.call(scaleGroup.querySelectorAll('input[type="radio"]'), function (input) {
        input.disabled = false;
      });
    }
  }

  function updateProgress() {
    var number = current + 1;
    var answered = answers.filter(function (value) { return value !== null; }).length;
    progressCount.textContent = '第 ' + number + ' / ' + TOTAL + ' 题';
    progressAnswered.textContent = '已答 ' + answered + ' / ' + TOTAL;
    progressFill.style.width = ((number / TOTAL) * 100) + '%';
    progressTrack.setAttribute('aria-valuemax', String(TOTAL));
    progressTrack.setAttribute('aria-valuenow', String(number));
    progressTrack.setAttribute('aria-valuetext', '第 ' + number + ' 题，共 ' + TOTAL + ' 题，已答 ' + answered + ' 题');
  }

  function buildScale(index) {
    scaleGroup.replaceChildren();
    scaleGroup.classList.remove('is-advancing');
    SCALE.forEach(function (option) {
      var label = document.createElement('label');
      label.className = 'scale-opt';

      var input = document.createElement('input');
      input.type = 'radio';
      input.name = 'q' + (index + 1);
      input.value = String(option.value);
      input.checked = answers[index] === option.value;
      input.setAttribute('aria-label', option.value + ' ' + option.label);
      input.addEventListener('change', function () {
        if (!input.checked) return;
        selectAnswer(index, option.value);
      });

      var face = document.createElement('span');
      face.className = 'scale-face';
      var num = document.createElement('span');
      num.className = 'scale-num';
      num.textContent = String(option.value);
      num.setAttribute('aria-hidden', 'true');
      var lbl = document.createElement('span');
      lbl.className = 'scale-label';
      lbl.textContent = option.label;
      var mark = document.createElement('span');
      mark.className = 'scale-mark';
      mark.setAttribute('aria-hidden', 'true');

      face.append(num, lbl, mark);
      label.append(input, face);
      scaleGroup.append(label);
    });
  }

  function syncChecked(index, value) {
    var inputs = scaleGroup.querySelectorAll('input[type="radio"]');
    var checkedInput = null;
    Array.prototype.forEach.call(inputs, function (input) {
      input.checked = Number(input.value) === value;
      if (input.checked) checkedInput = input;
    });
    var active = document.activeElement;
    if (checkedInput && active && active !== checkedInput && scaleGroup.contains(active)) {
      checkedInput.focus({ preventScroll: true });
    }
  }

  function renderQuestion(focusTarget) {
    var index = current;
    var question = QUESTIONS[index];
    var isLast = index === TOTAL - 1;
    var answered = answers[index] !== null;

    updateProgress();
    questionKicker.textContent = '第 ' + (index + 1) + ' 题';
    questionText.textContent = question.text;
    buildScale(index);

    prevBtn.disabled = index === 0;
    nextBtn.textContent = isLast ? '查看结果' : '下一题';
    nextBtn.disabled = !answered;
    nextBtn.classList.toggle('is-ready', isLast && answered);
    announce('');

    questionCard.classList.remove('q-enter');
    void questionCard.offsetWidth;
    questionCard.classList.add('q-enter');

    if (focusTarget === 'title') {
      questionText.focus({ preventScroll: true });
    } else if (focusTarget === 'next') {
      nextBtn.focus({ preventScroll: true });
    } else if (focusTarget === 'option' && answered) {
      var checked = scaleGroup.querySelector('input[type="radio"]:checked');
      if (checked) checked.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }

  function selectAnswer(index, value) {
    if (completed || index !== current) return;
    if (advanceTimer) return;
    if (!(value >= 1 && value <= 5)) return;

    var wasAnswered = answers[index] !== null;
    answers[index] = value;
    syncChecked(index, value);
    writeStorage();
    updateProgress();

    var isLast = index === TOTAL - 1;
    nextBtn.disabled = false;
    nextBtn.classList.toggle('is-ready', isLast);

    var labelText = SCALE_LABELS[value] || '';

    // 改答已答过的题：停留在当前题，由「下一题」继续。
    if (wasAnswered) {
      announce('已更新答案：' + labelText + '。');
      return;
    }

    // 末题：不自动跳走，显示/启用「查看结果」。
    if (isLast) {
      announce('已记录：' + labelText + '。请点击「查看结果」。');
      nextBtn.focus({ preventScroll: true });
      return;
    }

    // 首次作答：短暂反馈后自动进入下一题。
    announce('已选择：' + labelText + '，即将进入下一题。');
    scaleGroup.classList.add('is-advancing');
    Array.prototype.forEach.call(scaleGroup.querySelectorAll('input[type="radio"]'), function (input) {
      input.disabled = true;
    });

    var fromIndex = index;
    advanceTimer = setTimeout(function () {
      advanceTimer = null;
      if (document.body.dataset.view !== 'quiz' || completed) return;
      if (current !== fromIndex) return;
      current = fromIndex + 1;
      writeStorage();
      renderQuestion('title');
    }, ADVANCE_DELAY);
  }

  function goPrev() {
    cancelAdvance();
    if (current === 0) return;
    current -= 1;
    writeStorage();
    renderQuestion('title');
  }

  function goNext() {
    cancelAdvance();
    if (answers[current] === null) {
      announce('请先为本题选择答案，再进入下一题。');
      return;
    }
    if (current >= TOTAL - 1) {
      finishTest();
      return;
    }
    current += 1;
    writeStorage();
    renderQuestion('title');
  }

  function finishTest() {
    cancelAdvance();
    var missing = [];
    for (var i = 0; i < TOTAL; i++) {
      if (answers[i] === null) missing.push(i);
    }
    if (missing.length) {
      current = missing[0];
      writeStorage();
      if (document.body.dataset.view !== 'quiz') showView('quiz');
      renderQuestion('title');
      announce('还有 ' + missing.length + ' 题未作答，已跳转到第 ' + (missing[0] + 1) + ' 题。');
      return;
    }

    completed = true;
    writeStorage();
    setSession(false);
    showView('result');
    renderResult();
    updateHome();
  }

  /* ---------- 结果：免费层 ---------- */

  function makeSide(dimLetter, dimName, percent, dominant, extraClass) {
    var side = document.createElement('span');
    side.className = 'spectrum-side' + (extraClass ? ' ' + extraClass : '') + (dominant ? ' is-dominant' : '');

    var letter = document.createElement('b');
    letter.textContent = dimLetter;

    var name = document.createElement('span');
    name.className = 'side-name';
    name.textContent = dimName;

    var value = document.createElement('em');
    value.textContent = percent + '%';

    side.append(letter, name, value);
    return side;
  }

  function renderConsistency(consistency) {
    consistencyBox.classList.toggle('is-low', consistency.low);
    consistencyLevelEl.textContent = consistency.level;
    consistencyScoreEl.textContent = '作答偏差 D = ' + consistency.score + ' / ' + consistency.max;

    if (consistency.low) {
      consistencyNoteEl.textContent = '作答一致性偏低，结果可能有波动，建议重测。';
    } else if (consistency.level === '中') {
      consistencyNoteEl.textContent = '前后作答基本一致，个别配对题略有出入。';
    } else {
      consistencyNoteEl.textContent = '前后作答一致，结果较稳定。';
    }
  }

  function renderSpectrums(dims) {
    spectrumList.replaceChildren();
    dims.forEach(function (entry) {
      var wrap = document.createElement('div');
      wrap.className = 'spectrum';

      var leftDominant = entry.leftPct >= entry.rightPct;
      var labels = document.createElement('div');
      labels.className = 'spectrum-labels';
      labels.append(
        makeSide(entry.left, entry.leftName, entry.leftPct, leftDominant, ''),
        makeSide(entry.right, entry.rightName, entry.rightPct, !leftDominant, 'right')
      );

      var track = document.createElement('div');
      track.className = 'spectrum-track';
      track.setAttribute('role', 'img');
      track.setAttribute('aria-label',
        entry.title + '：' + entry.leftName + ' ' + entry.leftPct + '%，' +
        entry.rightName + ' ' + entry.rightPct + '%，强度' + entry.band +
        (entry.blend ? '，' + entry.blendNote : ''));

      var leftSeg = document.createElement('span');
      leftSeg.className = 'seg seg-left ' + (leftDominant ? 'is-dominant' : 'is-recessive');
      leftSeg.style.width = entry.leftPct + '%';

      var rightSeg = document.createElement('span');
      rightSeg.className = 'seg seg-right ' + (leftDominant ? 'is-recessive' : 'is-dominant');
      rightSeg.style.width = entry.rightPct + '%';

      track.append(leftSeg, rightSeg);

      var meta = document.createElement('div');
      meta.className = 'spectrum-meta';
      var band = document.createElement('span');
      band.className = 'band-tag' + (entry.blend ? ' is-blend' : '');
      band.textContent = '强度：' + entry.band;
      meta.append(band);

      if (entry.blend) {
        var blend = document.createElement('span');
        blend.className = 'blend-note';
        blend.textContent = entry.blendNote;
        meta.append(blend);
      }

      wrap.append(labels, track, meta);
      spectrumList.append(wrap);
    });
  }

  function renderTypeList(result) {
    typeList.replaceChildren();
    TYPE_ORDER.forEach(function (code) {
      var type = MBTI_TYPES[code];
      var item = document.createElement('li');
      if (code === result.baseCode) {
        item.className = 'is-current';
        item.setAttribute('aria-current', 'true');
      }

      var codeEl = document.createElement('b');
      codeEl.textContent = code;

      var info = document.createElement('span');
      var name = document.createElement('span');
      name.textContent = type.name;
      var nickname = document.createElement('em');
      nickname.textContent = type.nickname;

      info.append(name, nickname);
      item.append(codeEl, info);
      typeList.append(item);
    });
  }

  function renderResult(options) {
    var opts = options || {};
    var result = computeResult(answers);
    lastResult = result;

    var identityName = deepIdentity(result.identity).name;

    resultCode.textContent = result.code;
    resultName.textContent = result.info.name;
    resultNickname.textContent = result.info.nickname;
    resultNickname.hidden = !result.info.nickname;
    resultIdentity.textContent = result.identity + ' · ' + identityName;
    resultIdentity.hidden = !identityName;
    resultDesc.textContent = result.info.desc;

    renderConsistency(result.consistency);
    renderSpectrums(result.dims);
    renderTypeList(result);

    if (unlocked) {
      unlockSection.hidden = true;
      advancedSection.hidden = false;
      renderAdvanced(result);
    } else {
      unlockSection.hidden = false;
      advancedSection.hidden = true;
      advancedContent.replaceChildren();
    }

    copyBtn.textContent = '复制分享文案';

    if (opts.focusAdvanced) {
      advancedTitle.focus({ preventScroll: false });
    } else {
      resultCode.focus({ preventScroll: true });
    }
  }

  /* ---------- 结果：高级层（演示解锁） ---------- */

  function makeHeading(level, id, text) {
    var h = document.createElement(level);
    if (id) h.id = id;
    h.textContent = text;
    return h;
  }

  function renderAdvanced(result) {
    var deep = getDeep();
    var content = advancedContent;
    content.replaceChildren();

    if (!deep) {
      var notice = document.createElement('p');
      notice.className = 'deep-missing';
      notice.textContent = '深度内容暂未加载（data-deep.js 未就绪）。以下仅显示本次计算的子维度百分比；请确认 data-deep.js 就绪后刷新页面。';
      content.append(notice);
    }

    // 1. Identity A/T 说明
    var identityCard = document.createElement('section');
    identityCard.className = 'deep-block';
    identityCard.setAttribute('aria-labelledby', 'deepIdentityTitle');
    var identityInfo = deepIdentity(result.identity);
    identityCard.append(makeHeading('h3', 'deepIdentityTitle', '心态：' + result.identity + ' · ' + identityInfo.name));
    var identityP = document.createElement('p');
    identityP.className = 'deep-text';
    identityP.textContent = identityInfo.desc || '心态解读内容暂缺，请确认 data-deep.js 已完整加载。';
    identityCard.append(identityP);
    content.append(identityCard);

    // 2. 类型深度内容 5 段
    var typeBlock = document.createElement('section');
    typeBlock.className = 'deep-block';
    typeBlock.setAttribute('aria-labelledby', 'deepTypeTitle');
    typeBlock.append(makeHeading('h3', 'deepTypeTitle', result.baseCode + ' 深度解读'));
    var typeDeep = deep && deep.types ? deep.types[result.baseCode] : null;
    DEEP_SECTIONS.forEach(function (section) {
      var item = document.createElement('div');
      item.className = 'deep-section';
      var h4 = document.createElement('h4');
      h4.textContent = section.title;
      var p = document.createElement('p');
      p.className = 'deep-text';
      var text = typeDeep && typeDeep[section.key];
      p.textContent = text || (deep ? '该部分内容暂缺，请确认 data-deep.js 已完整加载。' : '深度内容暂未加载（data-deep.js 未就绪）。');
      item.append(h4, p);
      typeBlock.append(item);
    });
    content.append(typeBlock);

    // 3. 双倾向解读
    var blendBlock = document.createElement('section');
    blendBlock.className = 'deep-block';
    blendBlock.setAttribute('aria-labelledby', 'deepBlendTitle');
    blendBlock.append(makeHeading('h3', 'deepBlendTitle', '双倾向解读'));
    var blends = result.dims.filter(function (d) { return d.blend; });
    if (blends.length) {
      blends.forEach(function (dim) {
        var p = document.createElement('p');
        p.className = 'deep-text blend-para';
        p.textContent = dim.blendNote + '——' + dim.title + '上你的' + dim.leftName + '（' + dim.left + '）与' +
          dim.rightName + '（' + dim.right + '）分别为 ' + dim.leftPct + '% 和 ' + dim.rightPct + '%。' +
          '这说明两侧偏好比较接近，你很可能在不同情境下都会用到两种方式。不必把自己固定在某一边，' +
          '可以留意在什么场合下哪一侧更常出现。';
        blendBlock.append(p);
      });
    } else {
      var none = document.createElement('p');
      none.className = 'deep-text';
      none.textContent = '本次测试的五个维度均未落入双倾向区间（两侧差值均大于 5 个百分点）。';
      blendBlock.append(none);
    }
    content.append(blendBlock);

    // 4. 22 个 facet 百分比与解读（按维度分组）
    var facetBlock = document.createElement('section');
    facetBlock.className = 'deep-block';
    facetBlock.setAttribute('aria-labelledby', 'deepFacetTitle');
    facetBlock.append(makeHeading('h3', 'deepFacetTitle', FACETS.length + ' 个子维度解读'));

    var facetMap = {};
    result.facets.forEach(function (f) { facetMap[f.id] = f; });

    DIMENSIONS.forEach(function (dim) {
      var group = document.createElement('div');
      group.className = 'facet-group';
      var groupTitle = document.createElement('h4');
      groupTitle.className = 'facet-group-title';
      groupTitle.textContent = dim.title + ' · ' + dim.left + ' / ' + dim.right;
      group.append(groupTitle);

      FACETS.filter(function (f) { return f.dim === dim.key; }).forEach(function (facetDef) {
        var data = facetMap[facetDef.id];
        if (!data) return;
        var deepFacet = deep && deep.facets ? deep.facets[facetDef.id] : null;

        var card = document.createElement('div');
        card.className = 'facet-card';

        var head = document.createElement('div');
        head.className = 'facet-head';
        var name = document.createElement('b');
        name.className = 'facet-name';
        name.textContent = (deepFacet && deepFacet.name) || facetDef.name;
        var value = document.createElement('span');
        value.className = 'facet-pct';
        value.textContent = data.pct + '% · ' + data.band;
        head.append(name, value);

        var bar = document.createElement('div');
        bar.className = 'facet-bar';
        bar.setAttribute('role', 'img');
        bar.setAttribute('aria-label', facetDef.name + ' ' + data.pct + '%，' + data.band);
        var fill = document.createElement('span');
        fill.className = 'facet-fill' + (data.pct >= 50 ? '' : ' is-low');
        fill.style.width = data.pct + '%';
        bar.append(fill);

        var desc = document.createElement('p');
        desc.className = 'facet-desc';
        desc.textContent = (deepFacet && deepFacet.desc) || '解读内容暂缺，请确认 data-deep.js 已完整加载。';

        card.append(head, bar, desc);
        group.append(card);
      });

      facetBlock.append(group);
    });

    content.append(facetBlock);
  }

  /* ---------- 分享 ---------- */

  function buildShareText() {
    var result = computeResult(answers);
    var dimText = result.dims.map(function (entry) {
      return entry.left + ' ' + entry.leftPct + '% / ' + entry.right + ' ' + entry.rightPct + '%';
    }).join('，');
    var url = location.href.split('#')[0];
    var namePart = result.info.name + (result.info.nickname ? ' · ' + result.info.nickname : '');

    return '我的棱镜 MBTI Pro 结果是 ' + result.code + '「' + namePart + '」。\n' +
      dimText + '。\n作答一致性：' + result.consistency.level + '（D=' + result.consistency.score + '）。\n' +
      '来测测你的 5 维人格坐标：' + url;
  }

  function legacyCopy(text) {
    var field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.top = '0';
    field.style.left = '-9999px';
    document.body.append(field);
    field.focus();
    field.select();
    if (field.setSelectionRange) {
      field.setSelectionRange(0, field.value.length);
    }

    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    field.remove();
    return ok;
  }

  function selectFallbackText() {
    fallbackText.focus();
    fallbackText.select();
    if (fallbackText.setSelectionRange) {
      fallbackText.setSelectionRange(0, fallbackText.value.length);
    }
  }

  function closeManualCopy() {
    if (typeof copyFallback.close === 'function') {
      if (copyFallback.open) copyFallback.close();
      return;
    }
    copyFallback.removeAttribute('open');
    copyBtn.focus({ preventScroll: true });
  }

  function showManualCopy(text) {
    fallbackText.value = text;

    if (typeof copyFallback.showModal === 'function') {
      if (!copyFallback.open) {
        try {
          copyFallback.showModal();
        } catch (err) {
          copyFallback.setAttribute('open', '');
        }
      }
    } else {
      copyFallback.setAttribute('open', '');
    }

    selectFallbackText();
  }

  function handleCopy() {
    var text = buildShareText();

    var finishCopy = function (ok) {
      if (!ok) {
        showManualCopy(text);
        return;
      }
      showToast('分享文案已复制');
      copyBtn.textContent = '已复制';
      copyBtn.focus({ preventScroll: true });
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () {
        copyBtn.textContent = '复制分享文案';
      }, 1800);
    };

    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () {
        finishCopy(true);
      }).catch(function () {
        finishCopy(legacyCopy(text));
      });
      return;
    }

    finishCopy(legacyCopy(text));
  }

  /* ---------- 解锁弹窗 ---------- */

  function getDialogFocusable(dialog) {
    var nodes = dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (el) {
      if (el.disabled) return false;
      if (el.tabIndex < 0) return false;
      return el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0;
    });
  }

  function trapDialogTab(dialog, event) {
    if (event.key !== 'Tab') return;
    var focusable = getDialogFocusable(dialog);
    if (!focusable.length) {
      event.preventDefault();
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function bindDialogFocusTrap(dialog) {
    if (!dialog) return;
    dialog.addEventListener('keydown', function (event) {
      trapDialogTab(dialog, event);
    });
  }

  function openUnlockDialog() {
    if (typeof unlockDialog.showModal === 'function') {
      if (!unlockDialog.open) {
        try {
          unlockDialog.showModal();
        } catch (err) {
          unlockDialog.setAttribute('open', '');
        }
      }
    } else {
      unlockDialog.setAttribute('open', '');
    }
    if (confirmUnlockBtn) confirmUnlockBtn.focus({ preventScroll: true });
  }

  function closeUnlockDialog() {
    if (typeof unlockDialog.close === 'function') {
      if (unlockDialog.open) unlockDialog.close();
      return;
    }
    unlockDialog.removeAttribute('open');
    unlockBtn.focus({ preventScroll: true });
  }

  function confirmUnlock() {
    UnlockService.unlock();
    unlocked = true;
    closeUnlockDialog();
    renderResult({ focusAdvanced: true });
    showToast('已解锁完整报告（演示环境，不产生扣费）');
  }

  /* ---------- 流程 ---------- */

  function startTest() {
    cancelAdvance();
    answers = new Array(TOTAL).fill(null);
    current = 0;
    completed = false;
    clearTimeout(copyTimer);
    writeStorage();
    setSession(true);
    showView('quiz');
    renderQuestion('title');
    updateHome();
  }

  function resumeTest() {
    cancelAdvance();
    if (completed && answers.every(function (value) { return value !== null; })) {
      showView('result');
      renderResult();
      return;
    }
    setSession(true);
    showView('quiz');
    renderQuestion('title');
  }

  function clearProgress() {
    cancelAdvance();
    answers = new Array(TOTAL).fill(null);
    current = 0;
    completed = false;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      /* 忽略存储不可用的浏览器 */
    }
    setSession(false);
    updateHome();
    showView('home');
    showToast('进度已清除');
  }

  function restoreState() {
    var saved = readStorage();
    if (!saved) {
      updateHome();
      return;
    }

    var restoredAnswers = normalizeAnswers(saved.answers);
    if (!restoredAnswers) {
      updateHome();
      return;
    }

    answers = restoredAnswers;
    var allAnswered = answers.every(function (value) { return value !== null; });
    completed = Boolean(saved.completed) && allAnswered;

    if (completed) {
      current = TOTAL - 1;
      setSession(false);
      showView('result');
      renderResult();
      updateHome();
      return;
    }

    var savedCurrent = Number(saved.current);
    if (Number.isInteger(savedCurrent)) {
      current = Math.min(Math.max(savedCurrent, 0), TOTAL - 1);
    } else {
      var firstMissing = answers.indexOf(null);
      current = firstMissing === -1 ? TOTAL - 1 : firstMissing;
    }

    var answered = answers.filter(function (value) { return value !== null; }).length;
    if (answered > 0 && isSessionOn()) {
      showView('quiz');
      renderQuestion('title');
    } else {
      updateHome();
      showView('home');
    }
  }

  function hydrateTotals() {
    document.querySelectorAll('[data-question-count]').forEach(function (node) {
      node.textContent = String(TOTAL);
    });
    document.querySelectorAll('[data-dimension-count]').forEach(function (node) {
      node.textContent = String(DIMENSIONS.length);
    });
    document.querySelectorAll('[data-facet-count]').forEach(function (node) {
      node.textContent = String(FACETS.length);
    });

    var meta = document.getElementById('metaDescription');
    if (meta) {
      meta.setAttribute('content',
        TOTAL + ' 道题（一页一题）、5 级量表、' + DIMENSIONS.length + ' 个维度与 ' +
        FACETS.length + ' 个子维度的自我探索测试，了解你的人格坐标与心态类型。');
    }

    progressTrack.setAttribute('aria-valuemax', String(TOTAL));
  }

  /* ---------- 事件 ---------- */

  startBtn.addEventListener('click', startTest);
  resumeBtn.addEventListener('click', resumeTest);
  retakeBtn.addEventListener('click', startTest);
  clearProgressBtn.addEventListener('click', clearProgress);
  copyBtn.addEventListener('click', handleCopy);
  prevBtn.addEventListener('click', goPrev);
  nextBtn.addEventListener('click', goNext);
  selectFallbackBtn.addEventListener('click', selectFallbackText);
  closeFallbackBtn.addEventListener('click', closeManualCopy);
  copyFallback.addEventListener('close', function () {
    copyBtn.focus({ preventScroll: true });
  });

  if (unlockBtn) {
    unlockBtn.addEventListener('click', function () {
      UnlockService.requestUnlock();
    });
  }
  if (confirmUnlockBtn) confirmUnlockBtn.addEventListener('click', confirmUnlock);
  if (cancelUnlockBtn) cancelUnlockBtn.addEventListener('click', closeUnlockDialog);
  bindDialogFocusTrap(copyFallback);
  bindDialogFocusTrap(unlockDialog);
  if (unlockDialog) {
    unlockDialog.addEventListener('close', function () {
      if (unlockBtn && !unlockSection.hidden) unlockBtn.focus({ preventScroll: true });
    });
  }

  brandBtn.addEventListener('click', function () {
    cancelAdvance();
    setSession(false);
    updateHome();
    showView('home');
  });

  // 键盘：1–5 选择当前题；← / → 上一题 / 下一题（末题用「查看结果」）。
  document.addEventListener('keydown', function (event) {
    if (document.body.dataset.view !== 'quiz') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    var target = event.target;
    var tagName = target && target.tagName ? target.tagName.toUpperCase() : '';
    if (tagName === 'TEXTAREA' || tagName === 'SELECT') return;
    if (target && target.isContentEditable) return;

    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
      return;
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault();
      if (advanceTimer) cancelAdvance();
      if (current >= TOTAL - 1) {
        if (answers[current] !== null) {
          nextBtn.focus({ preventScroll: true });
        } else {
          announce('请先为本题选择答案，再查看结果。');
        }
        return;
      }
      goNext();
      return;
    }

    if (/^[1-5]$/.test(event.key)) {
      if (event.repeat) return;
      event.preventDefault();
      if (advanceTimer) return;
      selectAnswer(current, Number(event.key));
    }
  });

  /* ---------- 启动 ---------- */

  hydrateTotals();
  renderDimensions();
  restoreState();

  // 对外暴露只读调试/测试入口（不改变页面行为）
  root.PrismApp = {
    UnlockService: UnlockService,
    advanceDelay: ADVANCE_DELAY,
    getState: function () {
      return { answers: answers.slice(), current: current, page: current, completed: completed, unlocked: unlocked };
    },
    getResult: function () {
      return computeResult(answers);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
