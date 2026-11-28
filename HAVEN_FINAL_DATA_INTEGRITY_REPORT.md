# HAVEN — Final Data Integrity & Pre-Cleanup Validation Report

**Generated At:** `2026-11-27T15:36:39Z` (`21:06:39 IST`)  
**Target Database:** `d:\Haven\haven.db` (`344,064` bytes)  
**Mode:** Strictly Read-Only Validation (Zero records deleted, archived, or modified)

---

## 1. Current Database Record Counts

| Table | Row Count | Notes |
| :--- | :---: | :--- |
| `monitored_areas` | **5** | `AREA-01` through `AREA-05` (`AREA-03`, `AREA-04` restricted) |
| `sensors` | **3** | `SEN-CSI-01`, `SEN-PIR-01`, `SEN-RADAR-01` (all in `AREA-01`) |
| `events` | **426** | `422` hardware/AI-tagged events + `4` system/manual audit events |
| `alerts` | **72** | `71` `New`, `1` `Under Review`, `0` `Resolved` |
| `event_analyses` | **70** | All `70` are `Potential Anomaly` / `valid` |
| `app_settings` | **0** | Empty |
| **Total Records** | **576** | **450** valid records (**78.12%** overall quality; **99.77%** event completeness) |

---

## 2. Reconciled Sensor Freshness Calculations

All three registered sensors share the exact same last-received timestamp in `d:\Haven\haven.db`:
- `last_data_received_at`: `2026-11-27T10:05:22.300701Z` (`15:35:22 IST`)
- `last_communication_at`: `2026-11-27T10:05:22.300701Z`

Because no live serial bridge is actively streaming new packets, `age_seconds` increases linearly with wall-clock time:
- **Phase 5 check (`16:10 IST` / `10:40:05Z`)**: `2,082.6s`
- **Phase 6 check (`21:01 IST` / `15:31:36Z`)**: `19,574.2s`
- **Final validation (`21:06 IST` / `15:36:39Z`)**: `19,877.0s`

All three sensors exceed `haven_stale_threshold_seconds = 300s` and are consistently flagged as `Stale / Attention Needed` in both the Dataset Health and Predictive Sensor Health views.

| Sensor ID | Type | Related Events | Valid | Duplicates | Incomplete / OOR / Zero | Quality % |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `SEN-CSI-01` | `esp32_csi` | 422 | 369 | 53 | 0 / 0 / 0 | **87.44%** |
| `SEN-PIR-01` | `pir_motion` | 0 | 0 | 0 | 0 / 0 / 0 | **N/A** (`null`) |
| `SEN-RADAR-01` | `mmwave_radar` | 70 | 70 | 0 | 0 / 0 / 0 | **100.0%** |

---

## 3. Reconciliation: 53 Duplicate Candidates = 11 Exact + 42 Repeated Patterns

In `_classify_events(..., motion_window_seconds=10)`:
1. **11 Exact Duplicates**: Events with identical `(description, area_id, source)` where the first chronological record is preserved and subsequent identical copies are flagged.
2. **42 Near-Duplicate Motion Patterns**: Rapid-fire `WIFI_CSI_POSITION_TRACKER` events in `AREA-01` occurring within `10s` of a prior event with the same normalized motion signature (numeric readings masked). Exact duplicates are explicitly excluded before this step, so the two sets are **mutually exclusive**: `11 + 42 = 53`.

---

## 4. Nature of the 69 Repetitive Alerts

- The **69** flagged alerts (`ALT-0531D4` through `ALT-F868DE`) are **69 separate `Alert` database rows** (not UI-only notifications), all with:
  - `title`: `"Wi-Fi CSI & mmWave Radar Fall / Immobility Alert: Main Entrance & Reception"`
  - `area_id`: `AREA-01`
  - `status`: `New`
  - `resolution_notes`: `null` (`0` rows have operator notes)
  - `event_id`: `69` distinct `ESP32_CSI_RADAR_AI_FUSION` event IDs
- Grouping preserves **1** canonical `New` alert row and flags the remaining **69** repetitive `New` rows.

---

## 5. Database & Foreign-Key Integrity Results

- `PRAGMA integrity_check`: **`ok`**
- `PRAGMA foreign_key_check`: **`[]`** (`0` violations)
- `orphaned_references`: **`0`** across `events`, `alerts`, `event_analyses`, and `sensors`.

---

## 6. Cross-Dashboard & Graph Statistics Consistency

| Module / Endpoint | Events Inspected | Valid Hardware / Measurement Events | Missing / Incomplete | Baseline Means |
| :--- | :---: | :---: | :---: | :--- |
| **Dataset Health** (`/api/dataset/health`) | 426 | 425 complete (`99.77%`) | 1 missing `area_id` | — |
| **Signal Analytics** (`/api/analytics/signals`) | 426 | 422 with RF metrics | 4 without RF metrics | CSI `7.682`, RSSI `-58.04 dBm`, MeanAmp `16.794` |
| **Event Intelligence** (`/api/intelligence/overview`) | 426 | 422 hardware events | 4 non-hardware events | `8` episodes, `3` alert groups, `30` Z-score anomalies |

All three modules read from the exact same `426` events, `72` alerts, `70` analyses, `3` sensors, and `5` areas.

---

## 7. Genuine Observation Assessment & Records That Must Be Preserved

- **Must Be Preserved (373 Events, 3 Alerts, 70 Analyses)**:
  - All `4` system/manual audit records (`System Audit Trail` × 3, `Manual Operator Entry` × 1).
  - All `204` `ESP32_CSI_AI_CLASSIFIER` and `70` `ESP32_CSI_RADAR_AI_FUSION` events.
  - `95` canonical `WIFI_CSI_POSITION_TRACKER` events.
  - All `70` `event_analyses` rows (`0` analyses are linked to the `53` `WIFI_CSI_POSITION_TRACKER` candidates).
  - `3` canonical alerts (`1` `Under Review` + `1` canonical `New` fall alert + `1` other alert).
