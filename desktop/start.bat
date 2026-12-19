@echo off
REM ============================================
REM 班级随机点名器 - Windows 启动脚本
REM 双击此文件即可启动应用
REM ============================================
set ELECTRON_RUN_AS_NODE=
cd /d "%~dp0"
npx electron .
pause
