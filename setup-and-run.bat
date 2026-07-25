@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js。请先安装 Node.js 22 LTS。
  pause
  exit /b 1
)
echo Node version:
node -v
echo.
echo 正在安装项目依赖...
call npm install
if errorlevel 1 (
  echo [错误] npm install 失败，请检查网络或代理设置。
  pause
  exit /b 1
)
echo.
echo 正在启动 SomnaLoop...
call npm run dev
pause
