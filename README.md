<h1 align="center">
  <img src="desktop/docs/images/cover.jpg" width="100%" alt="靳老师专属 · 为教室大屏设计的 Windows 离线点名工具">
</h1>

<p align="center">
  <strong><a href="https://github.com/shu639/RandomStudentSelectionApplication/releases/latest/download/JinClassroom.exe">下载 Windows 版 EXE</a></strong>
  · <a href="https://github.com/shu639/RandomStudentSelectionApplication/releases/latest">发布说明与压缩包</a>
  · <a href="https://github.com/shu639/RandomStudentSelectionApplication/raw/refs/heads/desktop-preview/desktop/%E9%A2%84%E8%A7%88%E5%8C%85/%E9%9D%B3%E8%80%81%E5%B8%88%E4%B8%93%E5%B1%9E.zip">网页预览 ZIP</a>
  · <a href="#一节课的四次点名">看四种玩法</a>
  · <a href="desktop/试听/">试听音效</a>
  · <a href="#转盘如何选人">看抽取原理</a>
  · <a href="#开发与测试">开发与测试</a>
</p>

英语课上，先请四位同学分段朗读，再抽两位搭档练对话。**靳老师专属**会记住这个班里谁已经回答过。默认一轮内不重复，换玩法也能接着点。

## 先用体验班试一次

1. **选一种方式打开**。Windows x64 电脑可直接运行 `JinClassroom.exe`。也可以解压网页预览 ZIP，用 Edge 或 Chrome 打开 `src/index.html`。两种方式均可离线运行，首次在新环境使用时都有 24 个虚构姓名。
2. **按两次 <kbd>空格</kbd>**，第一次开始滚动，第二次减速停下。按 <kbd>F11</kbd> 全屏，点「撤销」可撤回刚才整次点名。
3. **换成自己的班级**。点左上角班名 →「新建班级」，再到「班级管理」→「批量导入」，粘贴 Excel 姓名列或读取 TXT。每行一人，遇到重名可加学号区分。

> 桌面版和网页预览分别在本机保存名单和进度。换电脑、移动文件夹或清理浏览器数据前，请先导出 TXT。**TXT 只含姓名**，分组、权重和点名记录不会随文件迁移。

## 一节课的四次点名

下面四张图来自同一个体验班。留意右下角的「本轮已点」，新的一组同学揭晓后，数字才会变化。

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="desktop/docs/images/classic.jpg" alt="经典点名的四人结果分两行展示，本轮已点 4 人">
      <p><strong>01　经典点名 · 分段朗读</strong></p>
      选「自定义人数」填 4，四个名字同屏显示。轮末只剩 3 人时，会直接抽出这 3 人。
    </td>
    <td width="50%" valign="top">
      <img src="desktop/docs/images/cards.jpg" alt="幸运抽卡双人模式中，第一张牌已显示搭档 A，另外两张尚未翻开">
      <p><strong>02　幸运抽卡 · 两人对话</strong></p>
      请一位同学翻出搭档 A，再点「自动翻牌」抽出 B。第三张牌也会翻开，只有 A 和 B 计入记录。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="desktop/docs/images/wheel.jpg" alt="六名同学进入神秘大转盘，指针和右侧名单同步高亮">
      <p><strong>03　神秘大转盘 · 即兴问答</strong></p>
      进入后先选人数，点「开始点名」才抽取最多 6 人入围。双人模式依次选出两人，赶时间可按空格直接揭晓。
    </td>
    <td width="50%" valign="top">
      <img src="desktop/docs/images/gift.jpg" alt="惊喜礼包经过三次升级，金色传说宝箱正在等待开启">
      <p><strong>04　惊喜礼包 · 课末彩蛋</strong></p>
      请学生敲三次礼包，再一起开箱。普通、稀有、史诗、传说四档各有音效和动画，升级不会改变抽中的人。
    </td>
  </tr>
</table>

<details>
<summary><strong>4 + 2 + 2 + 2，最后的记录是什么样？</strong></summary>

