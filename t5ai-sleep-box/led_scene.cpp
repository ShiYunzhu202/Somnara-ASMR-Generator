/**
 * @file led_scene.cpp
 * @brief LED scene implementation.
 */

#include "led_scene.h"
#include <math.h>

LedSceneManager::LedSceneManager(WS2812Driver *leds)
    : leds_(leds), current_scene_(SCENE_OFF), scene_start_ms_(0),
      breath_rate_bpm_(6.0f), sunrise_progress_(0.0f), dusk_progress_(0.0f) {}

void LedSceneManager::begin() {
    leds_->begin();
    leds_->clear();
    leds_->show();
}

void LedSceneManager::setScene(LedScene scene) {
    if (scene == current_scene_) return;
    current_scene_ = scene;
    scene_start_ms_ = millis();
}

void LedSceneManager::setBreathTarget(float rate_bpm) {
    breath_rate_bpm_ = constrain(rate_bpm, 4.0f, 12.0f);
}

void LedSceneManager::setSunriseProgress(float progress_0_1) {
    sunrise_progress_ = constrain(progress_0_1, 0.0f, 1.0f);
}

void LedSceneManager::setDuskProgress(float progress_0_1) {
    dusk_progress_ = constrain(progress_0_1, 0.0f, 1.0f);
}

void LedSceneManager::update(uint32_t now_ms) {
    switch (current_scene_) {
        case SCENE_OFF: renderOff(); break;
        case SCENE_BREATHE_GUIDE: renderBreatheGuide(now_ms); break;
        case SCENE_SUNRISE: renderSunrise(); break;
        case SCENE_DUSK: renderDusk(); break;
        case SCENE_DEEP_BOOST: renderDeepBoost(now_ms); break;
        case SCENE_ALERT: renderAlert(now_ms); break;
        default: renderOff(); break;
    }
    leds_->show();
}

void LedSceneManager::renderOff() {
    leds_->clear();
}

void LedSceneManager::renderBreatheGuide(uint32_t now_ms) {
    // Sine wave intensity synchronized to target breath rate
    float period_ms = 60000.0f / breath_rate_bpm_;
    float phase = (float)(now_ms % (uint32_t)period_ms) / period_ms;
    float intensity = (sinf(phase * 2.0f * PI - PI / 2.0f) + 1.0f) / 2.0f; // 0..1

    uint8_t bri = (uint8_t)(intensity * 255.0f);
    // Calm blue-cyan
    uint8_t r = bri / 4;
    uint8_t g = bri / 2;
    uint8_t b = bri;

    // Rotate a soft glow around the ring
    uint16_t lit = (uint16_t)(phase * leds_->count()) % leds_->count();
    leds_->clear();
    for (uint16_t i = 0; i < leds_->count(); i++) {
        uint16_t dist = abs((int16_t)i - (int16_t)lit);
        if (dist > leds_->count() / 2) dist = leds_->count() - dist;
        float falloff = fmaxf(0.0f, 1.0f - dist / 4.0f);
        leds_->setPixel(i, (uint8_t)(r * falloff), (uint8_t)(g * falloff), (uint8_t)(b * falloff));
    }
}

void LedSceneManager::renderSunrise() {
    // Deep red (0) -> orange -> warm white -> cold white (1)
    float p = sunrise_progress_;
    uint8_t r, g, b;
    if (p < 0.33f) {
        // deep red -> orange
        float t = p / 0.33f;
        r = 255;
        g = (uint8_t)(128 * t);
        b = 0;
    } else if (p < 0.66f) {
        // orange -> warm white
        float t = (p - 0.33f) / 0.33f;
        r = 255;
        g = (uint8_t)(128 + 127 * t);
        b = (uint8_t)(80 * t);
    } else {
        // warm white -> bright cold white
        float t = (p - 0.66f) / 0.34f;
        r = 255;
        g = (uint8_t)(255 - 30 * t);
        b = (uint8_t)(80 + 175 * t);
    }
    leds_->setBrightness((uint8_t)(50 + 205 * p));
    leds_->setAll(r, g, b);
}

void LedSceneManager::renderDusk() {
    // Bright warm -> amber -> red -> dark red, promoting melatonin
    float p = dusk_progress_;
    uint8_t r = 255;
    uint8_t g = (uint8_t)(200 * (1.0f - p));
    uint8_t b = (uint8_t)(60 * (1.0f - p));
    leds_->setBrightness((uint8_t)(255 * (1.0f - p * 0.85f)));
    leds_->setAll(r, g, b);
}

void LedSceneManager::renderDeepBoost(uint32_t now_ms) {
    // Very dim pink pulse during deep sleep
    uint32_t phase = now_ms % 4000;
    float intensity = (phase < 200) ? (1.0f - phase / 200.0f) : 0.0f;
    uint8_t v = (uint8_t)(intensity * 40.0f);
    leds_->setAll(v, v / 4, v / 2);
}

void LedSceneManager::renderAlert(uint32_t now_ms) {
    // Red flashing
    bool on = ((now_ms / 250) % 2) == 0;
    leds_->setBrightness(255);
    leds_->setAll(on ? 255 : 0, 0, 0);
}
