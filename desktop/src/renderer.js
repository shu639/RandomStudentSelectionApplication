'use strict';

const icons = {
  people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 3.5a4 4 0 0 1 0 7 M22 21v-2a4 4 0 0 0-3-3.87',
  person: 'M20 21a8 7 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
  settings: 'M10 2h4l.7 2.5 2.3 1.3 2.5-.6 2 3.5-1.8 1.9v2.8l1.8 1.9-2 3.5-2.5-.6-2.3 1.3L14 22h-4l-.7-2.5L7 18.2l-2.5.6-2-3.5 1.8-1.9v-2.8L2.5 8.7l2-3.5 2.5.6 2.3-1.3zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  loud: 'M3 9h4l5-5v16l-5-5H3z M16 8.5q3 3.5 0 7M19 5q6 7 0 14',
  muted: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  shrink: 'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6',
  play: 'M5 3.8c0-1 1-1.5 2-1L21 11c.8.45.8 1.55 0 2L7 21.2c-1 .5-2 0-2-1z',
  down: 'M6 9l6 6 6-6', close: 'M6 6l12 12M18 6 6 18',
  film: 'M3 4h18v16H3zM7 4v16m10-16v16M3 9h4m-4 6h4m10-6h4m-4 6h4M7 12h10',
  history: 'M3 11a9 9 0 1 1 2.5 7M3 4v7h6m3-4v5l3 2',
  reset: 'M20 8a9 9 0 1 0 1 7M20 3v6h-6',
  undo: 'M3 11h11q7 0 7 8M9 5l-6 6 6 6',
  swap: 'M3 8h18l-5-5M21 16H3l5 5',
  shuffle: 'M3 6h3c5 0 7 12 12 12h3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3m0 6 3 3-3 3',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon: 'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11',
  stop: 'M5 5h14v14H5z',
  cards: 'M8 6h12v15H8zM5 17L2 5l11-3 1 2m0 6 2.5 3.5L14 17l-2.5-3.5z',
  wheel: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 2v7M12 15v7M3 7l6.5 3.5m5 3L21 17M3 17l6.5-3.5m5-3L21 7M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  gift: 'M2 8h20v4H2zM4 12v9h16v-9M12 8v13M12 8C1 8 5-3 12 8 19-3 23 8 12 8'
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="${name === 'play' ? 'currentColor' : 'none'}"
    stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="${icons[name]}"/></svg>`;
}

let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  const toast = $('#toast');
  ($('#panel').open ? $('#panel') : document.body).append(toast);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2400);
}

let fixedScene = 'classic';
// 单人、双人仍可在玩法间沿用。多人仅覆盖当前班级的经典点名。
let mode = 1;
let classicCustom = 0;
let pending = null;
let visible = null;
let revealTime = -Infinity;

function selectedCount() {
  return fixedScene === 'classic' && classicCustom ? classicCustom : mode;
}

function setClassicCount(count) {
  classicCustom = count > 2 ? count : 0;
  if (!classicCustom) mode = count;
  updateControls();
}

function editClassicCount() {
  if (pending || fixedScene !== 'classic') return;
  const max = room.students.length;
  if (!max) return manage();
  const remaining = available().length;
  const initial = Math.min(max, classicCustom || 3);
  showPanel('自定义人数', `<form id="countForm">
    <label for="countInput">每次点名人数</label>
    <div class="count-stepper">
      <button type="button" id="countLess" aria-label="减少一人">−</button>
      <input id="countInput" inputmode="numeric" autocomplete="off" aria-describedby="countHint" value="${initial}">
      <button type="button" id="countMore" aria-label="增加一人">＋</button>
    </div>
    <p id="countHint" aria-live="polite"></p>
    <div class="row gap"><button type="button" id="cancel">取消</button>
      <button class="gold" type="submit" id="applyCount">确定</button></div>
  </form>`);
  const input = $('#countInput');
  const hint = $('#countHint');
  function readCount() {
    const value = input.value.trim().normalize('NFKC');
    const n = /^\d+$/.test(value) ? Number(value) : NaN;
    return n >= 1 && n <= max ? n : 0;
  }
  function sync() {
    const n = readCount();
    input.setAttribute('aria-invalid', !n);
    $('#applyCount').disabled = !n;
    $('#countLess').disabled = n <= 1;
    $('#countMore').disabled = !n || n >= max;
    hint.classList.toggle('warning', !n || n > remaining);
    if (!n) hint.textContent = `请输入 1 到 ${max} 之间的整数`;
    else if (!remaining) hint.textContent = '当前没有可抽取的同学';
    else if (n > remaining) hint.textContent = `本轮只剩 ${remaining} 人，这次将抽取 ${remaining} 人`;
    else hint.textContent = `当前可抽 ${remaining} 人 · 全班 ${max} 人`;
  }
  input.oninput = sync;
  const panel = $('#panel');
  const holdDelay = 550;
  const repeatDelay = 350;
  let holding = false;
  for (const [id, step] of [['#countLess', -1], ['#countMore', 1]]) {
    const button = $(id);
    function changeOnce() {
      const count = readCount();
      if (!count || button.disabled) return;
      input.value = count + step;
      sync();
    }
    // 鼠标、触屏按下时已调过一次，松手产生的 click 不再补一步。
    button.onclick = event => {
      if (event.detail === 0 && !holding) changeOnce(); // 键盘或辅助设备
    };
    button.oncontextmenu = event => event.preventDefault();
    button.onpointerdown = event => {
      if (holding || !event.isPrimary || event.button !== 0 || button.disabled) return;
      const { pointerId } = event;
      // 让浏览器在松手时自动释放捕获，避免拖出按钮再松手被当作点击弹窗外部。
      button.setPointerCapture(pointerId);
      holding = true;
      const press = new AbortController();
      const { signal } = press;
      let timer;
      function stop() {
        clearTimeout(timer);
        press.abort();
        holding = false;
      }
      function tick(delay) {
        if (!panel.open || !button.isConnected || button.disabled) return stop();
        changeOnce();
        if (button.disabled) return stop();
        timer = setTimeout(() => tick(repeatDelay), delay);
      }
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, e => {
          if (e.pointerId === pointerId) stop();
        }, { signal });
      }
      button.addEventListener('pointermove', e => {
        if (e.pointerId !== pointerId) return;
        const rect = button.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right ||
            e.clientY < rect.top || e.clientY > rect.bottom) stop();
      }, { signal });
      window.addEventListener('blur', stop, { signal });
      document.addEventListener('visibilitychange', stop, { signal });
      panel.addEventListener('close', stop, { signal });
      input.addEventListener('input', stop, { signal });
      tick(holdDelay);
    };
  }
  $('#cancel').onclick = closePanel;
  $('#countForm').onsubmit = event => {
    event.preventDefault();
    const count = readCount();
    if (!count) return sync();
    closePanel();
    setClassicCount(count);
  };
  sync();
  input.focus();
  input.select();
}

function posters() {
  return Object.entries(scenes).map(([key, scene]) => `
    <button class="poster ${fixedScene === key ? 'active' : ''}" data-scene="${key}">
      <span class="poster-art" aria-hidden="true">${coverArt(key)}</span>
      <strong>${scene.title}</strong>
      <small lang="en">${scene.english}</small>
    </button>`).join('');
}

function pickScene(event) {
  const poster = event.target.closest('button[data-scene]');
  if (!poster) return;
  closePanel();
  enterStage(poster.dataset.scene);
}

function scenePanel() {
  showPanel('选择点名场景', `<div class="chooser">${posters()}</div>
    <div class="row between gap"><span class="sub">随机模式每三次轮换这三种互动玩法。</span>
    <button id="random" class="gold">${icon('shuffle')} 随机轮换</button></div>`, true);
  $('.chooser').onclick = pickScene;
  $('#random').onclick = () => {
    closePanel();
    enterStage();
  };
}

function refresh(clearResult = true, readyScene = fixedScene) {
  $('#className').textContent = room.name;
  $('#students').textContent = room.students.length + ' 人';
  document.body.classList.toggle('lite', settings.lite);
  document.documentElement.style.setProperty('--name-scale', settings.size / 100);
  $('#sound').innerHTML = icon(settings.sound ? 'loud' : 'muted');
  $('#sound').title = settings.sound ? '静音' : '开启音效';
  $('#sound').setAttribute('aria-label', $('#sound').title);
  sound.setVolume();
  document.body.classList.toggle('light', settings.light && fixedScene === 'classic');
  $('#theme').innerHTML = icon(settings.light ? 'moon' : 'sun');
  $('#theme').title = settings.light ? '切换深色' : '切换浅色';
  $('#theme').hidden = $('#brand').hidden = fixedScene !== 'classic';
  if (clearResult) {
    visible = null;
    showReady(readyScene);
  }
  updateControls();
}

function updateControls() {
  const rolling = Boolean(pending);
  const present = room.students.filter(student => !room.absent.includes(student.id)).length;
  const called = taken();
  const done = room.students.filter(student => called.has(student.id) && !room.absent.includes(student.id)).length;
  $('#total').textContent = `${done} / ${present}`;
  $('#progress').title = room.absent.length ? `本节缺席 ${room.absent.length} 人` : '查看本轮记录';
  for (const tab of document.querySelectorAll('#tabs [data-mode]')) {
    tab.setAttribute('aria-pressed', tab.dataset.mode === fixedScene);
  }
  $('#sceneMenu').innerHTML = (fixedScene === null ? icon('shuffle') + '随机' : '') + icon('down');
  $('#sceneMenu').setAttribute('aria-pressed',fixedScene === null);
  if (classicCustom > room.students.length) classicCustom = 0;
  const count = selectedCount();
  const custom = $('#customCount');
  custom.hidden = fixedScene !== 'classic';
  custom.setAttribute('aria-pressed', count > 2);
  custom.innerHTML = (count > 2 ? count + ' 人' : '自定义人数') + icon('down');
  for (const button of document.querySelectorAll('#mode [data-count]')) {
    button.setAttribute('aria-pressed', Number(button.dataset.count) === count);
  }
  const draw = $('#draw');
  const shortcuts = $('#shortcut');
  const auto = $('#autoFlip');
  draw.hidden = Boolean(pending?.cards && (pending.phase !== 'flip' || pending.autoIds));
  auto.hidden = !draw.hidden;
  auto.disabled = Boolean(pending?.autoIds);
  auto.innerHTML = icon('shuffle') + (auto.disabled ? '自动翻牌中' : '自动翻牌');
  draw.disabled = false;
  draw.innerHTML = icon('play') + (visible ? '继续点名' : '开始点名');
  shortcuts.textContent = fixedScene === 'classic' ? '按空格键开始，再按一次停止' : '按空格键点名　·　Esc 返回经典点名';
  const gift = pending?.result.scene === 'gift';
  $('#openNow').hidden = !gift;
  if (pending?.result.scene === 'classic') {
    draw.disabled = pending.stopping;
    draw.innerHTML = icon('stop') + (pending.stopping ? '正在停止' : '停止');
    shortcuts.textContent = pending.count < count
      ? `只剩 ${pending.count} 人，本次全部抽取　·　空格键停止`
      : '空格键停止　·　Esc 取消本次点名';
  } else if (gift) {
    draw.disabled = pending.busy;
    draw.textContent = pending.turns ? '敲一下' : '开启礼包';
    $('#openNow').disabled = pending.busy;
    shortcuts.textContent = '轻触礼包或按空格键　·　Esc 取消';
  } else if (pending?.result.scene === 'cards') {
    draw.textContent = '跳过动画';
    if (pending.autoIds || pending.phase === 'flip') shortcuts.textContent = '按空格立即揭晓';
    else if (pending.phase === 'deal') shortcuts.textContent = '可提前选择自动翻牌　·　空格跳过洗牌';
    else shortcuts.textContent = `点牌或按 ${pending.cards.map((_,i) => i+1).join(' / ')} 手选　·　空格自动翻牌`;
  } else if (rolling) {
    draw.textContent = '跳过动画';
    shortcuts.textContent = '按空格立即揭晓';
  } else if (!visible && $('#stage').dataset.scene === 'wheel') {
    shortcuts.textContent = '点击转盘或按空格键开始　·　Esc 返回经典点名';
  }
  for (const button of document.querySelectorAll('#classMenu,#manage,#settings,#undo,#reset,#progress')) {
    button.disabled = rolling;
  }
  const canResize = gift ? pending.turns === 3 && !pending.busy
    : pending?.cards && !pending.autoIds && !pending.result.ids.length;
  for (const button of document.querySelectorAll('#mode button')) {
    button.disabled = rolling && !canResize;
  }
  $('#undo').disabled = rolling || !room.history.length;
  $('#reset').disabled = rolling || !room.history.length;
}

function enterStage(index = null) {
  cancelPending();
  fixedScene = index;
  revealTime = -Infinity;
  const scene = index ?? peekRotation();
  refresh(true, scene);
  // 转盘和经典点名先待机，抽卡与礼包仍在入场时准备好道具。
  if (scene === 'cards' || scene === 'gift') beginDraw();
}

function showReady(scene) {
  fillBackdrop(scene);
  $('#stage').className = 'ready';
  $('#performance').replaceChildren();
  if (scene === 'classic') {
    $('#outcome').innerHTML = `<div class="classic-title">
      <span class="overline"><b></b>WHO’S NEXT?<b></b></span>
      <h2>准备点名</h2>
      <p lang="en">Every voice deserves to be heard.</p></div>`;
    return;
  }
  // 撤销、重置或切班后保持待命，不自动写入下一条记录。
  $('#outcome').innerHTML = `<button class="idle-prop" aria-label="开始点名">
    ${scene ? coverArt(scene) : icon('shuffle')}</button>`;
  $('.idle-prop').onclick = () => beginDraw();
}

// 每次点名只有一个活动中的流程。离开课堂、跳过或揭晓后取消余下的动作。
function cancelPending(keepAudio = false) {
  if (pending) {
    clearTimeout(pending.timer);
    cancelAnimationFrame(pending.frame);
  }
  pending = null;
  if (!keepAudio) sound.stop();
}

function afterStep(ms, action) {
  const round = pending;
  clearTimeout(round.timer);
  round.timer = setTimeout(() => {
    if (pending === round) action();
  }, ms);
}

// 滚动和定格使用相同的格子，最后一排不足一行时居中。
function castSlots(count) {
  const pair = count === 2;
  const slots = Array.from({length:count}, (_,i) =>
    `<div class="person">${pair ? '<span>'+(i ? 'B' : 'A')+'</span>' : ''}<strong></strong></div>`
  ).join('');
  if (count <= 2) return `<div class="cast ${pair ? 'pair' : ''}">${slots}</div>`;
  let cols = Math.ceil(Math.sqrt(count));
  if (count === 8 || count % cols === 1) cols++;
  return `<div class="classic-grid" style="--cols:${cols};--rows:${Math.ceil(count / cols)}">${slots}</div>`;
}

function setCastName(label, name, count) {
  if (count <= 2) {
    label.style.setProperty('--max', nameWidth(name, count === 2));
  } else {
    const length = Array.from(name).length;
    const lines = Math.max(1, Math.ceil(length / 6));
    label.style.setProperty('--lines', lines);
    label.style.setProperty('--units', Math.max(3, Math.ceil(length / lines)));
  }
  label.textContent = name;
}

// 滚动只供展示。按下停止时按权重抽取一次，减速过程不再修改结果。
function rollClassic(pool) {
  const count = Math.min(selectedCount(), pool.length);
  pending.count = count;
  pending.pool = pool;
  pending.stopping = false;
  $('#performance').innerHTML = castSlots(count);
  const labels = [...document.querySelectorAll('#performance strong')];
  pending.roll = () => {
    const display = pool.slice();
    labels.forEach(label => {
      const index = Math.floor(Math.random() * display.length);
      const name = display[index].name;
      display[index] = display[display.length - 1];
      display.pop();
      setCastName(label, name, count);
    });
    sound.classicTick();
    if (!pending.stopping) afterStep(classicTiming.interval, pending.roll);
  };
  pending.roll();
}

function stopClassic() {
  if (pending.stopping) return;
  pending.stopping = true;
  pending.result.ids = choose(pending.pool,pending.count);
  if (settings.lite) return reveal();
  updateControls();
  const delays = [...classicTiming.braking];
  function slowDown() {
    if (!delays.length) return reveal();
    pending.roll();
    afterStep(delays.shift() * settings.speed,slowDown);
  }
  slowDown();
}

function nameWidth(name,pair) {
  return Math.min(pair ? 14 : 19, (pair ? 34 : 71) / Math.max(name.length * 1.1,1)) + 'vw';
}

function beginDraw(entry = null) {
  if (pending) {
    if (pending.result.scene === 'classic') return stopClassic();
    if (pending.result.scene === 'gift') return tapGift();
    if (pending.result.scene === 'cards') {
      if (pending.autoIds || pending.phase === 'flip') finishCards(true);
      else if (pending.phase === 'deal') enableCards();
      else if (pending.phase === 'choose') autoFlipCards();
      return;
    }
    return reveal(true);
  }
  if (!entry && performance.now() - revealTime < 350) return;
  if (!room.students.length) return manage();
  const pool = available();
  if (!entry && !pool.length) {
    if (room.absent.length === room.students.length) return notify('全部学生已标记缺席，可在班级管理中恢复');
    return resetRound(true);
  }
  if (!entry && fixedScene !== 'classic' && pool.length < mode) {
    return notify('只剩一位可抽，请切换为单人点名');
  }
  sound.stop();
  if (settings.sound) sound.start();
  const scene = entry ? 'group' : nextScene(fixedScene);
  pending = { result: entry ? { ...entry, scene } : { scene, ids: [] } };
  visible = null;
  fillBackdrop(scene);
  $('#outcome').replaceChildren();
  $('#performance').replaceChildren();
  $('#stage').className = 'rolling';
  if (entry) return reveal();
  if (scene === 'classic') rollClassic(pool);
  if (scene === 'cards') dealCards(pool);
  if (scene === 'wheel') runWheel(pool);
  if (scene === 'gift') prepareGift(pool);
  if (pending) updateControls();
}

function reveal(skipped = false) {
  if (!pending || !pending.result.ids.length) return;
  const result = pending.result;
  cancelPending(!skipped && result.scene === 'cards');
  revealTime = performance.now();
  room.history.push(result);
  save();
  visible = result;
  showResult();
  if (!skipped) sound.reveal(result.scene, result.level);
  updateControls();
}

function showResult() {
  const { scene, ids, group, level } = visible;
  fillBackdrop(group ? fixedScene : scene, level);
  $('#stage').className = 'revealed';
  $('#performance').replaceChildren();
  const area = $('#outcome');
  const pair = ids.length === 2 && !group;
  const title = resultTitle(visible);
  let table;
  if (scene === 'cards' && visible.hand?.length) table = cardResults(visible);
  else if (group) table = `<div class="cast group">${ids.map(id =>
    `<strong>${escapeText(studentById(id).name)}</strong>`).join('')}</div>`;
  else table = castSlots(ids.length);
  area.innerHTML = `${!group && (scene === 'classic' || scene === 'cards') ? '' : '<div class="result-head">' + escapeText(title) + '</div>'}
    ${table}
    ${scene === 'gift' && level === 3 ? '<p class="legend-line">恭喜获得传说级待遇——回答老师的一个问题！</p>' : ''}
    ${pair ? `<button id="swap">${icon('swap')} 交换角色</button>` : ''}`;
  area.querySelectorAll('.person strong').forEach((label,i) =>
    setCastName(label, studentById(ids[i]).name, ids.length));
  if (scene === 'gift') giftFinale(level);
  if (pair) $('#swap').onclick = () => {
    visible.ids.reverse();
    save();
    showResult();
  };
}

function undo() {
  if (pending || !room.history.length) return;
  sound.stop();
  room.history.pop();
  save();
  refresh();
  notify('已撤销上一次点名');
}

function resetRound(complete = false) {
  confirmAction(complete === true ? '本轮已结束，开始新一轮？' : '开始新一轮', '清空本轮点名记录？本节缺席的同学会继续跳过。', () => {
    room.history = [];
    save();
    refresh();
    notify('已开始新一轮');
  });
}

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('可按 F11 使用全屏'); }
}

function setup() {
  for (const node of document.querySelectorAll('[data-icon]')) node.insertAdjacentHTML('afterbegin',icon(node.dataset.icon));
  $('#tabs').onclick = event => {
    const tab = event.target.closest('[data-mode]');
    if (tab && (tab.dataset.mode !== fixedScene || (!pending && fixedScene !== 'classic'))) enterStage(tab.dataset.mode);
  };
  $('#sceneMenu').onclick = () => {
    if (pending) { cancelPending(); refresh(); }
    scenePanel();
  };
  $('#openNow').onclick = () => openGift(true);
  $('#theme').onclick = () => {
    settings.light = !settings.light;
    save();
    refresh(false);
  };
  window.addEventListener('pagehide', () => { cancelPending(); refresh(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sound.stop(); });
  $('#panel').addEventListener('close', () => { if (sound.audition) sound.stop(); });
  $('#classMenu').onclick = showClasses;
  $('#settings').onclick = () => { sound.stop(); showSettings(); };
  $('#manage').onclick = manage;
  $('#dismiss').onclick = closePanel;
  $('#panel').onclick = event => {
    if (event.target === $('#panel')) closePanel();
  };
  $('#sound').onclick = () => {
    settings.sound = !settings.sound;
    save();
    refresh(false);
  };
  $('#full').onclick = fullscreen;
  document.addEventListener('fullscreenchange', () => {
    const full = document.fullscreenElement;
    $('#full').innerHTML = icon(full ? 'shrink' : 'expand');
    $('#full').title = full ? '退出全屏' : '全屏 (F11)';
  });
  $('#draw').onclick = () => beginDraw();
  $('#autoFlip').onclick = autoFlipCards;
  $('#mode').onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.id === 'customCount') return editClassicCount();
    const next = Number(button.dataset.count);
    if (fixedScene === 'classic') return setClassicCount(next);
    if (next === mode) return;
    if (pending) {
      const pool = available();
      if (next > pool.length) return notify('只剩一位可抽，请使用单人点名');
      if (pending.result.scene === 'gift') {
        // 第一次敲击前允许增减搭档，保留已锁定的第一位。
        const ids = pending.result.ids;
        if (next === 2) {
          pending.partner ??= choose(pool.filter(s => s.id !== ids[0]),1)[0];
          ids.push(pending.partner);
        } else {
          pending.partner = ids.pop();
        }
      } else if (pending.cards && pending.phase === 'choose') {
        $('#pickPrompt').textContent = next === 1 ? '请选择一张牌' : '请依次选择两张牌';
      }
    }
    mode = next;
    updateControls();
  };
  $('#progress').onclick = historyPanel;
  $('#undo').onclick = undo;
  $('#reset').onclick = resetRound;
  document.addEventListener('keydown', event => {
    if ($('#panel').open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (pending?.result.scene === 'cards' && /^[123]$/.test(event.key)) {
      if (!event.repeat) selectCard(Number(event.key) - 1);
      return;
    }
    if (![' ', 'Escape','F11'].includes(event.key)) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.key === 'F11') return fullscreen();
    if (event.key === 'Escape') return enterStage('classic');
    beginDraw();
  });
  refresh();
}

loadClassroom().then(setup);
