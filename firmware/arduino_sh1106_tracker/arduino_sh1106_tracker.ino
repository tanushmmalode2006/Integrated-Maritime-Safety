/**
 * ==============================================================================
 *  INTEGRATED SAFETY & FISHING ADVISORY SYSTEM - SH1106 OLED + GPS + SIM800L
 *  Upgraded Drop-in Firmware for ESP32 (38-Pin) + TinyGPS++ + U8g2 SH1106 OLED
 *  Developed by: The National Institute of Engineering (NIE), Mysuru - Dept of ECE
 * ==============================================================================
 *
 *  REQUIRED ARDUINO LIBRARIES (Same libraries you already have installed):
 *   1. TinyGPSPlus (by Mikal Hart)
 *   2. U8g2        (by oliver)
 *   3. Wire, WiFi, HTTPClient, WiFiClientSecure (Built into ESP32 Core)
 *
 *  PIN WIRING:
 *   - u-blox NEO-6M GPS : RX=16 (<- GPS TX), TX=17 (-> GPS RX), VCC=5V/3.3V, GND
 *   - SH1106 128x64 OLED: SDA=21, SCL=22, VCC=3.3V, GND (I2C Address 0x3C)
 *   - SIMCom SIM800L    : RX=26 (<- SIM TXD), TX=27 (-> SIM RXD), VCC=3.7-4.2V (2A Ext), GND
 *   - SOS Trigger Button: GPIO 0 (Built-in BOOT button on ESP32) or external button to GND
 *   - Status LED        : GPIO 2 (Built-in Blue LED on ESP32)
 * ==============================================================================
 */

#include <Arduino.h>
#include <TinyGPS++.h>
#include <Wire.h>
#include <U8g2lib.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <math.h>

// ==============================================================================
// 1. CONFIGURATION (EDIT THESE FOR WI-FI / RENDER WEBSITE / SOS PHONE)
// ==============================================================================
#define VESSEL_BOAT_ID          "LIVE_HW_01"
#define VESSEL_NAME             "NIE Live Hardware"
#define HARDWARE_DEVICE_ID      "ESP32-SH1106-NEO6M-SIM800L"

// Wi-Fi Hotspot / Router Credentials (Leave "" if streaming via USB Serial only)
const char* WIFI_SSID           = "";   // e.g. "MyPhoneHotspot"
const char* WIFI_PASSWORD       = "";   // e.g. "12345678"

// Live Website Base URL (Supports BOTH Render HTTPS and Localhost HTTP!)
// Examples:
//   Render: "https://integrated-maritime-safety.onrender.com"
//   Local : "http://10.39.221.33:5000"
const char* SERVER_BASE_URL     = "https://integrated-maritime-safety.onrender.com";

// SIM800L Emergency SMS Config (Airtel / Vi / BSNL 2G SIM)
#define ENABLE_SIM800L          true
#define ENABLE_SOS_SMS          true
const char* EMERGENCY_SMS_NO    = "+919845012345";

// ==============================================================================
// 2. HARDWARE PINS
// ==============================================================================
#define GPS_RX                  16   // ESP32 G16 <- NEO-6M TX
#define GPS_TX                  17   // ESP32 G17 -> NEO-6M RX
#define OLED_SDA                21   // I2C SDA
#define OLED_SCL                22   // I2C SCL
#define SIM_RX                  26   // ESP32 G26 <- SIM800L TXD
#define SIM_TX                  27   // ESP32 G27 -> SIM800L RXD
#define SIM_RST                 25   // Optional SIM800L RST

#define PIN_SOS_BUTTON          0    // Built-in BOOT Button (Active LOW)
#define PIN_STATUS_LED          2    // Built-in Blue LED

#define YELLOW_BUFFER_METERS    1000.0
#define HYSTERESIS_SAMPLES      3
#define TELEMETRY_INTERVAL_MS   3000
#define SIM_POLL_INTERVAL_MS    15000

// ==============================================================================
// 3. HARDWARE OBJECTS & LOCAL GEOFENCE POLYGON
// ==============================================================================
TinyGPSPlus gps;
HardwareSerial GPS(2);
HardwareSerial SIM(1);

// SH1106 128x64 OLED (Exact constructor from your firmware)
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

// SOS & Timing State
bool sosActive = false;
bool sosSmsSent = false;
char activeSosId[36] = "";
bool lastBtnState = HIGH;

