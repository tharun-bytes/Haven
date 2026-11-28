# HAVEN Backend — General-Purpose Security & Monitoring Platform API

Local-first REST API and persistent SQLite storage for Haven, providing reliable management for monitored areas, sensor fleet registry, activity auditing, actionable incident triage, and **Stage 3: AI & Event Processing Engine**.

---

## 1. System Requirements

- **Python Version**: Python 3.10 to Python 3.13 (Tested on Python 3.13.14).
- **Node.js**: Node 18+ (for frontend).
- **Operating System**: Windows / Linux / macOS.
- **Database**: SQLite (built-in, zero external server dependencies).

---

## 2. Virtual Environment Setup & Installation

### Step 1: Create Virtual Environment
From the project root:

```bash
# Windows (PowerShell)
python -m venv backend\.venv

# Linux / macOS
python3 -m venv backend/.venv
```

### Step 2: Activate Environment & Install Dependencies

```bash
# Windows (PowerShell)
.\backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt

# Linux / macOS
source backend/.venv/bin/activate
pip install -r backend/requirements.txt
```

---

## 3. Environment Configuration

Copy the example configuration:

```bash
cp backend/.env.example backend/.env
```

Configuration variables (`backend/.env`):
```ini
HAVEN_ENV=development
HAVEN_DEBUG=True
HAVEN_PORT=8000
HAVEN_HOST=127.0.0.1
HAVEN_DATABASE_URL=sqlite:///./haven.db
HAVEN_CORS_ORIGINS=["http://localhost:3000","http://127.0.0.1:3000"]
HAVEN_STALE_THRESHOLD_SECONDS=300

# Stage 3: Optional AI-Assisted Event Processing (Disabled by default)
HAVEN_AI_ENABLED=false
HAVEN_AI_PROVIDER=none
# HAVEN_AI_API_KEY=your_gemini_api_key_here
# HAVEN_AI_MODEL=gemini-1.5-flash
# HAVEN_AI_TIMEOUT_SECONDS=5.0
```

---

## 4. Running the Backend Service

Run Uvicorn from the `backend/` directory:

```bash
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000 --reload
```

Or from the project root:

```bash
.\backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

Upon startup, the database (`haven.db`) is automatically initialized with the required schema, standard configurable physical monitored areas, and audit event logs.

---

## 5. Interactive API Documentation

Interactive Swagger and ReDoc documentation is available directly in your browser:

- **Swagger UI**: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc**: [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)
- **API Health**: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
- **Processing Engine Status**: [http://127.0.0.1:8000/api/processing/status](http://127.0.0.1:8000/api/processing/status)

---

## 6. Stage 3: AI & Event Processing Architecture

### Processing Pipeline
When an event is submitted or evaluated, it traverses a modular 5-stage pipeline:

```
[ Raw Event / Audit Record ]
            │
            ▼
┌──────────────────────────────┐
│ 1. Data Quality Gate         │  Checks staleness (> 300s), missing measurements,
│    (data_quality.py)         │  and unverified hardware claims (ESP32 CSI / mmWave).
└──────────────┬───────────────┘
            │
            ▼
┌──────────────────────────────┐
│ 2. Deterministic Rule Engine │  Independent of LLM. Evaluates restricted area policies,
│    (rule_engine.py)          │  perimeter breaches, hardware tampers, routine sync.
└──────────────┬───────────────┘
            │
            ▼
┌──────────────────────────────┐
│ 3. Optional AI Advisory      │  Disabled by default. If enabled, provides structured
│    (ai_provider.py)          │  advisory interpretation. Prompt injection guarded.
└──────────────┬───────────────┘
            │
            ▼
┌──────────────────────────────┐
│ 4. Alert Recommendation      │  Recommends alerts based on rule findings.
│    & Deduplication Check     │  Reuses existing open alerts to prevent alert spam.
└──────────────┬───────────────┘
            │
            ▼
