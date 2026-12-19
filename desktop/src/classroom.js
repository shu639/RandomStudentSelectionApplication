'use strict';

const storageKey = 'english-theatre.v2';
const $ = selector => document.querySelector(selector);
const randomItem = list => list[Math.floor(Math.random() * list.length)];
const escapeText = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const uniqueId = () => crypto.randomUUID();
let library, room, settings;
let storageAvailable = true;

// 双击 HTML 和桌面应用各自保存进度。旧版的名单文件只在首次使用时读取。
async function loadClassroom() {
  let saved;
  try {
    saved = localStorage.getItem(storageKey);
    if (saved) library = JSON.parse(saved);
    else {
      const previous = JSON.parse(localStorage.getItem('picker_settings') || '{}');
      const students = window.electronAPI
        ? await window.electronAPI.loadStudents()
        : JSON.parse(localStorage.getItem('picker_students') || 'null') ?? previewStudents();
      const first = makeClass('我的班级');
      first.students = students.map(student => ({
        id: uniqueId(), name: student.name, group: student.group || '', weight: Number(student.weight) || 1
      }));
      first.groups = [...new Set(first.students.map(student => student.group).filter(Boolean))];
      library = {
        active: first.id, rooms: [first],
        settings: {
          sound: previous.soundEnabled ?? true, repeat: previous.allowRepeat ?? false,
          speed: 1, size: Math.min(125, Math.max(75, (previous.fontSize || 80) * 1.25)),
          lite: false
        }
      };
    }
    room = library.rooms.find(item => item.id === library.active) || library.rooms[0];
    settings = library.settings;
    settings.volume ??= 55;
    settings.music ??= 42;
    settings.light ??= false;
    save();
  } catch (error) {
    console.error(error);
    storageAvailable = false;
    showPanel('无法加载课堂数据', '<p>请检查本地存储权限和名单文件后重新打开软件。</p>');
    throw error;
  }
}

function save() {
  try {
    if (storageAvailable) localStorage.setItem(storageKey, JSON.stringify(library));
  } catch {
    notify('本次更改未保存，请检查本地存储空间');
  }
}

function makeClass(name) {
  return { id: uniqueId(), name, groups: [], students: [], absent: [], history: [] };
}

function studentById(id) {
  return room.students.find(student => student.id === id);
}

function taken() {
  return new Set(room.history.flatMap(entry => entry.ids));
}

function available() {
  const blocked = new Set(room.absent);
  if (!settings.repeat) for (const id of taken()) blocked.add(id);
  return room.students.filter(student => !blocked.has(student.id));
}

// 按权重逐个抽取，同一次点名始终不放回。
function choose(pool, count) {
  const result = [];
  const candidates = [...pool];
  while (result.length < count && candidates.length) {
    let ticket = Math.random() * candidates.reduce((sum, student) => sum + student.weight, 0);
    const index = candidates.findIndex(student => (ticket -= student.weight) < 0);
    result.push(candidates.splice(index, 1)[0].id);
  }
  return result;
}

function showPanel(title, body, wide = false) {
  const panel = $('#panel');
  $('#content').onclick = null;
  $('#content').oninput = null;
  panel.classList.toggle('wide', wide);
  $('#panel h2').textContent = title;
  $('#content').innerHTML = body;
  $('#content').scrollTop = 0;
  if (!panel.open) panel.showModal();
}

function closePanel() {
  $('#panel').close();
}

function confirmAction(title, message, action, cancel = closePanel) {
  showPanel(title, `<p>${escapeText(message)}</p><div class="row right gap">
    <button id="cancel">取消</button><button id="confirm" class="gold">确定</button></div>`);
  $('#cancel').onclick = cancel;
  $('#confirm').onclick = () => {
    closePanel();
    action();
  };
}

function editText(title, value, callback, cancel) {
  showPanel(title, `<form><input id="textValue" style="width:100%" value="${escapeText(value)}" maxlength="20" required>
    <div class="row right gap"><button type="button" id="cancel">取消</button>
    <button type="submit" class="gold">确定</button></div></form>`);
  $('#cancel').onclick = cancel;
  $('#textValue').select();
  $('#content form').onsubmit = event => {
    event.preventDefault();
    const value = $('#textValue').value.trim();
    if (value) callback(value);
  };
}

