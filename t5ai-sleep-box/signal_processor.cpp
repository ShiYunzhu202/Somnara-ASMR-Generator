/**
 * @file signal_processor.cpp
 * @brief Respiration signal processing implementation.
 */

#include "signal_processor.h"
#include <math.h>

SignalProcessor::SignalProcessor()
    : head_(0), full_(false), baseline_min_(9999.0f), baseline_max_(0.0f),
      phase_(EXPIRATION), last_peak_ms_(0), last_valley_ms_(0),
      last_breath_ms_(0), breath_count_window_(0) {
    memset(raw_, 0, sizeof(raw_));
    memset(dc_removed_, 0, sizeof(dc_removed_));
    memset(velocity_, 0, sizeof(velocity_));
    memset(accel_, 0, sizeof(accel_));
}

void SignalProcessor::reset() {
    head_ = 0;
    full_ = false;
    baseline_min_ = 9999.0f;
    baseline_max_ = 0.0f;
    phase_ = EXPIRATION;
    last_peak_ms_ = last_valley_ms_ = last_breath_ms_ = 0;
    breath_count_window_ = 0;
    memset(raw_, 0, sizeof(raw_));
    memset(dc_removed_, 0, sizeof(dc_removed_));
    memset(velocity_, 0, sizeof(velocity_));
    memset(accel_, 0, sizeof(accel_));
}

void SignalProcessor::pushSample(float distance_cm) {
    raw_[head_] = distance_cm;

    // Compute moving DC (exponential moving average, tau ~4s @50Hz => alpha=1/200)
    static float ema_dc = 0.0f;
    if (head_ == 0 && !full_) ema_dc = distance_cm;
    else ema_dc += (distance_cm - ema_dc) * 0.005f;

    dc_removed_[head_] = distance_cm - ema_dc;

    // Velocity and acceleration with central difference
    int16_t prev = (head_ + RESPIRATION_BUF_LEN - 1) % RESPIRATION_BUF_LEN;
    int16_t prev2 = (head_ + RESPIRATION_BUF_LEN - 2) % RESPIRATION_BUF_LEN;
    velocity_[head_] = dc_removed_[head_] - dc_removed_[prev];
    accel_[head_] = dc_removed_[head_] - 2.0f * dc_removed_[prev] + dc_removed_[prev2];

    head_ = (head_ + 1) % RESPIRATION_BUF_LEN;
    if (head_ == 0) full_ = true;
}

void SignalProcessor::computeMetrics(RespirationMetrics *out) {
    if (!out) return;
    memset(out, 0, sizeof(RespirationMetrics));

    updateBaseline();
    detectBreathCycle(out);
    computeBRV(out);
    detectCSR(out);

    // Tidal depth: normalized peak-to-trough over last ~6 breaths (window)
    float amp = baseline_max_ - baseline_min_;
    // Typical chest excursion during sleep: 0.5..2.0 cm. Normalize to 0..1 assuming 2cm max.
    out->tidal_depth = fminf(1.0f, fmaxf(0.0f, amp / 2.0f));

    // Flattening index: ratio of waveform area under peak vs theoretical sinusoid.
    // Simplified: count samples near zero-derivative (plateau) in last 6s.
    uint16_t plateau_samples = 0;
    uint16_t count = full_ ? RESPIRATION_BUF_LEN : head_;
    uint16_t start = full_ ? head_ : 0;
    for (uint16_t i = 0; i < count && i < 300; i++) {  // last 6s
        uint16_t idx = (start + i) % RESPIRATION_BUF_LEN;
        if (fabsf(velocity_[idx]) < (0.05f * amp)) {
            plateau_samples++;
        }
    }
    out->flattening_index = fminf(1.0f, plateau_samples / 150.0f);

    // Movement: sudden acceleration spike
    float max_accel = 0.0f;
    for (uint16_t i = 0; i < count && i < 25; i++) {  // last 0.5s
        uint16_t idx = (start + i) % RESPIRATION_BUF_LEN;
        max_accel = fmaxf(max_accel, fabsf(accel_[idx]));
    }
    out->movement_now = (max_accel > MOVEMENT_THRESHOLD_CM) ? 1 : 0;

    // Apnea: no breath cycle in last APNEA_DURATION_MS
    uint32_t now = millis();
    if ((now - last_breath_ms_) > APNEA_DURATION_MS) {
        out->apnea_now = 1;
        out->breath_rate = 0.0f;
    }
}

