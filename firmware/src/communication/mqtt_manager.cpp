#include "mqtt_manager.h"

MqttManager* MqttManager::instance = nullptr;

MqttManager::MqttManager()
    : mqttClient(wifiClient), onAckReceived(nullptr), lastReconnectAttemptMs(0) {
    instance = this;
}

void MqttManager::begin(AckCallback ackCb) {
    onAckReceived = ackCb;
    if (strlen(WIFI_SSID) > 0) {
        WiFi.mode(WIFI_STA);
        WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    }
    mqttClient.setServer(MQTT_SERVER_HOST, MQTT_SERVER_PORT);
    mqttClient.setCallback(mqttCallback);
}

void MqttManager::update() {
    if (strlen(WIFI_SSID) == 0 || WiFi.status() != WL_CONNECTED) return;
    if (!mqttClient.connected()) {
        uint32_t now = millis();
        if (now - lastReconnectAttemptMs > 5000) {
            lastReconnectAttemptMs = now;
            reconnect();
        }
    } else {
        mqttClient.loop();
    }
}

bool MqttManager::isConnected() {
    return mqttClient.connected();
}

void MqttManager::reconnect() {
    String clientId = "ESP32_Boat_" + String(VESSEL_BOAT_ID) + "_" + String(random(0xffff), HEX);
    if (mqttClient.connect(clientId.c_str())) {
        Serial.println(F("[MQTT] Connected to Shore Broker"));
        mqttClient.subscribe(MQTT_TOPIC_ACK, 1);
    }
}

bool MqttManager::publishTelemetry(const VesselTelemetry& telemetry) {
    if (!mqttClient.connected()) return false;

    StaticJsonDocument<384> doc;
    doc["boat_id"] = telemetry.boat_id;
    doc["event_id"] = telemetry.event_id;
    doc["timestamp"] = telemetry.timestamp_iso;
    doc["latitude"] = telemetry.latitude;
    doc["longitude"] = telemetry.longitude;
    doc["speed"] = telemetry.speed_knots;
    doc["heading"] = telemetry.heading_deg;
    doc["altitude"] = telemetry.altitude_m;
    doc["satellites"] = telemetry.satellites;
    doc["hdop"] = telemetry.hdop;
    doc["gps_valid"] = telemetry.gps_valid;

    const char* statusStr = "SAFE";
    if (telemetry.boundary_status == BOUNDARY_STATE_APPROACHING) statusStr = "APPROACHING_YELLOW";
    else if (telemetry.boundary_status == BOUNDARY_STATE_CRITICAL) statusStr = "CRITICAL_RED";
    else if (telemetry.boundary_status == BOUNDARY_STATE_GPS_LOST) statusStr = "GPS_LOST";
    doc["boundary_status"] = statusStr;

    doc["distance_to_boundary_m"] = telemetry.distance_to_boundary_m;
    doc["battery_percentage"] = telemetry.battery_percentage;
    doc["communication_status"] = "CELLULAR_MQTT";

    char buffer[400];
    size_t len = serializeJson(doc, buffer);
    return mqttClient.publish(MQTT_TOPIC_TELEMETRY, buffer, len);
}

bool MqttManager::publishSos(const SosIncidentPacket& sos) {
    if (!mqttClient.connected()) return false;

    StaticJsonDocument<320> doc;
    doc["boat_id"] = sos.boat_id;
    doc["event_id"] = sos.event_id;
    doc["timestamp"] = sos.timestamp_iso;
    doc["latitude"] = sos.latitude;
    doc["longitude"] = sos.longitude;
    doc["emergency_category"] = "VESSEL_DISTRESS";
    doc["gps_valid"] = sos.gps_valid;
    doc["delivery_channel"] = "CELLULAR_MQTT";

    char buffer[350];
    size_t len = serializeJson(doc, buffer);
    return mqttClient.publish(MQTT_TOPIC_SOS, buffer, len);
}

void MqttManager::mqttCallback(char* topic, byte* payload, unsigned int length) {
    if (instance && instance->onAckReceived) {
        StaticJsonDocument<256> doc;
        DeserializationError err = deserializeJson(doc, payload, length);
        if (!err && doc.containsKey("ack_for_event_id")) {
            const char* eventId = doc["ack_for_event_id"];
            instance->onAckReceived(eventId);
        }
    }
}
