# Somnara v4

Somnara 是一个 React + Vite 前端与 Express + SQLite 后端组成的单仓库项目。首页包含现有油画风视觉、动画和本地 OGG 声音库；`/sleepbox` 提供设备遥测、睡眠会话与远程指令控制台。

> Windows installation note: version 4.0.2 uses Node.js built-in `node:sqlite` and no longer requires `better-sqlite3`, `node-gyp`, Visual Studio, or C++ build tools. See `WINDOWS_INSTALL.md` after any failed installation.

## 环境要求

- Node.js 24 LTS
- npm 10 或更高版本
- Windows、macOS 或 Linux

建议在 VS Code 中直接打开项目根目录，也就是包含 `package.json` 的文件夹。

## 本地开发

首次运行：

```bash
npm install
copy .env.example .env
npm run dev
```

macOS/Linux 创建环境文件时使用：

```bash
cp .env.example .env
```

启动后访问：

- 前端首页：`http://localhost:5173`
- 睡眠盒子：`http://localhost:5173/sleepbox`
- 后端健康检查：`http://localhost:3001/api/health`

开发模式下，Vite 会把 `/api` 请求代理到 `http://127.0.0.1:3001`。正常情况下不需要设置 `VITE_API_BASE_URL`。

## 常用命令

```bash
npm run dev          # 同时启动前端和后端
npm run dev:client   # 只启动前端
npm run server:dev   # 只启动后端
npm run check        # 检查前后端 TypeScript
npm run lint         # ESLint 检查
npm run build        # 构建前端
npm run seed         # 重新写入声音素材元数据
npm start            # 构建并以生产模式启动
```

生产模式运行后访问 `http://localhost:3001`。

## 数据与文件

- `server/seed-data/sound-library.json`：28 条本地声音素材元数据
- `public/sounds/`：OGG 声音文件
- `public/images/`：页面图片
- `data/somnara.db`：首次启动后自动生成的 SQLite 数据库

数据库文件、日志、构建产物和本地环境变量均已加入 `.gitignore`，不会被提交到 GitHub。

## 设备接口示例

注册设备：

```bash
curl -X POST http://localhost:3001/api/device/register \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"t5ai-sleep-box-001","model":"T5AI-CORE","version":"1.0.0"}'
```

发送遥测：

```bash
curl -X POST http://localhost:3001/api/device/telemetry \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"t5ai-sleep-box-001","ts":1710000000000,"respirationRate":14.2,"tidalDepth":0.68,"ieRatio":0.5,"brvScore":82,"sleepStage":2,"apneaEvent":0,"coughCount":0,"arousalCount":0,"ahiIndex":2.1,"csPattern":0}'
```

设备读取待执行指令：

```bash
curl "http://localhost:3001/api/device/command?deviceId=t5ai-sleep-box-001"
```

## 常见问题

### `npm run dev` 后前端提示无法连接后端

确认终端中同时出现 Vite 和 Somnara server 的启动信息，并检查 3001 端口是否被占用：

```powershell
netstat -ano | findstr :3001
```

### 修改依赖后出现异常

删除依赖后重新安装：

```powershell
Remove-Item -Recurse -Force node_modules
Remove-Item -Force package-lock.json
npm install
```

只有在锁文件确认损坏时才删除 `package-lock.json`。普通更新优先使用 `npm install`。

### 声音库为空

数据库为空时后端会自动读取 `server/seed-data/sound-library.json`。也可以手动执行：

```bash
npm run seed
```
