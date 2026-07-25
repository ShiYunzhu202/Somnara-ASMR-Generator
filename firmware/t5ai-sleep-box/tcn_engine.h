/**
 * @file tcn_engine.h
 * @brief Lightweight Temporal Convolutional Network (TCN) inference engine.
 *
 * Architecture:
 *   Input:  [3 channels x TCN_IN_LEN]
 *   4 residual blocks with dilations [1,2,4,8], 8 filters, kernel 5
 *   Global average pooling
 *   Dense: 8 -> 4 classes (WAKE, REM, LIGHT, DEEP)
 *
 * Weights are stored in model_weights.h and should be replaced by a
 * trained model converted to C arrays (e.g. via Python torch -> numpy).
 */

#ifndef __TCN_ENGINE_H__
#define __TCN_ENGINE_H__

#include <Arduino.h>
#include "config.h"

class TCNEngine {
public:
    TCNEngine();

    /**
     * @brief Run inference on a 30s respiration window.
     * @param x Input array [3][TCN_IN_LEN]
     * @param out_prob Output class probabilities [4]
     * @return predicted class index 0..3
     */
    uint8_t infer(const float x[TCN_IN_CHANNELS][TCN_IN_LEN], float out_prob[TCN_OUT_CLASSES]);

private:
    // Buffers
    float conv_buf_[TCN_STAGES + 1][TCN_FILTERS][TCN_IN_LEN];

    void causalConv1d(const float *in_buf, float *out_buf, uint16_t len,
                      const float *kernel, const float *bias,
                      uint16_t in_ch, uint16_t out_ch, uint16_t kernel_size,
                      uint16_t dilation);

    void relu(float *buf, uint16_t len);
    void residualAdd(float *out, const float *res, uint16_t len);
    void globalAvgPool(const float in_buf[TCN_FILTERS][TCN_IN_LEN], float out[TCN_FILTERS]);
    void dense(const float in_vec[TCN_FILTERS], float out_prob[TCN_OUT_CLASSES]);
    uint8_t softmaxArgmax(float *logits, uint8_t n);
};

#endif /* __TCN_ENGINE_H__ */
