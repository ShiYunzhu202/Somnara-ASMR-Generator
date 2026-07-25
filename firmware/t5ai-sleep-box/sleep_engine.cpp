/**
 * @file sleep_engine.cpp
 * @brief Sleep engine implementation.
 */

#include "sleep_engine.h"
#include <math.h>
#include <string.h>

SleepEngine::SleepEngine(SignalProcessor *sig, TCNEngine *tcn,
                         LedSceneManager *leds, AudioManager *audio, CloudClient *cloud)
    : sig_(sig), tcn_(tcn), leds_(leds), audio_(audio), cloud_(cloud),
      current_stage_(2), last_inference_ms_(0), last_telemetry_ms_(0),
      inference_count_(0), apnea_count_(0), apnea_active_(false),
      apnea_event_pending_(false), arousal_count_(0), cough_count_(0),
      session_start_ms_(0), total_sleep_samples_(0), wake_window_active_(false),
      wake_target_ms_(0), wake_window_before_ms_(30UL * 60UL * 1000UL),
      alarm_triggered_(false), dusk_active_(false), dusk_start_ms_(0),
      dusk_duration_ms_(30UL * 60UL * 1000UL), last_deep_boost_ms_(0),
      last_command_fetch_ms_(0) {
    memset(&tel_, 0, sizeof(tel_));
}

float SleepEngine::model_input_[TCN_IN_CHANNELS][TCN_IN_LEN];

void SleepEngine::begin() {
    session_start_ms_ = millis();
    last_inference_ms_ = session_start_ms_;
    last_telemetry_ms_ = session_start_ms_;
    audio_->startRecording();
}

void SleepEngine::setWakeWindow(uint32_t wake_time_ms, uint32_t window_before_ms) {
    wake_target_ms_ = wake_time_ms;
    wake_window_before_ms_ = window_before_ms;
    wake_window_active_ = true;
    alarm_triggered_ = false;
}

void SleepEngine::startDusk(uint32_t duration_ms) {
    dusk_active_ = true;
    dusk_start_ms_ = millis();
    dusk_duration_ms_ = duration_ms;
    leds_->setScene(SCENE_DUSK);
}

void SleepEngine::update(uint32_t now_ms) {
    // Process audio for cough detection (frame-based)
    cough_count_ += audio_->processAudioFrame();

    // Run TCN inference every FEATURE_HOP_SEC (default 2s)
    if ((now_ms - last_inference_ms_) >= (FEATURE_HOP_SEC * 1000UL)) {
        runInference(now_ms);
        last_inference_ms_ = now_ms;
    }

    // Build and send telemetry every 10s
    if ((now_ms - last_telemetry_ms_) >= 10000UL) {
        buildTelemetry(now_ms);
        updateScenes(now_ms);
        sendTelemetry(now_ms);
        fetchCommands(now_ms);
        last_telemetry_ms_ = now_ms;
    }

    // Continuous LED animation update
    leds_->update(now_ms);

    // Continuous audio playback if a looping scene is active
    if (audio_->isPlaying()) {
        AudioScene scene = AUDIO_NONE;
        // Mirror current LED/audio intent from telemetry-driven logic
        if (current_stage_ == 3 && !wake_window_active_) {
            scene = AUDIO_SLEEP_SOUND;  // placeholder mapping
        }
        if (scene == AUDIO_SLEEP_SOUND) {
            audio_->playSleepTone(0.25f);
        }
    }
}

