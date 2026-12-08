# ESP32 Firmware Architecture & Hardware Wiring Guide
## Integrated Safety & Fishing Advisory System

### 1. Hardware Bill of Materials (BOM)
- **Microcontroller:** ESP32 DevKit V1 (30-pin, dual-core Xtensa LX6 @ 240MHz, 520KB SRAM, 4MB Flash)
- **GPS Receiver:** u-blox NEO-M8N GPS/GLONASS Module with active ceramic patch antenna
- **Cellular Modem:** SIMCom A7670C 4G LTE Cat-1 / 2G GSM breakout with micro-SIM slot
- **Long-Range Transceiver (Experimental):** Core1262 LoRa module based on Semtech SX1262 (868MHz)
- **Display:** 0.96-inch I2C Monochrome OLED Display (SSD1306, 128x64 pixels)
- **Actuators:**
  - 3x 5mm High-Brightness Diffused LEDs (Green, Yellow, Red)
  - 1x 5V Active Piezo Buzzer (85dB @ 10cm)
  - 1x Heavy-Duty Sealed Industrial Pushbutton (Active LOW, external 10k pull-up resistor)
- **Power Management:** 3.7V 18650 Li-Ion Cell (2600mAh) with TP4056 charging IC & 5V/3.3V LDO regulator

### 2. GPIO Pinout Mapping Table

| Peripheral | Signal | ESP32 Pin | Interface | Notes |
|---|---|---|---|---|
| **NEO-M8N GPS** | TX | GPIO 16 | UART2 RX | 9600 Baud NMEA 0183 |
| | RX | GPIO 17 | UART2 TX | Configuration commands |
| **SSD1306 OLED** | SDA | GPIO 21 | I2C Data | 400kHz Fast Mode |
| | SCL | GPIO 22 | I2C Clock | Pull-up 4.7k to 3.3V |
| **A7670C Modem** | TX | GPIO 4 | UART1 RX | 115200 Baud AT command interface |
| | RX | GPIO 2 | UART1 TX | |
| | PWRKEY | GPIO 15 | GPIO Output | 1000ms pulse for power on/off |
| **SX1262 LoRa** | SCK | GPIO 18 | VSPI SCK | 868MHz Band |
| | MISO | GPIO 19 | VSPI MISO | |
| | MOSI | GPIO 23 | VSPI MOSI | |
| | NSS | GPIO 5 | VSPI CS | Active LOW |
| | DIO1 | GPIO 33 | GPIO Input | Interrupt line |
| | NRST | GPIO 32 | GPIO Output | Hardware Reset |
| | BUSY | GPIO 35 | GPIO Input | RF Busy status |
| **Visual Indicators** | Green LED | GPIO 25 | GPIO Output | Safe Zone indication |
| | Yellow LED | GPIO 26 | GPIO Output | Caution Buffer (&lt;1000m) |
| | Red LED | GPIO 27 | GPIO Output | Border Alert / SOS Active |
| **Audible Alert** | Buzzer | GPIO 14 | GPIO Output | Intermittent / Continuous Alarm |
| **Distress Input** | SOS Button | GPIO 34 | Input Pull-up | Hardware debounced, triggers SOS |
| **Battery ADC** | V_BAT Sense | GPIO 36 (VP) | ADC1_CH0 | 2:1 Resistor voltage divider |

### 3. Firmware Build & Flash (PlatformIO)
```bash
# Navigate to firmware directory
cd firmware

# Compile firmware
pio run

# Flash to connected ESP32 over USB
pio run --target upload

# Open Serial Monitor
pio device monitor -b 115200
```