function showClasses() {
  showPanel('切换班级', roomList() + `<div class="row gap right"><button id="newClass" class="gold">＋ 新建班级</button></div>`);
  function roomList() {
    return library.rooms.map((item, index) => `<div class="listItem">
      <button class="stretch ${item === room ? 'selected' : ''}" data-room="${index}">${escapeText(item.name)} · ${item.students.length} 人</button>
      <button data-rename="${index}">改名</button>
      <button class="danger" data-remove="${index}" ${library.rooms.length === 1 ? 'disabled' : ''}>删除</button></div>`).join('');
  }
  function switchTo(item) {
    if (room !== item) classicCustom = 0;
    room = item;
    library.active = room.id;
    save();
    closePanel();
    refresh();
    if (!room.students.length) manage();
  }
  function nameRoom(item) {
    editText(item ? '修改班级名称' : '新建班级', item?.name || '', name => {
      if (library.rooms.some(other => item !== other && name === other.name)) return notify('已有同名班级');
      if (item) {
        item.name = name;
        save();
        refresh(false);
        showClasses();
      } else {
        const created = makeClass(name);
        library.rooms.push(created);
        switchTo(created);
      }
    }, showClasses);
  }
  $('#newClass').onclick = () => nameRoom();
  $('#content').onclick = event => {
    const data = event.target.dataset;
    if (data.room !== undefined) switchTo(library.rooms[data.room]);
    if (data.rename !== undefined) nameRoom(library.rooms[data.rename]);
    if (data.remove !== undefined) {
      const item = library.rooms[data.remove];
      confirmAction('删除班级', `删除「${item.name}」的名单和全部记录？`, () => {
        library.rooms.splice(library.rooms.indexOf(item), 1);
        switchTo(item === room ? library.rooms[0] : room);
      }, showClasses);
    }
  };
}

function manage() {
  showPanel('班级管理', `<div class="row between">
      <button id="otherClass">${escapeText(room.name)} · ${room.students.length} 人　⌄</button>
      <div class="row">
        <button id="groups">分组管理</button><button id="record">本轮记录</button><button id="finish">结束本节</button>
      </div></div>
    <form class="row gap" id="add">
      <input id="newName" class="stretch" placeholder="输入学生姓名" required maxlength="20">
      <button class="gold">添加</button><button type="button" id="import">批量导入</button>
      <button type="button" id="export">导出 TXT</button>
    </form>
    <p class="sub">权重越高，被选中的机会越大。标记缺席后，本节跳过该同学。</p>
    <div class="list gap" id="studentsList"></div>`, true);
  $('#otherClass').onclick = showClasses;
  $('#groups').onclick = groupPanel;
  $('#record').onclick = historyPanel;
  $('#finish').onclick = () => confirmAction('结束本节', '清空本班的点名记录和缺席标记，准备下一节课？', () => {
    room.absent = [];
    room.history = [];
    save();
    refresh();
    notify('已准备好下一节课');
  }, manage);
  $('#import').onclick = importPanel;
  $('#export').onclick = exportList;
  $('#add').onsubmit = event => {
    event.preventDefault();
    const name = $('#newName').value.trim();
    if (!name || room.students.some(student => student.name === name)) return notify('请填写姓名，重名时可添加学号');
    room.students.unshift({ name, id: uniqueId(), weight: 1, group: '' });
    save();
    refresh(false);
    manage();
    $('#newName').focus();
  };
  listStudents();
}

function listStudents() {
  const list = $('#studentsList');
  const weights = [.2, .5, .8, 1, 1.5, 2];
  list.innerHTML = room.students.map((student, i) => {
    const absent = room.absent.includes(student.id);
    const options = (items, current, suffix = '') => items.map(value =>
      `<option value="${escapeText(value)}" ${current === value ? 'selected' : ''}>${escapeText(value || '未分组')}${suffix}</option>`).join('');
    return `<div class="listItem" data-index="${i}">
      <strong class="stretch">${escapeText(student.name)}</strong>
      <select data-field="weight" aria-label="权重">${options([...new Set([...weights,student.weight])], student.weight, '×')}</select>
      <select style="max-width:22%" data-field="group" aria-label="分组">${options(['',...room.groups], student.group)}</select>
      <button data-do="absence" class="${absent ? 'selected' : ''}">${absent ? '恢复出席' : '标缺席'}</button>
      <button data-do="rename">改名</button><button data-do="delete" class="danger">删除</button>
    </div>`;
  }).join('') || '<p class="empty">名单为空，可以批量粘贴 Excel 的姓名列。</p>';
  list.onchange = event => {
    const input = event.target;
    const student = room.students[input.closest('.listItem').dataset.index];
    if (input.dataset.field === 'weight') student.weight = Number(input.value);
    else student.group = input.value;
    save();
  };
  list.onclick = event => {
    const action = event.target.dataset.do;
    if (!action) return;
    const { index } = event.target.closest('.listItem').dataset;
    const student = room.students[index];
    const id = student.id;
    if (action === 'absence') {
      if (room.absent.includes(id)) room.absent = room.absent.filter(value => value !== id);
      else room.absent.push(id);
      save();
      refresh();
      listStudents();
    } else if (action === 'rename') {
      editText('修改姓名', student.name, name => {
        if (room.students.some(other => other !== student && other.name === name)) return notify('已有同名学生');
        student.name = name;
        save();
        refresh();
        manage();
      }, manage);
    } else confirmAction('删除学生', `从本班名单和记录中移除「${student.name}」？`, () => {
      room.students.splice(index, 1);
      room.absent = room.absent.filter(value => value !== id);
      for (const entry of room.history) entry.ids = entry.ids.filter(value => value !== id);
      room.history = room.history.filter(entry => entry.ids.length);
      save();
      refresh();
      manage();
    }, manage);
  };
}

