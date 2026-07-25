/**
 * @file signal_processor.h
 * @brief Real-time respiration signal processing from ultrasonic distance stream.
 *
 * Extracts:
 *   - breath rate, tidal depth, I/E ratio
 *   - waveform flattening index (airflow limitation)
 *   - breath-rate variability (BRV)
 *   - movement / micro-arousal detection
 *   - Cheyne-Stokes wax/wane pattern
 */

#ifndef __SIGNAL_PROCESSOR_H__
#define __SIGNAL_PROCESSOR_H__

#include <Arduino.h>
#include "config.h"

struct RespirationMetrics {
    float    breath_rate;           // breaths per minute
    float    tidal_depth;           // 0..1 relative to personal baseline
    float    ie_ratio;              // inspiration time / expiration time
    float    flattening_index;      // 0..1, higher = more flow-limited
    float    brv_score;             // 0..100, coefficient-of-variation based
    uint8_t  apnea_now;             // 1 if no breath detected in last 10s
    uint8_t  cs_pattern;            // Cheyne-Stokes detected
    uint8_t  movement_now;          // micro-arousal this sample
};

class SignalProcessor {
public:
    SignalProcessor();

    void reset();

    /**
     * @brief Push one new distance sample (cm) at fixed 50 Hz.
     */
    void pushSample(float distance_cm);

    /**
     * @brief Compute metrics over the buffered window.
     */
    void computeMetrics(RespirationMetrics *out);

    /**
     * @brief Access internal buffer for model inference.
     */
    const float* getSignalBuffer() const { return dc_removed_; }
    uint16_t getSignalLength() const { return RESPIRATION_BUF_LEN; }

private:
    float raw_[RESPIRATION_BUF_LEN];
    float dc_removed_[RESPIRATION_BUF_LEN];
    float velocity_[RESPIRATION_BUF_LEN];
    float accel_[RESPIRATION_BUF_LEN];
    uint16_t head_;                 // next write index
    bool full_;

    // Baseline tracking for tidal depth normalization
    float baseline_min_;
    float baseline_max_;

    // State machine for breath cycle detection
    enum BreathPhase { EXPIRATION = 0, INSPIRATION = 1 };
    BreathPhase phase_;
    uint32_t last_peak_ms_;
    uint32_t last_valley_ms_;
    uint32_t last_breath_ms_;
    uint8_t  breath_count_window_;

    void updateBaseline();
    void detectBreathCycle(RespirationMetrics *out);
    void computeBRV(RespirationMetrics *out);
    void detectCSR(RespirationMetrics *out);
};

#endif /* __SIGNAL_PROCESSOR_H__ */
