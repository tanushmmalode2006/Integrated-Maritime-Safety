/**
 * ==============================================================================
 *  INTEGRATED SAFETY & FISHING ADVISORY SYSTEM - LIVE HARDWARE FIRMWARE
 *  Target Hardware: ESP32 DevKit 38-Pin (CP2102) + u-blox NEO-6M + SIMCom SIM800L
 *  Developed by: The National Institute of Engineering (NIE), Mysuru - Dept of ECE
 * ==============================================================================
 *
 *  ZERO EXTERNAL LIBRARIES REQUIRED!
 *  Uses only built-in ESP32 Arduino Core libraries (WiFi, HTTPClient, HardwareSerial).
 *  Select Board in Arduino IDE: "ESP32 Dev Module" | Upload Speed: 115200 / 921600
 *
 *  EXACT PIN WIRING (Match labels printed on your 38-pin ESP32 board):
 *  --------------------------------------------------------------------------
 *  [u-blox NEO-6M GPS Module (HW-248 / GPS6MV2)]
 *    GPS VCC  --->  ESP32 U5 (5V)   [or 3U3]
 *    GPS GND  --->  ESP32 GND
 *    GPS TX   --->  ESP32 G16 (UART2 RX2)
 *    GPS RX   --->  ESP32 G17 (UART2 TX2)
 *
 *  [SIMCom SIM800L Cellular Module]
 *    SIM800L VCC ---> External 3.7V - 4.2V (2A Li-Po / LM2596 Buck) **DO NOT USE ESP32 3U3!**
 *    SIM800L GND ---> Common GND with ESP32 GND
 *    SIM800L TXD ---> ESP32 G26 (UART1 RX1)
 *    SIM800L RXD ---> ESP32 G27 (UART1 TX1) [1k/2.2k divider recommended]
 *    SIM800L RST ---> ESP32 G25 (Optional, or leave unconnected)
 *
 *  [Built-in Controls (Already on your ESP32 board - No extra wiring needed!)]
 *    GPIO 0 (BOOT Button) ---> Press for 0.5s to trigger Physical SOS Emergency!
 *    GPIO 2 (Blue LED)    ---> Slow pulse = Safe/Searching, Fast flash = Border Alert/SOS
 * ==============================================================================
 */

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <math.h>

// ==============================================================================
// 1. USER CONFIGURATION (EDIT WIFI / SERVER / PHONE IF USING WI-FI OR SIM SMS)
// ==============================================================================
#define VESSEL_BOAT_ID          "LIVE_HW_01"
#define VESSEL_NAME             "NIE Live Hardware"
#define HARDWARE_DEVICE_ID      "ESP32-NEO6M-SIM800L-001"

// Optional Wi-Fi Telemetry Link (Same Wi-Fi / Phone Hotspot as your Laptop)
// Leave WIFI_SSID empty "" if using USB Serial Bridge or SIM800L only!
const char* WIFI_SSID           = "";              // e.g. "MyPhoneHotspot"
const char* WIFI_PASSWORD       = "";              // e.g. "12345678"
const char* SERVER_HOST_IP      = "10.39.221.33";  // Your PC IP running backend:5000
const uint16_t SERVER_PORT      = 5000;

// Optional SIM800L 2G GPRS Cellular Settings (Airtel/Vi/BSNL 2G SIM only)
#define ENABLE_SIM800L_SMS      true               // Send SMS on SOS button press
#define ENABLE_SIM800L_GPRS     false              // Set true if PUBLIC_INGEST_URL is set
const char* CELLULAR_APN        = "airtelgprs.com";// Airtel: airtelgprs.com | Vi: www | BSNL: bsnlnet
const char* PUBLIC_INGEST_URL   = "";              // e.g. "http://your-ngrok-url.ngrok-free.app/api/hardware/telemetry"
const char* EMERGENCY_SMS_NO    = "+919845012345"; // Coast Guard / Owner number for SOS SMS

// ==============================================================================
// 2. HARDWARE PIN DEFINITIONS (38-PIN ESP32 DEVKIT)
// ==============================================================================
#define PIN_GPS_RX              16   // Connect to NEO-6M TX
#define PIN_GPS_TX              17   // Connect to NEO-6M RX
#define GPS_BAUD                9600

#define PIN_SIM_RX              26   // Connect to SIM800L TXD
#define PIN_SIM_TX              27   // Connect to SIM800L RXD
#define PIN_SIM_RST             25   // Optional SIM800L RST
#define SIM800L_BAUD            9600

