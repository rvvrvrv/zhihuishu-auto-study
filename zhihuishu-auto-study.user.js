// ==UserScript==
// @name         智慧树网课自动连播（弹题自动选）
// @namespace    https://github.com/rvvrvrv/zhihuishu-auto-study
// @version      1.4.1
// @description  智慧树 studyvideoh5：自动作答随机弹题（随便选一项，不要求答对），默认 1.5 倍速；可在页面左下角手动开启 2 倍速加速（有检测/不计进度风险，默认关闭），播完自动进入下一节并继续播放。
// @author       rvvrvrv
// @match        https://studyvideoh5.zhihuishu.com/*
// @run-at       document-idle
// @grant        none
// @noframes
// @homepageURL  https://github.com/rvvrvrv/zhihuishu-auto-study
// @supportURL   https://github.com/rvvrvrv/zhihuishu-auto-study/issues
// @updateURL    https://raw.githubusercontent.com/rvvrvrv/zhihuishu-auto-study/main/zhihuishu-auto-study.user.js
// @downloadURL  https://raw.githubusercontent.com/rvvrvrv/zhihuishu-auto-study/main/zhihuishu-auto-study.user.js
// @license      LicenseRef-MITNC-1.0
// ==/UserScript==
(function () {
  'use strict';
  // ===== 倍速选项（完整风险说明见 README「倍速选项与风险」）=====
  // safeRate     标准模式倍速：默认 1.5，站点前端允许的上限是 1.8。
  // boostRate    加速模式倍速：仅当 boostEnabled 为 true 或页面左下角「倍速」按钮开启后生效，默认 2。
  // boostEnabled 加速模式默认开关：false = 默认关闭（推荐）。页面左下角按钮可临时切换，选择记在 localStorage。
  // hideRate     加速模式下伪装给页面读取的倍速：必须 <= 1.8（站点 onTime 回调检查 1.8 < video.playbackRate）。
  // 风险提示：加速模式只绕过站点前端检查；学习时长仍会由站点上报服务端，可能被判定异常、不计学时或清空进度，后果自负。
  const CFG = { tickMs: 500, endConfirmMs: 2600, advanceRetryMs: 9000, playRetryMs: 1500, quizActionMs: 900, badgeMs: 1000, safeRate: 1.5, boostRate: 2, boostEnabled: false, hideRate: 1.5 };
  const BOOST_KEY = 'zz-study-helper-boost';
  const S = { answered: 0, advances: 0, lastAdvanceAt: 0, lastPlayAt: 0, lastQuizAt: 0, endedKey: '', endedSince: 0, done: false, lastBadge: '', lastBadgeAt: 0, mainVm: null, answeredQids: new Set(), rateSets: 0, rateKey: '', boost: false };
  const TAG = '[智慧树助手]';
  function log() { try { console.log.apply(console, [TAG].concat([].slice.call(arguments))); } catch (e) {} }
  function getVm() {
    if (S.mainVm && S.mainVm.$data && 'videoList' in S.mainVm.$data) return S.mainVm;
    let root = null; const all = document.querySelectorAll('*');
    for (let i = 0; i < all.length; i++) { const vm0 = all[i].__vue__; if (vm0) { let vm = vm0, n = 0; while (vm.$parent && n < 60) { vm = vm.$parent; n++; } root = vm; break; } }
    if (!root) return null;
    let found = null; const stack = [root]; let guard = 0;
    while (stack.length && guard++ < 6000) { const v = stack.pop(); if (v && v.$data && 'videoList' in v.$data) { found = v; break; } if (v && v.$children) for (let i = 0; i < v.$children.length; i++) stack.push(v.$children[i]); }
    S.mainVm = found; return found;
  }
  function getVideo() { return document.querySelector('#container video') || document.querySelector('video'); }
  function ensureBadge() { let b = document.getElementById('zz-study-helper-badge'); if (!b) { b = document.createElement('div'); b.id = 'zz-study-helper-badge'; b.style.cssText = 'position:fixed;left:10px;bottom:8px;z-index:99999;padding:3px 8px;border-radius:4px;background:rgba(0,0,0,.55);color:#9fe6a0;font:12px/18px sans-serif;pointer-events:none;white-space:nowrap;'; (document.body || document.documentElement).appendChild(b); } return b; }
  function setBadge(text) { const now = Date.now(); if (text === S.lastBadge || now - S.lastBadgeAt < CFG.badgeMs) return; S.lastBadge = text; S.lastBadgeAt = now; try { ensureBadge().textContent = text; } catch (e) {} }
  function courseInfo(vm) { try { const name = vm.videoDetail && vm.videoDetail.name ? vm.videoDetail.name : ''; const ch = vm.videoDetail && vm.videoDetail.chapterName ? vm.videoDetail.chapterName : ''; return (ch ? ch + ' / ' : '') + name; } catch (e) { return ''; } }
  function isLastVideo(vm) { try { const ids = vm.videoIds || []; return ids.length > 0 && String(vm.lastViewVideoId) === String(ids[ids.length - 1]); } catch (e) { return false; } }
  const NATIVE_RATE = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'playbackRate');
  let rateMasked = false;
  function realRate(v) { try { return NATIVE_RATE && NATIVE_RATE.get ? NATIVE_RATE.get.call(v) : v.playbackRate; } catch (e) { return v.playbackRate; } }
  function setRealRate(v, rate) { if (realRate(v) !== rate && NATIVE_RATE && NATIVE_RATE.set) { NATIVE_RATE.set.call(v, rate); } }
  // 站点在 Aliplayer 的 onTime 回调里检查：1.8 < document.querySelector('#container video').playbackRate
  // 命中就 pause + 弹「检测到异常脚本」+ 3 秒后跳回智慧树首页。
  // 加速模式把原型上的 playbackRate getter 改成固定返回 hideRate（1.5），真实倍速仍走原生 setter。
  // 必须改原型：切小节时播放器会换 <video>，只给旧元素装 getter 会漏掉新元素。
  // 标准模式不安装伪装，并恢复原生 descriptor。
  function maskRate() {
    if (rateMasked || !NATIVE_RATE || !NATIVE_RATE.get || !NATIVE_RATE.set) return;
    try {
      Object.defineProperty(HTMLMediaElement.prototype, 'playbackRate', {
        configurable: true, enumerable: NATIVE_RATE.enumerable,
        get: function () { return CFG.hideRate; },
        set: function (x) { NATIVE_RATE.set.call(this, x); }
      });
      rateMasked = true;
    } catch (e) { log('倍速伪装安装失败', e); }
  }
  function unmaskRate() {
    if (!rateMasked || !NATIVE_RATE) return;
    try { Object.defineProperty(HTMLMediaElement.prototype, 'playbackRate', NATIVE_RATE); rateMasked = false; }
    catch (e) { log('倍速伪装卸载失败', e); }
  }
  function curRate() { return S.boost ? CFG.boostRate : CFG.safeRate; }
  function modeTag() { return S.boost ? ' · 加速模式(风险)' : ''; }
  function readBoost() {
    try { const saved = localStorage.getItem(BOOST_KEY); if (saved === '1') return true; if (saved === '0') return false; } catch (e) {}
    return CFG.boostEnabled === true;
  }
  function enforceRate(v, vm) {
    try {
      const boost = S.boost === true; const target = boost ? CFG.boostRate : CFG.safeRate; const key = vm ? String(vm.lastViewVideoId || '') : '';
      if (boost) maskRate(); else unmaskRate();
      if (vm && vm.playRate !== target) vm.playRate = target;
      if (v.defaultPlaybackRate !== target) v.defaultPlaybackRate = target;
      setRealRate(v, target);
      if (key && key !== S.rateKey && realRate(v) === target) { S.rateKey = key; S.rateSets++; log('已切换到 ' + target + ' 倍速' + (boost ? '（加速模式，页面读到 ' + v.playbackRate + 'x，有风险）' : '（标准模式）') + '：', courseInfo(vm)); }
    } catch (e) { log('设置倍速失败', e); }
  }
  function setBoost(on, persist) {
    S.boost = on === true;
    if (persist) { try { localStorage.setItem(BOOST_KEY, S.boost ? '1' : '0'); } catch (e) {} }
    S.rateKey = '';
    const v = getVideo(); const vm = getVm();
    if (v) enforceRate(v, vm);
    log(S.boost ? '已开启加速模式 ' + CFG.boostRate + 'x（仅绕过前端检查，服务端仍可能判定异常，风险自负）' : '已切回标准模式 ' + CFG.safeRate + 'x');
    renderRateButton();
  }
  function ensureRateButton() {
    let b = document.getElementById('zz-study-helper-rate-toggle');
    if (!b) {
      b = document.createElement('button'); b.id = 'zz-study-helper-rate-toggle'; b.type = 'button';
      b.style.cssText = 'position:fixed;left:10px;bottom:30px;z-index:100000;padding:2px 8px;border-radius:4px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.65);font:12px/18px sans-serif;cursor:pointer;text-align:left;';
      b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); setBoost(!S.boost, true); });
      (document.body || document.documentElement).appendChild(b);
    }
    return b;
  }
  function renderRateButton() {
    try {
      const b = ensureRateButton();
      b.textContent = S.boost ? '倍速：加速 ' + CFG.boostRate + 'x（有风险，点此切回 ' + CFG.safeRate + 'x）' : '倍速：标准 ' + CFG.safeRate + 'x（点此开启 ' + CFG.boostRate + 'x 加速，有风险）';
      b.style.color = S.boost ? '#ff8a80' : '#9fe6a0';
    } catch (e) {}
  }
  function qidOf(q) { try { return String(q.testQuestion.questionId); } catch (e) { return ''; } }
  function handleQuiz(vm) {
    if (!vm || vm.testDialog !== true) return false;
    const list = (vm.topicInfo && vm.topicInfo.lessonTestQuestionUseInterfaceDtos) || [];
    if (!list.length) return true;
    const now = Date.now();
    let targetIdx = -1; for (let i = 0; i < list.length; i++) { if (list[i] && list[i].isCheck !== true) { targetIdx = i; break; } }
    if (targetIdx < 0) {
      if (now - S.lastQuizAt >= CFG.quizActionMs) { S.lastQuizAt = now; try { vm.closeTest({ isTrusted: true }); log('弹题已完成，关闭弹题窗口'); } catch (e) { log('closeTest 失败', e); } }
      return true;
    }
    const q = list[targetIdx]; const qid = qidOf(q);
    if (vm.pageList !== q) {
      if (now - S.lastQuizAt >= CFG.quizActionMs) { S.lastQuizAt = now; try { if (typeof vm.pageeClick === 'function') vm.pageeClick(targetIdx + 1); else vm.pageList = q; log('切换到第', targetIdx + 1, '道弹题'); } catch (e) { log('切换弹题页失败', e); } }
      return true;
    }
    if (S.answeredQids.has(qid)) return true;
    if (now - S.lastQuizAt < CFG.quizActionMs) return true;
    S.lastQuizAt = now;
    const opts = (q.testQuestion && q.testQuestion.questionOptions) || [];
    if (!opts.length) { log('该弹题没有可选项（题目 ' + qid + '），等待处理'); return true; }
    try {
      vm.topicClickQot(opts[0], 1);
      S.answeredQids.add(qid); S.answered++;
      log('弹题自动选择第 1 个选项（共 ' + opts.length + ' 项，题目 ' + qid + '），累计作答', S.answered);
    } catch (e) { log('自动作答失败', e); }
    return true;
  }
  function stalledResume(v, title) {
    const now = Date.now(); if (now - S.lastPlayAt >= CFG.playRetryMs) { S.lastPlayAt = now; try { const p = v.play(); if (p && typeof p.then === 'function') p.catch(function (e) { log('play() 等待用户手势：', String(e && e.message || e)); }); } catch (e) { log('播放调用异常', e); } }
    setBadge('智慧树助手：' + curRate() + 'x 继续播放… · 已答弹题 ' + S.answered + ' 题 · 已切 ' + S.advances + ' 节' + modeTag() + ' · ' + title);
  }
  function tick() {
    if (location.hostname !== 'studyvideoh5.zhihuishu.com') return;
    const v = getVideo(); if (!v) { setBadge('智慧树助手：等待视频加载…'); return; }
    const vm = getVm(); const title = vm ? courseInfo(vm) : '';
    enforceRate(v, vm);
    if (handleQuiz(vm)) { setBadge('智慧树助手：正在作答弹题 · 已答 ' + S.answered + ' 题 · ' + title); return; }
    if (S.done) { setBadge('智慧树助手：本课程全部视频已播完 ✔'); return; }
    const now = Date.now();
    const key = vm ? String(vm.lastViewVideoId) + '|' + String(vm.lessonId) + '|' + String(vm.smallLessonId || 0) : (v.currentSrc || '').slice(-48);
    const dur = isFinite(v.duration) ? v.duration : 0;
    const atEnd = v.ended === true || (dur > 0 && v.currentTime >= dur - 0.3 && v.paused);
    if (!atEnd) {
      if (S.endedKey === key) S.endedKey = '';
      if (v.paused) { stalledResume(v, title); return; }
      setBadge('智慧树助手：' + realRate(v) + 'x 播放中 ' + (dur ? Math.floor(v.currentTime) + '/' + Math.floor(dur) + 's ' : '') + '· 已答弹题 ' + S.answered + ' 题 · 已切 ' + S.advances + ' 节' + modeTag() + ' · ' + title); return;
    }
    if (S.endedKey !== key) { S.endedKey = key; S.endedSince = now; log('本节已播完：', title, key); setBadge('智慧树助手：本节播完，准备进入下一节…'); return; }
    if (now - S.endedSince < CFG.endConfirmMs) return;
    if (now - S.lastAdvanceAt < CFG.advanceRetryMs) return;
    if (!vm) { log('未找到课程状态，无法切换下一节'); return; }
    if (isLastVideo(vm)) { S.done = true; log('已是本课程最后一个视频，全部完成'); setBadge('智慧树助手：本课程全部视频已播完 ✔'); return; }
    S.lastAdvanceAt = now;
    try { vm.videoNext(); S.advances++; log('自动进入下一节，累计切换', S.advances, '次'); } catch (e) { log('videoNext 调用失败', e); }
  }
  function boot() {
    S.boost = readBoost();
    if (S.boost) maskRate();
    renderRateButton();
    log('脚本已加载：', location.href, '| 倍速模式：', S.boost ? '加速 ' + CFG.boostRate + 'x（有风险）' : '标准 ' + CFG.safeRate + 'x');
    setInterval(function () { try { tick(); } catch (e) { log('tick异常', e); } }, CFG.tickMs); setTimeout(tick, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