- **Important Note on the 42 Near-Duplicate Motion Events**:
  - The **11 exact duplicates** are 100% identical to earlier records (zero unique telemetry).
  - The **42 rapid-fire motion events** (`<= 10s` apart) have unique timestamps (~8s intervals) and slightly different `Signal`, `MeanAmp`, and `RSSI` readings. If you want to preserve every distinct RF reading, you can approve cleaning **only the 11 exact duplicates + 69 repetitive alerts** (`deduplicate_near_motion_events=false`), or approve the **full 53 events + 69 alerts** cleanup.

---

## 8. Final Cleanup Preview (Exact Record IDs)

### A. 11 Exact Duplicate Events (`WIFI_CSI_POSITION_TRACKER`, `AREA-01`)
Reason: Identical `(description, area_id, source)` to an earlier stored record.
`EVT-1353D51B`, `EVT-2180E763`, `EVT-30D7AEAD`, `EVT-42B483DF`, `EVT-7F3AB929`, `EVT-981C02CD`, `EVT-B4DE4BF8`, `EVT-EBCD3520`, `EVT-F23C5506`, `EVT-F765A5CB`, `EVT-F89B3946`

### B. 42 Rapid-Fire Near-Duplicate Motion Events (`WIFI_CSI_POSITION_TRACKER`, `AREA-01`)
Reason: Same normalized motion signature within `10s` of a preceding event.
`EVT-00C3A78A`, `EVT-0534FA23`, `EVT-0A3D78FF`, `EVT-0D7A1218`, `EVT-16D83360`, `EVT-1F06C397`, `EVT-26B111E2`, `EVT-273D17A7`, `EVT-27BA4E24`, `EVT-29C2FD75`, `EVT-2DE25AB0`, `EVT-345B0BE5`, `EVT-36EC29DF`, `EVT-3A8E73AF`, `EVT-3E5EA8D9`, `EVT-421CE77D`, `EVT-4E82475C`, `EVT-5AAC7261`, `EVT-5C61EF93`, `EVT-673BEA11`, `EVT-7068B718`, `EVT-71732F5B`, `EVT-799C5999`, `EVT-81ED67E6`, `EVT-9F7032F6`, `EVT-9F92074F`, `EVT-9FEDB04B`, `EVT-A27D40F5`, `EVT-A6D63C13`, `EVT-AACDDA53`, `EVT-B8AE4B12`, `EVT-BDF7AE42`, `EVT-BE52D128`, `EVT-BF65EBA2`, `EVT-C7363EB3`, `EVT-D312B669`, `EVT-D9EF869C`, `EVT-F41027B2`, `EVT-FC47F2CB`, `EVT-FD875B34`, `EVT-FE67413D`, `EVT-FF4D8326`

### C. 69 Repetitive Open Alerts (`status = "New"`, `AREA-01`)
Reason: Identical `(title, area_id, status)` to 1 preserved canonical alert (`0` operator notes).
`ALT-0531D4`, `ALT-0A6969`, `ALT-0FF655`, `ALT-148693`, `ALT-157A3F`, `ALT-17C418`, `ALT-1897BE`, `ALT-192500`, `ALT-2A02F7`, `ALT-2AD8EF`, `ALT-2BE88B`, `ALT-303C7B`, `ALT-30A9F2`, `ALT-326516`, `ALT-33C137`, `ALT-353797`, `ALT-36BBDE`, `ALT-392989`, `ALT-42056F`, `ALT-4444C8`, `ALT-4A7925`, `ALT-4E50C8`, `ALT-504EE2`, `ALT-55D586`, `ALT-57E956`, `ALT-5B508C`, `ALT-64B325`, `ALT-68FF64`, `ALT-704FFC`, `ALT-74A2BE`, `ALT-7642AB`, `ALT-796C87`, `ALT-7D64A7`, `ALT-7F0172`, `ALT-839AB7`, `ALT-898043`, `ALT-898E25`, `ALT-8CE319`, `ALT-96CC0F`, `ALT-97052F`, `ALT-9E7F3B`, `ALT-9EAFB2`, `ALT-A19E9F`, `ALT-A2CD75`, `ALT-A4B168`, `ALT-A95C0D`, `ALT-AC1FB7`, `ALT-AD8FE9`, `ALT-B797CB`, `ALT-B91BCF`, `ALT-B9CC1D`, `ALT-BC7EA4`, `ALT-BCE84D`, `ALT-BE0AAD`, `ALT-C744EC`, `ALT-C903AC`, `ALT-CB94A1`, `ALT-CD7002`, `ALT-D153F7`, `ALT-D5CE7E`, `ALT-D6C341`, `ALT-D837F6`, `ALT-DDF185`, `ALT-E11E77`, `ALT-E1556F`, `ALT-E40346`, `ALT-E81450`, `ALT-F1ECA9`, `ALT-F868DE`

---

## 9. Fresh Backup Verification

- **Backup Path**: `d:\Haven\backups\haven.db.bak.20261127_153639`
- **Size**: `344,064` bytes
- **Integrity Check**: `PRAGMA integrity_check` → `ok`
- **Verified Table Counts**: `monitored_areas: 5`, `sensors: 3`, `events: 426`, `alerts: 72`, `event_analyses: 70`, `app_settings: 0`

---

**Cleanup Status:** **NOT EXECUTED** — Awaiting your explicit approval (`full cleanup: 53 events + 69 alerts` OR `conservative cleanup: 11 exact duplicate events + 69 alerts`).
