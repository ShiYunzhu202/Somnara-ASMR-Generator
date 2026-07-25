# Somnara v4 技术架构

## 1. 总体结构

Somnara v4 是一个前后端同仓库项目：

- 前端：React 18、TypeScript、Vite 6、Tailwind CSS、GSAP
- 后端：Node.js、Express 5、SQLite（Node.js 内置 node:sqlite）
- 设备端：Tuya T5AI-CORE 睡眠盒子示例固件
- 静态素材：本地图片与 28 条 OGG 声音文件

开发模式下，浏览器访问 Vite 的 `5173` 端口，所有 `/api` 请求代理到 Express 的 `3001` 端口。生产模式下，Express 同时提供 API 和 `dist/` 中的前端静态文件。

```mermaid
flowchart LR
    Browser[React 前端] -->|/api| API[Express API]
    API --> DB[(SQLite)]
    Browser --> Assets[图片 / OGG 素材]
    Device[T5AI 睡眠盒子] -->|HTTP 遥测与事件| API
    API -->|待执行指令| Device
```

## 2. 目录职责

```text
Somnara-v4/
├── public/
│   ├── images/                 # 官网视觉图片
│   └── sounds/                 # 28 条 OGG 素材
├── server/
│   ├── routes/                 # sounds / subscribe / device API
│   ├── seed-data/              # 声音库种子元数据
│   ├── db.ts                   # SQLite 初始化与 Schema
│   ├── index.ts                # Express 入口
│   ├── seed.ts                 # 声音库写入脚本
│   └── types.ts                # 前后端共享类型
├── src/
│   ├── api/                    # 前端 API 客户端
│   ├── components/             # 官网展示组件
│   ├── hooks/                  # 页面与音频 Hooks
│   ├── pages/                  # Home / SleepBox
│   ├── App.tsx                 # React Router
│   └── index.css               # 原有视觉样式
├── firmware/t5ai-sleep-box/    # T5AI 示例固件
├── docs/                       # 产品与架构说明
├── data/                       # 运行时数据库，不提交 Git
└── package.json
```

## 3. 页面路由

| 路径 | 页面 | 说明 |
|---|---|---|
| `/` | Home | 品牌官网、声音库与预约入口 |
| `/sleepbox` | SleepBox | 设备遥测、会话历史与远程控制 |

## 4. API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 服务与数据库状态 |
| GET | `/api/sounds` | 声音列表，可按 category 过滤 |
| GET | `/api/sounds/categories` | 声音分类统计 |
| GET | `/api/sounds/:id` | 单条声音详情 |
| POST | `/api/subscribe` | 保存体验预约邮箱 |
| POST | `/api/device/register` | 注册或更新设备 |
| POST | `/api/device/telemetry` | 保存设备遥测并更新会话 |
| GET | `/api/device/telemetry/latest` | 获取设备最近遥测 |
| GET | `/api/device/sessions` | 获取设备历史会话 |
| POST | `/api/device/event` | 保存设备事件 |
| POST | `/api/device/command` | 前端下发设备指令 |
| GET | `/api/device/command` | 设备轮询一条待执行指令 |

所有 API 使用统一响应格式：

```json
{
  "success": true,
  "data": {}
}
```

错误响应使用：

```json
{
  "success": false,
  "error": "error message"
}
```

## 5. 数据库

数据库默认写入 `data/somnara.db`。启动后自动建立以下表：

- `sounds`
- `subscribers`
- `devices`
- `sleep_sessions`
- `sleep_telemetry`
- `sleep_events`
- `device_commands`

声音表为空时，后端会读取 `server/seed-data/sound-library.json` 自动写入 28 条素材记录。

## 6. 关键逻辑

### 睡眠会话

设备首次发送遥测时自动创建会话。开放会话超过两小时没有遥测后会自动结束，下次上报会创建新会话。各睡眠阶段时长按相邻遥测时间差累计，而不是按请求次数固定累加。

### 设备命令

前端把命令写入 `device_commands`。设备轮询时仅在确有待执行命令时返回 `pending: true`，读取后写入 `fetchedAt`，防止重复执行。

### 前端视觉

本次修复不重做 `src/index.css`、首页组件布局、图片素材、字体、动画或 Tailwind 设计类；只调整类型、请求、错误处理和无效代码。
