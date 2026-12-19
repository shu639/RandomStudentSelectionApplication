// ============================================
// 班级随机点名器 - Electron 主进程
// 负责：创建桌面窗口、处理窗口事件
// ============================================

const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// 主窗口引用
let mainWindow = null;

// 数据文件路径（在 app ready 后初始化）
let dataFilePath = null;

// ============================================
// 创建主窗口
// ============================================
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 814,
    autoHideMenuBar: true,
    minWidth: 800,
    minHeight: 600,
    // 无边框（保留标题栏用于拖拽）
    frame: true,
    // 窗口标题
    title: '靳老师专属',
    // 网页设置
    webPreferences: {
      // 预加载脚本（安全桥接）
      preload: path.join(__dirname, 'preload.js'),
      // 禁用 node 集成（安全）
      nodeIntegration: false,
      // 上下文隔离
      contextIsolation: true
    },
    // 窗口图标
    icon: path.join(__dirname, 'src', 'assets', 'icon.png'),
    // 背景色（加载前显示）
    backgroundColor: '#060915'
  });

  // 加载主页面
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  // 开发时打开开发者工具（打包后可删除此段）
  // mainWindow.webContents.openDevTools();

  // 窗口关闭时清理引用
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ============================================
// IPC 通信：处理渲染进程的数据请求
// ============================================

// 读取学生名单
ipcMain.handle('load-students', async () => {
  try {
    // 优先级1：用户数据目录（用户修改过的名单）
    // 注意：空数组也是合法状态（用户可能清空了名单），不能回退默认名单
    if (fs.existsSync(dataFilePath)) {
      const raw = fs.readFileSync(dataFilePath, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data)) return data;
    }
    // 优先级2：打包内置的默认名单
    const bundledPath = path.join(__dirname, 'data', 'students.json');
    if (fs.existsSync(bundledPath)) {
      const raw = fs.readFileSync(bundledPath, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data) && data.length > 0) return data;
    }
    // 优先级3：硬编码兜底
    return getDefaultStudents();
  } catch (err) {
    console.error('读取学生数据失败:', err);
    return getDefaultStudents();
  }
});

// 保存学生名单
ipcMain.handle('save-students', async (event, students) => {
  try {
    // 确保目录存在
    const dir = path.dirname(dataFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dataFilePath, JSON.stringify(students, null, 2), 'utf-8');
    return { success: true };
  } catch (err) {
    console.error('保存学生数据失败:', err);
    return { success: false, error: err.message };
  }
});

// 导入 TXT 文件对话框
ipcMain.handle('import-txt', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '导入学生名单（TXT格式）',
    filters: [
      { name: '文本文件', extensions: ['txt'] }
    ],
    properties: ['openFile']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }

  try {
    const content = fs.readFileSync(result.filePaths[0], 'utf-8');
    // 按行分割，过滤空行
    const names = content
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length > 0);
    return names;
  } catch (err) {
    console.error('导入文件失败:', err);
    return null;
  }
});

// 导出 TXT 文件对话框
ipcMain.handle('export-txt', async (event, students) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '导出学生名单',
    defaultPath: '学生名单.txt',
    filters: [
      { name: '文本文件', extensions: ['txt'] }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { success: false };
  }

  try {
    const content = students.map(s => s.name).join('\r\n');
    fs.writeFileSync(result.filePath, content, 'utf-8');
    return { success: true };
  } catch (err) {
    console.error('导出文件失败:', err);
    return { success: false, error: err.message };
  }
});

// ============================================
// 默认学生名单（首次使用时）
// ============================================
function getDefaultStudents() {
  return '林星野 乔木 夏一川 顾小满 沈见山 苏米 周子墨 叶可心 秦沐晨 许春山 陆南星 江月 林千帆 余知秋 王小云 方语晴 沈晓晴 程雨然 蓝小溪 安小夏 柳一鸣 孙可欣 李子轩 叶明远'.split(' ').map(name => ({name, weight:1, group:''}));
}

// ============================================
// 应用生命周期
// ============================================
app.whenReady().then(() => {
  // 在 app ready 后初始化数据路径
  dataFilePath = path.join(app.getPath('userData'), 'students.json');
  createWindow();
});

// macOS：点击 dock 图标重新创建窗口
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// 所有窗口关闭时退出应用
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
