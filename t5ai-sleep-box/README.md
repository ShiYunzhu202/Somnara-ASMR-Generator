# Somna Loop T5AI-CORE 睡眠盒子固件

可直接烧录到 **Tuya T5AI-CORE V101 (T5AI-CORE_V101)** 开发板的完整睡眠监测与干预固件。

## 1. 硬件清单

| 模块 | 型号/规格 | 连接方式 |
|---|---|---|
| 开发板 | Tuya T5AI-CORE V101 | — |
| 超声波测距 | HC-SR04 | VCC→5V, GND→GND, Trig→D2, Echo→D3 |
| 全谱 LED | WS2812 24 位环形灯 | 数据→MOSI(P16), 电源 5V, 建议 3.3V→5V 电平转换 |
| 音频 | 板载麦克风 + 扬声器 | 无需外接 |
| 网络 | 板载 WiFi | 2.4GHz 路由器 |

> **注意**：T5AI GPIO 为 3.3V，WS2812 建议 5V 逻辑。若灯环距离很短且数量少，部分 WS2812 可接受 3.3V 信号，但稳定方案请加电平转换或选用 3.3V 兼容灯珠。

## 2. 引脚配置

所有引脚在 [`config.h`](config.h) 中定义：

```cpp
#define HCSR04_TRIG_PIN     D2
#define HCSR04_ECHO_PIN     D3
#define WS2812_DATA_PIN     MOSI    // P16
#define WS2812_LED_COUNT    24
```

若需修改，直接编辑 `config.h`。

## 3. 网络与后端配置

在 [`config.h`](config.h) 中填入：

```cpp
#define SOMNA_WIFI_SSID     "YOUR_WIFI_SSID"
#define SOMNA_WIFI_PASS     "YOUR_WIFI_PASSWORD"
#define SOMNA_API_HOST      "192.168.1.100"   // 运行 somna-loop-website 的电脑/服务器 IP
#define SOMNA_API_PORT      3001
#define SOMNA_DEVICE_ID     "t5ai-sleep-box-001"
```

设备默认通过 HTTP 向 `http://<SOMNA_API_HOST>:<SOMNA_API_PORT>/api/device/*` 发送数据。

## 4. 开发环境

### 4.1 Arduino IDE

