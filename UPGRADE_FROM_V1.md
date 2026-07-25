# 从 V1 升级到 V2

用户已经能运行 V1 时，不需要重新配置开发环境。

## 最稳妥方式

1. 停止当前 `npm run dev`。
2. 备份原项目文件夹。
3. 用 V2 完整项目覆盖原项目。
4. 在项目根目录运行：

```powershell
npm install
npm run dev
```

依赖没有新增，已有 `node_modules` 通常可以继续使用。

## 只覆盖修改文件

将补丁包内容按相同目录覆盖：

```text
README.md
UPGRADE_FROM_V1.md
client/src/App.jsx
client/src/audioEngine.js
client/src/styles.css
client/public/sounds/*
server/src/index.js
server/src/composer.js
server/src/presets.js
server/src/simulator.js
server/src/soundLibrary.js
server/data/sound-library.json
server/data/README.md
tools/generate_sound_library.py
```

覆盖完成后重新运行 `npm run dev`，浏览器强制刷新：

```text
Ctrl + F5
```

## 验证升级

- 页面标题显示 `HACKATHON MVP V2`。
- 页面出现“声音素材数据库”，显示 28 种素材。
- 打开 `http://localhost:8787/api/sounds` 能看到 JSON 数据。
- 点击启动声音后，“声音编排方案”显示多层素材、距离、移动与混响。
