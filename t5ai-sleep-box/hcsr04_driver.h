/**
 * @file hcsr04_driver.h
 * @brief HC-SR04 ultrasonic distance sensor driver for Tuya T5AI-Core.
 *
 * HC-SR04 needs 10us trigger pulse; echo pulse width is proportional to distance.
 * Distance(cm) = pulse_width(us) * 0.034 / 2.
 */

#ifndef __HCSR04_DRIVER_H__
#define __HCSR04_DRIVER_H__

#include <Arduino.h>
#include "config.h"

class HCSR04Driver {
public:
    HCSR04Driver(uint8_t trig_pin, uint8_t echo_pin);

    void begin();

    /**
     * @brief Measure one-way distance in centimeters.
     * @param out_distance_cm Pointer to store result.
     * @return true if measurement valid, false if timeout/out-of-range.
     */
    bool measure(float *out_distance_cm);

    /**
     * @brief Get median of N samples to suppress spike noise.
     */
    bool measureMedian(float *out_distance_cm, uint8_t samples = 5, uint16_t sample_interval_ms = 10);

    static constexpr float SOUND_SPEED_CM_US = 0.0343f;  // cm per microsecond at ~20C
    static constexpr float MAX_DISTANCE_CM   = 250.0f;
    static constexpr float MIN_DISTANCE_CM   = 2.0f;
    static constexpr uint32_t ECHO_TIMEOUT_US = 30000;    // ~5 m max

private:
    uint8_t trig_;
    uint8_t echo_;
    static float quickSelect(float arr[], uint8_t n, uint8_t k);
};

#endif /* __HCSR04_DRIVER_H__ */
