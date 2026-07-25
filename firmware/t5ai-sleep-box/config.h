/**
 * @file config.h
 * @brief Hardware and algorithm configuration for Somna Loop T5AI Sleep Box.
 * @version 1.0.0
 */

#ifndef __SOMNA_CONFIG_H__
#define __SOMNA_CONFIG_H__

#include <Arduino.h>

/* ============================================================
 *  TuyaOpen / T5AI-CORE V101 pin mapping
 *  Reference: https://tuyaopen.ai/docs/hardware-specific/tuya-t5/t5ai-peripheral-mapping
 * ============================================================ */

// HC-SR04 ultrasonic module. Echo is 5V: use a divider/level shifter before the 3.3V GPIO.
#define HCSR04_TRIG_PIN     D2          // P32, pure GPIO output
#define HCSR04_ECHO_PIN     D3          // P34, pure GPIO input

// WS2812 ring LED (5V logic; T5 GPIO is 3.3V, use a level shifter or 5V-tolerant pin)
#define WS2812_DATA_PIN     MOSI        // P16, used as SPI MOSI for timing-accurate driving
#define WS2812_LED_COUNT    24

// On-board audio is managed by TuyaOpen Audio library automatically.
// Optional: external amplifier enable pin if you add one.
#define AMP_EN_PIN          NC

// Network / cloud
#define SOMNA_WIFI_SSID     "YOUR_WIFI_SSID"
#define SOMNA_WIFI_PASS     "YOUR_WIFI_PASSWORD"
#define SOMNA_API_HOST      "192.168.1.100"
#define SOMNA_API_PORT      3001
#define SOMNA_DEVICE_ID     "t5ai-sleep-box-001"

/* ============================================================
 *  Sampling & signal processing
 * ============================================================ */

// Ultrasonic sampling: 50 Hz is enough to capture respiration (<=30 breaths/min)
#define US_SAMPLE_HZ        50
#define US_SAMPLE_MS        (1000 / US_SAMPLE_HZ)

// Audio sampling: T5AI onboard codec supports 16 kHz / 16 bit / mono
#define AUDIO_SAMPLE_HZ     16000
#define AUDIO_BUF_SAMPLES   1024
#define SNORE_BUF_SEC       4
#define SNORE_BUF_SAMPLES   (AUDIO_SAMPLE_HZ * SNORE_BUF_SEC)

// Ring buffers for time-series fusion
#define RESPIRATION_BUF_LEN 1500        // 30 seconds @ 50 Hz
#define FEATURE_WIN_SEC     30          // input window for TCN-like model
#define FEATURE_HOP_SEC     2           // inference stride
#define EVENT_BUF_LEN       256

/* ============================================================
 *  Lightweight TCN-like model (quantized, fixed-point)
 *  Input channels: 3
 *    - normalized distance (DC removed)
    - first derivative (velocity)
 *    - second derivative (acceleration)
 *  Output classes: 4 sleep stages
 *    0: WAKE, 1: REM, 2: LIGHT, 3: DEEP
 *  Apnea is detected separately by the respiration heuristic.
 * ============================================================ */
#define TCN_IN_CHANNELS     3
#define TCN_IN_LEN          1500        // 30 s * 50 Hz
#define TCN_FILTERS         8           // tiny, runs comfortably on 480 MHz M33F
#define TCN_KERNEL          5
#define TCN_DILATIONS       {1, 2, 4, 8}
#define TCN_STAGES          4
#define TCN_OUT_CLASSES     4

/* ============================================================
 *  Detection thresholds
 * ============================================================ */
#define APNEA_DURATION_MS   10000       // >= 10 s without valid breath cycle => apnea
#define MOVEMENT_THRESHOLD_CM 0.8       // sudden >0.8 cm displacement = micro-arousal
#define COUGH_ZCR_THRESHOLD 0.35f       // zero-crossing rate heuristic for cough
#define COUGH_ENERGY_DB     55.0f
#define CSR_CYCLE_MIN_S     30          // Cheyne-Stokes cycle >= 30 s wax/wane

/* ============================================================
 *  LED / audio scene identifiers
 * ============================================================ */
enum LedScene {
    SCENE_OFF = 0,
    SCENE_BREATHE_GUIDE,
    SCENE_SUNRISE,
    SCENE_DUSK,
    SCENE_DEEP_BOOST,
    SCENE_ALERT
};

enum AudioScene {
    AUDIO_NONE = 0,
    AUDIO_SLEEP_SOUND,
    AUDIO_BIRDS_WAKE,
    AUDIO_ALARM,
    AUDIO_PINK_PULSE
};

/* ============================================================
 *  Data packet format sent to somna-loop server
 * ============================================================ */
struct SleepTelemetry {
    uint64_t ts_ms;
    float    respiration_rate;          // breaths/min
    float    tidal_depth;               // relative chest excursion, 0..1
    float    ie_ratio;                  // inspiration/expiration time ratio
    float    brv_score;                 // respiratory rate variability, 0..100
    uint8_t  sleep_stage;               // 0=WAKE,1=REM,2=LIGHT,3=DEEP
    uint8_t  apnea_event;               // 0/1 this epoch
    uint8_t  cough_count;               // events in last minute
    uint8_t  arousal_count;             // micro-arousals in last minute
    float    ahi_index;                 // AHI over the whole session
    uint8_t  cs_pattern;                // Cheyne-Stokes flag
};

#endif /* __SOMNA_CONFIG_H__ */
