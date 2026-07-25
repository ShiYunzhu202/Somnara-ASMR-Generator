/**
 * @file sleep_engine.h
 * @brief High-level sleep orchestrator.
 *
 * Responsibilities:
 *   - Run TCN inference every FEATURE_HOP_SEC
 *   - Maintain AHI, cough, arousal counters
 *   - Decide LED/audio scene based on sleep stage and schedule
 *   - Manage sunrise/alarm window
 */

#ifndef __SLEEP_ENGINE_H__
#define __SLEEP_ENGINE_H__

#include <Arduino.h>
#include "config.h"
#include "signal_processor.h"
#include "tcn_engine.h"
#include "led_scene.h"
#include "audio_manager.h"
#include "cloud_client.h"

class SleepEngine {
public:
    SleepEngine(SignalProcessor *sig, TCNEngine *tcn,
                LedSceneManager *leds, AudioManager *audio, CloudClient *cloud);

    void begin();

    /**
     * @brief Call every main loop iteration.
     */
    void update(uint32_t now_ms);

    /**
     * @brief Set wake-up window. wake_time_ms is absolute millis() target.
     */
    void setWakeWindow(uint32_t wake_time_ms, uint32_t window_before_ms = 30UL * 60UL * 1000UL);

    /**
     * @brief Enable dusk sequence for melatonin promotion.
     */
    void startDusk(uint32_t duration_ms = 30UL * 60UL * 1000UL);

    const SleepTelemetry& lastTelemetry() const { return tel_; }
    uint8_t currentStage() const { return current_stage_; }

private:
    SignalProcessor *sig_;
    TCNEngine *tcn_;
    LedSceneManager *leds_;
    AudioManager *audio_;
    CloudClient *cloud_;

    SleepTelemetry tel_;
    uint8_t current_stage_;

    // Inference timing
    uint32_t last_inference_ms_;
    uint32_t last_telemetry_ms_;
    uint32_t inference_count_;

    // Counters
    uint16_t apnea_count_;
    bool apnea_active_;
    bool apnea_event_pending_;
    uint16_t arousal_count_;
    uint16_t cough_count_;
    uint32_t session_start_ms_;
    uint32_t total_sleep_samples_;

    // Wake window
    bool wake_window_active_;
    uint32_t wake_target_ms_;
    uint32_t wake_window_before_ms_;
    bool alarm_triggered_;

    // Dusk
    bool dusk_active_;
    uint32_t dusk_start_ms_;
    uint32_t dusk_duration_ms_;

    // Deep boost
    uint32_t last_deep_boost_ms_;
    uint32_t last_command_fetch_ms_;

    // Static model input buffer avoids large stack allocation.
    static float model_input_[TCN_IN_CHANNELS][TCN_IN_LEN];

    void runInference(uint32_t now_ms);
    void buildTelemetry(uint32_t now_ms);
    void updateScenes(uint32_t now_ms);
    void sendTelemetry(uint32_t now_ms);
    void fetchCommands(uint32_t now_ms);
    void prepareModelInput(float out[TCN_IN_CHANNELS][TCN_IN_LEN]);
};

#endif /* __SLEEP_ENGINE_H__ */
