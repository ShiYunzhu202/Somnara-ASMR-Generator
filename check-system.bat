@echo off
chcp 65001 >nul
echo Checking Node.js...
where node
node -v
echo Checking npm...
where npm
npm -v
pause