点右下角「本轮已点」就能看到 10 位回答者，另外 14 人仍可抽取。转盘上仅入围的同学也在「未点」里。老师可在「班级管理」中标记缺席、调整权重和分组。

![本轮记录按玩法列出四次点名，已点 10 人、未点 14 人、缺席 0 人](desktop/docs/images/history.jpg)

</details>

## 转盘如何选人

**指针明明快停了，又往前走了一格。按空格跳过这段动画，会换人吗？** 不会。按下「开始点名」时，程序就已经选好了回答者。

![从 18 人中等概率选 6 人入围，再按权重选出 2 人。示例轨迹在第 6 格短暂停留，跨过分界线后落在第 5 格。](desktop/docs/images/wheel-trace.svg)

1. **筛选与入围**　[`available()`](desktop/src/classroom.js) 排除缺席者，默认也排除本轮已点者。[`runWheel()`](desktop/src/scenes.js) 用 Fisher–Yates 洗牌，取前 6 人。人数不足时全部入围，权重只在决胜时生效。
2. **抽取与演出**　[`choose()`](desktop/src/classroom.js) 每次按剩余权重抽一人，随即从候选名单移除。[`wheelMotion()`](desktop/src/timing.js) 根据目标扇区计算每一帧的角度。上图取固定随机值 `0.5`，展示一次从第 6 格滑到第 5 格的过程。
3. **揭晓与保存**　[`reveal()`](desktop/src/renderer.js) 把本次结果写入班级记录。跳过动画沿用已选名单，揭晓前按 <kbd>Esc</kbd> 取消则不记入本轮。撤销时，双人结果一起撤回。

## 开发与测试

[电脑版](desktop/) 的浏览器预览和 Electron 应用共用 [同一套界面](desktop/src/index.html)。浏览器可直接打开 `desktop/src/index.html`。Windows 便携版和网页预览包可在页首分别下载。

| 想了解什么 | 可以从这里读起 |
| --- | --- |
| 离线数据如何保存 | [classroom.js](desktop/src/classroom.js) 按班级管理名单、缺席和记录，通过 `localStorage` 保存。页面的内容安全策略设置了 `connect-src 'none'`。 |
| 音效怎样配合动作 | [sound.js](desktop/src/sound.js) 用 Web Audio 播放本地 PCM 录音，经典滴答、互动音效和音乐分通道处理。另附[音频来源](desktop/src/assets/AUDIO-CREDITS.txt)。 |
| 网页怎样接入桌面 | [main.js](desktop/main.js) 启用上下文隔离并关闭渲染进程的 Node.js 集成。[preload.js](desktop/preload.js) 通过 `contextBridge` 暴露名单读写和 TXT 导入导出接口。 |

在 Windows 上克隆仓库后，进入 `desktop` 目录。运行时序测试只需 Node.js，运行离线交互测试还需 Python、Playwright 和 Chrome。

```powershell
cd desktop
node --test tests/timing.test.js
python tests/preview.py
```

- [时序测试](desktop/tests/timing.test.js) 覆盖 2～6 个扇区的所有落点。每个目标取 5 组参数，共 100 条轨迹，逐条检查假停位置、跨格次数和最终落点。
- [离线交互测试](desktop/tests/preview.py) 用虚构名单在断网的浏览器里操作，检查多人点名、撤销、手动接自动翻牌和礼包开箱等流程。

<details>
<summary><strong>从源码运行或构建 Windows x64 便携版</strong></summary>

在上面的 `desktop` 目录中运行以下命令。首次安装依赖和下载构建工具需要联网。

```powershell
npm ci
npm start
# 关闭应用后，按需生成单文件便携版
npm run build
```

需要带到教室的是 `dist/靳老师专属.exe`。请保留 `win-unpacked` 内部文件的完整性，其中的程序依赖同目录的 DLL。

</details>

---

[电脑版源码与构建说明](desktop/) · [最新交互预览分支](https://github.com/shu639/RandomStudentSelectionApplication/tree/desktop-preview) · [旧版移动端存档](mobile/)
