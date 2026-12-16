/**
 * ==============================================================================
 *  INTEGRATED SAFETY & FISHING ADVISORY SYSTEM - FINAL COMPLETE FIRMWARE
 *  ESP32 (38-Pin) + NEO-6M GPS + SH1106 OLED + SIM800L + DHT11 + HC-SR04
 *  + Piezo Buzzer + KCD1-104 SOS Switch + Offline PFZ Guidance & Geofencing
 *  Developed by: The National Institute of Engineering (NIE), Mysuru - Dept of ECE
 * ==============================================================================
 *
 *  REQUIRED ARDUINO IDE LIBRARIES (Install from Arduino Library Manager):
 *   1. TinyGPSPlus (by Mikal Hart)
 *   2. U8g2        (by oliver)
 *   3. Built-in ESP32 Core libraries: Wire, WiFi, WiFiClientSecure, HTTPClient, Preferences
 *
 *  COMPLETE PIN WIRING:
 *   - SH1106 128x64 OLED : VCC=3V3, GND=GND, SDA=G21, SCL=G22 (I2C 0x3C)
 *   - u-blox NEO-6M GPS  : VCC=VIN(5V)/3V3, GND=GND, TX->G16 (RX2), RX->G17 (TX2)
 *   - SIMCom SIM800L     : VCC=Ext 3.7-4.2V (2A), GND=Common GND, TXD->G26, RXD->G27, RST->G25
 *   - HC-SR04 Ultrasonic : VCC=VIN(5V), GND=GND, TRIG->G5, ECHO->G18 (1k/2k divider)
 *   - DHT11 Temp/Humid   : VCC=3V3, GND=GND, DATA->G4
 *   - Piezo Buzzer       : (+)->G13, (-)->GND
 *   - KCD1-104 Switch    : Pin1->G33, Pin2->GND (Active LOW triggers SOS)
 *   - Built-in Controls  : BOOT Button=G0 (Push SOS), Blue LED=G2 (Status)
 * ==============================================================================
 */

#include <Arduino.h>
#include <TinyGPS++.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <math.h>

// Load local confidential configuration if present, otherwise fall back to safe template
#if __has_include("secrets.h")
  #include "secrets.h"
#else
  #include "secrets.example.h"
#endif

// ==============================================================================
// 1. CONFIGURATION (WI-FI / LIVE WEBSITE / CIRCUITDIGEST SMS / SIM800L)
// ==============================================================================
#define VESSEL_BOAT_ID          "LIVE_HW_01"
#define VESSEL_NAME             "NIE Live Hardware"
#define HARDWARE_DEVICE_ID      "ESP32-SH1106-NEO6M-SIM800L"

const char* WIFI_SSID           = SECRET_WIFI_SSID;
const char* WIFI_PASSWORD       = SECRET_WIFI_PASSWORD;
const char* SERVER_BASE_URL     = SECRET_SERVER_BASE_URL;
const char* CD_API_KEY          = SECRET_CD_API_KEY;
const char* CD_TEMPLATE_ID      = SECRET_CD_TEMPLATE_ID;
const char* CD_MOBILE_NUMBER    = SECRET_CD_MOBILE_NUMBER;
const char* EMERGENCY_SMS_NO    = SECRET_EMERGENCY_SMS_NO;

// ==============================================================================
// 2. HARDWARE PINS & TUNING
// ==============================================================================
#define GPS_RX                  16   // ESP32 G16 <- NEO-6M TX
#define GPS_TX                  17   // ESP32 G17 -> NEO-6M RX
#define OLED_SDA                21   // I2C SDA
#define OLED_SCL                22   // I2C SCL
#define SIM_RX                  26   // ESP32 G26 <- SIM800L TXD
#define SIM_TX                  27   // ESP32 G27 -> SIM800L RXD
#define SIM_RST                 25   // SIM800L RST

#define PIN_SOS_BUTTON          0    // Built-in BOOT Button (Active LOW)
#define PIN_SOS_SWITCH          33   // KCD1-104 Rocker Switch (G33 <-> GND)
#define PIN_STATUS_LED          2    // Built-in Blue LED
#define PIN_BUZZER              13   // Piezo Buzzer (+)->G13, (-)->GND
#define PIN_DHT11               4    // DHT11 DATA -> G4
#define PIN_US_TRIG             5    // HC-SR04 TRIG -> G5
#define PIN_US_ECHO             18   // HC-SR04 ECHO -> G18

#define OBSTACLE_ALERT_CM       25.0 // Collision alert threshold (< 25 cm sustained)
#define OBSTACLE_DEBOUNCE_COUNT 2    // Require 2 consecutive readings < 25 cm
#define BUZZER_DEFAULT_HIGH     false // Most 3-pin buzzer modules are Active-LOW (LOW=ON, HIGH=OFF). Click "FLIP BUZZER POLARITY" on website if yours is Active-HIGH!
#define YELLOW_BUFFER_METERS    1000.0
#define HYSTERESIS_SAMPLES      3
#define TELEMETRY_INTERVAL_MS   3000
#define SIM_POLL_INTERVAL_MS    15000
#define SENSOR_POLL_INTERVAL_MS 2000

// ==============================================================================
// 3. HARDWARE OBJECTS, GEOFENCE POLYGON & GLOBAL STATE
// ==============================================================================
TinyGPSPlus gps;
HardwareSerial GPS(2);
HardwareSerial SIM(1);
U8G2_SH1106_128X64_NONAME_F_HW_I2C u8g2(U8G2_R0, U8X8_PIN_NONE);

enum BoundaryState {
  STATE_SAFE = 0,
  STATE_APPROACHING = 1,
  STATE_CRITICAL = 2,
  STATE_GPS_LOST = 3
};

struct GeoPoint {
  double lat;
  double lon;
};

// South Karnataka / Mangalore Coastal Safe Zone (Synthetic Test Polygon for Prototype)
const int SAFE_POLY_POINTS = 6;
const GeoPoint SAFE_ZONE[SAFE_POLY_POINTS] = {
  { 12.75, 74.75 },
  { 12.75, 74.50 },
  { 13.15, 74.45 },
  { 13.15, 74.70 },
  { 12.85, 74.83 },
  { 12.75, 74.75 }
};

BoundaryState currentBoundary = STATE_GPS_LOST;
BoundaryState candidateBoundary = STATE_GPS_LOST;
int candidateCount = 0;
double lastDistMeters = -1.0;

// SIM800L State
bool simAtReady = false;
bool simInserted = false;
bool simRegistered = false;
int simCsq = 99;
char simRegText[24] = "INIT";
char simOperator[28] = "N/A";

// SOS & Switch State
bool sosActive = false;
bool sosSmsSent = false;
char activeSosId[36] = "";
bool lastBtnState = HIGH;
bool lastSwitchState = HIGH;
bool sosSwitchOn = false;

