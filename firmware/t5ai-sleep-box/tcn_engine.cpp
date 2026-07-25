/**
 * @file tcn_engine.cpp
 * @brief TCN inference implementation.
 */

#include "tcn_engine.h"
#include "model_weights.h"
#include <math.h>

TCNEngine::TCNEngine() {
    memset(conv_buf_, 0, sizeof(conv_buf_));
}

uint8_t TCNEngine::infer(const float x[TCN_IN_CHANNELS][TCN_IN_LEN], float out_prob[TCN_OUT_CLASSES]) {
    // Stage 0: project 3 input channels to 8 filters, dilation=1
    causalConv1d(&x[0][0], &conv_buf_[0][0][0], TCN_IN_LEN,
                 conv0_weight, conv0_bias,
                 TCN_IN_CHANNELS, TCN_FILTERS, TCN_KERNEL, 1);
    relu(&conv_buf_[0][0][0], TCN_FILTERS * TCN_IN_LEN);

    const uint16_t dilations[TCN_STAGES] = TCN_DILATIONS;

    for (uint8_t s = 0; s < TCN_STAGES; s++) {
        // Residual block
        causalConv1d(&conv_buf_[s][0][0], &conv_buf_[s + 1][0][0], TCN_IN_LEN,
                     conv_weight[s], conv_bias[s],
                     TCN_FILTERS, TCN_FILTERS, TCN_KERNEL, dilations[s]);
        relu(&conv_buf_[s + 1][0][0], TCN_FILTERS * TCN_IN_LEN);
        residualAdd(&conv_buf_[s + 1][0][0], &conv_buf_[s][0][0], TCN_FILTERS * TCN_IN_LEN);
    }

    float pooled[TCN_FILTERS];
    globalAvgPool(conv_buf_[TCN_STAGES], pooled);

    float logits[TCN_OUT_CLASSES];
    dense(pooled, logits);

    return softmaxArgmax(logits, TCN_OUT_CLASSES);
}

void TCNEngine::causalConv1d(const float *in_buf, float *out_buf, uint16_t len,
                             const float *kernel, const float *bias,
                             uint16_t in_ch, uint16_t out_ch, uint16_t kernel_size,
                             uint16_t dilation) {
    int32_t pad = (kernel_size - 1) * dilation;

    for (uint16_t oc = 0; oc < out_ch; oc++) {
        for (uint16_t t = 0; t < len; t++) {
            float acc = bias ? bias[oc] : 0.0f;
            for (uint16_t ic = 0; ic < in_ch; ic++) {
                const float *k = kernel + ((oc * in_ch + ic) * kernel_size);
                const float *in_ch_buf = in_buf + (ic * len);
                for (uint16_t kidx = 0; kidx < kernel_size; kidx++) {
                    int32_t idx = (int32_t)t - pad + (int32_t)kidx * dilation;
                    if (idx >= 0) {
                        acc += in_ch_buf[idx] * k[kidx];
                    }
                }
            }
            out_buf[(oc * len) + t] = acc;
        }
    }
}

void TCNEngine::relu(float *buf, uint16_t len) {
    for (uint16_t i = 0; i < len; i++) {
        if (buf[i] < 0.0f) buf[i] = 0.0f;
    }
}

void TCNEngine::residualAdd(float *out, const float *res, uint16_t len) {
    for (uint16_t i = 0; i < len; i++) {
        out[i] += res[i];
    }
}

void TCNEngine::globalAvgPool(const float in_buf[TCN_FILTERS][TCN_IN_LEN], float out[TCN_FILTERS]) {
    for (uint16_t c = 0; c < TCN_FILTERS; c++) {
        float sum = 0.0f;
        for (uint16_t t = 0; t < TCN_IN_LEN; t++) {
            sum += in_buf[c][t];
        }
        out[c] = sum / TCN_IN_LEN;
    }
}

void TCNEngine::dense(const float in_vec[TCN_FILTERS], float out_prob[TCN_OUT_CLASSES]) {
    for (uint8_t c = 0; c < TCN_OUT_CLASSES; c++) {
        float acc = dense_bias[c];
        for (uint8_t i = 0; i < TCN_FILTERS; i++) {
            acc += in_vec[i] * dense_weight[i * TCN_OUT_CLASSES + c];
        }
        out_prob[c] = acc;
    }
}

uint8_t TCNEngine::softmaxArgmax(float *logits, uint8_t n) {
    float max_logit = logits[0];
    for (uint8_t i = 1; i < n; i++) {
        if (logits[i] > max_logit) max_logit = logits[i];
    }

    float sum = 0.0f;
    for (uint8_t i = 0; i < n; i++) {
        logits[i] = expf(logits[i] - max_logit);
        sum += logits[i];
    }

    uint8_t argmax = 0;
    float max_p = 0.0f;
    for (uint8_t i = 0; i < n; i++) {
        logits[i] /= sum;
        if (logits[i] > max_p) {
            max_p = logits[i];
            argmax = i;
        }
    }
    return argmax;
}