#define PIN_SOS_BUTTON          0    // Onboard ESP32 BOOT button (Active LOW)
#define PIN_STATUS_LED          2    // Onboard ESP32 Blue LED

// Telemetry & Sensor Timings
#define TELEMETRY_INTERVAL_MS   3000
#define SIM_POLL_INTERVAL_MS    12000
#define GPS_TIMEOUT_MS          8000
#define YELLOW_BUFFER_METERS    1000.0
#define HYSTERESIS_SAMPLES      3

// ==============================================================================
// 3. DATA STRUCTURES & LOCAL GEOFENCE POLYGON
// ==============================================================================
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

// South Karnataka / Mangalore Coastal Safe Fishing Zone (KMFR 12 NM Synthetic Test Polygon)
const int SAFE_POLY_POINTS = 6;
const GeoPoint SAFE_ZONE[SAFE_POLY_POINTS] = {
  { 12.75, 74.75 },
  { 12.75, 74.50 },
  { 13.15, 74.45 },
  { 13.15, 74.70 },
  { 12.85, 74.83 },
  { 12.75, 74.75 }
};

HardwareSerial gpsSerial(2);
HardwareSerial simSerial(1);

// Live GPS State
struct GpsState {
  bool fixValid = false;
  double lat = 0.0;
  double lon = 0.0;
  double speedKnots = 0.0;
  double headingDeg = 0.0;
  double altitudeM = 0.0;
  int satellites = 0;
  double hdop = 99.9;
  char utcIso[32] = "1970-01-01T00:00:00Z";
  char dateStr[7] = "081226"; // DDMMYY
  char timeStr[7] = "000000"; // HHMMSS
  uint32_t lastValidMs = 0;
  uint32_t sentencesReceived = 0;
  char lastRmcRaw[128] = "";
} gpsData;

// Live SIM800L State
struct SimState {
  bool atReady = false;
  bool simInserted = false;
  bool networkRegistered = false;
  int cregStat = 0;
  int csq = 99;
  char regText[24] = "INITIALIZING";
  char operatorName[32] = "N/A";
  uint32_t lastCheckMs = 0;
} simData;

// Boundary & SOS State
BoundaryState currentBoundary = STATE_GPS_LOST;
BoundaryState candidateBoundary = STATE_GPS_LOST;
int candidateCount = 0;
double lastDistMeters = -1.0;

bool sosActive = false;
bool sosSmsSent = false;
char activeSosId[36] = "";
uint32_t packetSeq = 0;
bool echoRawNmea = false;

// ==============================================================================
// 4. BUILT-IN NMEA PARSER FOR u-blox NEO-6M ($GPRMC/$GNRMC & $GPGGA/$GNGGA)
// ==============================================================================
char nmeaBuffer[128];
int nmeaIdx = 0;

double nmeaCoordToDecimal(const char* val, const char* hemi) {
  if (!val || strlen(val) < 4) return 0.0;
  double raw = atof(val);
  int degrees = (int)(raw / 100.0);
  double minutes = raw - (degrees * 100.0);
  double dec = degrees + (minutes / 60.0);
  if (hemi && (hemi[0] == 'S' || hemi[0] == 'W')) dec = -dec;
  return dec;
}

bool verifyNmeaChecksum(const char* line) {
  const char* star = strchr(line, '*');
  if (!star || strlen(star) < 3) return false;
  uint8_t calc = 0;
  for (const char* p = line + 1; p < star; p++) {
    calc ^= (uint8_t)(*p);
  }
  uint8_t expected = (uint8_t)strtol(star + 1, nullptr, 16);
  return calc == expected;
}

void updateIsoTimestamp() {
  if (strlen(gpsData.dateStr) == 6 && strlen(gpsData.timeStr) >= 6) {
    int dd = (gpsData.dateStr[0] - '0') * 10 + (gpsData.dateStr[1] - '0');
    int mm = (gpsData.dateStr[2] - '0') * 10 + (gpsData.dateStr[3] - '0');
    int yy = 2000 + (gpsData.dateStr[4] - '0') * 10 + (gpsData.dateStr[5] - '0');
    int hh = (gpsData.timeStr[0] - '0') * 10 + (gpsData.timeStr[1] - '0');
    int mi = (gpsData.timeStr[2] - '0') * 10 + (gpsData.timeStr[3] - '0');
    int ss = (gpsData.timeStr[4] - '0') * 10 + (gpsData.timeStr[5] - '0');
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      snprintf(gpsData.utcIso, sizeof(gpsData.utcIso),
               "%04d-%02d-%02dT%02d:%02d:%02dZ", yy, mm, dd, hh, mi, ss);
    }
  }
}