// Environmental & Obstacle Sensors + Buzzer State
float dhtTempC = 0.0f;
float dhtHumidity = 0.0f;
bool dhtOk = false;
float ultrasonicCm = -1.0f;
bool obstacleAlert = false;
int obstacleConsecutive = 0;
bool obstacleBuzzerEnabled = true;
bool buzzerActive = false;
bool buzzerMuted = false;
bool buzzerActiveHigh = BUZZER_DEFAULT_HIGH;
bool buzzerPinState = false;

// Offline-Cached Fisherman PFZ Target (stored in ESP32 NVS Flash for offshore use)
Preferences pfzPrefs;
bool pfzHasTarget = false;
double pfzTargetLat = 0.0;
double pfzTargetLon = 0.0;
char pfzTargetSector[28] = "INCOIS ZONE";
bool pfzSeaSafe = true;
double pfzLiveDistNm = -1.0;
int pfzLiveBearing = 0;
char pfzLiveDir[12] = "--";
char pfzLiveTurn[18] = "CHECK COMPASS";
char pfzHint[32] = "PFZ:--";
uint32_t pfzPopupUntilMs = 0;
uint8_t pfzChimeBeepsLeft = 0;
uint32_t lastPfzChimeMs = 0;

// Timers & GPS Auto-Scan
char lastNmeaLine[96] = "";
char currentNmeaBuf[96] = "";
uint8_t nmeaIdx = 0;

uint32_t lastOledMs = 0;
uint32_t lastTelemetryMs = 0;
uint32_t lastSimCheckMs = 0;
uint32_t lastWifiRetryMs = 0;
uint32_t lastSensorPollMs = 0;
uint32_t lastBuzzerToggleMs = 0;
uint32_t lastLedMs = 0;
bool ledState = false;
uint32_t lastGpsProbeMs = 0;
uint8_t gpsProbeAttempts = 0;

// ==============================================================================
// 4. OFFLINE GEOFENCING & PFZ DIRECTION ENGINE (WORKS 100% WITHOUT INTERNET)
// ==============================================================================
double haversineMeters(double lat1, double lon1, double lat2, double lon2) {
  const double R = 6371000.0;
  double dLat = (lat2 - lat1) * M_PI / 180.0;
  double dLon = (lon2 - lon1) * M_PI / 180.0;
  double a = sin(dLat / 2.0) * sin(dLat / 2.0) +
             cos(lat1 * M_PI / 180.0) * cos(lat2 * M_PI / 180.0) *
             sin(dLon / 2.0) * sin(dLon / 2.0);
  return R * 2.0 * atan2(sqrt(a), sqrt(1.0 - a));
}

double bearingDegrees(double lat1, double lon1, double lat2, double lon2) {
  double phi1 = lat1 * M_PI / 180.0;
  double phi2 = lat2 * M_PI / 180.0;
  double dLon = (lon2 - lon1) * M_PI / 180.0;
  double y = sin(dLon) * cos(phi2);
  double x = cos(phi1) * sin(phi2) - sin(phi1) * cos(phi2) * cos(dLon);
  return fmod((atan2(y, x) * 180.0 / M_PI) + 360.0, 360.0);
}

void savePfzTarget(double lat, double lon, const char* sector, bool safe, bool popupAlert) {
  if (lat == 0.0 && lon == 0.0) return;
  bool changed = (!pfzHasTarget || fabs(pfzTargetLat - lat) > 0.0005 || fabs(pfzTargetLon - lon) > 0.0005);
  pfzHasTarget = true;
  pfzTargetLat = lat;
  pfzTargetLon = lon;
  pfzSeaSafe = safe;
  if (sector && strlen(sector) > 0) {
    strncpy(pfzTargetSector, sector, sizeof(pfzTargetSector) - 1);
    pfzTargetSector[sizeof(pfzTargetSector) - 1] = '\0';
  }
  pfzPrefs.putBool("has", true);
  pfzPrefs.putDouble("lat", pfzTargetLat);
  pfzPrefs.putDouble("lon", pfzTargetLon);
  pfzPrefs.putString("sec", pfzTargetSector);
  pfzPrefs.putBool("safe", pfzSeaSafe);

  if (popupAlert || changed) {
    pfzPopupUntilMs = millis() + 10000UL;
    if (popupAlert) pfzChimeBeepsLeft = 4; // Gentle 2-beep chime
  }
}

void updateOfflinePfzVector(bool gpsValid, double lat, double lon, double headingDeg) {
  if (!pfzHasTarget || !gpsValid) {
    pfzLiveDistNm = -1.0;
    return;
  }
  double meters = haversineMeters(lat, lon, pfzTargetLat, pfzTargetLon);
  pfzLiveDistNm = meters / 1852.0;
  double brg = bearingDegrees(lat, lon, pfzTargetLat, pfzTargetLon);
  pfzLiveBearing = ((int)round(brg)) % 360;

  static const char* DIRS[8] = {"NORTH", "N-EAST", "EAST", "S-EAST", "SOUTH", "S-WEST", "WEST", "N-WEST"};
  static const char* CODES[8] = {"N", "NE", "E", "SE", "S", "SW", "W", "NW"};
  int idx = ((int)round(brg / 45.0)) % 8;
  strncpy(pfzLiveDir, DIRS[idx], sizeof(pfzLiveDir) - 1);
  pfzLiveDir[sizeof(pfzLiveDir) - 1] = '\0';

  double diff = fmod((brg - headingDeg + 540.0), 360.0) - 180.0;
  if (fabs(diff) <= 20.0) strncpy(pfzLiveTurn, "GO STRAIGHT", sizeof(pfzLiveTurn));
  else if (diff > 0.0) snprintf(pfzLiveTurn, sizeof(pfzLiveTurn), "TURN RIGHT %dd", (int)round(diff));
  else snprintf(pfzLiveTurn, sizeof(pfzLiveTurn), "TURN LEFT %dd", (int)round(-diff));

  double etaH = pfzLiveDistNm / 8.0;
  snprintf(pfzHint, sizeof(pfzHint), "PFZ:%s %.1fNM ~%.1fh", CODES[idx], pfzLiveDistNm, etaH);
}