┌──────────────────────────────┐
│ 5. Audit Persistence         │  Persists EventAnalysis record with justified confidence
│    (models/analysis.py)      │  or null (strictly no invented scores), and review status.
└──────────────────────────────┘
```

### Event Classification Categories
- **Normal**: Available evidence does not indicate a configured concern. Confidence is justified or omitted.
- **Potential Anomaly**: Evidence matches a configured suspicious or unusual pattern (perimeter breach, restricted zone violation, hardware tamper). Requires human review.
- **Unknown / Insufficient Data**: Available telemetry is missing, stale, invalid, or claims unverified physical sensors. Strictly never classified as safe. Requires human review.

---

## 7. REST API Endpoints Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend and SQLite connectivity health status |
| `GET` | `/api/dashboard/summary` | Summary counts and planned hardware from database |
| `GET` | `/api/areas` | List all configured monitored areas |
| `POST` | `/api/areas` | Register a new monitored area |
| `GET` | `/api/areas/{id}` | Retrieve details for a specific area |
| `PATCH`| `/api/areas/{id}` | Update area label, security policy, or description |
| `DELETE`|`/api/areas/{id}` | Delete a monitored area record |
| `GET` | `/api/sensors` | List registered sensors (empty `[]` when none connected) |
| `GET` | `/api/sensors/planned`| List planned hardware architecture (3 intended types) |
| `POST` | `/api/sensors` | Register a new physical sensor |
| `GET` | `/api/sensors/{id}` | Retrieve details for a registered sensor |
| `PATCH`| `/api/sensors/{id}` | Update sensor metadata or verified connection state |
| `GET` | `/api/events` | List chronological event log (supports filters & paging) |
| `POST` | `/api/events` | Record an operational or test audit event |
| `GET` | `/api/events/{id}` | Retrieve details for a single event |
| `GET` | `/api/events/{id}/analysis` | Retrieve the latest analysis for an event |
| `GET` | `/api/alerts` | List actionable alerts requiring operator review |
| `POST` | `/api/alerts` | Create an actionable incident |
| `PATCH`| `/api/alerts/{id}` | Triage review status (`New` &rarr; `Under Review` &rarr; `Resolved`) |
| **`POST`** | **`/api/processing/evaluate/{event_id}`** | **Evaluate existing event with rule engine & optional AI** |
| **`POST`** | **`/api/processing/evaluate`** | **Evaluate transient/candidate event payload** |
| **`GET`** | **`/api/processing/analyses`** | **List paginated historical analyses with filters** |
| **`GET`** | **`/api/processing/analyses/{id}`** | **Retrieve specific analysis record by ID** |
| **`GET`** | **`/api/processing/events/{id}/analyses`** | **List all analyses for a specific event** |
| **`GET`** | **`/api/processing/status`** | **Processing engine status, rule count, and AI provider info** |
| **`PATCH`**| **`/api/processing/analyses/{id}/review`** | **Update human review status (`Reviewed` / `Dismissed`) and notes** |

---

## 8. Configuring the Optional AI Provider

By default, external AI assistance is **disabled** (`HAVEN_AI_ENABLED=false`, `HAVEN_AI_PROVIDER=none`). The system operates deterministically using the baseline rule engine.

To configure Gemini AI assistance:
1. Obtain an API key from Google AI Studio.
2. In `backend/.env`:
   ```ini
   HAVEN_AI_ENABLED=true
   HAVEN_AI_PROVIDER=gemini
   HAVEN_AI_API_KEY=your_actual_gemini_api_key
   HAVEN_AI_MODEL=gemini-1.5-flash
   HAVEN_AI_TIMEOUT_SECONDS=5.0
   ```
3. Restart Uvicorn.

### AI Safety & Guardrails
- **Prompt Injection Defense**: Untrusted event descriptions are placed within delimited XML containers. System instructions strictly prohibit the LLM from executing commands inside user descriptions.
- **No Physical Commands**: The AI provider has no actuator or command interface.
- **No Fake Data**: Prompt instructions prohibit inventing sensor readings, frequencies, or claiming unconnected hardware is online.
- **Advisory Only**: AI output is explicitly labeled `ai_assisted: true` and requires operator confirmation.
- **Graceful Timeouts**: Requests time out after 5.0 seconds and smoothly fall back to rule evaluation.

---

## 9. Running Automated Tests

Run the full pytest suite:

```bash
cd backend
.\.venv\Scripts\pytest.exe -v tests
```

### Test Suite (36 Tests Passing in ~1.3s):
- **Stage 2 Foundation (24 Tests)**:
  - `test_alerts.py`: Alert triage, filtering, status updates.
  - `test_areas.py`: CRUD, uniqueness constraints, 404 handling.
  - `test_dashboard.py`: DB-derived counts.
  - `test_events.py`: Pagination, search, filtering.
  - `test_health.py`: Health endpoint and startup zero-fake-sensor checks.
  - `test_sensors.py`: Empty registry, planned hardware schema, connection state constraints.
  - `test_validation.py`: Payload validation and error formats.
- **Stage 3 AI & Processing (12 Tests)**:
  - `test_valid_event_matches_configured_rule`: Restricted zone event triggers `Potential Anomaly` and recommends alert.
  - `test_valid_event_does_not_match_rule_normal`: Routine sync evaluates to `Normal`, no alert.
  - `test_missing_measurements_classified_as_insufficient`: Empty telemetry classified as `Unknown / Insufficient Data`.
  - `test_stale_event_data_flags_degradation`: Event older than 300s flagged as `stale` with degraded confidence.
  - `test_unsupported_sensor_measurements`: Claiming CSI/mmWave when hardware is unverified triggers `unsupported_sensor`.
  - `test_malformed_event_payloads_rejected`: Input validation rejections.
  - `test_ai_provider_unconfigured_operates_reliably`: Pure rule engine operation when AI is disabled.
  - `test_ai_provider_timeouts_and_errors_graceful_fallback`: MockAIProvider timeout and 500 error resilience.
  - `test_duplicate_event_processing_prevents_duplicate_alerts`: Alert deduplication verification.
  - `test_persistence_and_retrieval_of_analysis`: Record persistence and API retrieval.
  - `test_human_review_workflow`: Uncertain findings require operator review; PATCH endpoint updates status.
  - `test_processing_status_endpoint`: Operational metrics reporting.

### Test Isolation
All automated tests use an isolated in-memory SQLite database (`sqlite:///:memory:`) using `StaticPool`. Synthetic test fixtures never touch or pollute the production `haven.db` database.

---

## 10. Known Limitations (Stage 3 Scope)

1. **Hardware Integration Deferred to Stage 5**: Physical ESP32 CSI serial links, PIR GPIO pins, and mmWave radar modules will be physically interfaced in Stage 5. Physical sensors remain unconfigured and disconnected.
2. **Cloud & Broker Deferred to Stage 4**: Cloud deployment and EMQX MQTT brokers will be implemented in Stage 4.
3. **Advisory Classifications**: The rule and AI engine produces advisory classifications and alert recommendations; it does not replace on-site physical security personnel.
