# Heaven ESP32 CSI Hardware Firmware

This directory contains the production-grade ESP-IDF firmware for collecting Wi-Fi Channel State Information (CSI) from an ESP32 DevKit to monitor elderly mobility and detect sudden perturbations.

---

## 1. Supported Hardware Targets

- **ESP32-WROOM-32 / ESP32-DevKitC v4** (Target: `esp32`)
- **ESP32-S3 DevKit** (Target: `esp32s3`)

---

## 2. Prerequisites & ESP-IDF Setup

Ensure ESP-IDF (v5.1, v5.2, or v5.3) is installed:

```bash
# Set up ESP-IDF environment in your shell
# Linux / macOS:
. $HOME/esp/esp-idf/export.sh

# Windows PowerShell:
. C:\Users\<Username>\esp\esp-idf\export.ps1
```

---

## 3. Configuration & Credentials

Edit `main/main.c` or configure via `idf.py menuconfig`:

```bash
cd firmware/esp32_csi
idf.py set-target esp32
idf.py menuconfig
```

Set:
- Wi-Fi SSID: `HEAVEN_CSI_AP`
- Wi-Fi Password: `elderly_safety`
- Channel: `6` (Fixed 2.4 GHz 802.11n AP)

---

## 4. Build, Flash & Monitor Commands

```bash
# 1. Clean and build firmware
idf.py build

# 2. Flash to connected ESP32 (replace COM port or /dev/ttyUSB0 as appropriate)
idf.py -p COM3 flash

# 3. Monitor live serial CSI output at 115200 baud
idf.py -p COM3 monitor
```

---

## 5. Serial CSI Output Stream (JSON Lines)

Once connected to the access point, the ESP32 outputs continuous JSON Lines records:

```json
{"device_id":"ESP32_HEAVEN_01","sequence":1024,"timestamp":1729765200,"rssi":-58,"channel":6,"subcarriers_count":52,"amplitudes":[12.4,14.1,13.8,11.2,...],"source":"esp32_csi"}
```

These records are directly ingested by the Heaven backend via USB UART serial or bridged into MQTT topics.
