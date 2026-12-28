// ==UserScript==
// @name         智慧树网课自动连播（弹题自动选）
// @namespace    https://github.com/rvvrvrv/zhihuishu-auto-study
// @version      1.3.2
// @description  智慧树 studyvideoh5：自动作答随机弹题（随便选一项，不要求答对），每个视频固定 1.5 倍速，播完后自动进入下一节并继续播放，循环到本课程全部视频播完。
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
  const CFG = { tickMs: 500, endConfirmMs: 2600, advanceRetryMs: 9000, playRetryMs: 1500, quizActionMs: 900, badgeMs: 1000, targetRate: 1.5 };
  const S = { answered: 0, advances: 0, lastAdvanceAt: 0, lastPlayAt: 0, lastQuizAt: 0, endedKey: '', endedSince: 0, done: false, lastBadge: '', lastBadgeAt: 0, mainVm: null, answeredQids: new Set(), rateSets: 0, rateKey: '' };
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
  function enforceRate(v, vm) {
    try {
      const target = CFG.targetRate; const key = vm ? String(vm.lastViewVideoId || '') : '';
      if (vm && vm.playRate !== target) vm.playRate = target;
      if (v.defaultPlaybackRate !== target) v.defaultPlaybackRate = target;
      if (v.playbackRate !== target) { v.playbackRate = target; }
      if (key && key !== S.rateKey && v.playbackRate === target) { S.rateKey = key; S.rateSets++; log('已切换到 ' + target + ' 倍速：', courseInfo(vm)); }
    } catch (e) { log('设置倍速失败', e); }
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
    setBadge('智慧树助手：' + CFG.targetRate + 'x 继续播放… · 已答弹题 ' + S.answered + ' 题 · 已切 ' + S.advances + ' 节 · ' + title);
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
      setBadge('智慧树助手：' + v.playbackRate + 'x 播放中 ' + (dur ? Math.floor(v.currentTime) + '/' + Math.floor(dur) + 's ' : '') + '· 已答弹题 ' + S.answered + ' 题 · 已切 ' + S.advances + ' 节 · ' + title); return;
    }
    if (S.endedKey !== key) { S.endedKey = key; S.endedSince = now; log('本节已播完：', title, key); setBadge('智慧树助手：本节播完，准备进入下一节…'); return; }
    if (now - S.endedSince < CFG.endConfirmMs) return;
    if (now - S.lastAdvanceAt < CFG.advanceRetryMs) return;
    if (!vm) { log('未找到课程状态，无法切换下一节'); return; }
    if (isLastVideo(vm)) { S.done = true; log('已是本课程最后一个视频，全部完成'); setBadge('智慧树助手：本课程全部视频已播完 ✔'); return; }
    S.lastAdvanceAt = now;
    try { vm.videoNext(); S.advances++; log('自动进入下一节，累计切换', S.advances, '次'); } catch (e) { log('videoNext 调用失败', e); }
  }
  function boot() { log('脚本已加载：', location.href); setInterval(function () { try { tick(); } catch (e) { log('tick异常', e); } }, CFG.tickMs); setTimeout(tick, 800); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