function groupPanel() {
  const groups = room.groups.map((group, i) => {
    const names = room.students.filter(student => student.group === group).map(student => student.name);
    return `<div class="listItem"><div class="stretch"><b>${escapeText(group)}</b>
      <div class="sub">${escapeText(names.join('、') || '暂无成员')}</div></div>
      <button data-edit="${i}">编辑成员</button><button class="danger" data-delete="${i}">解散</button></div>`;
  });
  showPanel('分组管理', `<div class="row"><button id="back">返回名单</button><button id="createGroup">新建分组</button>
    <button id="pickGroup" class="gold">随机抽一组</button></div>
    <div class="list gap">${groups.join('') || '<p class="empty">先创建一个分组，再选择成员。</p>'}</div>`);
  $('#back').onclick = manage;
  $('#createGroup').onclick = () => editText('创建分组', '', name => {
    if (room.groups.includes(name)) return notify('分组已存在');
    room.groups.push(name);
    save();
    editMembers(name);
  }, groupPanel);
  $('#content').onclick = event => {
    const data = event.target.dataset;
    if (data.edit !== undefined) editMembers(room.groups[data.edit]);
    if (data.delete !== undefined) {
      const group = room.groups[data.delete];
      confirmAction('解散分组', `解散「${group}」并将成员移回未分组？`, () => {
        room.groups.splice(room.groups.indexOf(group), 1);
        for (const student of room.students) if (student.group === group) student.group = '';
        save();
        groupPanel();
      }, groupPanel);
    }
  };
  $('#pickGroup').onclick = () => {
    const pool = available();
    const choices = room.groups.filter(group => pool.some(student => student.group === group));
    if (!choices.length) return notify('没有可抽取的分组成员');
    const group = randomItem(choices);
    const ids = pool.filter(student => student.group === group).map(student => student.id);
    closePanel();

    beginDraw({ ids, group });
  };
}

function editMembers(group) {
  const checks = room.students.map((student, index) => `<label class="row">
    <input type="checkbox" value="${index}" ${student.group === group ? 'checked' : ''}>${escapeText(student.name)}</label>`);
  showPanel(group, `<p class="sub">勾选的同学将移入本组。</p><div class="list tags gap">${checks.join('')}</div>
    <div class="row gap right"><button id="back">取消</button><button id="apply" class="gold">保存成员</button></div>`);
  $('#back').onclick = groupPanel;
  $('#apply').onclick = () => {
    for (const checkbox of document.querySelectorAll('#content input')) {
      const student = room.students[checkbox.value];
      if (checkbox.checked) student.group = group;
      else if (student.group === group) student.group = '';
    }
    save();
    groupPanel();
  };
}

function importPanel() {
  showPanel('批量导入', `<p>粘贴 Excel 姓名列或导入 TXT，每行一人。</p>
    <textarea class="gap" placeholder="姓名" aria-label="待导入名单"></textarea>
    <p class="sub">追加到当前班级。多列内容取第一列，重名请添加学号区分。</p>
    <input type="file" accept=".txt,text/plain" hidden>
    <div class="row gap"><button id="txt">读取 TXT</button><div class="stretch"></div>
      <button id="back">取消</button><button class="gold" id="apply">导入名单</button></div>`);
  const input = $('#content input');
  const area = $('#content textarea');
  $('#back').onclick = manage;
  $('#txt').onclick = () => input.click();
  input.onchange = async () => {
    try {
      if (input.files[0]) area.value = await input.files[0].text();
    } catch { notify('无法读取文件'); }
  };
  $('#apply').onclick = () => {
    const names = new Set(room.students.map(student => student.name));
    const lines = area.value.split(/[\r\n]+/).map(line => line.split('\t')[0].trim()).filter(Boolean);
    if (!lines.length) return notify('请先添加姓名');
    let count = 0;
    for (const name of lines) {
      if (names.has(name) || name.length > 20 || ['姓名', '学生姓名'].includes(name)) continue;
      room.students.push({ id: uniqueId(), name, weight: 1, group: '' });
      names.add(name);
      count++;
    }
    save();
    refresh(false);
    manage();
    notify(`已导入 ${count} 人，跳过 ${lines.length - count} 行`);
  };
}