void SignalProcessor::updateBaseline() {
    uint16_t count = full_ ? RESPIRATION_BUF_LEN : head_;
    uint16_t start = full_ ? head_ : 0;
    baseline_min_ = 9999.0f;
    baseline_max_ = -9999.0f;
    for (uint16_t i = 0; i < count; i++) {
        uint16_t idx = (start + i) % RESPIRATION_BUF_LEN;
        baseline_min_ = fminf(baseline_min_, raw_[idx]);
        baseline_max_ = fmaxf(baseline_max_, raw_[idx]);
    }
}

void SignalProcessor::detectBreathCycle(RespirationMetrics *out) {
    uint16_t count = full_ ? RESPIRATION_BUF_LEN : head_;
    if (count < 50) return;

    uint16_t start = full_ ? head_ : 0;
    float amp = baseline_max_ - baseline_min_;
    float threshold = amp * 0.25f;
    if (threshold < 0.1f) threshold = 0.1f;

    // Find latest zero-crossing / extrema by scanning backward
    uint16_t latest_peak_idx = 0xFFFF;
    uint16_t latest_valley_idx = 0xFFFF;
    float latest_peak_val = -9999.0f;
    float latest_valley_val = 9999.0f;

    for (uint16_t i = 0; i < count; i++) {
        uint16_t idx = (start + count - 1 - i) % RESPIRATION_BUF_LEN;
        float v = dc_removed_[idx];
        if (v > latest_peak_val && v > threshold) {
            latest_peak_val = v;
            latest_peak_idx = idx;
        }
        if (v < latest_valley_val && v < -threshold) {
            latest_valley_val = v;
            latest_valley_idx = idx;
        }
        if (latest_peak_idx != 0xFFFF && latest_valley_idx != 0xFFFF && i > 75) break;
    }

    uint32_t now = millis();

    // Count breaths by tracking transitions
    static uint16_t last_peak_idx = 0xFFFF;
    static uint16_t last_valley_idx = 0xFFFF;

    if (latest_peak_idx != 0xFFFF && latest_peak_idx != last_peak_idx) {
        if (last_peak_idx != 0xFFFF) {
            uint16_t diff = (latest_peak_idx + RESPIRATION_BUF_LEN - last_peak_idx) % RESPIRATION_BUF_LEN;
            if (diff > 15 && diff < 300) {  // 0.3..6 s => 10..200 bpm valid
                breath_count_window_++;
                last_breath_ms_ = now;
            }
        }
        last_peak_idx = latest_peak_idx;
    }
    if (latest_valley_idx != 0xFFFF) {
        last_valley_idx = latest_valley_idx;
    }

    // Estimate I/E ratio from last peak/valley timing
    if (latest_peak_idx != 0xFFFF && latest_valley_idx != 0xFFFF) {
        // Simple heuristic: inspiration ~ peak-to-next-valley samples
        uint16_t insp_samples = (latest_valley_idx + RESPIRATION_BUF_LEN - latest_peak_idx) % RESPIRATION_BUF_LEN;
        uint16_t exp_samples = (latest_peak_idx + RESPIRATION_BUF_LEN - latest_valley_idx) % RESPIRATION_BUF_LEN;
        if (insp_samples > 0 && exp_samples > 0) {
            out->ie_ratio = fminf(3.0f, (float)insp_samples / (float)exp_samples);
        }
    }

    // Breath rate: count breaths in last 60 seconds (3000 samples)
    // Decimate stale count every ~30s using simple timeout; in production use a ring counter.
    static uint32_t last_rate_update = 0;
    if (now - last_rate_update > 10000) {  // update every 10s
        // Scale window count to per-minute
        out->breath_rate = (float)breath_count_window_ * 6.0f;
        breath_count_window_ = 0;
        last_rate_update = now;
    } else {
        out->breath_rate = (float)breath_count_window_ * 6.0f;
    }
}

