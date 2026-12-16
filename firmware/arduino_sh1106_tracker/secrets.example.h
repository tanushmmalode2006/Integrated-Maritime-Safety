#ifndef ARDUINO_SH1106_SECRETS_H
#define ARDUINO_SH1106_SECRETS_H

// ==============================================================================
// PUBLIC CONFIGURATION TEMPLATE (SAFE FOR GITHUB)
// ==============================================================================
// Copy this file to "secrets.h" in the same folder before adding your own
// Wi-Fi hotspot credentials, CircuitDigest API key, and emergency numbers.
// Note: "secrets.h" is listed in .gitignore so personal keys stay private.

// Wi-Fi Hotspot / Router Credentials (Leave "" for USB Serial Bridge mode only)
#define SECRET_WIFI_SSID           ""
#define SECRET_WIFI_PASSWORD       ""

// Backend / Dashboard Base URL (Render HTTPS or your local LAN IP, e.g. http://192.168.1.100:5000)
#define SECRET_SERVER_BASE_URL     "https://integrated-maritime-safety.onrender.com"

// CircuitDigest Cloud SMS API (Optional Wi-Fi SOS SMS integration)
#define ENABLE_CIRCUITDIGEST_SMS   false
#define SECRET_CD_API_KEY          "YOUR_CIRCUITDIGEST_API_KEY"
#define SECRET_CD_TEMPLATE_ID      "101"
#define SECRET_CD_MOBILE_NUMBER    "91XXXXXXXXXX"

// SIM800L Offline Cellular Backup (2G SIM: BSNL / Vi / Airtel)
#define ENABLE_SIM800L             true
#define ENABLE_SOS_SMS             true
#define SECRET_EMERGENCY_SMS_NO    "+91XXXXXXXXXX"

#endif // ARDUINO_SH1106_SECRETS_H
