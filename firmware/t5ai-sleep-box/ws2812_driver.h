/**
 * @file ws2812_driver.h
 * @brief WS2812 RGB LED ring driver using SPI MOSI for precise timing.
 *
 * WS2812 bit encoding (GRB order):
 *   T0H = 0.4us high, 0.85us low
 *   T1H = 0.8us high, 0.45us low
 *   Reset = >=50us low
 *
 * With SPI at 2.4 MHz, 3 SPI bits ~= 1.25us, mapping:
 *   bit '1' -> 110 (0.83us high, 0.42us low)
 *   bit '0' -> 100 (0.42us high, 0.83us low)
 */

#ifndef __WS2812_DRIVER_H__
#define __WS2812_DRIVER_H__

#include <Arduino.h>
#include <SPI.h>

class WS2812Driver {
public:
    WS2812Driver(uint8_t data_pin, uint16_t led_count);
    ~WS2812Driver();

    bool begin();
    void end();

    void clear();
    void setPixel(uint16_t index, uint8_t r, uint8_t g, uint8_t b);
    void setPixelHSV(uint16_t index, uint16_t hue, uint8_t sat, uint8_t val);
    void setAll(uint8_t r, uint8_t g, uint8_t b);
    void setBrightness(uint8_t brightness);  // 0..255, applied on show()

    void show();

    uint16_t count() const { return led_count_; }

    static void hsvToRgb(uint16_t h, uint8_t s, uint8_t v, uint8_t *r, uint8_t *g, uint8_t *b);

private:
    uint8_t data_pin_;
    uint16_t led_count_;
    uint8_t brightness_;
    uint8_t *frame_buffer_;   // raw RGB values, 3 bytes per LED
    uint8_t *spi_buffer_;     // encoded SPI stream
    size_t   spi_buffer_len_;

    void encodePixel(uint8_t r, uint8_t g, uint8_t b, uint8_t *out);
};

#endif /* __WS2812_DRIVER_H__ */
