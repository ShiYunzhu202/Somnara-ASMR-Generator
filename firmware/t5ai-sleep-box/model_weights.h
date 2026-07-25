/**
 * @file model_weights.h
 * @brief Placeholder weights for the TCN sleep-staging model.
 *
 * IMPORTANT:
 *   Most convolution weights below are placeholders. The firmware therefore
 *   uses heuristic rules plus a lightweight demonstration classifier; it is
 *   not a validated medical sleep-staging model. Replace these arrays with
 *   weights exported from your own trained and independently evaluated model.
 *
 * Weight shapes:
 *   conv0_weight : [TCN_FILTERS][TCN_IN_CHANNELS][TCN_KERNEL] = [8][3][5]
 *   conv0_bias   : [TCN_FILTERS] = [8]
 *   conv_weight[s] : [TCN_FILTERS][TCN_FILTERS][TCN_KERNEL] = [8][8][5]  (s=0..3)
 *   conv_bias[s]   : [TCN_FILTERS] = [8]
 *   dense_weight : [TCN_FILTERS][TCN_OUT_CLASSES] = [8][4]
 *   dense_bias   : [TCN_OUT_CLASSES] = [4]
 */

#ifndef __MODEL_WEIGHTS_H__
#define __MODEL_WEIGHTS_H__

#include <Arduino.h>

// -------------------- Input projection conv --------------------
static const float conv0_weight[8 * 3 * 5] = {
    // Replace with trained values
    0
};

static const float conv0_bias[8] = {0, 0, 0, 0, 0, 0, 0, 0};

// -------------------- Residual TCN blocks --------------------
static const float conv_weight[4][8 * 8 * 5] = {
    {0}, {0}, {0}, {0}
};

static const float conv_bias[4][8] = {
    {0, 0, 0, 0, 0, 0, 0, 0},
    {0, 0, 0, 0, 0, 0, 0, 0},
    {0, 0, 0, 0, 0, 0, 0, 0},
    {0, 0, 0, 0, 0, 0, 0, 0}
};

// -------------------- Classification head --------------------
static const float dense_weight[8 * 4] = {
    0.10f, -0.05f,  0.02f,  0.01f,
    -0.08f,  0.12f, -0.03f,  0.04f,
    0.05f, -0.02f,  0.09f, -0.06f,
    -0.01f,  0.03f, -0.07f,  0.11f,
    0.02f,  0.06f, -0.04f,  0.08f,
    -0.03f,  0.01f,  0.05f, -0.02f,
    0.07f, -0.09f,  0.03f,  0.00f,
    0.04f,  0.02f, -0.06f,  0.10f
};

// Bias tuned so a default flat input tends to classify as LIGHT sleep.
static const float dense_bias[4] = {0.3f, 0.2f, 0.5f, 0.1f};

#endif /* __MODEL_WEIGHTS_H__ */
