#ifndef ALERT_MANAGER_H
#define ALERT_MANAGER_H

#include <Arduino.h>
#include "../../include/system_types.h"
#include "../config/device_config.h"

enum BuzzerPattern {
    BUZZER_SILENT = 0,
    BUZZER_INTERMITTENT_PULSE = 1,
    BUZZER_URGENT_CONTINUOUS = 2,
    BUZZER_SOS_DISTRESS_CHIME = 3
};

class AlertManager {
public:
    AlertManager();
    void begin();
    void update(BoundaryAlertState boundaryState, bool sosActive, bool weatherSevere);
    void triggerSosPattern();
    void silenceBuzzer();

private:
    void setLeds(bool green, bool yellow, bool red);
    void handleBuzzerRhythm();

    BuzzerPattern currentPattern;
    uint32_t lastToggleMs;
    bool buzzerState;
};

#endif // ALERT_MANAGER_H
