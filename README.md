# SomnaLoop MVP V2

面向黑客松的“生理状态驱动助眠声音设计”原型。后端模拟心率、呼吸、血压、身体活动、眼动和 EEG-inspired 频段，并从 **28 种本地声音素材**中动态选择多个声层；浏览器通过 Web Audio API 完成音量、滤波、三维距离、HRTF 定位、移动轨迹、混响、离散触发与交叉淡入淡出。

> 这是健康体验与技术演示，不是医疗设备，不进行诊断，也不提供真实睡眠分期。

## V2 新增内容

- 28 种离线声音素材：自然环境、连续噪声、机械环境、物体 ASMR、身体节律。
- 后台声音元数据数据库：`server/data/sound-library.json`。
- 声音素材 REST 接口：`GET /api/sounds`。
- 状态驱动的动态检索评分，不再固定只播放雨声、棕噪声和单一敲击。
- 多层声音交叉淡入淡出；同一状态每约 20 秒可产生新的可控组合。
- 每层独立控制音量、播放速度、低通/高通、左右方向、距离、移动方式和混响。
- HRTF 三维声像和 inverse-distance 距离衰减。
- 漂移、环绕、远近呼吸、固定和随机触发五类空间行为。
- 修复旧版离散敲击定时器容易被每秒更新取消的问题。
- 修复静音状态被下一帧声音方案覆盖的问题。
- 前端新增当前声层详情和完整声音数据库浏览界面。

## Windows 运行

建议使用 Node.js 22 LTS，在 VS Code 中打开整个项目文件夹：

```powershell
node -v
npm -v
npm install
npm run dev
```

打开：

- 前端：`http://localhost:5173`
- 后端：`http://localhost:8787`
- 声音数据库：`http://localhost:8787/api/sounds`
- WebSocket：`ws://localhost:8787/ws`

浏览器禁止网页自动播放声音，因此进入页面后需要点击右上角 **“启动声音”**。建议戴耳机测试空间远近和移动效果，并从较低系统音量开始。

## Demo 操作顺序

1. 使用“自动演示”，速度调整到 `2×` 或 `4×`。
2. 点击“启动声音”，观察状态变化与后台自动换声。
3. 点击“紧张”“放松”“入睡”“稳定睡眠”“REM-like”“干扰”测试不同声音方案。
4. 查看“声音编排方案”：当前素材、声层角色、距离、移动轨迹、混响、滤波和触发频率。
5. 查看“声音素材数据库”：绿色边框表示当前正在使用的素材。
6. 切换“手动控制”，拖动心率、呼吸、活动、眼动和 EEG-inspired 参数。

## 声音数据库

数据库位于：

```text
server/data/sound-library.json
```

每个素材包含：

```json
{
  "id": "light-rain",
  "name": "轻柔细雨",
  "category": "nature",
  "type": "loop",
  "url": "/sounds/light-rain.ogg",
  "frequencyProfile": "mid-high",
  "tags": ["rain", "continuous", "masking", "soft"],
  "stimulation": 0.12,
  "masking": 0.75,
  "recommendedStates": ["HIGH_AROUSAL", "RELAXING"],
  "license": "Original procedural demo asset",
  "source": "SomnaLoop procedural synthesis"
}
```

素材文件位于：

```text
client/public/sounds/
```

当前 28 种素材包括：

- 自然：轻雨、强雨、窗边雨、海浪、溪流、瀑布水雾、森林风、柔风、夜间虫鸣、清晨鸟鸣、壁炉、远雷、洞穴滴水、水下环境。
- 噪声：棕噪声、粉红噪声。
- 机械：卧室风扇、空调、列车车厢、飞机客舱。
- 物体 ASMR：时钟、键盘、翻书、铅笔书写、木质敲击、玻璃敲击、织物轻刷。
- 身体节律：心跳。

## 后台选声逻辑

`server/src/soundLibrary.js` 为每种状态定义声音目标，例如：

- 紧张：优先连续、遮蔽性强、可预测的雨声或低频声床。
- 放松：自然声床搭配少量柔和物体触发音，并增加空间移动。
- 疑似入睡：减少高频和触发密度，将声源逐渐拉远。
- 稳定睡眠：停止离散触发，仅保留低变化持续背景。
- 受到干扰：短时增强熟悉背景声的遮蔽能力。

每个候选素材按照以下因素评分：

```text
推荐状态匹配
+ 偏好标签匹配
+ 低刺激程度
+ 当前状态需要的遮蔽能力
- 应避免标签
+ 小幅受控探索分
```

然后选择 2–3 个循环声床和 0–2 个离散触发层，并生成所有音频参数。

## 空间音频结构

每一层声音经过：

```text
AudioBufferSource
→ High-pass
→ Low-pass
→ Layer Gain
→ HRTF Panner + Distance Attenuation
→ Dry / Reverb 分流
→ Global EQ
→ Compressor
→ Master Gain
```

空间参数包括：

- `distance`：声源与听者的模拟距离。
- `pan`：初始左右方向。
- `movement`：static / drift / orbit / breathe / random。
- `motionDepth`：移动幅度。
- `motionSpeed`：移动速度。
- `reverbMix`：单层混响比例。
- `roomSize`：全局空间大小与脉冲响应长度。

## 项目结构

```text
somna-loop-mvp/
├─ client/
│  ├─ public/sounds/              # 28 个 OGG 素材
│  └─ src/
│     ├─ App.jsx                  # 页面、WebSocket、数据库展示
│     ├─ audioEngine.js           # 多素材三维音频引擎
│     └─ styles.css
├─ server/
│  ├─ data/sound-library.json     # 声音元数据数据库
│  └─ src/
│     ├─ index.js                 # Express、REST、WebSocket
│     ├─ simulator.js
│     ├─ presets.js
│     ├─ composer.js              # 状态估计与编排入口
│     └─ soundLibrary.js          # 素材评分、选择与空间参数生成
├─ tools/generate_sound_library.py
└─ package.json
```

## 替换为真实录音

当前包内音频全部是项目本地生成的演示素材，因此可以离线运行，不会因为第三方链接失效而没有声音。若替换为实录素材：

1. 将核验过许可的 `.ogg`、`.mp3` 或 `.wav` 放入 `client/public/sounds/`。
2. 在 `server/data/sound-library.json` 新增或修改记录。
3. 保留 `source`、`sourceUrl`、`license`、`attributionRequired` 字段。
4. 对需要署名的素材，在产品中增加 Credits 页面。
5. 不要仅凭搜索结果标题判断许可，下载和发布前逐条核对作品页面。

## 重新生成演示素材

此步骤不是运行项目所必需。需要 Python、NumPy、SciPy、SoundFile 和 FFmpeg：

```powershell
python tools/generate_sound_library.py
```

## 生产构建

```powershell
npm run build
$env:NODE_ENV="production"
npm start
```

然后打开 `http://localhost:8787`。

## 常见问题

### 页面有数据显示但没有声音

- 点击“启动声音”；
- 确认 `client/public/sounds/` 中存在 OGG 文件；
- 打开浏览器开发者工具，查看 Network 中声音文件是否返回 200；
- 推荐最新版 Chrome 或 Edge；
- 使用耳机，且先把音量调低。

### 页面显示 disconnected

确认后端终端显示：

```text
SomnaLoop backend running on http://localhost:8787
```

### PowerShell 无法执行 npm.ps1

可以改用命令提示符，或执行：

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```
