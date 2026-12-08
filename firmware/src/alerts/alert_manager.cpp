#include "alert_manager.h"

AlertManager::AlertManager()
    : currentPattern(BUZZER_SILENT), lastToggleMs(0), buzzerState(false) {}

void AlertManager::begin() {
    pinMode(PIN_LED_GREEN, OUTPUT);
    pinMode(PIN_LED_YELLOW, OUTPUT);
    pinMode(PIN_LED_RED, OUTPUT);
    pinMode(PIN_BUZZER, OUTPUT);

    setLeds(false, false, false);
    digitalWrite(PIN_BUZZER, LOW);
}

void AlertManager::setLeds(bool green, bool yellow, bool red) {
    digitalWrite(PIN_LED_GREEN, green ? HIGH : LOW);
    digitalWrite(PIN_LED_YELLOW, yellow ? HIGH : LOW);
    digitalWrite(PIN_LED_RED, red ? HIGH : LOW);
}

void AlertManager::update(BoundaryAlertState boundaryState, bool sosActive, bool weatherSevere) {
    if (sosActive) {
        setLeds(false, false, true); // Red LED
        currentPattern = BUZZER_SOS_DISTRESS_CHIME;
    } else if (boundaryState == BOUNDARY_STATE_CRITICAL || weatherSevere) {
        setLeds(false, false, true); // Red LED
        currentPattern = BUZZER_URGENT_CONTINUOUS;
    } else if (boundaryState == BOUNDARY_STATE_APPROACHING) {
        setLeds(false, true, false); // Yellow LED
        currentPattern = BUZZER_INTERMITTENT_PULSE;
    } else if (boundaryState == BOUNDARY_STATE_GPS_LOST) {
        setLeds(false, true, true);  // Amber warning
        currentPattern = BUZZER_INTERMITTENT_PULSE;
    } else {
        // Safe Normal
        setLeds(true, false, false); // Green LED
        currentPattern = BUZZER_SILENT;
    }

    handleBuzzerRhythm();
}

void AlertManager::triggerSosPattern() {
    currentPattern = BUZZER_SOS_DISTRESS_CHIME;
    setLeds(false, false, true);
}

void AlertManager::silenceBuzzer() {
    currentPattern = BUZZER_SILENT;
    digitalWrite(PIN_BUZZER, LOW);
}

void AlertManager::handleBuzzerRhythm() {
    uint32_t now = millis();

    switch (currentPattern) {
        case BUZZER_SILENT:
            buzzerState = false;
            digitalWrite(PIN_BUZZER, LOW);
            break;

        case BUZZER_INTERMITTENT_PULSE:
            // 200ms ON, 1800ms OFF
            if (buzzerState && (now - lastToggleMs >= 200)) {
                buzzerState = false;
                digitalWrite(PIN_BUZZER, LOW);
                lastToggleMs = now;
            } else if (!buzzerState && (now - lastToggleMs >= 1800)) {
                buzzerState = true;
                digitalWrite(PIN_BUZZER, HIGH);
                lastToggleMs = now;
            }
            break;

        case BUZZER_URGENT_CONTINUOUS:
            // 400ms ON, 200ms OFF
            if (buzzerState && (now - lastToggleMs >= 400)) {
                buzzerState = false;
                digitalWrite(PIN_BUZZER, LOW);
                lastToggleMs = now;
            } else if (!buzzerState && (now - lastToggleMs >= 200)) {
                buzzerState = true;
                digitalWrite(PIN_BUZZER, HIGH);
                lastToggleMs = now;
            }
            break;

        case BUZZER_SOS_DISTRESS_CHIME:
            // Morse-style SOS beep (150ms ON, 150ms OFF)
            if (buzzerState && (now - lastToggleMs >= 150)) {
                buzzerState = false;
                digitalWrite(PIN_BUZZER, LOW);
                lastToggleMs = now;
            } else if (!buzzerState && (now - lastToggleMs >= 150)) {
                buzzerState = true;
                digitalWrite(PIN_BUZZER, HIGH);
                lastToggleMs = now;
            }
            break;
    }
}
