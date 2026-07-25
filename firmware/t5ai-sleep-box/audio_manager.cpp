/**
 * @file audio_manager.cpp
 * @brief Audio manager implementation.
 *
 * NOTE: If your TuyaOpen Arduino installation provides a different Audio class
 * name or method signatures, adjust the calls wrapped in `#ifdef HAS_TUYA_AUDIO`.
 */

#include "audio_manager.h"
#include <math.h>
#include <string.h>

// Use TuyaOpen Audio library if available; otherwise compile a stub.
#if defined(ARDUINO_TUYA_T5AI) || defined(TUYA_AUDIO_H)
  #include <Audio.h>
  #define HAS_TUYA_AUDIO 1
#else
  #define HAS_TUYA_AUDIO 0
#endif

AudioManager::AudioManager()
    : recording_(false), playing_(false), cough_count_(0), sample_phase_(0) {
    memset(audio_buf_, 0, sizeof(audio_buf_));
}

bool AudioManager::begin() {
#if HAS_TUYA_AUDIO
    Audio.begin();
    Audio.setSampleRate(AUDIO_SAMPLE_HZ);
    Audio.setChannels(1);
    Audio.setBitsPerSample(16);
#endif
    return true;
}

void AudioManager::end() {
    stopPlayback();
    stopRecording();
}

bool AudioManager::startRecording() {
#if HAS_TUYA_AUDIO
    Audio.startRecording();
#endif
    recording_ = true;
    return true;
}

void AudioManager::stopRecording() {
#if HAS_TUYA_AUDIO
    Audio.stopRecording();
#endif
    recording_ = false;
}

uint8_t AudioManager::processAudioFrame() {
    if (!recording_) return 0;

#if HAS_TUYA_AUDIO
    int available = Audio.available();
    if (available >= (int)sizeof(audio_buf_)) {
        Audio.read(audio_buf_, sizeof(audio_buf_));
    } else {
        return 0;
    }
#else
    // Stub: fill silence when no audio hardware in test builds
    memset(audio_buf_, 0, sizeof(audio_buf_));
#endif

    return detectCoughFrame(audio_buf_, AUDIO_BUF_SAMPLES);
}

void AudioManager::playSleepTone(float volume_0_1) {
    playing_ = true;
    fillPinkNoise(audio_buf_, AUDIO_BUF_SAMPLES, volume_0_1);
    pushToSpeaker(audio_buf_, AUDIO_BUF_SAMPLES);
}

void AudioManager::playPinkPulse(float volume_0_1) {
    playing_ = true;
    // 50 ms pulse
    uint16_t pulse_len = AUDIO_SAMPLE_HZ / 20;
    int16_t pulse[pulse_len];
    fillPinkNoise(pulse, pulse_len, volume_0_1);
    pushToSpeaker(pulse, pulse_len);
    stopPlayback();
}

void AudioManager::playAlarmTone(uint32_t now_ms) {
    playing_ = true;
    fillAlarm(audio_buf_, AUDIO_BUF_SAMPLES, now_ms);
    pushToSpeaker(audio_buf_, AUDIO_BUF_SAMPLES);
}

void AudioManager::playBirdsWake(float volume_0_1) {
    playing_ = true;
    fillBirdChirp(audio_buf_, AUDIO_BUF_SAMPLES, volume_0_1);
    pushToSpeaker(audio_buf_, AUDIO_BUF_SAMPLES);
}

void AudioManager::stopPlayback() {
#if HAS_TUYA_AUDIO
    Audio.stopPlayback();
#endif
    playing_ = false;
}

// ------------------------------------------------------------------
// Synthesis helpers
// ------------------------------------------------------------------

