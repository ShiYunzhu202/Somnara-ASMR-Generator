/**
 * @file audio_manager.h
 * @brief Audio playback/recording wrapper for T5AI on-board mic & speaker.
 *
 * TuyaOpen Audio API (Arduino):
 *   Audio.begin();
 *   Audio.startRecording();
 *   Audio.read(data, len);
 *   Audio.play(buffer, len);
 *
 * This module also includes procedural generators for pink noise and
 * binaural-like tones so that basic sleep aid works even without SD-card files.
 */

#ifndef __AUDIO_MANAGER_H__
#define __AUDIO_MANAGER_H__

#include <Arduino.h>
#include "config.h"

class AudioManager {
public:
    AudioManager();

    bool begin();
    void end();

    // ------ microphone / cough & snore analysis ------
    bool startRecording();
    void stopRecording();
    /**
     * @brief Process one audio frame and update counters.
     * @return Number of cough-like events detected in this frame.
     */
    uint8_t processAudioFrame();

    uint8_t getCoughCount() const { return cough_count_; }
    void resetCoughCount() { cough_count_ = 0; }

    // ------ speaker output ------
    void playSleepTone(float volume_0_1);       // continuous pink-ish noise
    void playPinkPulse(float volume_0_1);       // short pulse for deep-sleep boost
    void playAlarmTone(uint32_t now_ms);        // alarm pattern
    void playBirdsWake(float volume_0_1);       // chirping synthesis
    void stopPlayback();

    bool isPlaying() const { return playing_; }

private:
    bool recording_;
    bool playing_;
    uint8_t cough_count_;
    int16_t audio_buf_[AUDIO_BUF_SAMPLES];
    uint32_t sample_phase_;

    // Simple 16-bit PCM synthesis helpers
    void fillPinkNoise(int16_t *buf, uint16_t len, float amplitude);
    void fillBirdChirp(int16_t *buf, uint16_t len, float amplitude);
    void fillAlarm(int16_t *buf, uint16_t len, uint32_t now_ms);
    void pushToSpeaker(const int16_t *buf, uint16_t len);

    // Cough detection heuristics
    uint8_t detectCoughFrame(const int16_t *buf, uint16_t len);
    float frameEnergyDb(const int16_t *buf, uint16_t len);
    float frameZcr(const int16_t *buf, uint16_t len);
};

#endif /* __AUDIO_MANAGER_H__ */
