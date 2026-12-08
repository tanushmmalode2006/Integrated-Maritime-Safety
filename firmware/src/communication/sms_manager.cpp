#include "sms_manager.h"

SmsManager::SmsManager() : modemSerial(1) {}

void SmsManager::begin() {
    // Pulse SIM800L RST pin if wired (Active LOW reset on SIM800L breakout)
    pinMode(PIN_MODEM_PWRKEY, OUTPUT);
    digitalWrite(PIN_MODEM_PWRKEY, HIGH);
    delay(50);
    digitalWrite(PIN_MODEM_PWRKEY, LOW);
    delay(150);
    digitalWrite(PIN_MODEM_PWRKEY, HIGH);
    delay(1500);

    modemSerial.begin(MODEM_BAUD_RATE, SERIAL_8N1, PIN_MODEM_RX, PIN_MODEM_TX);

    // Basic SIM800L AT initialization
    sendAtCommand("AT", "OK", 1000);
    sendAtCommand("ATE0", "OK", 1000);       // Echo off
    sendAtCommand("AT+CMGF=1", "OK", 1000);  // Text mode
}

bool SmsManager::sendAtCommand(const char* cmd, const char* expectedReply, uint32_t timeoutMs) {
    modemSerial.println(cmd);
    uint32_t start = millis();
    String response = "";

    while (millis() - start < timeoutMs) {
        while (modemSerial.available()) {
            char c = modemSerial.read();
            response += c;
        }
        if (response.indexOf(expectedReply) != -1) {
            return true;
        }
    }
    return false;
}

int SmsManager::getSignalQualityCsq() {
    modemSerial.println("AT+CSQ");
    uint32_t start = millis();
    String response = "";

    while (millis() - start < 1500) {
        while (modemSerial.available()) {
            response += (char)modemSerial.read();
        }
    }

    int idx = response.indexOf("+CSQ: ");
    if (idx != -1) {
        int comma = response.indexOf(',', idx);
        if (comma != -1) {
            String val = response.substring(idx + 6, comma);
            return val.toInt();
        }
    }
    return 99; // Not known or detectable
}

bool SmsManager::sendEmergencySms(const SosIncidentPacket& sos) {
    char cmgsCmd[64];
    snprintf(cmgsCmd, sizeof(cmgsCmd), "AT+CMGS=\"%s\"", EMERGENCY_SMS_RECIPIENT);

    modemSerial.println(cmgsCmd);
    delay(200);

    // Format concise emergency SMS
    char smsBody[160];
    snprintf(smsBody, sizeof(smsBody),
             "SOS DISTRESS ALERT!\nVessel: %s\nEvt: %s\nLat: %.6f, Lon: %.6f\nGPS: %s\nTime: %s",
             sos.boat_id, sos.event_id, sos.latitude, sos.longitude,
             sos.gps_valid ? "VALID" : "LOST", sos.timestamp_iso);

    modemSerial.print(smsBody);
    modemSerial.write(0x1A); // Ctrl+Z to send

    uint32_t start = millis();
    String response = "";
    while (millis() - start < 10000) {
        while (modemSerial.available()) {
            response += (char)modemSerial.read();
        }
        if (response.indexOf("+CMGS:") != -1 || response.indexOf("OK") != -1) {
            Serial.println(F("[SMS] Emergency SMS transmitted successfully!"));
            return true;
        }
    }

    Serial.println(F("[SMS] Emergency SMS delivery failed or timeout."));
    return false;
}
