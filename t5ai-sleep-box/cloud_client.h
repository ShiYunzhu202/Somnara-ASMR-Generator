/**
 * @file cloud_client.h
 * @brief HTTP client that pushes sleep telemetry to the somna-loop backend.
 */

#ifndef __CLOUD_CLIENT_H__
#define __CLOUD_CLIENT_H__

#include <Arduino.h>
#include "config.h"

struct DeviceCommand {
    bool valid;
    LedScene led_scene;
    AudioScene audio_scene;
    float    audio_volume;
    float    breath_target;
    bool     alarm_enabled;
};

class CloudClient {
public:
    CloudClient();

    bool connectWiFi(const char *ssid, const char *password, uint32_t timeout_ms = 20000);
    bool isConnected() const;

    bool registerDevice();
    bool sendTelemetry(const SleepTelemetry &tel);
    bool sendEvent(const char *type, const char *detail_json);
    bool fetchCommand(DeviceCommand *cmd);

private:
    bool wifi_connected_;
    uint32_t last_post_ms_;

    bool httpPost(const char *path, const char *json_body, char *response, size_t response_len);
    bool httpGet(const char *path, char *response, size_t response_len);
    void buildTelemetryJson(const SleepTelemetry &tel, char *buf, size_t len);
};

#endif /* __CLOUD_CLIENT_H__ */
