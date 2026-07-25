/**
 * @file t5ai-sleep-box.ino
 * @brief Main entry point for Somna Loop T5AI-CORE V101 sleep box.
 *
 * Hardware:
 *   - Tuya T5AI-CORE V101 dev board
 *   - HC-SR04 ultrasonic sensor on D2/D3
 *   - WS2812 ring LED on MOSI (P16) via SPI
 *   - On-board microphone & speaker
 *
 * Workflow:
 *   1. Initialize sensors, LED, audio, WiFi.
 *   2. At 50 Hz, sample ultrasonic distance and push to signal processor.
 *   3. Every 2s run TCN inference + heuristic rules for sleep staging.
 *   4. Every 10s send telemetry to somna-loop backend.
 *   5. Drive LED/audio scenes: breathe guide, deep boost, sunrise, alarm.
 */

#include "config.h"
#include "hcsr04_driver.h"
#include "ws2812_driver.h"
#include "signal_processor.h"
#include "tcn_engine.h"
#include "led_scene.h"
#include "audio_manager.h"
#include "cloud_client.h"
#include "sleep_engine.h"

// --- Hardware drivers ---
HCSR04Driver    hcsr04(HCSR04_TRIG_PIN, HCSR04_ECHO_PIN);
WS2812Driver    leds(WS2812_DATA_PIN, WS2812_LED_COUNT);

// --- Algorithm modules ---
SignalProcessor sig;
TCNEngine       tcn;
LedSceneManager led_mgr(&leds);
AudioManager    audio;
CloudClient     cloud;
SleepEngine     engine(&sig, &tcn, &led_mgr, &audio, &cloud);

// --- Scheduling ---
uint32_t last_us_sample_ms = 0;

void setup() {
    Serial.begin(115200);
    delay(1000);
    Serial.println("\n=================================");
    Serial.println(" Somna Loop T5AI Sleep Box v1.0 ");
    Serial.println("=================================");

    // Initialize HC-SR04
    hcsr04.begin();
    Serial.println("[OK] HC-SR04 initialized");

    // Initialize LED ring
    if (!leds.begin()) {
        Serial.println("[ERR] WS2812 init failed");
    } else {
        Serial.println("[OK] WS2812 initialized");
        leds.setAll(0, 64, 128);
        leds.show();
        delay(300);
        leds.clear();
        leds.show();
    }

    // Initialize audio
    audio.begin();
    Serial.println("[OK] Audio initialized");

    // Connect WiFi and register with somna-loop backend
    Serial.print("[WiFi] Connecting to ");
    Serial.println(SOMNA_WIFI_SSID);
    if (cloud.connectWiFi(SOMNA_WIFI_SSID, SOMNA_WIFI_PASS)) {
        Serial.println("[OK] WiFi connected");
        cloud.registerDevice();
    } else {
        Serial.println("[WARN] WiFi not connected; running offline");
    }

    // Start sleep engine (begins recording)
    engine.begin();

    // Optional: set wake window to e.g. 8 hours from now
    // engine.setWakeWindow(millis() + 8UL * 60UL * 60UL * 1000UL);

    Serial.println("[OK] Entering main loop");
}

void loop() {
    uint32_t now = millis();

    // 1) Ultrasonic sampling at 50 Hz
    if ((now - last_us_sample_ms) >= US_SAMPLE_MS) {
        float distance_cm = 0.0f;
        if (hcsr04.measureMedian(&distance_cm, 3, 2)) {
            sig.pushSample(distance_cm);
        }
        last_us_sample_ms = now;
    }

    // 2) Sleep engine update (inference, scenes, telemetry)
    engine.update(now);

    // 3) Small yield to RTOS/WiFi stack
    delay(2);
}