void SleepEngine::runInference(uint32_t now_ms) {
    RespirationMetrics metrics;
    sig_->computeMetrics(&metrics);

    // Count one event when an apnea episode begins, not once per inference frame.
    const bool apnea_now = metrics.apnea_now != 0;
    if (apnea_now && !apnea_active_) {
        apnea_count_++;
        apnea_event_pending_ = true;
    }
    apnea_active_ = apnea_now;
    if (metrics.movement_now) arousal_count_++;

    // Sleep staging: blend TCN output with heuristic rules
    prepareModelInput(model_input_);
    float prob[TCN_OUT_CLASSES];
    uint8_t tcn_stage = tcn_->infer(model_input_, prob);

    uint8_t raw_stage;
    // Override rules for safety/accuracy until model is trained
    if (metrics.apnea_now || metrics.movement_now) {
        raw_stage = 0;  // WAKE during apnea or movement
    } else if (metrics.breath_rate > 18.0f || metrics.brv_score > 70.0f) {
        raw_stage = 0;  // WAKE/REM-like high variability
    } else if (metrics.breath_rate > 14.0f) {
        raw_stage = 1;  // REM
    } else if (metrics.breath_rate < 10.0f && metrics.tidal_depth > 0.4f) {
        raw_stage = 3;  // DEEP
    } else {
        raw_stage = tcn_stage;
    }

    // Smoothing: require 3 consecutive inferences before stage change
    static uint8_t last_stage = 0xFF;
    static uint8_t stage_count = 0;
    if (raw_stage == last_stage) {
        if (stage_count < 3) stage_count++;
    } else {
        stage_count = 1;
        last_stage = raw_stage;
    }
    if (stage_count >= 3) {
        current_stage_ = raw_stage;
    }

    inference_count_++;
    total_sleep_samples_++;

    // Deep-boost: phase-locked pink noise during deep sleep
    if (current_stage_ == 3 && (now_ms - last_deep_boost_ms_) > 3000UL) {
        audio_->playPinkPulse(0.15f);
        last_deep_boost_ms_ = now_ms;
    }

    // Update telemetry struct with latest metrics
    tel_.respiration_rate = metrics.breath_rate;
    tel_.tidal_depth = metrics.tidal_depth;
    tel_.ie_ratio = metrics.ie_ratio;
    tel_.brv_score = metrics.brv_score;
    tel_.sleep_stage = current_stage_;
    tel_.apnea_event = apnea_event_pending_ ? 1 : 0;
    tel_.cs_pattern = metrics.cs_pattern;
}

void SleepEngine::buildTelemetry(uint32_t now_ms) {
    tel_.ts_ms = now_ms;
    tel_.cough_count = cough_count_;
    tel_.arousal_count = arousal_count_;

    uint32_t session_min = (now_ms - session_start_ms_) / 60000UL;
    if (session_min > 0) {
        tel_.ahi_index = (apnea_count_ * 60.0f) / session_min;
    } else {
        tel_.ahi_index = 0.0f;
    }

    // Decimate per-minute counters after reporting
    cough_count_ = 0;
    arousal_count_ = 0;
}

void SleepEngine::updateScenes(uint32_t now_ms) {
    // Dusk sequence takes precedence if active
    if (dusk_active_) {
        uint32_t elapsed = now_ms - dusk_start_ms_;
        if (elapsed < dusk_duration_ms_) {
            leds_->setDuskProgress((float)elapsed / (float)dusk_duration_ms_);
            return;
        } else {
            dusk_active_ = false;
        }
    }

    // Sunrise / wake window
    if (wake_window_active_) {
        if (now_ms >= (wake_target_ms_ - wake_window_before_ms_) && now_ms <= wake_target_ms_) {
            // Start sunrise; progress based on detected light/REM stage
            if (current_stage_ == 1 || current_stage_ == 2) {
                // Accelerate sunrise if already in light/REM
                float progress = (float)(now_ms - (wake_target_ms_ - wake_window_before_ms_))
                               / (float)wake_window_before_ms_;
                leds_->setSunriseProgress(progress);
                leds_->setScene(SCENE_SUNRISE);
                audio_->playBirdsWake(0.2f);
            } else {
                leds_->setSunriseProgress(0.0f);
                leds_->setScene(SCENE_SUNRISE);
            }
            return;
        } else if (now_ms > wake_target_ms_ && !alarm_triggered_) {
            leds_->setScene(SCENE_ALERT);
            audio_->playAlarmTone(now_ms);
            alarm_triggered_ = true;
            return;
        }
    }

    // Normal night scenes
    if (tel_.apnea_event) {
        leds_->setScene(SCENE_ALERT);
    } else if (current_stage_ == 3) {
        leds_->setScene(SCENE_DEEP_BOOST);
    } else if (current_stage_ == 0) {
        // User still awake: offer breathe guide to help fall asleep
        leds_->setScene(SCENE_BREATHE_GUIDE);
        leds_->setBreathTarget(6.0f);
    } else {
        leds_->setScene(SCENE_OFF);
    }
}

