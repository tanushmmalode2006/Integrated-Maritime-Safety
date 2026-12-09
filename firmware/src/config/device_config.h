#ifndef DEVICE_CONFIG_H
#define DEVICE_CONFIG_H

#include <Arduino.h>

// ==============================================================================
// DEVICE & VESSEL IDENTITY
// ==============================================================================
#define VESSEL_BOAT_ID          "LIVE_HW_01"
#define VESSEL_NAME             "NIE Live Hardware"
#define HARDWARE_SERIAL_NO      "ESP32-NEO6M-SIM800L-001"
#define FIRMWARE_VERSION        "1.1.0-HW"

// ==============================================================================
// PIN DEFINITIONS (ESP32 DevKit 38-Pin CP2102 + NEO-6M + SIM800L)
// ==============================================================================
// GPS Interface (Hardware Serial 2 - u-blox NEO-6M HW-248)
#define PIN_GPS_RX              16   // Connect to NEO-6M TX
#define PIN_GPS_TX              17   // Connect to NEO-6M RX
#define GPS_BAUD_RATE           9600

// I2C Interface (Optional SSD1306 OLED Display, BME280/DS3231)
#define PIN_I2C_SDA             21
#define PIN_I2C_SCL             22
#define OLED_I2C_ADDRESS        0x3C
#define SCREEN_WIDTH            128
#define SCREEN_HEIGHT           64

// Local Alert Actuators (GPIO 2 is Onboard Blue LED)
#define PIN_LED_GREEN           32   // Optional external Safe status LED
#define PIN_LED_YELLOW          33   // Optional external Caution LED
#define PIN_LED_RED             2    // Onboard Blue LED (or external Red LED)
#define PIN_BUZZER              13   // Optional Active Piezo Buzzer

// Emergency Inputs (GPIO 0 is Built-in BOOT button on ESP32)
#define PIN_SOS_BUTTON          0    // Built-in BOOT button / Ext SOS Pushbutton (Active LOW)
#define SOS_DEBOUNCE_MS         50   // Debounce window in ms

// Cellular Modem SIM800L (Hardware Serial 1 - 2G GSM/GPRS)
// Note: Power SIM800L VCC from dedicated 3.7V-4.2V (2A) battery/buck, common GND!
#define PIN_MODEM_RX            26   // ESP32 G26 <- SIM800L TXD
#define PIN_MODEM_TX            27   // ESP32 G27 -> SIM800L RXD
#define PIN_MODEM_PWRKEY        25   // SIM800L RST (Optional)
#define MODEM_BAUD_RATE         9600
#define EMERGENCY_SMS_RECIPIENT "+919845012345"

// Wi-Fi Telemetry Credentials (Optional LAN direct MQTT/HTTP)
#define WIFI_SSID               ""
#define WIFI_PASSWORD           ""

// LoRa SX1262 SPI Interface (Core1262 Experimental Module)
#define PIN_LORA_NSS            5
#define PIN_LORA_SCK            18
#define PIN_LORA_MISO           19
#define PIN_LORA_MOSI           23
#define PIN_LORA_DIO1           33
#define PIN_LORA_NRST           32
#define PIN_LORA_BUSY           35
#define LORA_FREQUENCY_MHZ      868.0 // IN865-867 / 868 ISM band
#define LORA_TX_POWER_DBM       14

// Optional Battery ADC Input
#define PIN_BATTERY_ADC         36   // Analog Pin (VP)
#define BATTERY_VOLTAGE_DIVIDER 2.0f

// ==============================================================================
// GEOFENCING THRESHOLDS & HYSTERESIS
// ==============================================================================
#define GEOFENCE_YELLOW_BUFFER_METERS 1000.0f  // 1 km approaching warning zone
#define GEOFENCE_HYSTERESIS_SAMPLES    3        // Consecutive samples to confirm state transition
#define GPS_FIX_TIMEOUT_MS             10000    // Alert if GPS lost for > 10s

// ==============================================================================
// COMMUNICATION INTERVALS & TIMEOUTS
// ==============================================================================
#define TELEMETRY_PUBLISH_INTERVAL_MS 5000     // Normal reporting interval
#define SOS_RETRY_INTERVAL_MS         8000     // SOS retransmission interval until ACK
#define MAX_SOS_RETRY_COUNT           10       // Fallback to SMS after N retries

// MQTT Broker Credentials
#define MQTT_SERVER_HOST        "maritime-server.local"
#define MQTT_SERVER_PORT        1883
#define MQTT_TOPIC_TELEMETRY    "maritime/boats/" VESSEL_BOAT_ID "/telemetry"
#define MQTT_TOPIC_SOS          "maritime/boats/" VESSEL_BOAT_ID "/sos"
#define MQTT_TOPIC_ACK          "maritime/boats/" VESSEL_BOAT_ID "/ack"

#endif // DEVICE_CONFIG_H