void parseNmeaSentence(char* line) {
  if (line[0] != '$') return;
  if (!verifyNmeaChecksum(line)) return;

  gpsData.sentencesReceived++;
  if (echoRawNmea) {
    Serial.printf("RAW_NMEA:%s\n", line);
  }

  // Copy for diagnostics if RMC
  if (strstr(line, "RMC") != nullptr) {
    strncpy(gpsData.lastRmcRaw, line, sizeof(gpsData.lastRmcRaw) - 1);
    gpsData.lastRmcRaw[sizeof(gpsData.lastRmcRaw) - 1] = '\0';
  }

  // Strip checksum before tokenizing
  char* star = strchr(line, '*');
  if (star) *star = '\0';

  // Split by comma preserving empty tokens
  char* fields[20];
  int count = 0;
  char* ptr = line;
  fields[count++] = ptr;
  while (*ptr && count < 20) {
    if (*ptr == ',') {
      *ptr = '\0';
      fields[count++] = ptr + 1;
    }
    ptr++;
  }

  // $GPRMC / $GNRMC: time, status(A/V), lat, N/S, lon, E/W, speed_kn, course, date
  if (strstr(fields[0], "RMC") != nullptr && count >= 10) {
    if (strlen(fields[1]) >= 6) {
      strncpy(gpsData.timeStr, fields[1], 6);
      gpsData.timeStr[6] = '\0';
    }
    if (strlen(fields[9]) == 6) {
      strncpy(gpsData.dateStr, fields[9], 6);
      gpsData.dateStr[6] = '\0';
    }

    if (fields[2][0] == 'A' && strlen(fields[3]) > 0 && strlen(fields[5]) > 0) {
      double lat = nmeaCoordToDecimal(fields[3], fields[4]);
      double lon = nmeaCoordToDecimal(fields[5], fields[6]);
      if (lat != 0.0 || lon != 0.0) {
        gpsData.lat = lat;
        gpsData.lon = lon;
        gpsData.speedKnots = strlen(fields[7]) > 0 ? atof(fields[7]) : 0.0;
        gpsData.headingDeg = strlen(fields[8]) > 0 ? atof(fields[8]) : 0.0;
        gpsData.fixValid = true;
        gpsData.lastValidMs = millis();
        updateIsoTimestamp();
      }
    }
  }
  // $GPGGA / $GNGGA: time, lat, N/S, lon, E/W, quality, sats, hdop, alt
  else if (strstr(fields[0], "GGA") != nullptr && count >= 10) {
    int quality = atoi(fields[6]);
    gpsData.satellites = atoi(fields[7]);
    gpsData.hdop = strlen(fields[8]) > 0 ? atof(fields[8]) : 99.9;
    gpsData.altitudeM = strlen(fields[9]) > 0 ? atof(fields[9]) : 0.0;

    if (quality > 0 && strlen(fields[2]) > 0 && strlen(fields[4]) > 0) {
      double lat = nmeaCoordToDecimal(fields[2], fields[3]);
      double lon = nmeaCoordToDecimal(fields[4], fields[5]);
      if (lat != 0.0 || lon != 0.0) {
        gpsData.lat = lat;
        gpsData.lon = lon;
        gpsData.fixValid = true;
        gpsData.lastValidMs = millis();
      }
    }
  }
}

void pollGps() {
  while (gpsSerial.available() > 0) {
    char c = (char)gpsSerial.read();
    if (c == '\r') continue;
    if (c == '\n') {
      if (nmeaIdx > 6) {
        nmeaBuffer[nmeaIdx] = '\0';
        parseNmeaSentence(nmeaBuffer);
      }
      nmeaIdx = 0;
    } else if (nmeaIdx < (int)sizeof(nmeaBuffer) - 1) {
      nmeaBuffer[nmeaIdx++] = c;
    } else {
      nmeaIdx = 0;
    }
  }

  if (gpsData.fixValid && (millis() - gpsData.lastValidMs > GPS_TIMEOUT_MS)) {
    gpsData.fixValid = false;
  }
}

