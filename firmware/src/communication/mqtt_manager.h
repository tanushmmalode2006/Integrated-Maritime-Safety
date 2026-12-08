#ifndef MQTT_MANAGER_H
#define MQTT_MANAGER_H

#include <Arduino.h>
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class MqttManager {
public:
    typedef void (*AckCallback)(const char* eventId);

    MqttManager();
    void begin(AckCallback ackCb);
    void update();

    bool isConnected();
    bool publishTelemetry(const VesselTelemetry& telemetry);
    bool publishSos(const SosIncidentPacket& sos);

private:
    WiFiClient wifiClient;
    PubSubClient mqttClient;
    AckCallback onAckReceived;
    uint32_t lastReconnectAttemptMs;

    void reconnect();
    static void mqttCallback(char* topic, byte* payload, unsigned int length);
    static MqttManager* instance;
};

#endif // MQTT_MANAGER_H
