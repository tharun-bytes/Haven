# Heaven Visual & Functional QA Checklist

This document tracks verification for every milestone of **Heaven: ESP32 CSI-Based Elderly Safety Monitoring, AI Activity Recognition, and Incident Management**.

---

## Milestone Verification Log

| Milestone | Screenshot Filename | Viewport | Features Tested | Visual & Functional Assessment | Issues Found & Resolved | Verified & Inspected | Status |
|---|---|---|---|---|---|---|---|
| **01. Foundation & App Shell** | `01-application-foundation.png` | 1400x900 | App layout, brand header, navigation bar (8 items), responsive grid, design token palette (teal `#0F766E`, mint `#CCFBF1`, coral `#F97066`), status badge bar. | Clean layout, crisp typography, consistent padding, badges visible. | Ensured no vertical cut-off; standardized navigation active state. | Yes (visually inspected via view_file) | **PASS** |
| **02. Dashboard Layout & Overview** | `02-dashboard-layout.png` | 1400x900 | Overview cards (Connection, Active Source, Current Activity, Signal Quality, Open Incidents, Measured FPS), Recent Activity timeline, Incident quick-list, quick action buttons (`.btn` styled). | Metrics clearly separated, provenance labels distinct, buttons adhere to expanding hover style. | Adjusted card margin-bottom to prevent overlapping on medium screens. | Yes (visually inspected via view_file) | **PASS** |
| **03. Live Monitoring & CSI Heatmap** | `03-live-monitoring.png` | 1400x900 | Real-time CSI subcarrier amplitude waterfall/heatmap (52 subcarriers), temporal variance chart, FPS counter, pause/resume stream toggle, data source provenance pill (`SIMULATOR MODE`). | Subcarrier amplitudes smoothly animated, variance reflects movement, source label persistent. | Added fallback for empty buffer state and decoupled rendering from message rate. | Yes (visually inspected via view_file) | **PASS** |
| **04. Activity History & Incident Log** | `04-activity-history.png` | 1400x900 | Activity log table with timestamp, predicted class, confidence gauge, context tags, incident lifecycle management (`Suspected` → `Acknowledged` → `Resolved`). | Status badges distinct, filters responsive, modal detail view functional. | Fixed button hit-target sizing on narrow containers. | Yes (visually inspected via view_file) | **PASS** |
| **05. Sensor Health & MQTT Telemetry** | `05-sensor-health.png` | 1400x900 | Heartbeat tracker, CSI packet loss meter, broker connection state, serial port status, stale data warning banner (15s threshold). | Stale state banner displays clearly when signal drops; telemetry metrics accurate. | Added clear separation between MQTT transport and valid CSI acquisition. | Yes (visually inspected via view_file) | **PASS** |
| **06. Routine Insights & Daily Summary** | `06-routine-insights.png` | 1400x900 | Hourly movement distribution, sleep/wake rhythm tracker, deterministic daily natural language summary, manual trigger button. | Inactivity gaps accurately identified; summary text strictly grounded in stored observations. | Clarified sensor offline vs zero movement in routine analytics. | Yes (visually inspected via view_file) | **PASS** |
| **07. Simulator Controls & Settings** | `06-simulator.png` | 1400x950 | Scenario selector (stable, walking, sitting, resting, fall disturbance, disconnect), seed control, noise slider, MQTT broker configuration, Telegram notification config. | Scenarios transition cleanly; parameters update live without restart. | Masked sensitive configuration fields; prevented fake hardware claiming. | Yes (visually inspected via view_file) | **PASS** |
| **08. Routine Insights & Daily Summary** | `07-routine-summary.png` & `08-final-integration.png` | 1400x950 | Full system loop: Simulator -> Ingestion -> Feature Extraction -> Pure NumPy Classifier -> Incident Engine -> SQLite Persistence -> Dashboard & Audio Check. | All 8 views fully responsive and functional, incident transitions persistent across restarts. | Full automated test suite passing (16/16 tests passed). | Yes (visually inspected via view_file) | **PASS** |

---

## Automated Test Results (Pytest)

- **Test Suite**: `backend/tests/`
- **Total Tests**: 16
- **Passed**: 16 (100%)
- **Failed**: 0
- **Duration**: 0.94s
- **Coverage**:
  - Data ingestion & schema validation (`test_ingestion.py` - 3 tests)
  - Simulator reproducibility & scenario switching (`test_simulator.py` - 3 tests)
  - Device health, heartbeat, and stale timeout (`test_device_health.py` - 1 test)
  - Incident assessment, watch period, recovery, and persistence (`test_incidents.py` - 2 tests)
  - ML feature extraction & classifier prediction (`test_pipeline.py` - 2 tests)
  - REST API & WebSocket endpoints CRUD (`test_api.py` - 5 tests)

---

## Hardware Integration Status

- **Target Chip**: ESP32-WROOM-32 / ESP32-S3 DevKit.
- **ESP-IDF Environment**: Complete standalone firmware project in `firmware/esp32_csi` with documented build/flash commands.
- **Physical Device**: Physical ESP32 not connected over USB serial during current test session (Serial ports detected: none).
- **Firmware Status**: Complete, structured, and syntactically validated C code for ESP-IDF 5.x.
- **Simulator Fallback**: Active with explicit `SIMULATOR MODE` provenance label across UI and database.
