/**
 * @file cloud_client.cpp
 * @brief Cloud client implementation using Arduino WiFi + HTTPClient.
 */

#include "cloud_client.h"
#include <string.h>
#include <stdio.h>
#include <stdlib.h>

#if defined(ARDUINO_TUYA_T5AI) || defined(WIFI_H)
  #include <WiFi.h>
  #include <HTTPClient.h>
  #define HAS_WIFI 1
#else
  #define HAS_WIFI 0
#endif

CloudClient::CloudClient() : wifi_connected_(false), last_post_ms_(0) {}

bool CloudClient::connectWiFi(const char *ssid, const char *password, uint32_t timeout_ms) {
#if HAS_WIFI
    if (WiFi.status() == WL_CONNECTED) {
        wifi_connected_ = true;
        return true;
    }

    WiFi.begin(ssid, password);
    uint32_t start = millis();
    while (WiFi.status() != WL_CONNECTED) {
        if (millis() - start > timeout_ms) {
            wifi_connected_ = false;
            return false;
        }
        delay(250);
    }
    wifi_connected_ = true;
    return true;
#else
    (void)ssid;
    (void)password;
    (void)timeout_ms;
    wifi_connected_ = false;
    return false;
#endif
}

bool CloudClient::isConnected() const {
#if HAS_WIFI
    return wifi_connected_ && (WiFi.status() == WL_CONNECTED);
#else
    return wifi_connected_;
#endif
}

bool CloudClient::registerDevice() {
    char body[256];
    snprintf(body, sizeof(body),
             "{\"deviceId\":\"%s\",\"model\":\"T5AI-CORE_V101\",\"version\":\"1.0.0\"}",
             SOMNA_DEVICE_ID);
    return httpPost("/api/device/register", body, nullptr, 0);
}

bool CloudClient::sendTelemetry(const SleepTelemetry &tel) {
    char body[512];
    buildTelemetryJson(tel, body, sizeof(body));
    bool ok = httpPost("/api/device/telemetry", body, nullptr, 0);
    if (ok) last_post_ms_ = millis();
    return ok;
}

bool CloudClient::sendEvent(const char *type, const char *detail_json) {
    char body[512];
    snprintf(body, sizeof(body),
             "{\"deviceId\":\"%s\",\"type\":\"%s\",\"detail\":%s,\"ts\":%llu}",
             SOMNA_DEVICE_ID, type, detail_json, (unsigned long long)millis());
    return httpPost("/api/device/event", body, nullptr, 0);
}

bool CloudClient::fetchCommand(DeviceCommand *cmd) {
    if (!cmd) return false;
    memset(cmd, 0, sizeof(DeviceCommand));

    char response[512];
    char path[128];
    snprintf(path, sizeof(path), "/api/device/command?deviceId=%s", SOMNA_DEVICE_ID);
    if (!httpGet(path, response, sizeof(response))) {
        return false;
    }

    // No pending command: keep the current local sleep scene unchanged.
    if (strstr(response, "\"pending\":true") == nullptr) {
        cmd->valid = false;
        return false;
    }

    // Minimal JSON parsing by keyword search (no JSON lib to save RAM)
    cmd->valid = true;
    if (strstr(response, "\"ledScene\":\"breathe\"")) cmd->led_scene = SCENE_BREATHE_GUIDE;
    else if (strstr(response, "\"ledScene\":\"sunrise\"")) cmd->led_scene = SCENE_SUNRISE;
    else if (strstr(response, "\"ledScene\":\"dusk\"")) cmd->led_scene = SCENE_DUSK;
    else if (strstr(response, "\"ledScene\":\"deep\"")) cmd->led_scene = SCENE_DEEP_BOOST;
    else if (strstr(response, "\"ledScene\":\"alert\"")) cmd->led_scene = SCENE_ALERT;
    else cmd->led_scene = SCENE_OFF;

    if (strstr(response, "\"audioScene\":\"sleep\"")) cmd->audio_scene = AUDIO_SLEEP_SOUND;
    else if (strstr(response, "\"audioScene\":\"birds\"")) cmd->audio_scene = AUDIO_BIRDS_WAKE;
    else if (strstr(response, "\"audioScene\":\"alarm\"")) cmd->audio_scene = AUDIO_ALARM;
    else if (strstr(response, "\"audioScene\":\"pink\"")) cmd->audio_scene = AUDIO_PINK_PULSE;
    else cmd->audio_scene = AUDIO_NONE;

    char *p = strstr(response, "\"volume\":");
    if (p) cmd->audio_volume = atof(p + 9);
    else cmd->audio_volume = 0.3f;

    p = strstr(response, "\"breathTarget\":");
    if (p) cmd->breath_target = atof(p + 15);
    else cmd->breath_target = 6.0f;

    cmd->alarm_enabled = (strstr(response, "\"alarmEnabled\":true") != nullptr);
    return true;
}

void CloudClient::buildTelemetryJson(const SleepTelemetry &tel, char *buf, size_t len) {
    snprintf(buf, len,
        "{"
        "\"deviceId\":\"%s\","
        "\"ts\":%llu,"
        "\"respirationRate\":%.2f,"
        "\"tidalDepth\":%.3f,"
        "\"ieRatio\":%.2f,"
        "\"brvScore\":%.1f,"
        "\"sleepStage\":%u,"
        "\"apneaEvent\":%u,"
        "\"coughCount\":%u,"
        "\"arousalCount\":%u,"
        "\"ahiIndex\":%.2f,"
        "\"csPattern\":%u"
        "}",
        SOMNA_DEVICE_ID,
        (unsigned long long)tel.ts_ms,
        tel.respiration_rate,
        tel.tidal_depth,
        tel.ie_ratio,
        tel.brv_score,
        tel.sleep_stage,
        tel.apnea_event,
        tel.cough_count,
        tel.arousal_count,
        tel.ahi_index,
        tel.cs_pattern);
}

bool CloudClient::httpPost(const char *path, const char *json_body, char *response, size_t response_len) {
#if HAS_WIFI
    if (!isConnected()) return false;

    HTTPClient http;
    char url[256];
    snprintf(url, sizeof(url), "http://%s:%d%s", SOMNA_API_HOST, SOMNA_API_PORT, path);
    http.begin(url);
    http.setTimeout(5000);
    http.addHeader("Content-Type", "application/json");
    int code = http.POST((uint8_t *)json_body, strlen(json_body));
    bool ok = (code == 200 || code == 201);
    if (response && response_len > 0) {
        strncpy(response, http.getString().c_str(), response_len - 1);
        response[response_len - 1] = '\0';
    }
    http.end();
    return ok;
#else
    (void)path;
    (void)json_body;
    (void)response;
    (void)response_len;
    return false;
#endif
}

bool CloudClient::httpGet(const char *path, char *response, size_t response_len) {
#if HAS_WIFI
    if (!isConnected()) return false;

    HTTPClient http;
    char url[256];
    snprintf(url, sizeof(url), "http://%s:%d%s", SOMNA_API_HOST, SOMNA_API_PORT, path);
    http.begin(url);
    http.setTimeout(5000);
    int code = http.GET();
    bool ok = (code == 200);
    if (ok && response && response_len > 0) {
        strncpy(response, http.getString().c_str(), response_len - 1);
        response[response_len - 1] = '\0';
    }
    http.end();
    return ok;
#else
    (void)path;
    (void)response;
    (void)response_len;
    return false;
#endif
}