// ==============================================================================
// 5. LOCAL POINT-IN-POLYGON & HAVERSINE GEOFENCING ENGINE (INDEPENDENT OF NET)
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
    double dLat = wLat - vLat;
    double dLon = wLon - vLon;
    double denom = dLat * dLat + dLon * dLon;
    double t = denom > 0 ? ((lat - vLat) * dLat + (lon - vLon) * dLon) / denom : 0.0;
    if (t < 0.0) t = 0.0;
    if (t > 1.0) t = 1.0;
    double projLat = vLat + t * dLat;
    double projLon = vLon + t * dLon;
    double d = haversineMeters(lat, lon, projLat, projLon);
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

void evaluateLocalGeofence() {
  BoundaryState raw;
  if (!gpsData.fixValid) {
    raw = STATE_GPS_LOST;
    lastDistMeters = -1.0;
  } else {
    bool inside = pointInPolygon(gpsData.lat, gpsData.lon);
    lastDistMeters = minDistanceToBoundary(gpsData.lat, gpsData.lon);
    if (!inside) raw = STATE_CRITICAL;
    else if (lastDistMeters <= YELLOW_BUFFER_METERS) raw = STATE_APPROACHING;
    else raw = STATE_SAFE;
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
// 6. SIM800L AT DRIVER (DIAGNOSTICS, SMS SOS & OPTIONAL 2G GPRS HTTP)
// ==============================================================================
String simAtCommand(const char* cmd, uint32_t timeoutMs = 1000) {
  while (simSerial.available()) simSerial.read();
  simSerial.println(cmd);

  uint32_t start = millis();
  String resp = "";
  while (millis() - start < timeoutMs) {
    while (simSerial.available()) {
      resp += (char)simSerial.read();
    }
    if (resp.indexOf("OK") != -1 || resp.indexOf("ERROR") != -1) break;
    delay(5);
  }
  return resp;
}

void pollSim800LHealth() {
  String r = simAtCommand("AT", 400);
  simData.atReady = (r.indexOf("OK") != -1);

  if (!simData.atReady) {
    simData.simInserted = false;
    simData.networkRegistered = false;
    simData.csq = 99;
    strncpy(simData.regText, "MODEM_OFFLINE", sizeof(simData.regText));
    strncpy(simData.operatorName, "N/A", sizeof(simData.operatorName));
    return;
  }

  simAtCommand("ATE0", 300);

  // Check SIM card
  String cpin = simAtCommand("AT+CPIN?", 500);
  simData.simInserted = (cpin.indexOf("READY") != -1);

  // Check Signal Quality (+CSQ: xx,yy)
  String csqResp = simAtCommand("AT+CSQ", 500);
  int csqIdx = csqResp.indexOf("+CSQ:");
  if (csqIdx != -1) {
    int comma = csqResp.indexOf(',', csqIdx);
    if (comma != -1) {
      simData.csq = csqResp.substring(csqIdx + 5, comma).toInt();
    }
  }

  // Check Network Registration (+CREG: 0,1 or 0,5)
  String cregResp = simAtCommand("AT+CREG?", 500);
  int cregIdx = cregResp.indexOf("+CREG:");
  if (cregIdx != -1) {
    int comma = cregResp.indexOf(',', cregIdx);
    if (comma != -1) {
      int stat = cregResp.substring(comma + 1).toInt();
      simData.cregStat = stat;
      simData.networkRegistered = (stat == 1 || stat == 5);
      if (stat == 1) strncpy(simData.regText, "REGISTERED_HOME", sizeof(simData.regText));
      else if (stat == 5) strncpy(simData.regText, "ROAMING", sizeof(simData.regText));
      else if (stat == 2) strncpy(simData.regText, "SEARCHING", sizeof(simData.regText));
      else if (stat == 3) strncpy(simData.regText, "DENIED", sizeof(simData.regText));
      else strncpy(simData.regText, "NO_NETWORK", sizeof(simData.regText));
    }
  }

  // Check Operator Name
  String copsResp = simAtCommand("AT+COPS?", 600);
  int q1 = copsResp.indexOf('"');
  int q2 = copsResp.indexOf('"', q1 + 1);
  if (q1 != -1 && q2 > q1) {
    String op = copsResp.substring(q1 + 1, q2);
    strncpy(simData.operatorName, op.c_str(), sizeof(simData.operatorName) - 1);
  }
}

bool sendSim800lSms(const char* sosJsonOrText) {
  if (!simData.atReady || !simData.simInserted) return false;
  simAtCommand("AT+CMGF=1", 600);
  char cmd[64];
  snprintf(cmd, sizeof(cmd), "AT+CMGS=\"%s\"", EMERGENCY_SMS_NO);
  simSerial.println(cmd);
  delay(300);

  char sms[160];
  snprintf(sms, sizeof(sms),
           "ICG SOS! Boat:%s Lat:%.5f Lon:%.5f GPS:%s ID:%s",
           VESSEL_BOAT_ID, gpsData.lat, gpsData.lon,
           gpsData.fixValid ? "LOCKED" : "LOST", activeSosId);
  simSerial.print(sms);
  simSerial.write(0x1A); // Ctrl+Z

  uint32_t start = millis();
  String resp = "";
  while (millis() - start < 6000) {
    while (simSerial.available()) resp += (char)simSerial.read();
    if (resp.indexOf("+CMGS:") != -1 || resp.indexOf("OK") != -1) {
      Serial.println(F("[SIM800L] Emergency SMS delivered!"));
      return true;
    }
  }
  return false;
}

bool sendSim800lGprsPost(const String& jsonBody) {
  if (!ENABLE_SIM800L_GPRS || strlen(PUBLIC_INGEST_URL) < 8) return false;
  if (!simData.atReady || !simData.networkRegistered) return false;

  char apnCmd[96];
  simAtCommand("AT+SAPBR=3,1,\"Contype\",\"GPRS\"", 800);
  snprintf(apnCmd, sizeof(apnCmd), "AT+SAPBR=3,1,\"APN\",\"%s\"", CELLULAR_APN);
  simAtCommand(apnCmd, 800);
  simAtCommand("AT+SAPBR=1,1", 3000);

  simAtCommand("AT+HTTPINIT", 800);
  simAtCommand("AT+HTTPPARA=\"CID\",1", 600);
  char urlCmd[192];
  snprintf(urlCmd, sizeof(urlCmd), "AT+HTTPPARA=\"URL\",\"%s\"", PUBLIC_INGEST_URL);
  simAtCommand(urlCmd, 800);
  simAtCommand("AT+HTTPPARA=\"CONTENT\",\"application/json\"", 600);

  char dataCmd[48];
  snprintf(dataCmd, sizeof(dataCmd), "AT+HTTPDATA=%u,5000", (unsigned int)jsonBody.length());
  String downloadPrompt = simAtCommand(dataCmd, 1500);
  if (downloadPrompt.indexOf("DOWNLOAD") != -1) {
    simSerial.print(jsonBody);
    delay(300);
    String actionResp = simAtCommand("AT+HTTPACTION=1", 6000);
    simAtCommand("AT+HTTPTERM", 600);
    return actionResp.indexOf("200") != -1 || actionResp.indexOf("201") != -1;
  }
  simAtCommand("AT+HTTPTERM", 500);
  return false;
}

// ==============================================================================
// 7. JSON PAYLOAD BUILDER & MULTI-TRANSPORT TRANSMISSION
// ==============================================================================
String buildTelemetryJson(const char* commMode) {
  char json[1024];
  snprintf(json, sizeof(json),
    "{\"boat_id\":\"%s\",\"vessel_name\":\"%s\",\"device_id\":\"%s\","
    "\"hardware_profile\":\"ESP32-38PIN + NEO-6M + SIM800L\","
    "\"comm_mode\":\"%s\",\"timestamp\":\"%s\","
    "\"latitude\":%.6f,\"longitude\":%.6f,"
    "\"speed_knots\":%.2f,\"heading_deg\":%.1f,\"altitude_m\":%.1f,"
    "\"satellites\":%d,\"hdop\":%.2f,\"gps_valid\":%s,"
    "\"boundary_status\":\"%s\",\"distance_to_boundary_m\":%.1f,"
    "\"sim800l_ready\":%s,\"sim_inserted\":%s,\"sim800l_registered\":%s,"
    "\"sim800l_reg_text\":\"%s\",\"sim800l_csq\":%d,\"sim800l_operator\":\"%s\","
    "\"sos_active\":%s,\"gps_sentences\":%lu,\"raw_nmea\":\"%s\"}",
    VESSEL_BOAT_ID, VESSEL_NAME, HARDWARE_DEVICE_ID,
    commMode, gpsData.utcIso,
    gpsData.lat, gpsData.lon,
    gpsData.speedKnots, gpsData.headingDeg, gpsData.altitudeM,
    gpsData.satellites, gpsData.hdop, gpsData.fixValid ? "true" : "false",
    boundaryStateStr(currentBoundary), lastDistMeters,
    simData.atReady ? "true" : "false",
    simData.simInserted ? "true" : "false",
    simData.networkRegistered ? "true" : "false",
    simData.regText, simData.csq, simData.operatorName,
    sosActive ? "true" : "false",
    (unsigned long)gpsData.sentencesReceived,
    gpsData.lastRmcRaw
  );
  return String(json);
}

bool postHttpJson(const char* path, const String& body) {
  if (WiFi.status() != WL_CONNECTED) return false;
  HTTPClient http;
  String url = String("http://") + SERVER_HOST_IP + ":" + String(SERVER_PORT) + path;
  http.begin(url);
  http.setTimeout(2500);
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  http.end();
  return (code >= 200 && code < 300);
}

void triggerHardwareSos(const char* source) {
  sosActive = true;
  sosSmsSent = false;
  snprintf(activeSosId, sizeof(activeSosId), "HW_SOS_%s_%lu", VESSEL_BOAT_ID, (unsigned long)millis());

  char sosJson[512];
  snprintf(sosJson, sizeof(sosJson),
    "{\"boat_id\":\"%s\",\"event_id\":\"%s\",\"latitude\":%.6f,\"longitude\":%.6f,"
    "\"gps_valid\":%s,\"emergency_category\":\"VESSEL_DISTRESS\","
    "\"delivery_channel\":\"%s\"}",
    VESSEL_BOAT_ID, activeSosId, gpsData.lat, gpsData.lon,
    gpsData.fixValid ? "true" : "false", source);

  // Always emit over USB Serial so Web Serial / Python bridge receives immediately
  Serial.print("HW_SOS:");
  Serial.println(sosJson);

  // Also try Wi-Fi HTTP
  if (WiFi.status() == WL_CONNECTED) {
    postHttpJson("/api/hardware/sos", String(sosJson));
  }

  // Also send SIM800L SMS if enabled & ready
  if (ENABLE_SIM800L_SMS && !sosSmsSent) {
    sosSmsSent = sendSim800lSms(sosJson);
  }
}

void handleSerialCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n');
  cmd.trim();

  if (cmd == "PING") {
    Serial.println("HW_PONG:ESP32-NEO6M-SIM800L READY");
  } else if (cmd == "SOS") {
    triggerHardwareSos("HARDWARE_SERIAL_CMD");
  } else if (cmd == "CLEAR_SOS") {
    sosActive = false;
    Serial.println("[HW] SOS State Cleared.");
  } else if (cmd == "SIM_TEST") {
    pollSim800LHealth();
    Serial.printf("HW_SIM_DIAG:AT=%d,SIM=%d,REG=%s,CSQ=%d,OP=%s\n",
      simData.atReady, simData.simInserted, simData.regText, simData.csq, simData.operatorName);
  } else if (cmd == "NMEA_ON") {
    echoRawNmea = true;
  } else if (cmd == "NMEA_OFF") {
    echoRawNmea = false;
  }
}

// ==============================================================================
// 8. SETUP & MAIN LOOP
// ==============================================================================
uint32_t lastTelemetryMs = 0;
uint32_t lastLedMs = 0;
bool ledState = false;
bool lastBtn = HIGH;

void setup() {
  Serial.begin(115200);
  delay(400);

  pinMode(PIN_STATUS_LED, OUTPUT);
  pinMode(PIN_SOS_BUTTON, INPUT_PULLUP);
  digitalWrite(PIN_STATUS_LED, HIGH);

  // Optional SIM800L Hardware Reset pulse
  pinMode(PIN_SIM_RST, OUTPUT);
  digitalWrite(PIN_SIM_RST, HIGH);

  // Start Hardware UARTs for NEO-6M (UART2) and SIM800L (UART1)
  gpsSerial.begin(GPS_BAUD, SERIAL_8N1, PIN_GPS_RX, PIN_GPS_TX);
  simSerial.begin(SIM800L_BAUD, SERIAL_8N1, PIN_SIM_RX, PIN_SIM_TX);

  Serial.println(F("\n=================================================================="));
  Serial.println(F("  INTEGRATED SAFETY & FISHING ADVISORY SYSTEM - ESP32 LIVE NODE"));
  Serial.println(F("  NIE Mysuru Dept. of ECE | ESP32-38PIN + NEO-6M + SIM800L"));
  Serial.println(F("=================================================================="));
  Serial.printf("GPS UART2: RX=G%d, TX=G%d @ %d bps\n", PIN_GPS_RX, PIN_GPS_TX, GPS_BAUD);
  Serial.printf("SIM800L UART1: RX=G%d, TX=G%d @ %d bps\n", PIN_SIM_RX, PIN_SIM_TX, SIM800L_BAUD);

  // Optional Wi-Fi connection if SSID provided
  if (strlen(WIFI_SSID) > 0) {
    Serial.printf("[WIFI] Connecting to %s", WIFI_SSID);
    WiFi.mode(WIFI_STA);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    uint32_t wifiWait = millis();
    while (WiFi.status() != WL_CONNECTED && millis() - wifiWait < 8000) {
      delay(300);
      Serial.print(".");
    }
    if (WiFi.status() == WL_CONNECTED) {
      Serial.printf("\n[WIFI] Connected! IP: %s -> Server: http://%s:%u\n",
                    WiFi.localIP().toString().c_str(), SERVER_HOST_IP, SERVER_PORT);
    } else {
      Serial.println(F("\n[WIFI] Offline (Streaming over USB Serial & SIM800L)"));
    }
  } else {
    Serial.println(F("[WIFI] SSID not set -> Running in USB Serial / SIM800L Mode"));
  }

  pollSim800LHealth();
  Serial.printf("[SIM800L] AT=%s | SIM=%s | Network=%s | CSQ=%d | Op=%s\n",
                simData.atReady ? "OK" : "NO_RESP",
                simData.simInserted ? "READY" : "MISSING",
                simData.regText, simData.csq, simData.operatorName);
  digitalWrite(PIN_STATUS_LED, LOW);
}

void loop() {
  uint32_t now = millis();

  // 1. Continuously read NEO-6M GPS stream & evaluate local geofence
  pollGps();
  evaluateLocalGeofence();

  // 2. Check Physical BOOT Button (GPIO 0) for Hardware SOS
  bool btn = digitalRead(PIN_SOS_BUTTON);
  if (btn == LOW && lastBtn == HIGH) {
    delay(40);
    if (digitalRead(PIN_SOS_BUTTON) == LOW) {
      if (!sosActive) {
        triggerHardwareSos("ESP32_BOOT_BUTTON_SOS");
      } else {
        sosActive = false;
        Serial.println("[HW] SOS Cancelled by Button Press.");
      }
    }
  }
  lastBtn = btn;

  // 3. Process incoming Serial commands from PC / Dashboard
  handleSerialCommands();

  // 4. Periodically query SIM800L cellular status (every 12s)
  if (now - simData.lastCheckMs >= SIM_POLL_INTERVAL_MS) {
    simData.lastCheckMs = now;
    pollSim800LHealth();
  }

  // 5. Status LED Indicator (Fast blink on SOS/Critical, steady heartbeat otherwise)
  uint32_t blinkPeriod = (sosActive || currentBoundary == STATE_CRITICAL) ? 150 : (gpsData.fixValid ? 800 : 2000);
  if (now - lastLedMs >= blinkPeriod) {
    lastLedMs = now;
    ledState = !ledState;
    digitalWrite(PIN_STATUS_LED, ledState ? HIGH : LOW);
  }

  // 6. Publish Telemetry Packet every 3 seconds
  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;
    packetSeq++;

    const char* activeComm = (WiFi.status() == WL_CONNECTED)
                               ? "WIFI_HTTP"
                               : (ENABLE_SIM800L_GPRS && simData.networkRegistered ? "SIM800L_GPRS" : "USB_SERIAL_BRIDGE");

    String payload = buildTelemetryJson(activeComm);

    // Always emit structured telemetry over USB Serial (consumed by Dashboard Web Serial / Python Bridge)
    Serial.print("HW_TELEMETRY:");
    Serial.println(payload);

    // If Wi-Fi connected, also push directly via HTTP POST
    if (WiFi.status() == WL_CONNECTED) {
      bool ok = postHttpJson("/api/hardware/telemetry", payload);
      if (!ok) {
        Serial.println(F("[HTTP] Warning: Could not reach backend on LAN IP (USB Serial still active)"));
      }
    } else if (ENABLE_SIM800L_GPRS && simData.networkRegistered) {
      sendSim800lGprsPost(payload);
    }
  }
}