void SleepEngine::sendTelemetry(uint32_t now_ms) {
    if (cloud_->isConnected()) {
        const bool sent = cloud_->sendTelemetry(tel_);
        if (sent && tel_.apnea_event) {
            cloud_->sendEvent("apnea", "{\"severity\":\"medium\"}");
            apnea_event_pending_ = false;
            tel_.apnea_event = 0;
        }
        if (sent && tel_.cs_pattern) {
            cloud_->sendEvent("cheyne_stokes", "{\"alert\":true}");
        }
    }
    (void)now_ms;
}

void SleepEngine::fetchCommands(uint32_t now_ms) {
    if (!cloud_->isConnected()) return;
    if ((now_ms - last_command_fetch_ms_) < 10000UL) return;
    last_command_fetch_ms_ = now_ms;

    DeviceCommand cmd;
    if (!cloud_->fetchCommand(&cmd)) return;

    // LED scene override from cloud
    if (cmd.led_scene == SCENE_OFF) {
        dusk_active_ = false;
    }
    leds_->setScene(cmd.led_scene);

    // Audio scene override from cloud
    switch (cmd.audio_scene) {
        case AUDIO_NONE:        audio_->stopPlayback(); break;
        case AUDIO_SLEEP_SOUND: audio_->playSleepTone(cmd.audio_volume); break;
        case AUDIO_BIRDS_WAKE:  audio_->playBirdsWake(cmd.audio_volume); break;
        case AUDIO_ALARM:       audio_->playAlarmTone(now_ms); break;
        case AUDIO_PINK_PULSE:  audio_->playPinkPulse(cmd.audio_volume); break;
    }

    if (cmd.breath_target > 0.0f) {
        leds_->setBreathTarget(cmd.breath_target);
    }
}

void SleepEngine::prepareModelInput(float out[TCN_IN_CHANNELS][TCN_IN_LEN]) {
    const float *sig = sig_->getSignalBuffer();
    uint16_t sig_len = sig_->getSignalLength();

    // Resample the available signal buffer to TCN_IN_LEN samples.
    // With RESPIRATION_BUF_LEN = 1500 (30 s @ 50 Hz) this is a 1:1 mapping;
    // the interpolation keeps the code robust if lengths ever diverge.
    for (uint16_t i = 0; i < TCN_IN_LEN; i++) {
        float pos = (float)i * (sig_len - 1) / (TCN_IN_LEN - 1);
        uint16_t idx = (uint16_t)pos;
        float frac = pos - idx;
        uint16_t idx_next = (idx + 1 < sig_len) ? idx + 1 : idx;

        float s0 = sig[idx];
        float s1 = sig[idx_next];
        float val = s0 + (s1 - s0) * frac;

        out[0][i] = val;  // normalized distance
    }

    // Derivatives
    for (uint16_t i = 1; i < TCN_IN_LEN; i++) {
        out[1][i] = out[0][i] - out[0][i-1];
    }
    out[1][0] = out[1][1];

    for (uint16_t i = 1; i < TCN_IN_LEN - 1; i++) {
        out[2][i] = out[1][i+1] - out[1][i-1];
    }
    out[2][0] = out[2][1];
    out[2][TCN_IN_LEN - 1] = out[2][TCN_IN_LEN - 2];
}