void SignalProcessor::computeBRV(RespirationMetrics *out) {
    // Compute coefficient of variation of breath-to-breath intervals (samples).
    // Simplified: use zero-crossing intervals of dc_removed signal.
    uint16_t count = full_ ? RESPIRATION_BUF_LEN : head_;
    uint16_t start = full_ ? head_ : 0;

    int16_t intervals[32];
    uint8_t n = 0;
    uint16_t last_zc = 0;
    int8_t last_sign = 0;

    for (uint16_t i = 1; i < count && n < 32; i++) {
        uint16_t cur = (start + i) % RESPIRATION_BUF_LEN;
        uint16_t prev = (start + i - 1) % RESPIRATION_BUF_LEN;
        int8_t sign = (dc_removed_[cur] > 0.02f) ? 1 : ((dc_removed_[cur] < -0.02f) ? -1 : 0);
        if (last_sign != 0 && sign != 0 && sign != last_sign) {
            if (last_zc != 0) {
                intervals[n++] = (cur + RESPIRATION_BUF_LEN - last_zc) % RESPIRATION_BUF_LEN;
            }
            last_zc = cur;
        }
        if (sign != 0) last_sign = sign;
    }

    if (n < 4) {
        out->brv_score = 50.0f;
        return;
    }

    float mean = 0.0f;
    for (uint8_t i = 0; i < n; i++) mean += intervals[i];
    mean /= n;

    float var = 0.0f;
    for (uint8_t i = 0; i < n; i++) {
        float d = intervals[i] - mean;
        var += d * d;
    }
    var /= n;
    float cv = (mean > 0) ? (sqrtf(var) / mean) : 0.0f;

    // Map CV 0..0.3 -> score 100..0
    out->brv_score = fmaxf(0.0f, 100.0f - cv * 333.0f);
}

void SignalProcessor::detectCSR(RespirationMetrics *out) {
    // Cheyne-Stokes: detect periodic waxing/waning of amplitude over ~30-120s.
    // Use envelope of dc_removed_ (peak amplitude in sliding 5s windows).
    uint16_t count = full_ ? RESPIRATION_BUF_LEN : head_;
    uint16_t start = full_ ? head_ : 0;
    if (count < 600) return;  // need at least 12s

    float envelope[30];
    uint8_t env_len = 0;
    uint16_t window = 100;  // 2s
    for (uint16_t i = 0; i < count - window && env_len < 30; i += window) {
        float peak = 0.0f;
        for (uint16_t j = 0; j < window; j++) {
            uint16_t idx = (start + i + j) % RESPIRATION_BUF_LEN;
            peak = fmaxf(peak, fabsf(dc_removed_[idx]));
        }
        envelope[env_len++] = peak;
    }

    // Count zero crossings of detrended envelope
    float mean_env = 0.0f;
    for (uint8_t i = 0; i < env_len; i++) mean_env += envelope[i];
    mean_env /= env_len;

    uint8_t zc = 0;
    for (uint8_t i = 1; i < env_len; i++) {
        if ((envelope[i-1] - mean_env) * (envelope[i] - mean_env) < 0) zc++;
    }

    // CSR typically 1-3 cycles per minute => 2-6 zero crossings in 30 windows (60s)
    if (zc >= 3 && zc <= 8) {
        out->cs_pattern = 1;
    }
}