1. 安装 [TuyaOpen Arduino 支持包](https://github.com/tuya/tuyaopen-arduino)（或涂鸦提供的 BSP 包地址）。
2. 在 **文件 → 首选项 → 附加开发板管理器网址** 中添加 TuyaOpen 的 JSON URL。
3. 打开 **工具 → 开发板 → Tuya T5AI-CORE**。
4. 选择正确 **端口**（USB 串口）。

### 4.2 VS Code + Arduino 插件 / PlatformIO

如果使用 PlatformIO，需在 `platformio.ini` 中指定 TuyaOpen 平台。当前项目以标准 `.ino` + 多文件方式组织，推荐用 Arduino IDE 或 Arduino CLI 编译。

### 4.3 依赖库

- `SPI`（Arduino 核心自带）
- `WiFi`、`HTTPClient`（TuyaOpen 自带）
- `Audio`（TuyaOpen 板载音频，由 `ARDUINO_TUYA_T5AI` 宏自动启用）

非 T5AI 平台编译时会自动降级为 stub（无 WiFi、无真实音频），可用于语法验证。

## 5. 编译与烧录

### 5.1 Arduino IDE

1. 打开 `firmware/t5ai-sleep-box/t5ai-sleep-box.ino`。
2. 确认开发板为 **Tuya T5AI-CORE V101**，端口正确。
3. 点击 **验证** 编译。
4. 编译通过后点击 **上传** 烧录。
5. 打开 **串口监视器**（115200 baud），观察启动日志。

### 5.2 Arduino CLI

```bash
cd firmware/t5ai-sleep-box
arduino-cli compile --fqbn tuya:tuyaopen:t5ai-core-v101 .
arduino-cli upload --fqbn tuya:tuyaopen:t5ai-core-v101 -p /dev/tty.usbserialxxx .
```

> `tuya:tuyaopen:t5ai-core-v101` 为示例 FQBN，请以实际安装的 BSP 名称为准。

## 6. 运行验证

烧录后串口会输出：

```text
=================================
 Somna Loop T5AI Sleep Box v1.0
=================================
[OK] HC-SR04 initialized
[OK] WS2812 initialized
[OK] Audio initialized
[WiFi] Connecting to YOUR_WIFI_SSID
[OK] WiFi connected
[OK] Entering main loop
```

随后每 10 秒向后端发送一次睡眠遥测数据，每 2 秒做一次推理。

## 7. TCN 模型训练与权重转换

固件已包含可运行的占位权重 [`model_weights.h`](model_weights.h)。要达到 85%+ 的睡眠分期准确率，需要：

1. 用 PyTorch/TensorFlow 训练一个输入为 3 通道（距离、速度、加速度）× 1500 点的 TCN。
2. 将权重导出为 NumPy 数组。
3. 运行转换脚本：

```bash
python tools/convert_tcn.py --checkpoint tcn_sleep.pth --out firmware/t5ai-sleep-box/model_weights.h
```

脚本会自动生成符合 [`config.h`](config.h) 中 `TCN_FILTERS=8`、`TCN_KERNEL=5`、`TCN_STAGES=4`、`TCN_OUT_CLASSES=4` 的 C 数组。

## 8. 离线模式

如果 WiFi 连接失败，设备会继续运行：
- 超声波呼吸监测正常
- LED 场景（呼吸引导、深睡增强）正常
- 音频合成正常
- 仅停止向后端发送数据

## 9. 关键功能与算法

| 功能 | 实现位置 |
|---|---|
| 超声波测距 | `hcsr04_driver.cpp` |
| 呼吸率/深度/I:E 比 | `signal_processor.cpp` |
| 呼吸暂停检测 | `signal_processor.cpp` + `sleep_engine.cpp` |
| 潮式呼吸检测 | `signal_processor.cpp` |
| 咳嗽检测 | `audio_manager.cpp` |
| 睡眠分期 TCN | `tcn_engine.cpp` + `model_weights.h` |
| LED 场景 | `led_scene.cpp` + `ws2812_driver.cpp` |
| 音频合成 | `audio_manager.cpp` |
| 云端通信 | `cloud_client.cpp` |
| 整体调度 | `sleep_engine.cpp` + `t5ai-sleep-box.ino` |

## 10. 内存与性能提示

- TCN 推理缓冲区约 240 KB 静态 RAM（5×8×1500 float）。若 SRAM 不足，可将 `TCN_IN_LEN` 降为 750（15 秒窗口）并相应缩短 `RESPIRATION_BUF_LEN`。
- 模型输入缓冲区已改为静态分配，避免栈溢出。
- 超声波采样 50 Hz，主循环 `delay(2)` 给 RTOS/WiFi 留出时间片。

## 11. 常见问题

**Q: 灯环不亮或颜色错乱**
A: 检查 MOSI 接线；确认 WS2812 收到 5V 信号；在 `config.h` 中确认 `WS2812_LED_COUNT` 与实际灯珠数量一致。

**Q: 超声波无数据**
A: 确认 HC-SR04 为 5V 供电；Trig/Echo 不能接反；胸部起伏幅度建议 >0.3 cm。

**Q: 设备无法连接后端**
A: 确认 `SOMNA_API_HOST` 为运行 `npm run server:start` 的电脑 IP，且电脑与设备在同一局域网；关闭防火墙或开放 3001 端口。

**Q: 编译提示 `Audio` 类不存在**
A: 确认开发板选择为 Tuya T5AI-CORE，或手动定义 `ARDUINO_TUYA_T5AI` / `TUYA_AUDIO_H`。
