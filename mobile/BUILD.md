# 手机 APK 构建指南

项目已配置 Capacitor，可选择以下任一方式构建 APK 安装包：

---

## 方式一：本地构建（需要安装 Android Studio）

### 1. 安装环境
- 下载安装 [Android Studio](https://developer.android.com/studio)
- 安装时勾选 Android SDK、Android SDK Platform 34

### 2. 构建 APK
```bash
cd mobile
npm install
npx cap sync android
npx cap open android     # 在 Android Studio 中打开
```
在 Android Studio 中：Build → Build Bundle(s) / APK(s) → Build APK(s)

APK 输出路径：`android/app/build/outputs/apk/debug/app-debug.apk`

---

## 方式二：GitHub Actions 自动构建（推荐）

1. 将整个项目推送到 GitHub 仓库
2. 合并到 main 的变更涉及 mobile/ 或 APK 工作流时自动构建
3. 在 GitHub 仓库的 Actions 页面下载 APK 产物

工作流文件在仓库根目录的 [build-apk.yml](../.github/workflows/build-apk.yml)。

---

## 方式三：在线打包（零配置）

将 `www` 目录打包成 zip，上传到以下任一平台：

- **PWABuilder**: https://pwabuilder.com — 输入 PWA 地址，选择 Android 打包
- **Ionic Appflow**: https://ionic.io/appflow — 免费额度每月 1 次构建

---

## 安装到手机

得到 APK 后：
1. 将 APK 文件传到手机（微信/QQ/数据线）
2. 打开 APK 文件，允许"未知来源"安装
3. 安装完成后即可使用

---

## 当前状态

- ✅ PWA 网页版：`www/index.html`（可用浏览器打开直接使用）
- ✅ Capacitor 项目：已配置完成
- ✅ Android 项目：`android/` 目录已生成
- ✅ GitHub Actions：自动化构建已配置
- ⏳ APK 文件：需要上述任一方式构建