async function exportList() {
  if (!room.students.length) return notify('名单为空');
  if (window.electronAPI) {
    const result = await window.electronAPI.exportTxt(room.students);
    if (result.error) notify('导出失败，请检查文件权限');
    return;
  }
  const content = room.students.map(student => student.name).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob(['\ufeff', content], { type: 'text/plain' }));
  link.download = room.name + '.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function historyPanel() {
  const called = taken();
  const tags = ids => ids.map(id => `<span>${escapeText(studentById(id).name)}</span>`).join('') || '暂无';
  const unpicked = room.students.filter(student => !called.has(student.id) && !room.absent.includes(student.id));
  const lines = [...room.history].reverse().map(entry => `<div class="listItem">
    <small class="sub">${escapeText(historyTitle(entry))}</small>
    <div class="tags">${tags(entry.ids)}</div></div>`);
  showPanel('本轮记录', `<p>未点 · ${unpicked.length}</p><div class="tags gap">${tags(unpicked.map(student => student.id))}</div>
    <p class="gap">本节缺席 · ${room.absent.length}</p><div class="tags gap">${tags(room.absent)}</div>
    <p class="gap">已点 · ${called.size} 人</p><div class="list gap">${lines.join('') || '暂无记录'}</div>
    <div class="row right gap"><button id="clearRound">重置本轮</button><button id="list">管理名单</button></div>`);
  $('#clearRound').onclick = resetRound;
  $('#list').onclick = manage;
}

function showSettings() {
  function toggle(key, text, note) {
    return `<label class="setting"><span>${text}<small>${note}</small></span>
      <input type="checkbox" name="${key}" ${settings[key] ? 'checked' : ''}></label>`;
  }
  const slider = (key,label) => `<label class="setting">${label}<input type="range" name="${key}" min="0" max="100" value="${settings[key]}">
      <output id="${key}Value">${settings[key]}%</output></label>`;
  showPanel('课堂设置', `${toggle('sound','开启声音','关闭后，所有玩法和试听都将静音')}
    ${slider('volume','音效音量')}
    ${slider('music','音乐音量')}
    <div class="row" id="listen">
      ${Object.entries({classic:'经典',cards:'抽卡',wheel:'转盘',gift:'礼包'}).map(([key,title]) =>
        `<button data-play="${key}">${icon('play')}试听${title}</button>`).join('')}
      <button id="stopListen">停止</button>
    </div>
    <div class="row" id="giftListen">
      <span>礼包分级试听</span>
      ${grades.map((grade,i) => `<button data-tier="${i}">${grade.label}</button>`).join('')}
    </div>
    ${toggle('repeat','允许重复点名','同一次点名中，每位同学最多出现一次')}
    ${toggle('lite','简化动效','缩短转场和转盘动画，保留选牌和敲礼包')}
    <label class="setting">揭晓速度<select name="speed">
      <option value="0.55">快速</option><option value="1">标准</option><option value="1.4">慢速</option></select></label>
    <label class="setting">姓名大小<input type="range" name="size" min="75" max="125" step="5" value="${settings.size}">
      <output id="sizeValue">${settings.size}%</output></label>`);
  $('#giftListen').onclick = $('#listen').onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.id === 'stopListen') return sound.stop();
    if (!settings.sound || (!settings.volume && (!settings.music || button.dataset.play === 'classic'))) {
      return notify('请先开启声音并调高音量');
    }
    if (button.dataset.tier !== undefined) sound.previewGrade(Number(button.dataset.tier));
    else sound.preview(button.dataset.play);
  };
  $('#content select').value = settings.speed;
  $('#content').oninput = event => {
    const field = event.target;
    settings[field.name] = field.type === 'checkbox' ? field.checked : Number(field.value);
    $('#sizeValue').value = settings.size + '%';
    $('#musicValue').value = settings.music + '%';
    $('#volumeValue').value = settings.volume + '%';
    save();
    refresh(false);
  };
}

function previewStudents() {
  return '林星野 乔木 夏一川 顾小满 沈见山 苏米 周子墨 叶可心 秦沐晨 许春山 陆南星 江月 林千帆 余知秋 王小云 方语晴 沈晓晴 程雨然 蓝小溪 安小夏 柳一鸣 孙可欣 李子轩 叶明远'.split(' ').map(name => ({name}));
}