bool pointInPolygon(double lat, double lon) {
  bool inside = false;
  for (int i = 0, j = SAFE_POLY_POINTS - 1; i < SAFE_POLY_POINTS; j = i++) {
    double xi = SAFE_ZONE[i].lon, yi = SAFE_ZONE[i].lat;
    double xj = SAFE_ZONE[j].lon, yj = SAFE_ZONE[j].lat;
    bool intersect = ((yi > lat) != (yj > lat)) &&
                     (lon < (xj - xi) * (lat - yi) / ((yj - yi) + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

double minDistanceToBoundary(double lat, double lon) {
  double minD = 1e9;
  for (int i = 0; i < SAFE_POLY_POINTS - 1; i++) {
    double vLat = SAFE_ZONE[i].lat, vLon = SAFE_ZONE[i].lon;
    double wLat = SAFE_ZONE[i + 1].lat, wLon = SAFE_ZONE[i + 1].lon;
    double dLat = wLat - vLat, dLon = wLon - vLon;
    double denom = dLat * dLat + dLon * dLon;
    double t = denom > 0 ? ((lat - vLat) * dLat + (lon - vLon) * dLon) / denom : 0.0;
    if (t < 0.0) t = 0.0;
    if (t > 1.0) t = 1.0;
    double d = haversineMeters(lat, lon, vLat + t * dLat, vLon + t * dLon);
    if (d < minD) minD = d;
  }
  return minD;
}

const char* boundaryStateStr(BoundaryState st) {
  switch (st) {
    case STATE_SAFE: return "SAFE";
    case STATE_APPROACHING: return "APPROACHING_YELLOW";
    case STATE_CRITICAL: return "CRITICAL_RED";
    default: return "GPS_LOST";
  }
}

void evaluateLocalGeofence(bool gpsValid, double lat, double lon) {
  BoundaryState raw;
  if (!gpsValid) {
    raw = STATE_GPS_LOST;
    lastDistMeters = -1.0;
  } else if (lon >= 74.82) {
    // Inland / Dock / College Lab (East of coastline) — never fire offshore border siren!
    raw = STATE_SAFE;
    lastDistMeters = minDistanceToBoundary(lat, lon);
  } else {
    bool inside = pointInPolygon(lat, lon);
    lastDistMeters = minDistanceToBoundary(lat, lon);
    if (!inside && lon < 74.55) {
      // Crossed seaward into Western Exclusion zone
      raw = STATE_CRITICAL;
    } else if (!inside) {
      // Near coastal boundary edge
      raw = STATE_APPROACHING;
    } else if (lastDistMeters <= YELLOW_BUFFER_METERS && lon < 74.65) {
      // Inside safe zone but approaching western sea border
      raw = STATE_APPROACHING;
    } else {
      raw = STATE_SAFE;
    }
  }

  if (raw == currentBoundary) {
    candidateCount = 0;
  } else if (raw == candidateBoundary) {
    candidateCount++;
    if (candidateCount >= HYSTERESIS_SAMPLES) {
      currentBoundary = raw;
      candidateCount = 0;
    }
  } else {
    candidateBoundary = raw;
    candidateCount = 1;
  }
}

// ==============================================================================
// 5. SIM800L AT DIAGNOSTICS & OFFLINE EMERGENCY SMS
// ==============================================================================
String sendSimAt(const char* cmd, uint32_t timeoutMs = 450) {
  int drain = 0;
  while (SIM.available() && drain++ < 256) SIM.read();
  SIM.println(cmd);
  uint32_t start = millis();
  String resp = "";
  resp.reserve(128);
  while (millis() - start < timeoutMs) {
    int readCount = 0;
    while (SIM.available() && readCount++ < 128 && (millis() - start < timeoutMs)) {
      char c = (char)SIM.read();
      if (resp.length() < 200) resp += c;
    }
    if (resp.indexOf("OK") != -1 || resp.indexOf("ERROR") != -1) break;
    delay(5);
  }
  return resp;
}

void pollSim800L() {
  if (!ENABLE_SIM800L) return;
  String r = sendSimAt("AT", 350);
  simAtReady = (r.indexOf("OK") != -1);

  if (!simAtReady) {
    simInserted = false;
    simRegistered = false;
    simCsq = 99;
    strncpy(simRegText, "MODEM_OFFLINE", sizeof(simRegText));
    strncpy(simOperator, "N/A", sizeof(simOperator));
    return;
  }

  sendSimAt("ATE0", 250);
  String cpin = sendSimAt("AT+CPIN?", 400);
  simInserted = (cpin.indexOf("READY") != -1);

  String csqR = sendSimAt("AT+CSQ", 400);
  int idx = csqR.indexOf("+CSQ:");
  if (idx != -1) {
    int comma = csqR.indexOf(',', idx);
    if (comma != -1) simCsq = csqR.substring(idx + 5, comma).toInt();
  }

  String creg = sendSimAt("AT+CREG?", 400);
  int cIdx = creg.indexOf("+CREG:");
  if (cIdx != -1) {
    int comma = creg.indexOf(',', cIdx);
    if (comma != -1) {
      int stat = creg.substring(comma + 1).toInt();
      simRegistered = (stat == 1 || stat == 5);
      if (stat == 1) strncpy(simRegText, "REGISTERED_HOME", sizeof(simRegText));
      else if (stat == 5) strncpy(simRegText, "ROAMING", sizeof(simRegText));
      else if (stat == 2) strncpy(simRegText, "SEARCHING", sizeof(simRegText));
      else strncpy(simRegText, "NO_NETWORK", sizeof(simRegText));
    }
  }

  String cops = sendSimAt("AT+COPS?", 450);
  int q1 = cops.indexOf('"');
  int q2 = cops.indexOf('"', q1 + 1);
  if (q1 != -1 && q2 > q1) {
    String op = cops.substring(q1 + 1, q2);
    op.replace("\"", "");
    op.replace("\\", "");
    op.trim();
    strncpy(simOperator, op.c_str(), sizeof(simOperator) - 1);
    simOperator[sizeof(simOperator) - 1] = '\0';
  }
}

bool sendSosSms(double lat, double lon, bool gpsValid) {
  if (!ENABLE_SIM800L || !ENABLE_SOS_SMS || !simAtReady || !simInserted) return false;
  sendSimAt("AT+CMGF=1", 500);
  char cmd[64];
  snprintf(cmd, sizeof(cmd), "AT+CMGS=\"%s\"", EMERGENCY_SMS_NO);
  SIM.println(cmd);
  delay(250);

  char msg[160];
  snprintf(msg, sizeof(msg),
           "ICG SOS! Boat:%s Lat:%.5f Lon:%.5f GPS:%s ID:%s",
           VESSEL_BOAT_ID, lat, lon, gpsValid ? "LOCKED" : "LOST", activeSosId);
  SIM.print(msg);
  SIM.write(0x1A);

  uint32_t start = millis();
  String resp = "";
  while (millis() - start < 5000) {
    while (SIM.available()) resp += (char)SIM.read();
    if (resp.indexOf("+CMGS:") != -1 || resp.indexOf("OK") != -1) return true;
  }
  return false;
}

// ==============================================================================
// 6. CLOUD TELEMETRY (RENDER/LOCALHOST), CIRCUITDIGEST SMS & SERIAL COMMANDS
// ==============================================================================
// Forward declarations
void executeHardwareCommand(String cmd);
void pumpGpsStream();

void pumpGpsStream() {
  int maxRead = 1536;
  while (GPS.available() && maxRead-- > 0) {
    char c = (char)GPS.read();
    gps.encode(c);
    if (c == '$') {
      nmeaIdx = 0;
    }
    if (c == '\r' || c == '\n') {
      if (nmeaIdx > 10) {
        currentNmeaBuf[nmeaIdx] = '\0';
        if (strncmp(currentNmeaBuf, "$GPGGA", 6) == 0 ||
            strncmp(currentNmeaBuf, "$GNGGA", 6) == 0 ||
            strncmp(currentNmeaBuf, "$GPRMC", 6) == 0 ||
            strncmp(currentNmeaBuf, "$GNRMC", 6) == 0) {
          strncpy(lastNmeaLine, currentNmeaBuf, sizeof(lastNmeaLine) - 1);
          lastNmeaLine[sizeof(lastNmeaLine) - 1] = '\0';
        }
      }
      nmeaIdx = 0;
    } else if (c >= 32 && c <= 126 && c != '"' && c != '\\') {
      if (nmeaIdx < sizeof(currentNmeaBuf) - 1) {
        currentNmeaBuf[nmeaIdx++] = c;
      }
    }
  }
}

bool postToServer(const char* endpointPath, const String& jsonPayload) {
  if (WiFi.status() != WL_CONNECTED || strlen(SERVER_BASE_URL) < 8) return false;

  String fullUrl = String(SERVER_BASE_URL) + endpointPath;
  HTTPClient http;
  WiFiClientSecure secureClient;

  if (fullUrl.startsWith("https://")) {
    secureClient.setInsecure();
    http.begin(secureClient, fullUrl);
  } else {
    http.begin(fullUrl);
  }

  http.setTimeout(10000);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.addHeader("Content-Type", "application/json");
  pumpGpsStream();
  int code = http.POST(jsonPayload);
  pumpGpsStream();
  bool ok = (code >= 200 && code < 300);

  if (ok) {
    String respBody = http.getString();
    int pfzKey = respBody.indexOf("\"pfz_short\":\"");
    if (pfzKey != -1) {
      int valStart = pfzKey + 13;
      int valEnd = respBody.indexOf('"', valStart);
      if (valEnd > valStart) {
        String extracted = respBody.substring(valStart, valEnd);
        extracted.trim();
        strncpy(pfzHint, extracted.c_str(), sizeof(pfzHint) - 1);
        pfzHint[sizeof(pfzHint) - 1] = '\0';
      }
    }

    int latKey = respBody.indexOf("\"lat\":");
    int lonKey = respBody.indexOf("\"lon\":");
    if (latKey != -1 && lonKey != -1) {
      double tLat = respBody.substring(latKey + 6).toDouble();
      double tLon = respBody.substring(lonKey + 6).toDouble();
      if (tLat != 0.0 && tLon != 0.0) {
        String secStr = "INCOIS ZONE";
        int secKey = respBody.indexOf("\"sector\":\"");
        if (secKey != -1) {
          int sStart = secKey + 10;
          int sEnd = respBody.indexOf('"', sStart);
          if (sEnd > sStart) secStr = respBody.substring(sStart, sEnd);
        }
        bool isSafe = respBody.indexOf("\"safe\":false") == -1;
        bool alertNow = respBody.indexOf("\"alert_now\":true") != -1;
        savePfzTarget(tLat, tLon, secStr.c_str(), isSafe, alertNow);
      }
    }

    int cmdKey = respBody.indexOf("\"hw_cmd\":\"");
    if (cmdKey != -1) {
      int cStart = cmdKey + 10;
      int cEnd = respBody.indexOf('"', cStart);
      if (cEnd > cStart) {
        String cmdStr = respBody.substring(cStart, cEnd);
        cmdStr.trim();
        if (cmdStr.length() > 0) {
          Serial.printf("[WIFI CMD] Executing remote command -> %s\n", cmdStr.c_str());
          executeHardwareCommand(cmdStr);
        }
      }
    }
    Serial.printf("[HTTP] Live data pushed -> %s (%d)\n", endpointPath, code);
  } else {
    Serial.printf("[HTTP] POST %s -> code %d\n", fullUrl.c_str(), code);
  }
  http.end();
  return ok;
}

bool sendCircuitDigestSms(bool gpsValid, double lat, double lon) {
  if (!ENABLE_CIRCUITDIGEST_SMS || WiFi.status() != WL_CONNECTED || strlen(CD_API_KEY) < 5) {
    return false;
  }

  String mobile = String(CD_MOBILE_NUMBER);
  mobile.replace("+", "");
  mobile.trim();

  const char* var1 = "Boat LIVEHW01 SOS";
  char var2[32];
  if (gpsValid) {
    char latHemi = (lat >= 0) ? 'N' : 'S';
    char lonHemi = (lon >= 0) ? 'E' : 'W';
    double aLat = fabs(lat), aLon = fabs(lon);
    int latDeg = (int)aLat, latFrac = (int)round((aLat - latDeg) * 10000.0);
    if (latFrac >= 10000) { latDeg++; latFrac -= 10000; }
    int lonDeg = (int)aLon, lonFrac = (int)round((aLon - lonDeg) * 10000.0);
    if (lonFrac >= 10000) { lonDeg++; lonFrac -= 10000; }
    snprintf(var2, sizeof(var2), "%dd%04d%c %dd%04d%c", latDeg, latFrac, latHemi, lonDeg, lonFrac, lonHemi);
  } else {
    snprintf(var2, sizeof(var2), "GPS Searching SOS Alert");
  }

  String url = String("https://www.circuitdigest.cloud/api/v1/send_sms?ID=") + CD_TEMPLATE_ID;
  String body = String("{\"mobiles\":\"") + mobile + "\",\"var1\":\"" + var1 + "\",\"var2\":\"" + var2 + "\"}";

  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.begin(client, url);
  http.setTimeout(10000);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("Authorization", CD_API_KEY);
  int code = http.POST(body);
  String resp = http.getString();
  http.end();

  Serial.printf("[CIRCUITDIGEST] HTTP %d -> %s\n", code, resp.c_str());
  return (code >= 200 && code < 300);
}

void triggerHardwareSos(const char* source, bool gpsValid, double lat, double lon) {
  sosActive = true;
  sosSmsSent = false;
  snprintf(activeSosId, sizeof(activeSosId), "HW_SOS_%s_%lu", VESSEL_BOAT_ID, (unsigned long)millis());

  char sosJson[512];
  snprintf(sosJson, sizeof(sosJson),
    "{\"boat_id\":\"%s\",\"event_id\":\"%s\",\"latitude\":%.6f,\"longitude\":%.6f,"
    "\"gps_valid\":%s,\"emergency_category\":\"VESSEL_DISTRESS\","
    "\"delivery_channel\":\"%s\"}",
    VESSEL_BOAT_ID, activeSosId, gpsValid ? lat : 0.0, gpsValid ? lon : 0.0,
    gpsValid ? "true" : "false", source);

  Serial.print("HW_SOS:");
  Serial.println(sosJson);

  if (WiFi.status() == WL_CONNECTED) postToServer("/api/hardware/sos", String(sosJson));
  if (sendCircuitDigestSms(gpsValid, lat, lon)) sosSmsSent = true;
  if (sendSosSms(lat, lon, gpsValid)) sosSmsSent = true;
}

void executeHardwareCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;

  bool gpsValid = gps.location.isValid() && gps.location.age() < 5000;
  double lat = gpsValid ? gps.location.lat() : 0.0;
  double lon = gpsValid ? gps.location.lng() : 0.0;

  if (cmd == "PING") {
    Serial.println("HW_PONG:ESP32-SH1106-NEO6M-SIM800L READY");
  } else if (cmd == "SOS") {
    triggerHardwareSos("HARDWARE_CMD", gpsValid, lat, lon);
  } else if (cmd == "CLEAR_SOS") {
    sosActive = false;
    Serial.println("[HW] SOS Cleared");
  } else if (cmd == "SIM_TEST") {
    pollSim800L();
    Serial.printf("HW_SIM_DIAG:AT=%d,SIM=%d,REG=%s,CSQ=%d,OP=%s\n",
                  simAtReady, simInserted, simRegText, simCsq, simOperator);
  } else if (cmd == "SMS_TEST") {
    sendCircuitDigestSms(gpsValid, lat, lon);
  } else if (cmd == "BUZZER_OFF") {
    buzzerMuted = true;
    Serial.println("[HW] Buzzer muted");
  } else if (cmd == "BUZZER_ON") {
    buzzerMuted = false;
    Serial.println("[HW] Buzzer unmuted");
  } else if (cmd == "BUZZER_INV") {
    buzzerActiveHigh = !buzzerActiveHigh;
    pfzPrefs.putBool("buzPol", buzzerActiveHigh);
    setBuzzerPin(buzzerActive);
    Serial.printf("[HW] Buzzer polarity flipped -> %s\n", buzzerActiveHigh ? "ACTIVE_HIGH" : "ACTIVE_LOW");
  } else if (cmd == "BUZZER_HIGH") {
    buzzerActiveHigh = true;
    pfzPrefs.putBool("buzPol", true);
    setBuzzerPin(buzzerActive);
  } else if (cmd == "BUZZER_LOW") {
    buzzerActiveHigh = false;
    pfzPrefs.putBool("buzPol", false);
    setBuzzerPin(buzzerActive);
  } else if (cmd == "OBSTACLE_OFF") {
    obstacleBuzzerEnabled = false;
    Serial.println("[HW] Obstacle buzzer disabled");
  } else if (cmd == "OBSTACLE_ON") {
    obstacleBuzzerEnabled = true;
    Serial.println("[HW] Obstacle buzzer enabled");
  } else if (cmd == "PFZ") {
    pfzPopupUntilMs = millis() + 10000UL;
    Serial.println("[PFZ] Showing Fish Zone screen on OLED");
  } else if (cmd == "GPS_DIAG") {
    pumpGpsStream();
    Serial.printf("[GPS_DIAG] Chars:%lu | Passed:%lu | FailedCS:%lu | Sats:%lu | LastNMEA:%s\n",
                  (unsigned long)gps.charsProcessed(),
                  (unsigned long)gps.passedChecksum(),
                  (unsigned long)gps.failedChecksum(),
                  (unsigned long)(gps.satellites.isValid() ? gps.satellites.value() : 0),
                  strlen(lastNmeaLine) > 0 ? lastNmeaLine : "NONE");
    uint32_t t0 = millis();
    String s = "";
    while (millis() - t0 < 1500) {
      while (GPS.available()) {
        char c = (char)GPS.read();
        gps.encode(c);
        if (s.length() < 160 && c >= 32 && c <= 126) s += c;
      }
      delay(5);
    }
    Serial.printf("[GPS_DIAG] Live sample on G16: %s\n", s.length() > 0 ? s.c_str() : "NONE");
  } else if (cmd.startsWith("PFZ_SYNC:")) {
    String payload = cmd.substring(9);
    int c1 = payload.indexOf(','), c2 = payload.indexOf(',', c1 + 1);
    int c3 = payload.indexOf(',', c2 + 1), c4 = payload.indexOf(',', c3 + 1);
    if (c1 > 0 && c2 > c1) {
      double sLat = payload.substring(0, c1).toDouble();
      double sLon = payload.substring(c1 + 1, c2).toDouble();
      String sHint = (c3 > c2) ? payload.substring(c2 + 1, c3) : payload.substring(c2 + 1);
      bool sAlert = (c3 > c2 && c4 > c3) ? (payload.substring(c3 + 1, c4).toInt() == 1) : true;
      String sSec = (c4 > c3) ? payload.substring(c4 + 1) : "INCOIS ZONE";
      sHint.trim();
      if (sHint.length() > 0) {
        strncpy(pfzHint, sHint.c_str(), sizeof(pfzHint) - 1);
        pfzHint[sizeof(pfzHint) - 1] = '\0';
      }
      savePfzTarget(sLat, sLon, sSec.c_str(), true, sAlert);
    }
  }
}

void handleSerialCommands() {
  if (!Serial.available()) return;
  executeHardwareCommand(Serial.readStringUntil('\n'));
}

// ==============================================================================
// 7. DHT11, HC-SR04 ULTRASONIC & NON-BLOCKING BUZZER ENGINE
// ==============================================================================
bool readDht11() {
  uint8_t data[5] = {0, 0, 0, 0, 0};
  pinMode(PIN_DHT11, OUTPUT);
  digitalWrite(PIN_DHT11, LOW);
  delay(19);
  digitalWrite(PIN_DHT11, HIGH);
  delayMicroseconds(30);
  pinMode(PIN_DHT11, INPUT_PULLUP);

  noInterrupts();
  uint32_t t0 = micros();
  while (digitalRead(PIN_DHT11) == HIGH) { if (micros() - t0 > 120) { interrupts(); return false; } }
  t0 = micros();
  while (digitalRead(PIN_DHT11) == LOW)  { if (micros() - t0 > 120) { interrupts(); return false; } }
  t0 = micros();
  while (digitalRead(PIN_DHT11) == HIGH) { if (micros() - t0 > 120) { interrupts(); return false; } }

  for (int i = 0; i < 40; i++) {
    t0 = micros();
    while (digitalRead(PIN_DHT11) == LOW) { if (micros() - t0 > 100) { interrupts(); return false; } }
    uint32_t highStart = micros();
    while (digitalRead(PIN_DHT11) == HIGH) { if (micros() - highStart > 120) { interrupts(); return false; } }
    data[i / 8] <<= 1;
    if ((micros() - highStart) > 40) data[i / 8] |= 1;
  }
  interrupts();

  if ((uint8_t)(data[0] + data[1] + data[2] + data[3]) != data[4]) return false;
  dhtHumidity = (float)data[0] + (float)data[1] * 0.1f;
  dhtTempC = (float)data[2] + (float)data[3] * 0.1f;
  dhtOk = true;
  return true;
}

void readUltrasonic() {
  digitalWrite(PIN_US_TRIG, LOW);
  delayMicroseconds(3);
  digitalWrite(PIN_US_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_US_TRIG, LOW);

  unsigned long durationUs = pulseIn(PIN_US_ECHO, HIGH, 30000UL);
  if (durationUs == 0) {
    ultrasonicCm = -1.0f;
    obstacleAlert = false;
    return;
  }
  float dist = (durationUs * 0.0343f) * 0.5f;
  if (dist >= 2.0f && dist <= 400.0f) {
    ultrasonicCm = dist;
    if (dist < OBSTACLE_ALERT_CM) {
      obstacleConsecutive++;
      obstacleAlert = (obstacleConsecutive >= OBSTACLE_DEBOUNCE_COUNT);
    } else {
      obstacleConsecutive = 0;
      obstacleAlert = false;
    }
  } else {
    ultrasonicCm = -1.0f;
    obstacleConsecutive = 0;
    obstacleAlert = false;
  }
}

void setBuzzerPin(bool on) {
  buzzerPinState = on;
  digitalWrite(PIN_BUZZER, (buzzerActiveHigh ? on : !on) ? HIGH : LOW);
}

void updateBuzzer(uint32_t now) {
  if (buzzerMuted) {
    buzzerActive = false;
    setBuzzerPin(false);
    return;
  }
  if (sosActive) {
    // Priority 1: SOS Distress pattern (rapid pulse)
    buzzerActive = true;
    if (now - lastBuzzerToggleMs >= 150) { lastBuzzerToggleMs = now; setBuzzerPin(!buzzerPinState); }
  } else if (currentBoundary == STATE_CRITICAL) {
    // Priority 2: Maritime Border Crossed offshore (urgent repeated tone)
    buzzerActive = true;
    uint32_t interval = buzzerPinState ? 300 : 300;
    if (now - lastBuzzerToggleMs >= interval) { lastBuzzerToggleMs = now; setBuzzerPin(!buzzerPinState); }
  } else if (obstacleAlert && obstacleBuzzerEnabled) {
    // Priority 3: Close Collision / Obstacle < 25cm (controlled warning chirp)
    buzzerActive = true;
    uint32_t interval = buzzerPinState ? 140 : 860;
    if (now - lastBuzzerToggleMs >= interval) { lastBuzzerToggleMs = now; setBuzzerPin(!buzzerPinState); }
  } else if (currentBoundary == STATE_APPROACHING) {
    // Priority 4: Approaching caution buffer (< 1000m) — slow 120ms chirp every 3s
    buzzerActive = true;
    uint32_t interval = buzzerPinState ? 120 : 2880;
    if (now - lastBuzzerToggleMs >= interval) { lastBuzzerToggleMs = now; setBuzzerPin(!buzzerPinState); }
  } else if (pfzChimeBeepsLeft > 0) {
    // Priority 5: Gentle 2-beep chime when new Fish Zone arrives
    if (now - lastPfzChimeMs >= 90) {
      lastPfzChimeMs = now;
      bool nextTone = (pfzChimeBeepsLeft % 2 == 0);
      buzzerActive = nextTone;
      setBuzzerPin(nextTone);
      pfzChimeBeepsLeft--;
    }
  } else {
    // Safe / Harbor / GPS Searching -> SILENT!
    buzzerActive = false;
    setBuzzerPin(false);
  }
}

// ==============================================================================
// 8. SH1106 DUAL-SCREEN OLED RENDERER (SAFETY + FISHERMAN PFZ VIEW)
// ==============================================================================
void renderOled(bool gpsValid, double lat, double lon, double alt, uint32_t sats, double speedKnots) {
  u8g2.clearBuffer();
  uint32_t now = millis();

  bool inDanger = sosActive || obstacleAlert || (currentBoundary == STATE_CRITICAL);
  bool showPfzScreen = !inDanger && pfzHasTarget && ((now < pfzPopupUntilMs) || ((now / 1000) % 15 >= 10));

  if (showPfzScreen) {
    u8g2.setFont(u8g2_font_5x7_tf);
    u8g2.drawBox(0, 0, 128, 11);
    u8g2.setDrawColor(0);
    u8g2.drawStr(6, 8, "FISH ZONE (INCOIS PFZ)");
    u8g2.setDrawColor(1);

    char bigLine[36];
    u8g2.setFont(u8g2_font_7x13B_tf);
    if (gpsValid && pfzLiveDistNm >= 0.0) {
      snprintf(bigLine, sizeof(bigLine), "GO %s (%dd)", pfzLiveDir, pfzLiveBearing);
    } else {
      snprintf(bigLine, sizeof(bigLine), "%s", pfzHint);
    }
    u8g2.drawStr(0, 26, bigLine);

    u8g2.setFont(u8g2_font_5x7_tf);
    if (gpsValid && pfzLiveDistNm >= 0.0) {
      double etaH = pfzLiveDistNm / (speedKnots > 2.0 ? speedKnots : 8.0);
      snprintf(bigLine, sizeof(bigLine), "Dist: %.1f NM  ETA: %.1fh", pfzLiveDistNm, etaH);
      u8g2.drawStr(0, 38, bigLine);
      snprintf(bigLine, sizeof(bigLine), "Steer: %s", pfzLiveTurn);
      u8g2.drawStr(0, 49, bigLine);
    } else {
      snprintf(bigLine, sizeof(bigLine), "Target: %.3f, %.3f", pfzTargetLat, pfzTargetLon);
      u8g2.drawStr(0, 38, bigLine);
      u8g2.drawStr(0, 49, "Waiting for boat GPS lock...");
    }

    snprintf(bigLine, sizeof(bigLine), "Sea:%s | %s", pfzSeaSafe ? "SAFE" : "ROUGH", pfzTargetSector);
    u8g2.drawStr(0, 61, bigLine);
    u8g2.sendBuffer();
    return;
  }

  u8g2.setFont(u8g2_font_5x7_tf);
  if (sosActive) {
    u8g2.drawBox(0, 0, 128, 10); u8g2.setDrawColor(0); u8g2.drawStr(14, 8, "!! SOS ACTIVATED !!"); u8g2.setDrawColor(1);
  } else if (obstacleAlert) {
    u8g2.drawBox(0, 0, 128, 10); u8g2.setDrawColor(0); u8g2.drawStr(10, 8, "!! OBSTACLE ALERT !!"); u8g2.setDrawColor(1);
  } else if (!gpsValid) {
    u8g2.drawStr(8, 8, "ICG SAFETY | GPS LOST");
  } else if (currentBoundary == STATE_CRITICAL) {
    u8g2.drawBox(0, 0, 128, 10); u8g2.setDrawColor(0); u8g2.drawStr(12, 8, "!! BORDER ALERT !!"); u8g2.setDrawColor(1);
  } else if (currentBoundary == STATE_APPROACHING) {
    u8g2.drawStr(6, 8, "CAUTION: APPROACHING");
  } else {
    u8g2.drawStr(14, 8, "ICG: SAFE ZONE");
  }
  u8g2.drawHLine(0, 11, 128);

  char line[36];
  const char* linkTxt = (WiFi.status() == WL_CONNECTED) ? "WIFI" : (simRegistered ? "GSM" : "USB");
  snprintf(line, sizeof(line), "Sat:%lu | %s | CSQ:%d", (unsigned long)sats, linkTxt, simCsq);
  u8g2.drawStr(0, 20, line);

  if (gpsValid) snprintf(line, sizeof(line), "Lat:%.5f Lon:%.5f", lat, lon);
  else snprintf(line, sizeof(line), "GPS: Searching (%luB)", (unsigned long)gps.charsProcessed());
  u8g2.drawStr(0, 30, line);

  if (dhtOk && ultrasonicCm > 0) snprintf(line, sizeof(line), "T:%.0fC H:%.0f%% US:%.0fcm", dhtTempC, dhtHumidity, ultrasonicCm);
  else if (dhtOk) snprintf(line, sizeof(line), "T:%.0fC H:%.0f%% US:--", dhtTempC, dhtHumidity);
  else if (ultrasonicCm > 0) snprintf(line, sizeof(line), "T:-- H:-- US:%.0fcm", ultrasonicCm);
  else snprintf(line, sizeof(line), "Sensors: Polling...");
  u8g2.drawStr(0, 39, line);

  snprintf(line, sizeof(line), "Sp:%.1fkt %s", speedKnots, boundaryStateStr(currentBoundary));
  u8g2.drawStr(0, 48, line);

  u8g2.drawStr(0, 56, pfzHint);

  snprintf(line, sizeof(line), "SW:%s  Buz:%s", sosSwitchOn ? "SOS!" : "NORM", buzzerActive ? "ON" : "OFF");
  u8g2.drawStr(0, 64, line);

  u8g2.sendBuffer();
}

// ==============================================================================
// 9. SETUP & MAIN LOOP
// ==============================================================================
void setup() {
  Serial.begin(115200);
  delay(300);

  pinMode(PIN_STATUS_LED, OUTPUT);
  pinMode(PIN_SOS_BUTTON, INPUT_PULLUP);
  pinMode(PIN_SOS_SWITCH, INPUT_PULLUP);
  pinMode(PIN_BUZZER, OUTPUT);
  setBuzzerPin(false);
  pinMode(PIN_US_TRIG, OUTPUT);
  digitalWrite(PIN_US_TRIG, LOW);
  pinMode(PIN_US_ECHO, INPUT);
  pinMode(PIN_DHT11, INPUT_PULLUP);
  pinMode(SIM_RST, OUTPUT);
  digitalWrite(SIM_RST, HIGH);
  lastSwitchState = digitalRead(PIN_SOS_SWITCH);
  sosSwitchOn = (lastSwitchState == LOW);

  GPS.setRxBufferSize(2048);
  GPS.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);
  if (ENABLE_SIM800L) SIM.begin(9600, SERIAL_8N1, SIM_RX, SIM_TX);

  Wire.begin(OLED_SDA, OLED_SCL);
  u8g2.setI2CAddress(0x3C * 2);
  u8g2.begin();
  u8g2.setFont(u8g2_font_5x7_tf);
  u8g2.clearBuffer();
  u8g2.drawStr(10, 22, "NIE MYSURU - ECE");
  u8g2.drawStr(10, 36, "ICG SAFETY SYSTEM");
  u8g2.drawStr(10, 50, "Initializing...");
  u8g2.sendBuffer();

  pfzPrefs.begin("pfz_cache", false);
  buzzerActiveHigh = pfzPrefs.getBool("buzPol", BUZZER_DEFAULT_HIGH);
  setBuzzerPin(false);
  pfzHasTarget = pfzPrefs.getBool("has", false);
  if (pfzHasTarget) {
    pfzTargetLat = pfzPrefs.getDouble("lat", 0.0);
    pfzTargetLon = pfzPrefs.getDouble("lon", 0.0);
    String sec = pfzPrefs.getString("sec", "INCOIS ZONE");
    strncpy(pfzTargetSector, sec.c_str(), sizeof(pfzTargetSector) - 1);
    pfzTargetSector[sizeof(pfzTargetSector) - 1] = '\0';
    pfzSeaSafe = pfzPrefs.getBool("safe", true);
    snprintf(pfzHint, sizeof(pfzHint), "PFZ CACHED (WAIT GPS)");
  }

  Serial.println(F("=========================================================="));
  Serial.println(F(" ICG SAFETY & PFZ SYSTEM: FULL HARDWARE FIRMWARE STARTED"));
  Serial.println(F("=========================================================="));

  if (strlen(WIFI_SSID) > 0) {
    Serial.printf("[WIFI] Connecting to %s", WIFI_SSID);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    uint32_t t0 = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - t0 < 8000) {
      delay(300);
      Serial.print(".");
    }
    Serial.println();
    if (WiFi.status() == WL_CONNECTED) {
      Serial.printf("[WIFI] Connected! IP: %s\n", WiFi.localIP().toString().c_str());
    } else {
      Serial.println(F("[WIFI] Not connected; USB Serial telemetry active."));
    }
  }

  pollSim800L();
  lastSimCheckMs = millis();
  lastTelemetryMs = millis() - TELEMETRY_INTERVAL_MS;
}

void loop() {
  uint32_t now = millis();

  // 1. Continuously drain NEO-6M GPS Stream & capture raw NMEA sentence
  pumpGpsStream();

  // 1B. Auto-recover swapped TX/RX or 38400 baud if 0 bytes arrive after 10s
  if (gps.charsProcessed() == 0 && gpsProbeAttempts < 3 && (now - lastGpsProbeMs >= 10000)) {
    lastGpsProbeMs = now;
    gpsProbeAttempts++;
    const int rxC[3] = { GPS_TX, GPS_RX, GPS_TX };
    const int txC[3] = { GPS_RX, GPS_TX, GPS_RX };
    const long baudC[3] = { 9600, 38400, 38400 };
    bool found = false;
    for (int k = 0; k < 3; k++) {
      GPS.end();
      GPS.setRxBufferSize(1024);
      GPS.begin(baudC[k], SERIAL_8N1, rxC[k], txC[k]);
      uint32_t tP = millis();
      int cnt = 0;
      bool sawNmea = false;
      while (millis() - tP < 1100) {
        while (GPS.available()) {
          char c = (char)GPS.read();
          gps.encode(c);
          cnt++;
          if (c == '$' || c == '\n') sawNmea = true;
        }
        delay(2);
      }
      if (sawNmea || cnt >= 8) {
        Serial.printf("[GPS AUTO-FIX] Locked NMEA on RX=G%d TX=G%d (%ld baud)!\n", rxC[k], txC[k], baudC[k]);
        found = true;
        break;
      }
    }
    if (!found) {
      GPS.end();
      GPS.setRxBufferSize(1024);
      GPS.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);
      Serial.println(F("[GPS ERROR] 0 bytes on G16 & G17! Check NEO-6M VCC LED & jumper wires."));
    }
  }

  bool gpsValid = gps.location.isValid() && gps.location.age() < 5000;
  double lat = gpsValid ? gps.location.lat() : 0.0;
  double lon = gpsValid ? gps.location.lng() : 0.0;
  double alt = gps.altitude.isValid() ? gps.altitude.meters() : 0.0;
  double speedKnots = gps.speed.isValid() ? gps.speed.knots() : 0.0;
  double headingDeg = gps.course.isValid() ? gps.course.deg() : 0.0;
  double hdop = gps.hdop.isValid() ? gps.hdop.hdop() : 99.9;
  uint32_t sats = gps.satellites.isValid() ? gps.satellites.value() : 0;

  // 2. Local Geofence & Offline PFZ Vector
  evaluateLocalGeofence(gpsValid, lat, lon);
  updateOfflinePfzVector(gpsValid, lat, lon, headingDeg);

  // 3. BOOT Button & KCD1-104 Rocker Switch SOS Triggers
  bool btn = digitalRead(PIN_SOS_BUTTON);
  if (btn == LOW && lastBtnState == HIGH) {
    delay(40);
    if (digitalRead(PIN_SOS_BUTTON) == LOW) {
      if (!sosActive) triggerHardwareSos("ESP32_BOOT_BUTTON_SOS", gpsValid, lat, lon);
      else sosActive = false;
    }
  }
  lastBtnState = btn;

  bool sw = digitalRead(PIN_SOS_SWITCH);
  sosSwitchOn = (sw == LOW);
  if (sw != lastSwitchState) {
    delay(40);
    sw = digitalRead(PIN_SOS_SWITCH);
    sosSwitchOn = (sw == LOW);
    if (sw == LOW && lastSwitchState == HIGH) {
      triggerHardwareSos("KCD1_104_SOS_SWITCH", gpsValid, lat, lon);
    } else if (sw == HIGH && lastSwitchState == LOW) {
      sosActive = false;
      Serial.println(F("[HW] KCD1-104 Switch OFF -> SOS cleared."));
    }
    lastSwitchState = sw;
  }

  // 4. Read DHT11 & HC-SR04 Every 2 Seconds
  if (now - lastSensorPollMs >= SENSOR_POLL_INTERVAL_MS) {
    lastSensorPollMs = now;
    readDht11();
    readUltrasonic();
  }

  // 5. Local Buzzer & Serial Commands
  updateBuzzer(now);
  handleSerialCommands();

  // 6. SIM800L Status & Wi-Fi Reconnect
  if (now - lastSimCheckMs >= SIM_POLL_INTERVAL_MS) {
    lastSimCheckMs = now;
    pollSim800L();
  }
  if (strlen(WIFI_SSID) > 0 && WiFi.status() != WL_CONNECTED && (now - lastWifiRetryMs >= 15000)) {
    lastWifiRetryMs = now;
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }

  // 7. LED & SH1106 OLED Update
  uint32_t blinkMs = (sosActive || currentBoundary == STATE_CRITICAL) ? 150 : (gpsValid ? 800 : 1800);
  if (now - lastLedMs >= blinkMs) {
    lastLedMs = now;
    ledState = !ledState;
    digitalWrite(PIN_STATUS_LED, ledState ? HIGH : LOW);
  }
  if (now - lastOledMs >= 1000) {
    lastOledMs = now;
    renderOled(gpsValid, lat, lon, alt, sats, speedKnots);
  }

  // 8. Emit Structured Telemetry Over Serial + Wi-Fi Every 3 Seconds
  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;

    char isoTime[32] = "1970-01-01T00:00:00Z";
    if (gps.date.isValid() && gps.time.isValid()) {
      snprintf(isoTime, sizeof(isoTime), "%04d-%02d-%02dT%02d:%02d:%02dZ",
               gps.date.year(), gps.date.month(), gps.date.day(),
               gps.time.hour(), gps.time.minute(), gps.time.second());
    }

    const char* activeComm = (WiFi.status() == WL_CONNECTED) ? "WIFI_HTTP" : "USB_SERIAL_BRIDGE";

    char json[1200];
    snprintf(json, sizeof(json),
      "{\"boat_id\":\"%s\",\"vessel_name\":\"%s\",\"device_id\":\"%s\","
      "\"hardware_profile\":\"ESP32 + SH1106 + NEO-6M + SIM800L + HC-SR04 + DHT11 + Buzzer + KCD1-104\","
      "\"comm_mode\":\"%s\",\"timestamp\":\"%s\","
      "\"latitude\":%.6f,\"longitude\":%.6f,"
      "\"speed_knots\":%.2f,\"heading_deg\":%.1f,\"altitude_m\":%.1f,"
      "\"satellites\":%lu,\"hdop\":%.2f,\"gps_valid\":%s,\"gps_chars\":%lu,"
      "\"gps_pass\":%lu,\"gps_fail\":%lu,\"raw_nmea\":\"%s\","
      "\"boundary_status\":\"%s\",\"distance_to_boundary_m\":%.1f,"
      "\"sim800l_ready\":%s,\"sim_inserted\":%s,\"sim800l_registered\":%s,"
      "\"sim800l_reg_text\":\"%s\",\"sim800l_csq\":%d,\"sim800l_operator\":\"%s\","
      "\"temperature_c\":%.1f,\"humidity_pct\":%.1f,\"dht11_ok\":%s,"
      "\"ultrasonic_cm\":%.1f,\"obstacle_alert\":%s,\"buzzer_active\":%s,\"sos_switch_on\":%s,"
      "\"sos_active\":%s}",
      VESSEL_BOAT_ID, VESSEL_NAME, HARDWARE_DEVICE_ID,
      activeComm, isoTime,
      lat, lon,
      speedKnots, headingDeg, alt,
      (unsigned long)sats, hdop, gpsValid ? "true" : "false", (unsigned long)gps.charsProcessed(),
      (unsigned long)gps.passedChecksum(), (unsigned long)gps.failedChecksum(), lastNmeaLine,
      boundaryStateStr(currentBoundary), lastDistMeters,
      simAtReady ? "true" : "false",
      simInserted ? "true" : "false",
      simRegistered ? "true" : "false",
      simRegText, simCsq, simOperator,
      dhtTempC, dhtHumidity, dhtOk ? "true" : "false",
      ultrasonicCm, obstacleAlert ? "true" : "false",
      buzzerActive ? "true" : "false", sosSwitchOn ? "true" : "false",
      sosActive ? "true" : "false"
    );

    Serial.print("HW_TELEMETRY:");
    Serial.println(json);

    if (WiFi.status() == WL_CONNECTED) {
      postToServer("/api/hardware/telemetry", String(json));
    }
  }
}
