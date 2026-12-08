#ifndef LOCAL_STORAGE_H
#define LOCAL_STORAGE_H

#include <Arduino.h>
#include <Preferences.h>
#include "../../include/system_types.h"

class LocalStorage {
public:
    LocalStorage();
    void begin();
    void queueSosIncident(const SosIncidentPacket& incident);
    bool hasQueuedSos(SosIncidentPacket& outIncident);
    void clearQueuedSos();

private:
    Preferences prefs;
    bool incidentStored;
};

#endif // LOCAL_STORAGE_H
