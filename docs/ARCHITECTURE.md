# Heaven System Architecture Document

## 1. Product Goal & Identity
**Heaven** is an experimental, camera-free elderly safety monitoring prototype utilizing Wi-Fi Channel State Information (CSI) gathered from an ESP32 DevKit, processed by a local Python intelligence engine, and visualized through a high-fidelity monitoring dashboard.

---

## 2. Multi-Layer Technical Architecture

```
+-----------------------------------------------------------------------------------+
| LAYER A: PHYSICAL SENSING ENVIRONMENT                                             |
| - ESP32 / ESP32-S3 Wi-Fi Station (DevKit)                                          |
| - Wi-Fi Router / AP generating 802.11n packets                                     |
| - Espressif ESP-IDF CSI Rx Hook (esp_wifi_set_csi_rx_cb)                          |
| - Lightweight FreeRTOS queue -> Serial JSONL / Binary stream (~100 Hz nominal)    |
+-----------------------------------------------------------------------------------+
                                      |
                     [USB Serial / Local MQTT Transport]
                                      v
+-----------------------------------------------------------------------------------+
| LAYER B: DATA TRANSPORT & PROVENANCE INGESTION                                    |
| - Serial Monitor reader / Paho MQTT Async Client                                 |
| - Topic: heaven/{home_id}/{room_id}/csi, heartbeat, status, incidents           |
| - Strict Data-Source Provenance Tagging:                                          |
|   `esp32_csi` | `simulated` | `dataset_replay` | `manual_test`                   |
| - Stale detection: Heartbeat timeout (15s) vs CSI packet reception timeout        |
+-----------------------------------------------------------------------------------+
                                      |
                                      v
+-----------------------------------------------------------------------------------+
| LAYER C: BACKEND INTELLIGENCE ENGINE (FastAPI + NumPy + scikit-learn + SQLite)   |
| 1. CSI Signal Preprocessor:                                                       |
|    - Subcarrier phase unwrapping & static subcarrier filtering (52/64 bins)       |
|    - Hampel outlier filter & Butterworth low-pass filter                          |
| 2. Feature Extraction:                                                            |
|    - Time-domain: Variance, Mean, Energy, Crest Factor, Inter-Quartile Range       |
|    - Frequency-domain: Spectral Entropy, Dominant Doppler Shift, FFT Centroid      |
| 3. Activity Recognition Pipeline:                                                 |
|    - Baseline Random Forest Classifier (trained on feature vectors)               |
|    - Verified classes: Stillness, Walking, Sitting, Resting/Lie Down              |
|    - Fall Detection: Explicitly marked as EXPERIMENTAL (heuristic disturbance)    |
| 4. Incident Assessment State Machine:                                             |
|    - States: Normal -> Candidate -> Watching (60s window) -> Suspected Incident   |
|              -> Acknowledged -> Resolved / Dismissed                              |
|    - Sleep/Night Context: Suppresses false alarms for stillness in bedroom        |
| 5. Routine Analyzer & Deterministic Daily Summary Generator                       |
| 6. Notifications & Voice Check: Telegram Bot service & Simulated audio check     |
+-----------------------------------------------------------------------------------+
                                      |
                         [REST API & WebSockets / SSE]
                                      v
+-----------------------------------------------------------------------------------+
| LAYER D: DASHBOARD & UI INTERFACE                                                 |
| - Design Tokens: Deep teal (#0F766E), mint (#CCFBF1), off-white, coral alerts     |
| - Preserved & Adapted `.btn` component with hover lift and expanding animation    |
| - 8 Core Views:                                                                   |
|   1. Overview: System status, telemetry cards, open incidents, activity timeline   |
|   2. Live Monitoring: 52-subcarrier CSI heatmap, real-time variance chart         |
|   3. Activity History: Filterable classification logs, confidence meters          |
|   4. Incidents: Incident escalation management (Acknowledge, Resolve, Notes)      |
|   5. Sensor Health: Heartbeat, packet rate, broker telemetry, stale indicators    |
|   6. Routine Insights: 24h activity patterns, stillness distribution              |
|   7. Daily Summary: Plain-language health report grounded strictly in stored data |
|   8. Settings: Provenance controls, simulator scenario player, thresholds         |
+-----------------------------------------------------------------------------------+
```

---

## 3. Data Source Provenance Model
Heaven enforces strict provenance tagging on every record, classification, and alert:
- `esp32_csi`: Real Wi-Fi CSI acquired from a physical ESP32.
- `simulated`: Synthetic signal generated by the NumPy simulator.
- `dataset_replay`: Records replayed from benchmark datasets (e.g., UT-HAR).
- `manual_test`: Verification incidents manually injected during testing.

The dashboard UI permanently renders the active source badge to guarantee transparency.