uint32_t lastOledMs = 0;
uint32_t lastTelemetryMs = 0;
uint32_t lastSimCheckMs = 0;
uint32_t lastWifiRetryMs = 0;
uint32_t lastLedMs = 0;
bool ledState = false;

// ==============================================================================
// 4. LOCAL POINT-IN-POLYGON & HAVERSINE ENGINE (WORKS 100% OFFLINE AT SEA)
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
  } else {
    bool inside = pointInPolygon(lat, lon);
    lastDistMeters = minDistanceToBoundary(lat, lon);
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
// 5. SIM800L AT & EMERGENCY SMS FUNCTIONS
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
// 6. HTTP / HTTPS TELEMETRY UPLOAD TO RENDER OR LOCALHOST
// ==============================================================================
bool postToServer(const char* endpointPath, const String& jsonPayload) {
  if (WiFi.status() != WL_CONNECTED || strlen(SERVER_BASE_URL) < 8) return false;

  String fullUrl = String(SERVER_BASE_URL) + endpointPath;
  HTTPClient http;
  WiFiClientSecure secureClient;
  bool ok = false;

  if (fullUrl.startsWith("https://")) {
    secureClient.setInsecure(); // Works cleanly with Render / Cloudflare TLS
    http.begin(secureClient, fullUrl);
  } else {
    http.begin(fullUrl);
  }

  http.setTimeout(10000);
  http.setFollowRedirects(HTTPC_STRICT_FOLLOW_REDIRECTS);
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(jsonPayload);
  ok = (code >= 200 && code < 300);
  if (ok) {
    Serial.printf("[HTTP] Live data pushed -> %s (%d)\n", endpointPath, code);
  } else {
    Serial.printf("[HTTP] POST %s -> code %d\n", fullUrl.c_str(), code);
  }
  http.end();
  return ok;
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

  // 1. Always emit over USB Serial (captured by Dashboard Web Serial or Python bridge)
  Serial.print("HW_SOS:");
  Serial.println(sosJson);

  // 2. Push over Wi-Fi directly to Render / Localhost if connected
  if (WiFi.status() == WL_CONNECTED) {
    postToServer("/api/hardware/sos", String(sosJson));
  }

  // 3. Send SMS via SIM800L if cellular SIM is ready
  sosSmsSent = sendSosSms(lat, lon, gpsValid);
}

void handleSerialCommands() {
  if (!Serial.available()) return;
  String cmd = Serial.readStringUntil('\n');
  cmd.trim();

  bool gpsValid = gps.location.isValid() && gps.location.age() < 5000;
  double lat = gpsValid ? gps.location.lat() : 0.0;
  double lon = gpsValid ? gps.location.lng() : 0.0;

  if (cmd == "PING") {
    Serial.println("HW_PONG:ESP32-SH1106-NEO6M-SIM800L READY");
  } else if (cmd == "SOS") {
    triggerHardwareSos("HARDWARE_SERIAL_CMD", gpsValid, lat, lon);
  } else if (cmd == "CLEAR_SOS") {
    sosActive = false;
    Serial.println("[HW] SOS Cleared");
  } else if (cmd == "SIM_TEST") {
    pollSim800L();
    Serial.printf("HW_SIM_DIAG:AT=%d,SIM=%d,REG=%s,CSQ=%d,OP=%s\n",
                  simAtReady, simInserted, simRegText, simCsq, simOperator);
  }
}

// ==============================================================================
// 7. SH1106 OLED DISPLAY RENDERER (MATCHES YOUR ICG SAFETY DESIGN)
// ==============================================================================
void renderOled(bool gpsValid, double lat, double lon, double alt, uint32_t sats, double speedKnots) {
  u8g2.clearBuffer();
  u8g2.setFont(u8g2_font_5x7_tf);

  // Header status banner
  if (sosActive) {
    u8g2.drawBox(0, 0, 128, 10);
    u8g2.setDrawColor(0);
    u8g2.drawStr(14, 8, "!! SOS ACTIVATED !!");
    u8g2.setDrawColor(1);
  } else if (!gpsValid) {
    u8g2.drawStr(8, 8, "ICG SAFETY | GPS LOST");
  } else if (currentBoundary == STATE_CRITICAL) {
    u8g2.drawBox(0, 0, 128, 10);
    u8g2.setDrawColor(0);
    u8g2.drawStr(12, 8, "!! BORDER ALERT !!");
    u8g2.setDrawColor(1);
  } else if (currentBoundary == STATE_APPROACHING) {
    u8g2.drawStr(6, 8, "CAUTION: APPROACHING");
  } else {
    u8g2.drawStr(14, 8, "ICG: SAFE ZONE");
  }

  u8g2.drawHLine(0, 11, 128);

  char line[36];
  const char* linkTxt = (WiFi.status() == WL_CONNECTED) ? "WIFI" : (simRegistered ? "GSM" : "USB");
  snprintf(line, sizeof(line), "Sat:%lu | %s | CSQ:%d", (unsigned long)sats, linkTxt, simCsq);
  u8g2.drawStr(0, 21, line);

  if (gpsValid) {
    snprintf(line, sizeof(line), "Lat: %.6f", lat);
    u8g2.drawStr(0, 32, line);

    snprintf(line, sizeof(line), "Lon: %.6f", lon);
    u8g2.drawStr(0, 42, line);

    snprintf(line, sizeof(line), "Spd: %.1fkt  Alt: %.0fm", speedKnots, alt);
    u8g2.drawStr(0, 52, line);

    snprintf(line, sizeof(line), "State: %s", boundaryStateStr(currentBoundary));
    u8g2.drawStr(0, 62, line);
  } else {
    u8g2.drawStr(0, 34, "GPS SIGNAL LOST");
    u8g2.drawStr(0, 46, "Waiting for 3D satellite");
    u8g2.drawStr(0, 58, "fix (place near window)...");
  }

  u8g2.sendBuffer();
}

// ==============================================================================
// 8. SETUP & MAIN LOOP
// ==============================================================================
void setup() {
  Serial.begin(115200);
  delay(300);

  pinMode(PIN_STATUS_LED, OUTPUT);
  pinMode(PIN_SOS_BUTTON, INPUT_PULLUP);
  pinMode(SIM_RST, OUTPUT);
  digitalWrite(SIM_RST, HIGH);

  // Start GPS (UART2) & SIM800L (UART1)
  // Note: Do NOT call pinMode() after .begin() on ESP32 Core 3.x as it detaches UART RX!
  GPS.begin(9600, SERIAL_8N1, GPS_RX, GPS_TX);
  if (ENABLE_SIM800L) {
    SIM.begin(9600, SERIAL_8N1, SIM_RX, SIM_TX);
  }

  // Start I2C & SH1106 OLED (0x3C)
  Wire.begin(OLED_SDA, OLED_SCL);
  u8g2.setI2CAddress(0x3C * 2);
  u8g2.begin();
  u8g2.setFont(u8g2_font_5x7_tf);
  u8g2.clearBuffer();
  u8g2.drawStr(10, 22, "NIE MYSURU - ECE");
  u8g2.drawStr(10, 36, "ICG SAFETY SYSTEM");
  u8g2.drawStr(10, 50, "Initializing...");
  u8g2.sendBuffer();

  Serial.println(F("================================================="));
  Serial.println(F(" ICG SAFETY SYSTEM: ESP32 + SH1106 + NEO-6M + SIM800L"));
  Serial.println(F("================================================="));
  Serial.flush();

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

  Serial.println(F("[BOOT] Checking SIM800L..."));
  Serial.flush();
  pollSim800L();
  lastSimCheckMs = millis();
  lastTelemetryMs = millis() - TELEMETRY_INTERVAL_MS; // Emit first telemetry immediately
  Serial.println(F("GPS + OLED + SIM800L + WEB TELEMETRY STARTED"));
  Serial.flush();
}

void loop() {
  uint32_t now = millis();

  // 1. Continuously read NEO-6M NMEA stream (bounded so noisy RX never starves loop)
  int gpsBytes = 0;
  while (GPS.available() && gpsBytes++ < 512) {
    gps.encode(GPS.read());
  }

  bool gpsValid = gps.location.isValid() && gps.location.age() < 5000;
  double lat = gpsValid ? gps.location.lat() : 0.0;
  double lon = gpsValid ? gps.location.lng() : 0.0;
  double alt = gps.altitude.isValid() ? gps.altitude.meters() : 0.0;
  double speedKnots = gps.speed.isValid() ? gps.speed.knots() : 0.0;
  double headingDeg = gps.course.isValid() ? gps.course.deg() : 0.0;
  double hdop = gps.hdop.isValid() ? gps.hdop.hdop() : 99.9;
  uint32_t sats = gps.satellites.isValid() ? gps.satellites.value() : 0;

  // 2. Local independent boundary calculation
  evaluateLocalGeofence(gpsValid, lat, lon);

  // 3. Physical BOOT button (GPIO 0) SOS trigger
  bool btn = digitalRead(PIN_SOS_BUTTON);
  if (btn == LOW && lastBtnState == HIGH) {
    delay(40);
    if (digitalRead(PIN_SOS_BUTTON) == LOW) {
      if (!sosActive) triggerHardwareSos("ESP32_BOOT_BUTTON_SOS", gpsValid, lat, lon);
      else sosActive = false;
    }
  }
  lastBtnState = btn;

  // 4. Listen for Serial commands from website / monitor
  handleSerialCommands();

  // 5. Refresh SIM800L cellular status & auto-reconnect Wi-Fi periodically
  if (now - lastSimCheckMs >= SIM_POLL_INTERVAL_MS) {
    lastSimCheckMs = now;
    pollSim800L();
  }
  if (strlen(WIFI_SSID) > 0 && WiFi.status() != WL_CONNECTED && (now - lastWifiRetryMs >= 15000)) {
    lastWifiRetryMs = now;
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }

  // 6. Blink onboard Blue LED according to safety status
  uint32_t blinkMs = (sosActive || currentBoundary == STATE_CRITICAL) ? 150 : (gpsValid ? 800 : 1800);
  if (now - lastLedMs >= blinkMs) {
    lastLedMs = now;
    ledState = !ledState;
    digitalWrite(PIN_STATUS_LED, ledState ? HIGH : LOW);
  }

  // 7. Update SH1106 OLED every 1 second
  if (now - lastOledMs >= 1000) {
    lastOledMs = now;
    renderOled(gpsValid, lat, lon, alt, sats, speedKnots);
  }

  // 8. Stream live JSON telemetry to Website (Serial + Wi-Fi) every 3 seconds
  if (now - lastTelemetryMs >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryMs = now;

    char isoTime[32] = "1970-01-01T00:00:00Z";
    if (gps.date.isValid() && gps.time.isValid()) {
      snprintf(isoTime, sizeof(isoTime), "%04d-%02d-%02dT%02d:%02d:%02dZ",
               gps.date.year(), gps.date.month(), gps.date.day(),
               gps.time.hour(), gps.time.minute(), gps.time.second());
    }

    const char* activeComm = (WiFi.status() == WL_CONNECTED) ? "WIFI_HTTP" : "USB_SERIAL_BRIDGE";

    char json[1024];
    snprintf(json, sizeof(json),
      "{\"boat_id\":\"%s\",\"vessel_name\":\"%s\",\"device_id\":\"%s\","
      "\"hardware_profile\":\"ESP32 + SH1106 OLED + NEO-6M + SIM800L\","
      "\"comm_mode\":\"%s\",\"timestamp\":\"%s\","
      "\"latitude\":%.6f,\"longitude\":%.6f,"
      "\"speed_knots\":%.2f,\"heading_deg\":%.1f,\"altitude_m\":%.1f,"
      "\"satellites\":%lu,\"hdop\":%.2f,\"gps_valid\":%s,\"gps_chars\":%lu,"
      "\"boundary_status\":\"%s\",\"distance_to_boundary_m\":%.1f,"
      "\"sim800l_ready\":%s,\"sim_inserted\":%s,\"sim800l_registered\":%s,"
      "\"sim800l_reg_text\":\"%s\",\"sim800l_csq\":%d,\"sim800l_operator\":\"%s\","
      "\"sos_active\":%s}",
      VESSEL_BOAT_ID, VESSEL_NAME, HARDWARE_DEVICE_ID,
      activeComm, isoTime,
      lat, lon,
      speedKnots, headingDeg, alt,
      (unsigned long)sats, hdop, gpsValid ? "true" : "false", (unsigned long)gps.charsProcessed(),
      boundaryStateStr(currentBoundary), lastDistMeters,
      simAtReady ? "true" : "false",
      simInserted ? "true" : "false",
      simRegistered ? "true" : "false",
      simRegText, simCsq, simOperator,
      sosActive ? "true" : "false"
    );

    // Emit structured line over USB Serial (read by Chrome Web Serial or Python Bridge)
    Serial.print("HW_TELEMETRY:");
    Serial.println(json);

    // Push directly over Wi-Fi if connected
    if (WiFi.status() == WL_CONNECTED) {
      postToServer("/api/hardware/telemetry", String(json));
    }
  }
}
