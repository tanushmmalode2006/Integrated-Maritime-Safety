#include "local_storage.h"

LocalStorage::LocalStorage() : incidentStored(false) {}

void LocalStorage::begin() {
    prefs.begin("maritime_store", false);
    incidentStored = prefs.getBool("has_incident", false);
}

void LocalStorage::queueSosIncident(const SosIncidentPacket& incident) {
    prefs.putBytes("sos_packet", &incident, sizeof(SosIncidentPacket));
    prefs.putBool("has_incident", true);
    incidentStored = true;
    Serial.println(F("[NVS Storage] Emergency SOS queued in Non-Volatile Flash memory."));
}

bool LocalStorage::hasQueuedSos(SosIncidentPacket& outIncident) {
    if (!incidentStored) return false;
    size_t len = prefs.getBytes("sos_packet", &outIncident, sizeof(SosIncidentPacket));
    return (len == sizeof(SosIncidentPacket));
}

void LocalStorage::clearQueuedSos() {
    prefs.putBool("has_incident", false);
    incidentStored = false;
}
