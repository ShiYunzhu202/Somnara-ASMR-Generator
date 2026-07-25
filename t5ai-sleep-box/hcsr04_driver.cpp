/**
 * @file hcsr04_driver.cpp
 * @brief HC-SR04 driver implementation using Arduino GPIO primitives.
 */

#include "hcsr04_driver.h"

HCSR04Driver::HCSR04Driver(uint8_t trig_pin, uint8_t echo_pin)
    : trig_(trig_pin), echo_(echo_pin) {}

void HCSR04Driver::begin() {
    pinMode(trig_, OUTPUT);
    pinMode(echo_, INPUT);
    digitalWrite(trig_, LOW);
    delayMicroseconds(5);
}

bool HCSR04Driver::measure(float *out_distance_cm) {
    if (!out_distance_cm) return false;

    // Ensure clean trigger
    digitalWrite(trig_, LOW);
    delayMicroseconds(4);
    digitalWrite(trig_, HIGH);
    delayMicroseconds(10);
    digitalWrite(trig_, LOW);

    // Wait for echo high with timeout
    uint32_t start = micros();
    while (digitalRead(echo_) == LOW) {
        if ((micros() - start) > ECHO_TIMEOUT_US) {
            return false;
        }
    }

    uint32_t echo_start = micros();
    while (digitalRead(echo_) == HIGH) {
        if ((micros() - echo_start) > ECHO_TIMEOUT_US) {
            return false;
        }
    }
    uint32_t echo_end = micros();

    uint32_t pulse_us = echo_end - echo_start;
    float distance = (pulse_us * SOUND_SPEED_CM_US) / 2.0f;

    if (distance < MIN_DISTANCE_CM || distance > MAX_DISTANCE_CM) {
        return false;
    }

    *out_distance_cm = distance;
    return true;
}

bool HCSR04Driver::measureMedian(float *out_distance_cm, uint8_t samples, uint16_t sample_interval_ms) {
    if (samples == 0 || samples > 15 || !out_distance_cm) return false;

    float buf[15];
    uint8_t valid = 0;
    for (uint8_t i = 0; i < samples; i++) {
        if (measure(&buf[valid])) {
            valid++;
        }
        if (i + 1 < samples && sample_interval_ms > 0) {
            delay(sample_interval_ms);
        }
    }

    if (valid == 0) return false;

    *out_distance_cm = quickSelect(buf, valid, valid / 2);
    return true;
}

float HCSR04Driver::quickSelect(float arr[], uint8_t n, uint8_t k) {
    // Simple insertion sort for tiny arrays
    for (uint8_t i = 1; i < n; i++) {
        float key = arr[i];
        int8_t j = i - 1;
        while (j >= 0 && arr[j] > key) {
            arr[j + 1] = arr[j];
            j--;
        }
        arr[j + 1] = key;
    }
    return arr[k];
}
