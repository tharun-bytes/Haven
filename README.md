# HAVEN — General-Purpose Security & Monitoring Platform

> **Camera-Free Spatial Monitoring, Monitored Space Configuration, and Incident Triage Platform**

---

## 1. Project Overview

**HAVEN** is a unified, camera-free security and spatial monitoring platform adaptable to diverse physical environments (offices, campuses, factories, logistics hubs, and residences).

Haven uses radio-frequency (RF) disturbance detection—principally **ESP32 Wi-Fi Channel State Information (CSI)**, supplemented by **PIR motion** and **mmWave radar**—to monitor physical boundaries and access patterns with total privacy protection.

### Stage Completion Status
- ✅ **Stage 1 (Frontend)**: Dark atmospheric dashboard with custom `.ui-button` styles, responsive layouts, 5 primary navigation sections (Overview, Security, Monitoring, Alerts & Incidents, Activity History), and honest sensor status representations.
- ✅ **Stage 2 (Backend & Integration)**: Local-first FastAPI backend with persistent SQLite storage, SQLAlchemy ORM, Pydantic validation, centralized frontend API client, and real data synchronization.
- ✅ **Stage 3 (AI & Event Processing)**: Modular event processing engine, data quality gate, deterministic rule evaluation (restricted areas, tampers, perimeter, routine sync), optional provider-independent AI interface (Gemini / Mock), alert deduplication, human review workflows, and 36 automated Pytest tests.
- ⏳ **Stage 4 (Cloud Deployment)**: Production scaling, multi-site telemetry aggregation (Upcoming).
- ⏳ **Stage 5 (Hardware Integration)**: ESP32 CSI serial/UDP firmware, PIR interrupt lines, and mmWave radar drivers (Upcoming).

---

## 2. System Architecture

```
Haven/
├── backend/
│   ├── app/
│   │   ├── main.py                     # FastAPI application entry point & CORS
│   │   ├── config.py                   # Pydantic BaseSettings environment config
│   │   ├── database.py                 # SQLite engine, sessionmaker, and Base
│   │   ├── models/                     # SQLAlchemy persistent database models
│   │   │   ├── area.py                 # MonitoredArea entity
│   │   │   ├── sensor.py               # Sensor registry entity (honest states)
│   │   │   ├── event.py                # Activity & Security Event entity
│   │   │   ├── alert.py                # Actionable Alert & Incident entity
│   │   │   ├── analysis.py             # EventAnalysis persistent record
│   │   │   └── config.py               # AppSetting runtime preferences
│   │   ├── schemas/                    # Pydantic request/response validation
│   │   │   ├── area.py
│   │   │   ├── sensor.py
│   │   │   ├── event.py
│   │   │   ├── alert.py
│   │   │   ├── analysis.py             # EventAnalysis & review schemas
│   │   │   └── dashboard.py
│   │   ├── processing/                 # Stage 3: Event processing engine
│   │   │   ├── data_quality.py         # Telemetry freshness & hardware validation
│   │   │   ├── rule_engine.py          # Deterministic security rules
│   │   │   ├── ai_provider.py          # Provider-independent AI interface
│   │   │   └── engine.py               # Processing pipeline orchestrator
│   │   ├── routers/                    # REST API route handlers
│   │   │   ├── health.py               # GET /api/health
│   │   │   ├── areas.py                # CRUD /api/areas
│   │   │   ├── sensors.py              # GET/POST/PATCH /api/sensors & /planned
│   │   │   ├── events.py               # GET/POST /api/events & /analysis
│   │   │   ├── alerts.py               # GET/POST/PATCH /api/alerts
│   │   │   ├── dashboard.py            # GET /api/dashboard/summary
│   │   │   └── processing.py           # POST/GET/PATCH /api/processing/*
│   │   └── services/                   # Business logic and query aggregations
│   ├── tests/                          # Automated Pytest suite (36 tests pass)
│   ├── requirements.txt                # FastAPI, Uvicorn, SQLAlchemy, Pydantic
│   ├── .env.example                    # Environment template with AI settings
│   └── README.md                       # Backend-specific architecture guide
├── src/                                # React + Vite frontend
│   ├── app/
│   │   ├── App.jsx                     # Root router container
│   │   ├── AppContext.jsx              # Central state synchronized with REST API
│   │   └── routes.jsx                  # 5 primary navigation routes
│   ├── components/                     # Reusable UI controls, tables, modals
│   ├── features/dashboard/             # Overview, Security, Monitoring, Alerts, History
│   ├── services/
│   │   └── api.js                      # Centralized REST API client
│   └── styles/                         # Design tokens, atmospheric background
├── package.json                        # Frontend dependencies
├── vite.config.js                      # Vite configuration with /api proxy
└── README.md                           # This document
```

---

## 3. Quick Start — Running Haven Locally

### Step 1: Run the Backend Service

```bash
# In Windows PowerShell:
.\backend\.venv\Scripts\uvicorn.exe app.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

The backend starts at **`http://127.0.0.1:8000`**.  
Interactive API Documentation is available at **`http://127.0.0.1:8000/docs`**.

### Step 2: Run the Frontend Application

In a separate terminal:

```bash
npm run dev
```

Open your browser to: **`http://127.0.0.1:3000`**.

---

## 4. Running Backend Tests

Execute the automated pytest suite using the test runner in the virtual environment:

```bash
cd backend
.\.venv\Scripts\pytest.exe -v tests
```

*Results: 36 passed in ~1.3 seconds.*

---

## 5. Planned Sensing Architecture

Haven strictly distinguishes between configured physical devices and future hardware architecture:

| Sensing Tier | Hardware Model | Status | Physical Connection | Planned Protocol |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Input** | ESP32 Wi-Fi CSI Hub | `Not configured` | `Disconnected` | Serial UART / Wi-Fi UDP (Phase 5) |
| **Supplementary** | Passive Infrared (PIR) | `Not configured` | `Disconnected` | GPIO Digital Interrupt (Phase 5) |
| **Supplementary** | mmWave Micro-Doppler Radar | `Not configured` | `Disconnected` | UART / I2C (Phase 5) |

---

## 6. Known Limitations (Stage 2)

- Hardware communication, device baud rates, and ESP32 CSI serial parsing belong to **Stage 5**.
- Automated activity machine learning and pattern detection belong to **Stage 3**.
- Authentication is deferred for this local prototype phase.
