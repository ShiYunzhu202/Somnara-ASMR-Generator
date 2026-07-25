# Somnara T5AI-CORE 睡眠盒子固件

这是与 Somnara v4 后端接口配套的 T5AI-CORE 示例固件，包含超声波呼吸信号处理、睡眠阶段演示逻辑、LED/音频场景以及 HTTP 遥测和命令轮询。

> 本固件是工程原型，不是医疗器械。`model_weights.h` 中大部分卷积权重为占位值，不能据此宣称医学准确率。

## 1. 硬件

| 模块 | 建议连接 |
|---|---|
| Tuya T5AI-CORE V101 | 主控板 |
| HC-SR04 | VCC→5V、GND→GND、Trig→D2、Echo→D3 |
| WS2812 24 灯环 | Data→MOSI(P16)、5V、GND |
| 音频 | 板载麦克风和扬声器 |

**电平安全：**T5AI GPIO 是 3.3V。HC-SR04 Echo 通常输出 5V，必须通过分压或电平转换后接入 D3；WS2812 建议使用 3.3V→5V 电平转换，并确保所有模块共地。

## 2. 配置网络和后端

编辑 `config.h`：

```cpp
#define SOMNA_WIFI_SSID     "YOUR_WIFI_SSID"
#define SOMNA_WIFI_PASS     "YOUR_WIFI_PASSWORD"
#define SOMNA_API_HOST      "192.168.1.100"
#define SOMNA_API_PORT      3001
#define SOMNA_DEVICE_ID     "t5ai-sleep-box-001"
```

`SOMNA_API_HOST` 必须填写运行 Somnara 后端电脑在同一局域网中的 IPv4 地址，不能写 `localhost`。Windows 还需允许 Node.js 或 TCP 3001 端口通过防火墙。

## 3. 先启动电脑端项目

在项目根目录执行：

```bash
npm install
npm run dev
```

确认浏览器可以打开：

- `http://localhost:5173/sleepbox`
- `http://localhost:3001/api/health`

## 4. 编译和烧录

1. 安装 TuyaOpen Arduino/BSP，并选择 T5AI-CORE V101 对应开发板。
2. 打开 `t5ai-sleep-box.ino`。
3. 选择正确串口。
4. 先验证编译，再上传。
5. 打开 115200 baud 串口监视器查看网络和传感器状态。

实际 FQBN、Audio 类名和方法可能随 TuyaOpen BSP 版本变化；如果编译器报告板载音频 API 不匹配，需要依据当前 BSP 文档调整 `audio_manager.cpp` 中 `HAS_TUYA_AUDIO` 分支。

## 5. 数据流

- 每 2 秒计算一次呼吸指标与睡眠阶段。
- 每 10 秒向 `/api/device/telemetry` 上报一次遥测。
- 每 10 秒轮询 `/api/device/command`。
- 仅在后端返回 `pending: true` 时执行新指令。
- 同一次持续呼吸暂停只计为一个事件，避免按每个推理帧重复累计。

## 6. 离线行为

Wi-Fi 或后端不可用时，信号处理、LED 与本地音频逻辑仍可运行；遥测和远程控制会暂停。重新联网后，当前实现不会补传全部历史遥测，只会继续发送新的数据。

## 7. 模型说明

`model_weights.h` 的数组尺寸与轻量 TCN 推理代码匹配，但卷积权重目前是占位值。要替换模型，需要自行完成：

1. 采集并标注与设备传感器一致的数据；
2. 训练并独立验证四分类模型；
3. 按 `model_weights.h` 中记录的数组形状导出权重；
4. 在目标开发板上检查内存、延迟和数值误差；
5. 用真实设备重新标定所有启发式阈值。

仓库当前没有自动权重转换脚本，因此不要执行旧文档中不存在的 `tools/convert_tcn.py`。

## 8. 文件职责

| 文件 | 职责 |
|---|---|
| `hcsr04_driver.*` | 超声波距离采样 |
| `signal_processor.*` | 呼吸率、深度、I:E、异常模式 |
| `tcn_engine.*` | 轻量 TCN 推理 |
| `model_weights.h` | 模型权重数组 |
| `audio_manager.*` | 麦克风分析与合成音频 |
| `ws2812_driver.*` | 灯环底层驱动 |
| `led_scene.*` | 呼吸、黄昏、日出等场景 |
| `cloud_client.*` | HTTP 注册、上报、事件和命令 |
| `sleep_engine.*` | 计数、分期、场景与通信调度 |
