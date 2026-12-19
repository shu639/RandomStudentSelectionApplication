'use strict';

const scenes = {
  cards: { title: '幸运抽卡', english: 'Pick a Card' },
  wheel: { title: '神秘大转盘', english: 'Lucky Wheel' },
  gift: { title: '惊喜礼包', english: 'Surprise Box' }
};
const grades = [
  { label: '普通', english: 'Common', chance: .60 },
  { label: '稀有', english: 'Rare', chance: .45 },
  { label: '史诗', english: 'Epic', chance: .25 },
  { label: '传说', english: 'Legendary', chance: 0 }
];

// 旧记录的 scene 是原先海报的下标，只在查看历史和撤销时使用。
const previousTitles = ['宇宙搜寻','命运抽卡','英语广播站','悬疑调查局','幸运大转盘','电影首映','神秘快递','极简聚光灯'];
function historyTitle(entry) {
  if (entry.scene === 'classic') return '经典点名';
  return entry.group || scenes[entry.scene]?.title || previousTitles[entry.scene] || '课堂点名';
}

function resultTitle(entry) {
  if (entry.group) return entry.group;
  if (entry.scene === 'gift') return grades[entry.level].english + ' · ' + grades[entry.level].label;
  if (entry.solo) return '命中率 100%';
  return entry.scene === 'wheel' ? 'Lucky spin' : historyTitle(entry);
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

let rotation = [];
let lastScene;
// 进入随机模式时只看下一幕，点名开始后才消耗这次轮换。
function peekRotation() {
  if (!rotation.length) {
    rotation = shuffle(Object.keys(scenes));
    if (rotation.at(-1) === lastScene) rotation.unshift(rotation.pop());
  }
  return rotation.at(-1);
}

function nextScene(fixed) {
  if (fixed) return fixed;
  lastScene = peekRotation();
  rotation.pop();
  return lastScene;
}

function fillBackdrop(key, level = 0) {
  const stage = $('#stage');
  stage.dataset.scene = scenes[key] || key === 'classic' ? key : 'random';
  stage.dataset.level = level;
  stage.style.setProperty('--speed', settings.speed);
}

function parcel() {
  return '<span class="parcel"><span class="eyes"><i></i><i></i></span></span>';
}

function coverArt(key) {
  if (key === 'cards') return '<span class="fan"><i></i><i></i><i></i></span>';
  if (key === 'wheel') return '<span class="wheel-cover"><i></i></span>';
  return parcel();
}

// 手动与自动共用同一手牌，按翻开的顺序记录 A、B。
function dealCards(pool) {
  const hand = shuffle(choose(pool, 3));
  pending.cards = hand;
  pending.phase = 'deal';
  $('#performance').innerHTML = `<p id="pickPrompt" class="prompt">正在洗牌…</p>
    <div class="deck dealing">${hand.map((id, i) => `
      <button class="card" disabled data-slot="${i}" aria-label="选择第 ${i+1} 张"
        style="--pos:${i - (hand.length-1)/2}">
        <span class="card-body"><span class="back"></span><span class="face"></span></span>
        <span class="key">${i+1}</span>
      </button>`).join('')}</div>`;
  const deck = $('.deck');
  deck.onclick = event => {
    const card = event.target.closest('button');
    if (card) selectCard(Number(card.dataset.slot));
  };
  if (settings.lite) return enableCards();
  const delay = 890 * settings.speed;
  sound.shuffle(hand.length, delay / 1000);
  afterStep(delay, enableCards);
}

function enableCards() {
  clearTimeout(pending.timer);
  sound.stop();
  $('.deck').classList.remove('dealing');
  if (pending.autoIds) return startAutoFlip();
  pending.phase = 'choose';
  for (const card of document.querySelectorAll('.deck button')) card.disabled = false;
  $('#pickPrompt').textContent = mode === 1 ? '请选择一张牌' : '请依次选择两张牌';
  updateControls();
}

function autoFlipCards() {
  if (!pending?.cards || pending.autoIds || !['deal','choose'].includes(pending.phase)) return;
  const picked = pending.result.ids;
  // 只随机排列尚未选过的牌，提前锁定后续顺序。跳过动画也沿用这个结果。
  const rest = shuffle(pending.cards.filter(id => !picked.includes(id)));
  pending.autoIds = picked.concat(rest.slice(0, mode - picked.length));
  if (pending.phase === 'deal') {
    $('#pickPrompt').textContent = '洗牌后自动翻牌';
    updateControls();
    return;
  }
  startAutoFlip();
}

function startAutoFlip() {
  pending.phase = 'auto';
  for (const card of document.querySelectorAll('.deck button')) card.disabled = true;
  $('#pickPrompt').textContent = '正在自动翻牌…';
  updateControls();
  const lead = pending.result.ids.length ? Math.max(0, pending.nextFlipAt - performance.now()) : 100 * settings.speed;
  afterStep(settings.lite ? 0 : lead, flipNextCard);
}

function flipNextCard() {
  const id = pending.autoIds[pending.result.ids.length];
  flipCard(pending.cards.indexOf(id));
}

function faceOf(id, role) {
  const name = studentById(id).name;
  const units = Math.max(3, Math.ceil(name.length / 2));
  return `${role ? `<small>${role}</small>` : ''}<strong style="--chars:${units}">${escapeText(name)}</strong>`;
}

function selectCard(i) {
  if (!pending?.cards || pending.phase !== 'choose' || !pending.cards[i]) return;
  flipCard(i);
}

function flipCard(i) {
  const hand = pending.cards;
  const ids = pending.result.ids;
  const id = hand[i];
  if (ids.includes(id)) return;
  ids.push(id);
  const card = $('#performance [data-slot="' + i + '"]');
  card.disabled = true;
  card.querySelector('.face').innerHTML = faceOf(id,roleLabel(ids.length-1,mode));
  card.classList.add('chosen','flipped');
  card.setAttribute('aria-label', roleLabel(ids.length-1,mode) + ' ' + studentById(id).name);
  sound.pick();
  sound.flip(.12 * settings.speed, ids.length === mode);
  if (ids.length < mode) {
    const interval = settings.lite ? 180 : 700 * settings.speed;
    pending.nextFlipAt = performance.now() + interval;
    if (pending.autoIds) return afterStep(interval, flipNextCard);
    $('#pickPrompt').textContent = '请再选一张牌';
    updateControls();
    return;
  }
  pending.phase = 'flip';
  updateControls();
  $('#pickPrompt').style.visibility = 'hidden';
  for (const button of document.querySelectorAll('.deck button')) {
    button.disabled = true;
  }
  if (settings.lite) return finishCards();
  afterStep(820 * settings.speed, () => {
    const rest = document.querySelectorAll('.deck button:not(.chosen)');
    rest.forEach((button, index) => {
      button.querySelector('.face').innerHTML = faceOf(hand[Number(button.dataset.slot)]);
      button.style.setProperty('--delay', index * 145 * settings.speed + 'ms');
      button.classList.add('flipped');
      sound.drop((.26 + index * .145) * settings.speed);
    });
    afterStep((rest.length ? 735 : 0) * settings.speed, finishCards);
  });
}

function roleLabel(order, count) {
  if (count === 1) return '请回答';
  return order === 0 ? 'A' : 'B';
}

function finishCards(skipped = false) {
  if (pending.autoIds) pending.result.ids = pending.autoIds;
  pending.result.hand = pending.cards;
  reveal(skipped);
}

function cardResults(entry) {
  const hand = entry.hand.filter(id => studentById(id));
  return `<div class="deck settled">${hand.map(id => {
    const index = entry.ids.indexOf(id);
    const label = index < 0 ? '' : roleLabel(index,entry.ids.length);
    return `<div class="card ${index >= 0 ? 'chosen' : ''}"><span class="face">${faceOf(id,label)}</span></div>`;
  }).join('')}</div>`;
}

// 神秘大转盘。先抽六人以内的等概率候选名单，再按权重选出本次最终名单。
function runWheel(pool) {
  const candidates = shuffle(pool).slice(0,6);
  pending.result.ids = choose(candidates, mode);
  if (candidates.length === 1) {
    pending.result.solo = true;
    $('#performance').innerHTML = '<div class="last-one"><p>经过严谨的计算，这位同学的命中率是…</p><strong>100%</strong></div>';
    sound.tick();
    return afterStep(settings.lite ? 150 : 1900 * settings.speed, reveal);
  }
  if (settings.lite) return reveal();
  showWheel(candidates, 0, pool);
}

function showWheel(candidates, roundIndex, pool) {
  const pair = pending.result.ids.length === 2;
  const target = candidates.findIndex(student => student.id === pending.result.ids[roundIndex]);
  const count = candidates.length;
  const caption = count === 2 ? '终极对决' : '入围名单';
  const heading = roundIndex ? `A · ${studentById(pending.result.ids[0]).name}` : caption;
  const length = Math.max(6, heading.length, ...(pool || candidates).map(student => student.name.length));
  const colors = count === 2 ? ['#bd354d','#285abc'] : ['#bc3949','#147f84','#c77215','#4656b5','#a43e73','#18805b'];
  $('#performance').innerHTML = `<div class="spin-table">
    <div class="rim"><div class="dial"></div><b class="hub">${count === 2 ? 'VS' : '★'}</b><i></i></div>
    <div class="candidates" style="--length:${length}"><h3>${escapeText(heading)}</h3>
      ${candidates.map((student,i) => `<div style="--color:${colors[i]}"><i>${i+1}</i><span></span></div>`).join('')}
      <p>${pair ? (roundIndex ? '正在抽取搭档 B' : '正在抽取搭档 A') : '谁会被选中？'}</p>
    </div></div>`;
  const step = 360 / count;
  const dial = $('.dial');
  const rows = [...document.querySelectorAll('.candidates div')];
  const labels = [];
  dial.style.background = 'conic-gradient(from ' + (-step / 2) + 'deg,' + candidates.map((student,i) =>
    `${colors[i]} ${step*i}deg ${step*(i+1)-.65}deg, #ffdd92 ${step*(i+1)-.65}deg ${step*(i+1)}deg`).join(',') + ')';
  for (let i = 0; i < count; i++) {
    const label = document.createElement('span');
    label.style.setProperty('--theta', step*i + 'deg');
    label.style.setProperty('--length', Math.max(3, candidates[i].name.length));
    dial.append(label);
    labels.push(label);
    if (roundIndex) rows[i].lastChild.textContent = label.textContent = candidates[i].name;
  }

  const pointer = $('.rim > i');
  const motion = wheelMotion(count, target);
  let active = -1;
  function position(angle, stage) {
    dial.style.setProperty('--turn', angle + 'deg');
    const index = motion.indexAt(angle);
    if (active === index) return;
    if (active >= 0) {
      const last = stage === 'slide' || stage === 'settle';
      sound.tick(0, last);
      pointer.getAnimations().forEach(animation => animation.cancel());
      pointer.animate([
        { transform:'rotate(0deg)' },
        { transform:last ? 'rotate(-18deg)' : 'rotate(-10deg)', offset:.22 },
        { transform:'rotate(3deg)', offset:.7 },
        { transform:'rotate(0deg)' }
      ], {duration:(last ? 180 : 95)*settings.speed, easing:'ease-out'});
    }
    rows[active]?.classList.remove('current');
    active = index;
    rows[index].classList.add('current');
  }

  function startSpin() {
    pending.phase = 'spin';
    pending.spinStage = 'start';
    position(0,'start');
    sound.spin(0, settings.speed);
    const start = performance.now();
    function spin(now) {
      const ms = Math.max(0, (now - start) / settings.speed);
      const {angle,stage} = motion.at(ms);
      pending.spinStage = stage;
      position(angle,stage);
      if (stage === 'settle') labels[target].classList.add('winner');
      if (ms < motion.duration) {
        pending.frame = requestAnimationFrame(spin);
        return;
      }
      if (!pair || roundIndex) return reveal();
      afterStep(280 * settings.speed, () => {
        const rest = candidates.filter((_,i) => i !== target);
        if (rest.length > 1) return showWheel(rest,1);
        // 两人同抽，A 落定后仅余一人。顺势转半圈展示 B，无需重抽。
        $('.candidates h3').textContent = '搭档 B · 100% 命中';
        $('.candidates p').textContent = '最后一位搭档';
        pending.spinStage = 'partner';
        const from = performance.now();
        function partner(time) {
          const u = Math.min(1, Math.max(0,(time-from)/(550*settings.speed)));
          position(motion.finish + step*u*u*(3-2*u), 'partner');
          if (u < 1) pending.frame = requestAnimationFrame(partner);
          else {
            labels[1-target].classList.add('winner');
            afterStep(330 * settings.speed, reveal);
          }
        }
        pending.frame = requestAnimationFrame(partner);
      });
    }
    pending.frame = requestAnimationFrame(spin);
  }
  if (roundIndex) {
    pending.spinStage = 'wait';
    return afterStep(500 * settings.speed,startSpin);
  }

  // 行号与扇区一一对应。飞入的只是文字副本，跳过后不会再触发回调或写入记录。
  pending.phase = 'qualify';
  const title = $('.candidates h3');
  const note = $('.candidates p');
  const nextCaption = note.textContent;
  title.textContent = '正在抽取幸运选手';
  const slots = rows.map((row,i) => ({
    row, name:row.lastChild, label:labels[i], next:0,
    stop: 605 + i * 352 + (i === count-1 ? 230 : 0)
  }));
  let locked = 0;
  const remaining = new Set(pool);
  const speed = settings.speed;
  const started = performance.now();
  sound.roller(slots.at(-1).stop * speed / 1000);
  function roll(now) {
    const ms = (now - started) / speed;
    while (locked < count && ms >= slots[locked].stop) {
      const {row, name, label} = slots[locked];
      const student = candidates[locked];
      remaining.delete(student);
      name.getAnimations().forEach(a => a.cancel());
      name.textContent = label.textContent = student.name;
      row.classList.add('locked');
      sound.land();
      const a = name.getBoundingClientRect(), b = label.getBoundingClientRect();
      const x = (a.left+a.right-b.left-b.right)/2;
      const y = (a.top+a.bottom-b.top-b.bottom)/2;
      label.animate([
        {translate:`${x}px ${y}px`,opacity:.2,scale:'.85'},
        {translate:`${x*.55}px ${y*.55-42}px`,opacity:1,scale:'1.24',color:'#ffdb8b'},
        {translate:'0px 0px',opacity:1,scale:'1'}
      ], {duration: 280*speed,easing:'ease-out'});
      locked++;
      for (let i=locked; i<count; i++) slots[i].next=0;
    }
    if (note.dataset.count !== String(locked)) {
      note.dataset.count = locked;
      note.textContent = `已入围　${locked} / ${count}`;
    }
    const choices = [...remaining];
    for (let i=locked; i<count; i++) {
      const slot=slots[i];
      if (ms < slot.next && choices.includes(slot.current)) {
        choices.splice(choices.indexOf(slot.current),1);
        continue;
      }
      slot.current = choices.splice(Math.floor(Math.random()*choices.length),1)[0];
      slot.name.textContent=slot.current.name;
      const pace = 74 + 126 * Math.max(0, 1-(slot.stop-ms)/480);
      slot.next=ms+pace;
      slot.name.animate([{translate:'0 -.68em',opacity:.54},{translate:'0 0',opacity:1}],{duration:pace*speed*.66});
    }
    if (locked < count) pending.frame = requestAnimationFrame(roll);
    else {
      title.textContent = heading;
      note.textContent = nextCaption;
      sound.suspense();
      afterStep(450*speed,startSpin);
    }
  }
  pending.frame = requestAnimationFrame(roll);
}

// 惊喜礼包的抽取结果在出现时锁定。三个独立的升级判定只改变演出等级。
function prepareGift(pool) {
  pending.result.ids = choose(pool, mode);
  pending.result.level = 0;
  pending.turns = 3;
  pending.busy = false;
  $('#performance').innerHTML = `<div class="unbox">
    <div class="grade"></div>
    <button id="box" aria-label="敲一下礼包"><span class="float">${parcel()}</span></button>
    <div class="gems" aria-label="剩余升级机会"><i></i><i></i><i></i></div>
    <p class="prompt">点击礼包，试试手气</p></div>`;
  $('#box').onclick = tapGift;
  updateGift();
  particles($('#box'), 16, 'drift');
}

function updateGift() {
  const level = pending.result.level;
  const grade = grades[level];
  $('#stage').dataset.level = level;
  $('.grade').innerHTML = `${grade.label}<small>${grade.english}</small>`;
  document.querySelectorAll('.gems i').forEach((gem,i) => gem.classList.toggle('left',i < pending.turns));
  $('.gems').setAttribute('aria-label', `还剩 ${pending.turns} 次升级机会`);
  $('#box').disabled = pending.busy;
  $('#box').setAttribute('aria-label', pending.turns ? '敲一下礼包' : '开启礼包');
  updateControls();
}

function upgradedLevel(level, roll) {
  return roll < grades[level].chance ? level + 1 : level;
}

function tapGift() {
  if (!pending || pending.busy || pending.result.scene !== 'gift') return;
  if (!pending.turns) return openGift(false);
  pending.busy = true;
  pending.turns--;
  const level = pending.result.level;
  const next = upgradedLevel(level, Math.random());
  const upgraded = next > level;
  const box = $('#box');
  const misses = [
    ['squash','力度不错，运气一般。'], ['turn','它好像在装睡。'],
    ['hold','再相信一次科学。'], ['sneeze','阿嚏！星星掉出来了。'], ['feint','Almost there!']
  ];
  const [action, joke] = upgraded ? ['upgrade','升级！'] : randomItem(misses);
  const delay = settings.lite ? 260 : (upgraded ? 840 : 700);
  box.dataset.action = action;
  $('.unbox .prompt').textContent = '…';
  sound.tap(next,upgraded,action,delay/1000);
  updateGift();
  afterStep(delay * .32, () => {
    pending.result.level = next;
    updateGift();
    $('.unbox .prompt').textContent = joke;
    if (upgraded) particles(box, 16 + next * 9, 'spray');
    if (action === 'sneeze') particles(box, 9, 'spray');
    afterStep(delay * .68, () => {
      pending.busy = false;
      delete box.dataset.action;
      if (!pending.turns) {
        $('.unbox .prompt').textContent = 'OPEN IT!';
        box.classList.add('charged');
      }
      updateGift();
    });
  });
}

function openGift(direct) {
  if (!pending || pending.result.scene !== 'gift' || pending.busy) return;
  pending.busy = true;
  updateGift();
  if (direct || settings.lite) return reveal();
  const level = pending.result.level;
  sound.stop();
  sound.open(level);
  $('#box').dataset.action = 'opening';
  $('.unbox .prompt').textContent = '';
  afterStep(level === 3 ? 850 : 590, reveal);
}

function particles(parent, count, kind) {
  if (settings.lite) return;
  const layer = document.createElement('span');
  layer.className = 'particles ' + kind;
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const spark = document.createElement('i');
    const angle = i * Math.PI * 2 / count;
    const r = (kind === 'salute' ? 31 : 13) + Math.random() * 18;
    spark.style.setProperty('--x', Math.cos(angle) * r + 'vmin');
    spark.style.setProperty('--y', Math.sin(angle) * r + 'vmin');
    spark.style.setProperty('--delay', (kind === 'drift' ? -Math.random() * 4 : Math.random() * .15) + 's');
    layer.append(spark);
  }
  parent.append(layer);
  if (kind !== 'drift') layer.addEventListener('animationend', event => {
    if (event.target === layer) layer.remove();
  });
}

function giftFinale(level) {
  if (level >= 1) particles($('#outcome'), [0,18,38,68][level], 'salute');
}
