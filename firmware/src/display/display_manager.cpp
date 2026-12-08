#include "display_manager.h"

DisplayManager::DisplayManager()
    : display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, -1), oledAvailable(false) {}

void DisplayManager::begin() {
    Wire.begin(PIN_I2C_SDA, PIN_I2C_SCL);
    if (display.begin(SSD1306_SWITCHCAPVCC, OLED_I2C_ADDRESS)) {
        oledAvailable = true;
        display.clearDisplay();
        display.setTextColor(SSD1306_WHITE);
        display.setTextSize(1);
        display.setCursor(10, 15);
        display.println(F("NIE MYSURU - ECE"));
        display.setCursor(10, 30);
        display.println(F("MARITIME SAFETY"));
        display.setCursor(10, 45);
        display.println(F("BOOTING FIRMWARE"));
        display.display();
        delay(1000);
    } else {
        Serial.println(F("[OLED] Warning: SSD1306 OLED display not detected on I2C bus."));
    }
}

void DisplayManager::renderDashboard(
    BoundaryAlertState boundaryStatus,
    float distanceMeters,
    float speedKnots,
    uint8_t satellites,
    bool gpsValid,
    bool sosActive,
    float batteryPct,
    const char* timeIso
) {
    if (!oledAvailable) return;

    display.clearDisplay();

    // Top Status Header Bar
    display.fillRect(0, 0, SCREEN_WIDTH, 12, SSD1306_WHITE);
    display.setTextColor(SSD1306_BLACK);
    display.setTextSize(1);
    display.setCursor(2, 2);
    display.print(F("NIE"));
    display.setCursor(35, 2);
    display.printf("SAT:%02d", satellites);
    display.setCursor(85, 2);
    display.printf("BAT:%02.0f%%", batteryPct);

    // Main Boundary Status Banner
    display.setTextColor(SSD1306_WHITE);
    display.setCursor(2, 16);

    if (sosActive) {
        display.setTextSize(2);
        display.println(F("! SOS ON !"));
        display.setTextSize(1);
        display.println(F("DISTRESS SIGNAL SENT"));
    } else if (!gpsValid || boundaryStatus == BOUNDARY_STATE_GPS_LOST) {
        display.setTextSize(1);
        display.println(F("BORDER: GPS LOST"));
        display.setCursor(2, 30);
        display.println(F("NO SATELLITE FIX"));
    } else if (boundaryStatus == BOUNDARY_STATE_CRITICAL) {
        display.setTextSize(2);
        display.println(F("BORDER ALERT"));
        display.setTextSize(1);
        display.setCursor(2, 34);
        display.println(F("TURN BACK TO PORT"));
    } else if (boundaryStatus == BOUNDARY_STATE_APPROACHING) {
        display.setTextSize(1);
        display.println(F("APPROACHING BORDER"));
        display.setCursor(2, 30);
        display.printf("DIST: %.0fm TO LINE\n", distanceMeters);
    } else {
        display.setTextSize(2);
        display.println(F("SAFE ZONE"));
        display.setTextSize(1);
        display.setCursor(2, 34);
        display.printf("DIST: %.0fm BUFFER\n", distanceMeters);
    }

    // Bottom Navigation Details Bar
    display.drawFastHLine(0, 48, SCREEN_WIDTH, SSD1306_WHITE);
    display.setCursor(2, 52);
    display.printf("SPD:%.1fkt", speedKnots);
    display.setCursor(70, 52);
    // Display HH:MM from ISO string
    if (strlen(timeIso) >= 16) {
        display.printf("%.5s UTC", timeIso + 11);
    } else {
        display.print(F("GPS LOST"));
    }

    display.display();
}

void DisplayManager::renderEmergencyScreen(const char* categoryText, const char* statusText) {
    if (!oledAvailable) return;

    display.clearDisplay();
    display.fillRect(0, 0, SCREEN_WIDTH, 14, SSD1306_WHITE);
    display.setTextColor(SSD1306_BLACK);
    display.setCursor(10, 3);
    display.print(F("EMERGENCY DISTRESS"));

    display.setTextColor(SSD1306_WHITE);
    display.setTextSize(1);
    display.setCursor(2, 20);
    display.println(categoryText);

    display.setCursor(2, 36);
    display.print(F("STATUS: "));
    display.println(statusText);

    display.setCursor(2, 50);
    display.println(F("STAY CALM - AID ALERTED"));
    display.display();
}
