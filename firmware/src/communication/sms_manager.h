#ifndef SMS_MANAGER_H
#define SMS_MANAGER_H

#include <Arduino.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

class SmsManager {
public:
    SmsManager();
    void begin();
    bool sendEmergencySms(const SosIncidentPacket& sos);
    int getSignalQualityCsq();

private:
    HardwareSerial modemSerial;
    bool sendAtCommand(const char* cmd, const char* expectedReply, uint32_t timeoutMs = 2000);
};

#endif // SMS_MANAGER_H
