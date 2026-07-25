/**
 * @file ws2812_driver.cpp
 * @brief SPI-based WS2812 driver implementation.
 */

#include "ws2812_driver.h"

// Each GRB bit becomes 3 SPI bits (1.25 us @ 2.4 MHz)
// '1' -> 0b110, '0' -> 0b100
static const uint8_t WS2812_BIT_1 = 0b110;
static const uint8_t WS2812_BIT_0 = 0b100;

WS2812Driver::WS2812Driver(uint8_t data_pin, uint16_t led_count)
    : data_pin_(data_pin), led_count_(led_count), brightness_(255),
      frame_buffer_(nullptr), spi_buffer_(nullptr), spi_buffer_len_(0) {}

WS2812Driver::~WS2812Driver() {
    end();
}

bool WS2812Driver::begin() {
    if (led_count_ == 0) return false;

    frame_buffer_ = (uint8_t *)malloc(led_count_ * 3);
    if (!frame_buffer_) return false;
    memset(frame_buffer_, 0, led_count_ * 3);

    // 24 GRB bits * 3 SPI bits per LED, packed into bytes.
    // Need 9 bytes per LED (24 * 3 = 72 bits = 9 bytes).
    spi_buffer_len_ = led_count_ * 9;
    spi_buffer_ = (uint8_t *)malloc(spi_buffer_len_);
    if (!spi_buffer_) {
        free(frame_buffer_);
        frame_buffer_ = nullptr;
        return false;
    }
    memset(spi_buffer_, 0, spi_buffer_len_);

    SPI.begin();
    // T5AI SPI0 default SCK=P14, MOSI=P16. We use MOSI only.
    SPI.beginTransaction(SPISettings(2400000, MSBFIRST, SPI_MODE0));

    return true;
}

void WS2812Driver::end() {
    SPI.endTransaction();
    SPI.end();
    if (frame_buffer_) {
        free(frame_buffer_);
        frame_buffer_ = nullptr;
    }
    if (spi_buffer_) {
        free(spi_buffer_);
        spi_buffer_ = nullptr;
    }
}

void WS2812Driver::clear() {
    if (frame_buffer_) {
        memset(frame_buffer_, 0, led_count_ * 3);
    }
}

void WS2812Driver::setPixel(uint16_t index, uint8_t r, uint8_t g, uint8_t b) {
    if (!frame_buffer_ || index >= led_count_) return;
    uint8_t *p = &frame_buffer_[index * 3];
    p[0] = g;
    p[1] = r;
    p[2] = b;
}

void WS2812Driver::setPixelHSV(uint16_t index, uint16_t hue, uint8_t sat, uint8_t val) {
    uint8_t r, g, b;
    hsvToRgb(hue, sat, val, &r, &g, &b);
    setPixel(index, r, g, b);
}

void WS2812Driver::setAll(uint8_t r, uint8_t g, uint8_t b) {
    for (uint16_t i = 0; i < led_count_; i++) {
        setPixel(i, r, g, b);
    }
}

void WS2812Driver::setBrightness(uint8_t brightness) {
    brightness_ = brightness;
}

void WS2812Driver::show() {
    if (!frame_buffer_ || !spi_buffer_) return;

    uint8_t out[9];
    for (uint16_t i = 0; i < led_count_; i++) {
        uint8_t *p = &frame_buffer_[i * 3];
        uint8_t g = (p[0] * brightness_) >> 8;
        uint8_t r = (p[1] * brightness_) >> 8;
        uint8_t b = (p[2] * brightness_) >> 8;
        encodePixel(r, g, b, out);
        memcpy(&spi_buffer_[i * 9], out, 9);
    }

    SPI.transfer(spi_buffer_, spi_buffer_len_);
    // WS2812 reset: >=50us low
    delayMicroseconds(60);
}

void WS2812Driver::encodePixel(uint8_t r, uint8_t g, uint8_t b, uint8_t *out) {
    memset(out, 0, 9);
    // Pack 24 GRB bits into 9 bytes, 3 SPI bits per bit.
    uint32_t bits = ((uint32_t)g << 16) | ((uint32_t)r << 8) | b;
    // Write 24 bits; each bit consumes 3 SPI bits.
    for (uint8_t i = 0; i < 24; i++) {
        uint8_t bit_val = (bits >> (23 - i)) & 1;
        uint16_t bit_pos = i * 3;
        uint16_t byte_idx = bit_pos / 8;
        uint8_t bit_shift = 7 - (bit_pos % 8);

        // First encoded bit (always 1)
        out[byte_idx] |= (1 << bit_shift);
        bit_shift = (bit_shift == 0) ? 7 : (bit_shift - 1);
        byte_idx += (bit_shift == 7) ? 1 : 0;

        // Second encoded bit: 1 if bit_val else 0
        if (bit_val) {
            out[byte_idx] |= (1 << bit_shift);
        }
        // Third encoded bit is always 0 (buffer already cleared)
        (void)bit_shift;
    }
}

void WS2812Driver::hsvToRgb(uint16_t h, uint8_t s, uint8_t v, uint8_t *r, uint8_t *g, uint8_t *b) {
    // h in 0..359, s/v in 0..255
    uint8_t region = h / 60;
    uint8_t remainder = (h - (region * 60)) * 255 / 60;
    uint8_t p = (v * (255 - s)) >> 8;
    uint8_t q = (v * (255 - ((s * remainder) >> 8))) >> 8;
    uint8_t t = (v * (255 - ((s * (255 - remainder)) >> 8))) >> 8;

    switch (region) {
        case 0: *r = v; *g = t; *b = p; break;
        case 1: *r = q; *g = v; *b = p; break;
        case 2: *r = p; *g = v; *b = t; break;
        case 3: *r = p; *g = q; *b = v; break;
        case 4: *r = t; *g = p; *b = v; break;
        default: *r = v; *g = p; *b = q; break;
    }
}
