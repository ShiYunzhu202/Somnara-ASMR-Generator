/**
 * @file led_scene.h
 * @brief LED scene manager for bio-feedback, sunrise, dusk, and alerts.
 */

#ifndef __LED_SCENE_H__
#define __LED_SCENE_H__

#include <Arduino.h>
#include "ws2812_driver.h"
#include "config.h"

class LedSceneManager {
public:
    LedSceneManager(WS2812Driver *leds);

    void begin();
    void update(uint32_t now_ms);

    void setScene(LedScene scene);
    void setBreathTarget(float rate_bpm);  // closed-loop bio-feedback
    void setSunriseProgress(float progress_0_1);
    void setDuskProgress(float progress_0_1);

private:
    WS2812Driver *leds_;
    LedScene current_scene_;
    uint32_t scene_start_ms_;
    float breath_rate_bpm_;
    float sunrise_progress_;
    float dusk_progress_;

    void renderOff();
    void renderBreatheGuide(uint32_t now_ms);
    void renderSunrise();
    void renderDusk();
    void renderDeepBoost(uint32_t now_ms);
    void renderAlert(uint32_t now_ms);
};

#endif /* __LED_SCENE_H__ */
