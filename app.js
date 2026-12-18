(function () {
  'use strict';

  const STORAGE_KEY = 'prism-mbti-state-v1';
  const SESSION_KEY = 'prism-mbti-quizzing-v1';
  const TOTAL = QUESTIONS.length;
  const AUTO_ADVANCE_MS = 600;

  const viewHome = document.getElementById('viewHome');
  const viewQuiz = document.getElementById('viewQuiz');
  const viewResult = document.getElementById('viewResult');
  const views = { home: viewHome, quiz: viewQuiz, result: viewResult };

  const brandBtn = document.getElementById('brandBtn');
  const clearProgressBtn = document.getElementById('clearProgressBtn');
  const startBtn = document.getElementById('startBtn');
  const resumeBtn = document.getElementById('resumeBtn');
  const dimList = document.getElementById('dimList');

  const progressFraction = document.getElementById('progressFraction');
  const progressTrack = document.getElementById('progressTrack');
  const progressFill = document.getElementById('progressFill');
  const questionPanel = document.getElementById('questionPanel');
  const questionText = document.getElementById('questionText');
  const optionsEl = document.getElementById('options');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');

  const resultCode = document.getElementById('resultCode');
  const resultName = document.getElementById('resultName');
  const resultNickname = document.getElementById('resultNickname');
  const resultDesc = document.getElementById('resultDesc');
  const spectrumList = document.getElementById('spectrumList');
  const copyBtn = document.getElementById('copyBtn');
  const retakeBtn = document.getElementById('retakeBtn');
  const typeList = document.getElementById('typeList');
  const toast = document.getElementById('toast');
  const copyFallback = document.getElementById('copyFallback');
  const fallbackText = document.getElementById('fallbackText');
  const selectFallbackBtn = document.getElementById('selectFallbackBtn');
  const closeFallbackBtn = document.getElementById('closeFallbackBtn');

  let answers = new Array(TOTAL).fill(null);
  let index = 0;
  let completed = false;
  let advanceTimer = null;
  let toastTimer = null;
  let copyTimer = null;

  /* ---------- 存储 ---------- */

  function readStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  function writeStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ answers: answers, index: index, completed: completed }));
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
      return value === 0 || value === 1 ? value : null;
    });
  }

  /* ---------- 视图 ---------- */

  function showView(name) {
    Object.keys(views).forEach(function (key) {
      views[key].hidden = key !== name;
    });
    document.body.dataset.view = name;
    clearProgressBtn.hidden = name !== 'quiz';

    const el = views[name];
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

  function clearAdvanceTimer() {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  /* ---------- 首页 ---------- */

  function renderDimensions() {
    if (!dimList) return;
    dimList.replaceChildren();
    DIMENSIONS.forEach(function (dim) {
      const row = document.createElement('div');
      row.className = 'dim-row';

      const head = document.createElement('div');
      head.className = 'dim-head';
      const letters = document.createElement('span');
      letters.className = 'dim-letters';
      letters.textContent = dim.left + ' / ' + dim.right;
      const title = document.createElement('span');
      title.className = 'dim-name';
      title.textContent = dim.title;
      head.append(letters, title);

      const poles = document.createElement('div');
      poles.className = 'dim-poles';
      [[dim.leftName, dim.leftHint], [dim.rightName, dim.rightHint]].forEach(function (pair) {
        const item = document.createElement('span');
        const name = document.createElement('b');
        name.textContent = pair[0];
        item.append(name, document.createTextNode(pair[1]));
        poles.append(item);
      });

      row.append(head, poles);
      dimList.append(row);
    });
  }

  function updateHome() {
    const answered = answers.filter(function (value) { return value !== null; }).length;

    if (completed && answers.every(function (value) { return value !== null; })) {
      const result = getResult();
      startBtn.textContent = '重新测试';
      resumeBtn.hidden = false;
      resumeBtn.textContent = '查看上次结果（' + result.code + '）';
      return;
    }

    if (answered > 0) {
      startBtn.textContent = '重新开始';
      resumeBtn.hidden = false;
      resumeBtn.textContent = '继续上次测试（' + answered + ' / ' + TOTAL + '）';
      return;
    }

    startBtn.textContent = '开始测试';
    resumeBtn.hidden = true;
    resumeBtn.textContent = '';
  }

  /* ---------- 计分 ---------- */

  function computeScores(answerList) {
    const scores = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    QUESTIONS.forEach(function (question, qi) {
      const choice = answerList[qi];
      if (choice === 0 || choice === 1) {
        scores[question.options[choice].pole] += 1;
      }
    });
    return scores;
  }

  function getResult() {
    const scores = computeScores(answers);
    const percents = [];
    const code = DIMENSIONS.map(function (dim) {
      const leftScore = scores[dim.left];
      const rightScore = scores[dim.right];
      const sum = leftScore + rightScore || 1;
      const leftPct = Math.round((leftScore / sum) * 100);
      percents.push({ dim: dim, leftPct: leftPct, rightPct: 100 - leftPct });
      return leftScore >= rightScore ? dim.left : dim.right;
    }).join('');

    return {
      code: code,
      percents: percents,
      info: MBTI_TYPES[code] || { name: '未知类型', nickname: '', desc: '这个类型的文案暂时缺失。' }
    };
  }

  /* ---------- 答题 ---------- */

  function pad2(number) {
    return number < 10 ? '0' + number : String(number);
  }

  function renderQuestion() {
    const question = QUESTIONS[index];
    if (!question) return;

    progressFraction.textContent = pad2(index + 1) + ' / ' + pad2(TOTAL);
    progressFill.style.width = ((index + 1) / TOTAL) * 100 + '%';
    progressTrack.setAttribute('aria-valuenow', String(index + 1));
    progressTrack.setAttribute('aria-valuetext', '第 ' + (index + 1) + ' 题，共 ' + TOTAL + ' 题');

    questionText.textContent = question.text;
    optionsEl.replaceChildren();

    question.options.forEach(function (option, optionIndex) {
      const selected = answers[index] === optionIndex;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option' + (selected ? ' is-selected' : '');
      button.setAttribute('aria-pressed', String(selected));

      const key = document.createElement('span');
      key.className = 'option-key';
      key.textContent = optionIndex === 0 ? 'A' : 'B';

      const text = document.createElement('span');
      text.className = 'option-text';
      text.textContent = option.text;

      const hint = document.createElement('span');
      hint.className = 'option-hint';
      hint.textContent = String(optionIndex + 1);
      hint.setAttribute('aria-hidden', 'true');

      button.append(key, text, hint);
      button.addEventListener('click', function (event) {
        selectChoice(optionIndex, event.detail === 0 ? 'keyboard' : 'pointer');
      });
      optionsEl.append(button);
    });

    prevBtn.disabled = index === 0;
    nextBtn.textContent = index === TOTAL - 1 ? '查看结果' : '下一题';
    nextBtn.disabled = answers[index] === null;

    questionPanel.classList.remove('q-enter');
    void questionPanel.offsetWidth;
    questionPanel.classList.add('q-enter');
    questionText.focus({ preventScroll: true });
  }

  function selectChoice(choice, source) {
    if (completed) return;
    if (answers[index] === choice) return;

    const wasAnswered = answers[index] !== null;
    answers[index] = choice;
    writeStorage();

    Array.prototype.forEach.call(optionsEl.children, function (button, buttonIndex) {
      const selected = buttonIndex === choice;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    nextBtn.disabled = false;

    if (!wasAnswered && source !== 'keyboard' && index < TOTAL - 1) {
      clearAdvanceTimer();
      advanceTimer = setTimeout(function () {
        advanceTimer = null;
        index += 1;
        writeStorage();
        renderQuestion();
      }, AUTO_ADVANCE_MS);
    }
  }

  function goPrev() {
    if (index === 0) return;
    clearAdvanceTimer();
    index -= 1;
    writeStorage();
    renderQuestion();
  }

  function goNext() {
    if (answers[index] === null) return;
    clearAdvanceTimer();
    if (index === TOTAL - 1) {
      finishTest();
      return;
    }
    index += 1;
    writeStorage();
    renderQuestion();
  }

  function finishTest() {
    clearAdvanceTimer();
    if (answers.some(function (value) { return value === null; })) {
      index = answers.indexOf(null);
      writeStorage();
      renderQuestion();
      showToast('还有题目没有回答');
      return;
    }

    completed = true;
    writeStorage();
    setSession(false);
    showView('result');
    renderResult();
    updateHome();
  }

  /* ---------- 结果 ---------- */

  function makeSide(dimLetter, dimName, percent, dominant, extraClass) {
    const side = document.createElement('span');
    side.className = 'spectrum-side' + (extraClass ? ' ' + extraClass : '') + (dominant ? ' is-dominant' : '');

    const letter = document.createElement('b');
    letter.textContent = dimLetter;

    const name = document.createElement('span');
    name.className = 'side-name';
    name.textContent = dimName;

    const value = document.createElement('em');
    value.textContent = percent + '%';

    side.append(letter, name, value);
    return side;
  }

  function renderResult() {
    const result = getResult();

    resultCode.textContent = result.code;
    resultName.textContent = result.info.name;
    resultNickname.textContent = result.info.nickname;
    resultNickname.hidden = !result.info.nickname;
    resultDesc.textContent = result.info.desc;

    spectrumList.replaceChildren();
    result.percents.forEach(function (entry) {
      const wrap = document.createElement('div');
      wrap.className = 'spectrum';

      const leftDominant = entry.leftPct >= entry.rightPct;
      const labels = document.createElement('div');
      labels.className = 'spectrum-labels';
      labels.append(
        makeSide(entry.dim.left, entry.dim.leftName, entry.leftPct, leftDominant, ''),
        makeSide(entry.dim.right, entry.dim.rightName, entry.rightPct, !leftDominant, 'right')
      );

      const track = document.createElement('div');
      track.className = 'spectrum-track';
      track.setAttribute('role', 'img');
      track.setAttribute('aria-label', entry.dim.leftName + ' ' + entry.leftPct + '%，' + entry.dim.rightName + ' ' + entry.rightPct + '%');

      const leftSeg = document.createElement('span');
      leftSeg.className = 'seg seg-left ' + (leftDominant ? 'is-dominant' : 'is-recessive');
      leftSeg.style.width = entry.leftPct + '%';

      const rightSeg = document.createElement('span');
      rightSeg.className = 'seg seg-right ' + (leftDominant ? 'is-recessive' : 'is-dominant');
      rightSeg.style.width = entry.rightPct + '%';

      track.append(leftSeg, rightSeg);
      wrap.append(labels, track);
      spectrumList.append(wrap);
    });

    typeList.replaceChildren();
    TYPE_ORDER.forEach(function (code) {
      const type = MBTI_TYPES[code];
      const item = document.createElement('li');
      if (code === result.code) item.className = 'is-current';

      const codeEl = document.createElement('b');
      codeEl.textContent = code;

      const info = document.createElement('span');
      const name = document.createElement('span');
      name.textContent = type.name;
      const nickname = document.createElement('em');
      nickname.textContent = type.nickname;

      info.append(name, nickname);
      item.append(codeEl, info);
      typeList.append(item);
    });

    copyBtn.textContent = '复制分享文案';
    resultCode.focus({ preventScroll: true });
  }

  function buildShareText() {
    const result = getResult();
    const dimText = result.percents.map(function (entry) {
      return entry.dim.left + ' ' + entry.leftPct + '% / ' + entry.dim.right + ' ' + entry.rightPct + '%';
    }).join('，');
    const url = location.href.split('#')[0];

    return '我的 MBTI 是 ' + result.code + '「' + result.info.name + ' · ' + result.info.nickname + '」。\n' +
      dimText + '。\n来测测你的四字母人格：' + url;
  }

  function legacyCopy(text) {
    const field = document.createElement('textarea');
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

    let ok = false;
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
    const text = buildShareText();

    const finishCopy = function (ok) {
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

  /* ---------- 流程 ---------- */

  function startTest() {
    clearAdvanceTimer();
    answers = new Array(TOTAL).fill(null);
    index = 0;
    completed = false;
    clearTimeout(copyTimer);
    writeStorage();
    setSession(true);
    showView('quiz');
    renderQuestion();
    updateHome();
  }

  function resumeTest() {
    if (completed) {
      showView('result');
      renderResult();
      return;
    }
    setSession(true);
    showView('quiz');
    renderQuestion();
  }

  function clearProgress() {
    clearAdvanceTimer();
    answers = new Array(TOTAL).fill(null);
    index = 0;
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
    const saved = readStorage();
    if (!saved) {
      updateHome();
      return;
    }

    const restoredAnswers = normalizeAnswers(saved.answers);
    if (!restoredAnswers) {
      updateHome();
      return;
    }

    answers = restoredAnswers;
    const allAnswered = answers.every(function (value) { return value !== null; });
    completed = Boolean(saved.completed) && allAnswered;

    if (completed) {
      setSession(false);
      showView('result');
      renderResult();
      updateHome();
      return;
    }

    const savedIndex = Number(saved.index);
    index = Number.isInteger(savedIndex) ? Math.min(Math.max(savedIndex, 0), TOTAL - 1) : 0;

    const answered = answers.filter(function (value) { return value !== null; }).length;
    if (answered > 0 && isSessionOn()) {
      showView('quiz');
      renderQuestion();
    } else {
      updateHome();
      showView('home');
    }
  }

  function hydrateTotals() {
    document.querySelectorAll('[data-question-count]').forEach(function (node) {
      node.textContent = String(TOTAL);
    });

    const meta = document.getElementById('metaDescription');
    if (meta) {
      meta.setAttribute('content', TOTAL + ' 道日常情境二选一，了解你的 MBTI 四字母人格类型。');
    }

    progressTrack.setAttribute('aria-valuemax', String(TOTAL));
    progressFraction.textContent = pad2(1) + ' / ' + pad2(TOTAL);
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

  brandBtn.addEventListener('click', function () {
    clearAdvanceTimer();
    setSession(false);
    updateHome();
    showView('home');
  });

  document.addEventListener('keydown', function (event) {
    if (document.body.dataset.view !== 'quiz') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;

    const target = event.target;
    const tagName = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tagName === 'input' || tagName === 'textarea' || tagName === 'select' || (target && target.isContentEditable)) {
      return;
    }

    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;

    if (key === '1' || lower === 'a') {
      event.preventDefault();
      selectChoice(0, 'keyboard');
    } else if (key === '2' || lower === 'b') {
      event.preventDefault();
      selectChoice(1, 'keyboard');
    } else if (key === 'ArrowLeft') {
      event.preventDefault();
      goPrev();
    } else if (key === 'ArrowRight') {
      event.preventDefault();
      goNext();
    }
  });

  /* ---------- 启动 ---------- */

  hydrateTotals();
  renderDimensions();
  restoreState();
})();
