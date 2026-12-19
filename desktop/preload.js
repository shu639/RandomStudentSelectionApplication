// ============================================
// 班级随机点名器 - 预加载脚本
// 负责：在渲染进程和主进程之间安全地传递数据
// 使用 contextBridge 暴露安全的 API
// ============================================

const { contextBridge, ipcRenderer } = require('electron');

// 向渲染进程暴露安全的 API
contextBridge.exposeInMainWorld('electronAPI', {
  // 加载学生名单
  loadStudents: () => ipcRenderer.invoke('load-students'),

  // 保存学生名单
  saveStudents: (students) => ipcRenderer.invoke('save-students', students),

  // 导入 TXT 文件（打开文件对话框）
  importTxt: () => ipcRenderer.invoke('import-txt'),

  // 导出 TXT 文件（保存文件对话框）
  exportTxt: (students) => ipcRenderer.invoke('export-txt', students)
});
