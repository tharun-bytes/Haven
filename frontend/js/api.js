/* ==========================================================================
   HEAVEN API Client
   Handles REST interactions with backend and provides reliable fallback data.
   ========================================================================== */

const API_BASE = window.location.origin.includes('http') && !window.location.protocol.startsWith('file')
  ? `${window.location.origin}/api`
  : 'http://127.0.0.1:8000/api';

const API = {
  async getHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Health status ${res.status}`);
      return await res.json();
    } catch (err) {
      return { status: 'offline', error: err.message };
    }
  },

  async getDeviceStatus() {
    try {
      const res = await fetch(`${API_BASE}/device/status`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Device status ${res.status}`);
      return await res.json();
    } catch (err) {
      return {
        device_id: 'ESP32_HEAVEN_01',
        connected: false,
        source: 'simulated',
        heartbeat_stale: true,
        last_heartbeat: null,
        reception_rate_fps: 0,
        mqtt_connected: false,
        signal_quality: 'stale'
      };
    }
  },

  async getLatestMonitoring() {
    try {
      const res = await fetch(`${API_BASE}/monitoring/latest`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Monitoring status ${res.status}`);
      return await res.json();
    } catch (err) {
      return null;
    }
  },

  async getActivities(limit = 50) {
    try {
      const res = await fetch(`${API_BASE}/activities?limit=${limit}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Activities status ${res.status}`);
      return await res.json();
    } catch (err) {
      return [];
    }
  },

  async getIncidents() {
    try {
      const res = await fetch(`${API_BASE}/incidents`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Incidents status ${res.status}`);
      return await res.json();
    } catch (err) {
      return [];
    }
  },

  async updateIncident(incidentId, updateData) {
    try {
      const res = await fetch(`${API_BASE}/incidents/${incidentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updateData)
      });
      if (!res.ok) throw new Error(`Failed to update incident: ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('API updateIncident error:', err);
      return null;
    }
  },

  async createManualIncident(payload) {
    try {
      const res = await fetch(`${API_BASE}/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      return await res.json();
    } catch (err) {
      console.error('API createManualIncident error:', err);
      return null;
    }
  },

  async getRoutineInsights() {
    try {
      const res = await fetch(`${API_BASE}/routines`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Routines status ${res.status}`);
      return await res.json();
    } catch (err) {
      return null;
    }
  },

  async getDailySummary() {
    try {
      const res = await fetch(`${API_BASE}/summaries`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`Summary status ${res.status}`);
      return await res.json();
    } catch (err) {
      return null;
    }
  },

  async triggerSummaryGeneration() {
    try {
      const res = await fetch(`${API_BASE}/summaries/generate`, { method: 'POST' });
      return await res.json();
    } catch (err) {
      return { error: err.message };
    }
  },

  async startSimulator(scenario = 'walking', fps = 50) {
    try {
      const res = await fetch(`${API_BASE}/simulator/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario, fps })
      });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async stopSimulator() {
    try {
      const res = await fetch(`${API_BASE}/simulator/stop`, { method: 'POST' });
      return await res.json();
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  async triggerVoiceCheck() {
    try {
      const res = await fetch(`${API_BASE}/voice-check`, { method: 'POST' });
      return await res.json();
    } catch (err) {
      return { status: 'SIMULATED', message: 'Amma, are you okay?' };
    }
  }
};

window.API = API;
