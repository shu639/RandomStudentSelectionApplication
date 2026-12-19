@echo off
echo ============================================
echo   靳老师专属 - 手机版 PWA 测试服务器
echo ============================================
echo.
echo 启动后，在手机浏览器访问：
echo   http://你的电脑IP:9999
echo.
echo 你的电脑局域网 IP 地址：
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do echo   %%a
echo.
echo 按 Ctrl+C 停止服务器
echo ============================================
echo.
node serve.js
pause