void AudioManager::fillPinkNoise(int16_t *buf, uint16_t len, float amplitude) {
    // Voss-McCartney pink noise approximation (cheap, good enough for sleep aid)
    static uint32_t white = 12345;
    static float pink = 0.0f;
    static uint32_t last_pos = 0;
    float max_amp = amplitude * 32767.0f * 0.15f;  // keep comfortable level

    for (uint16_t i = 0; i < len; i++) {
        white = (white * 1664525u + 1013904223u);
        int32_t w = (int32_t)white - 2147483648LL;
        float white_f = w / 2147483648.0f;

        // Update pink accumulator at power-of-two boundaries
        uint32_t pos = last_pos + i;
        if ((pos & 0x01) == 0) pink = pink * 0.9f + white_f * 0.1f;
        if ((pos & 0x03) == 0) pink = pink * 0.9f + white_f * 0.1f;
        if ((pos & 0x07) == 0) pink = pink * 0.9f + white_f * 0.1f;

        float out = (white_f + pink) * 0.5f;
        int32_t sample = (int32_t)(out * max_amp);
        buf[i] = (int16_t)constrain(sample, -32768, 32767);
    }
    last_pos += len;
}

void AudioManager::fillBirdChirp(int16_t *buf, uint16_t len, float amplitude) {
    float max_amp = amplitude * 32767.0f * 0.25f;
    for (uint16_t i = 0; i < len; i++) {
        sample_phase_++;
        // Several chirps per second, modulated
        uint32_t ms = sample_phase_ / (AUDIO_SAMPLE_HZ / 1000);
        uint32_t chirp = (ms % 2500);  // chirp every 2.5s
        float env = 0.0f;
        float freq = 0.0f;
        if (chirp < 150) {
            env = sinf(PI * chirp / 150.0f);
            freq = 3000.0f + 2000.0f * (chirp / 150.0f);
        }
        float phase = 2.0f * PI * freq * (sample_phase_ % AUDIO_SAMPLE_HZ) / AUDIO_SAMPLE_HZ;
        int32_t sample = (int32_t)(sinf(phase) * env * max_amp);
        buf[i] = (int16_t)constrain(sample, -32768, 32767);
    }
}

void AudioManager::fillAlarm(int16_t *buf, uint16_t len, uint32_t now_ms) {
    float max_amp = 32767.0f * 0.4f;
    bool beep_on = ((now_ms / 500) % 2) == 0;
    for (uint16_t i = 0; i < len; i++) {
        sample_phase_++;
        float phase = 2.0f * PI * 1000.0f * (sample_phase_ % AUDIO_SAMPLE_HZ) / AUDIO_SAMPLE_HZ;
        int32_t sample = (int32_t)(sinf(phase) * max_amp * (beep_on ? 1.0f : 0.0f));
        buf[i] = (int16_t)constrain(sample, -32768, 32767);
    }
}

void AudioManager::pushToSpeaker(const int16_t *buf, uint16_t len) {
#if HAS_TUYA_AUDIO
    Audio.write((const uint8_t *)buf, len * sizeof(int16_t));
#else
    (void)buf;
    (void)len;
#endif
}

// ------------------------------------------------------------------
// Cough detection
// ------------------------------------------------------------------

uint8_t AudioManager::detectCoughFrame(const int16_t *buf, uint16_t len) {
    float energy = frameEnergyDb(buf, len);
    float zcr = frameZcr(buf, len);

    // Cough: high-energy impulsive burst with moderate ZCR
    if (energy > COUGH_ENERGY_DB && zcr > COUGH_ZCR_THRESHOLD && zcr < 0.65f) {
        // Simple debounce: only count once per 300 ms
        static uint32_t last_cough_ms = 0;
        uint32_t now = millis();
        if (now - last_cough_ms > 300) {
            cough_count_++;
            last_cough_ms = now;
            return 1;
        }
    }
    return 0;
}

float AudioManager::frameEnergyDb(const int16_t *buf, uint16_t len) {
    if (len == 0) return -999.0f;
    double sum = 0.0;
    for (uint16_t i = 0; i < len; i++) {
        sum += (double)buf[i] * (double)buf[i];
    }
    double rms = sqrt(sum / len);
    if (rms < 1.0) rms = 1.0;
    return 20.0f * log10f(rms / 32768.0f) + 96.0f;  // approximate dB SPL
}

float AudioManager::frameZcr(const int16_t *buf, uint16_t len) {
    if (len < 2) return 0.0f;
    uint16_t zc = 0;
    for (uint16_t i = 1; i < len; i++) {
        if ((buf[i] >= 0 && buf[i-1] < 0) || (buf[i] < 0 && buf[i-1] >= 0)) {
            zc++;
        }
    }
    return (float)zc / (float)(len - 1);
}
