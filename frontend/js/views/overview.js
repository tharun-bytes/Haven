/* ==========================================================================
   HEAVEN View: Overview
   ========================================================================== */

const OverviewView = {
  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>System Overview</h1>
          <p class="view-subtitle">Camera-free elderly safety monitoring via Wi-Fi Channel State Information</p>
        </div>
        <div class="header-actions">
          <button id="btn-quick-voice" class="btn btn-secondary btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
            Voice Check: "Amma, are you okay?"
          </button>
          <button id="btn-goto-simulator" class="btn btn-ghost btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            Simulator Controls
          </button>
        </div>
      </div>

      <!-- Live Monitoring Notice Banner -->
      <div id="overview-banner" class="banner-notice ${s.device.heartbeat_stale ? 'banner-warn' : 'banner-info'}">
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span id="overview-banner-text">
            ${s.activeSource === 'simulated' 
              ? '<strong>SIMULATOR ACTIVE:</strong> Generating synthetic CSI data for prototype validation. Not physical hardware.' 
              : '<strong>HARDWARE ACTIVE:</strong> Streaming real ESP32 CSI packets.'}
          </span>
        </div>
        <span class="telemetry-pill ${s.activeSource === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware'}">
          ${s.activeSource === 'simulated' ? 'SIMULATOR MODE' : 'LIVE HARDWARE'}
        </span>
      </div>

      <!-- Top KPI Cards -->
      <div class="grid-cards-5">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Active Data Source</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
          </div>
          <div class="stat-value" id="kpi-source" style="font-size: 1.25rem; text-transform: uppercase;">
            ${s.activeSource === 'simulated' ? 'Simulator' : 'ESP32 CSI'}
          </div>
          <div class="stat-meta">
            <span>Device:</span> <strong id="kpi-device-id">${s.device.id}</strong>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Current Activity</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><circle cx="12" cy="5" r="3"/><path d="M12 8v8"/><path d="m8 12 4 4 4-4"/><path d="m9 20 3-4 3 4"/></svg>
          </div>
          <div class="stat-value" id="kpi-activity" style="color: var(--teal-primary);">
            ${s.currentInference.activity}
          </div>
          <div class="stat-meta">
            Confidence: <strong id="kpi-confidence">${Math.round(s.currentInference.confidence * 100)}%</strong>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Signal Quality</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><path d="M2 20h.01"/><path d="M7 20v-4"/><path d="M12 20v-8"/><path d="M17 20V4"/></svg>
          </div>
          <div class="stat-value" id="kpi-signal" style="font-size: 1.4rem; text-transform: capitalize;">
            ${s.device.signal_quality}
          </div>
          <div class="stat-meta">
            RSSI: <strong id="kpi-rssi">${s.device.rssi} dBm</strong> (Ch ${s.device.channel})
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">CSI Packet Rate</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div class="stat-value" id="kpi-fps">
            ${s.device.fps.toFixed(1)} <span style="font-size: 1rem; color: var(--muted-grey);">FPS</span>
          </div>
          <div class="stat-meta">
            Subcarriers: <strong>${s.device.subcarriers_count} bins</strong>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Open Incidents</span>
            <svg class="stat-icon" viewBox="0 0 24 24" style="color: var(--coral-alert);"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
          </div>
          <div class="stat-value" id="kpi-incidents" style="color: var(--coral-alert);">
            ${s.incidents.filter(i => i.status !== 'resolved' && i.status !== 'dismissed').length}
          </div>
          <div class="stat-meta highlight-alert">
            Requires family review
          </div>
        </div>
      </div>

      <!-- Main Overview Sections Grid -->
      <div style="display: grid; grid-template-columns: 2fr 1fr; gap: 1.5rem; margin-top: 1rem;">
        
        <!-- Recent Live Waveform Preview -->
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">
              <svg class="nav-icon" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              Live Movement Telemetry
            </h2>
            <button id="btn-goto-live" class="btn btn-primary btn-sm">Full Monitoring View &rarr;</button>
          </div>
          <div class="chart-box" style="height: 200px;">
            <canvas id="overview-waveform-canvas" width="700" height="200"></canvas>
            <div class="chart-overlay-controls">
              <span class="chart-chip" id="overview-variance-chip">Variance: ${s.currentInference.variance.toFixed(2)}</span>
            </div>
          </div>
          <div style="margin-top: 0.75rem; display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--muted-grey);">
            <span>Observation Window: 10 seconds</span>
            <span>Sampling: Continuous Wi-Fi CSI</span>
          </div>
        </div>

        <!-- Incident Quick-Actions Panel -->
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">
              <svg class="nav-icon" viewBox="0 0 24 24" style="color: var(--coral-alert);"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              Recent Safety Events
            </h2>
            <button id="btn-goto-incidents" class="btn btn-ghost btn-sm">All</button>
          </div>
          <div id="overview-incidents-list">
            <!-- Dynamically populated -->
          </div>
        </div>
      </div>

      <!-- Activity Timeline Panel -->
      <div class="panel" style="margin-top: 1rem;">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            Recent Activity Classifications
          </h2>
          <button id="btn-goto-activities" class="btn btn-ghost btn-sm">View Full History</button>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Activity</th>
                <th>Confidence</th>
                <th>Context</th>
                <th>Provenance</th>
              </tr>
            </thead>
            <tbody id="overview-activity-tbody">
              <!-- Populated by JS -->
            </tbody>
          </table>
        </div>
      </div>
    `;

    this.attachEvents(container);
    this.update();
  },

  attachEvents(container) {
    container.querySelector('#btn-quick-voice')?.addEventListener('click', async () => {
      const res = await API.triggerVoiceCheck();
      alert(`Voice Check Dispatched:\nPhrase: "Amma, are you okay?"\nStatus: ${res.status || 'SIMULATED'}`);
    });

    container.querySelector('#btn-goto-simulator')?.addEventListener('click', () => {
      AppState.setView('settings');
    });

    container.querySelector('#btn-goto-live')?.addEventListener('click', () => {
      AppState.setView('live_monitoring');
    });

    container.querySelector('#btn-goto-incidents')?.addEventListener('click', () => {
      AppState.setView('incidents');
    });

    container.querySelector('#btn-goto-activities')?.addEventListener('click', () => {
      AppState.setView('activity_history');
    });
  },

  update() {
    const s = AppState;
    const canvas = document.getElementById('overview-waveform-canvas');
    if (canvas) {
      ChartVisualizer.renderVarianceWaveform(canvas, s.monitoringStream.varianceHistory);
    }

    const varChip = document.getElementById('overview-variance-chip');
    if (varChip) {
      varChip.textContent = `Variance: ${s.currentInference.variance.toFixed(2)}`;
    }

    // Update Incidents quick-list
    const incList = document.getElementById('overview-incidents-list');
    if (incList) {
      const openInc = s.incidents.filter(i => i.status !== 'resolved' && i.status !== 'dismissed').slice(0, 3);
      if (openInc.length === 0) {
        incList.innerHTML = `
          <div style="padding: 1.5rem 0; text-align: center; color: var(--muted-grey); font-size: 0.85rem;">
            <svg style="width: 32px; height: 32px; stroke: #10B981; fill: none; stroke-width: 2; margin: 0 auto 0.5rem;" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            <p>No active incidents.</p>
            <span style="font-size: 0.75rem;">Elderly resident activity is normal.</span>
          </div>
        `;
      } else {
        incList.innerHTML = openInc.map(inc => `
          <div style="padding: 0.75rem; border-radius: var(--radius-sm); border: 1px solid var(--border-color); margin-bottom: 0.5rem; background: var(--off-white);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
              <strong style="color: var(--coral-dark); font-size: 0.85rem;">${inc.category.toUpperCase()}</strong>
              <span class="telemetry-pill pill-status-offline" style="font-size: 0.65rem; padding: 0.1rem 0.4rem;">${inc.status}</span>
            </div>
            <p style="font-size: 0.75rem; color: var(--charcoal-light); margin-bottom: 0.5rem;">${inc.evidence_summary}</p>
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <span style="font-size: 0.7rem; color: var(--muted-grey);">${new Date(inc.created_at).toLocaleTimeString()}</span>
              <button class="btn btn-primary btn-sm" onclick="AppState.setView('incidents')" style="padding: 0.25rem 0.6rem; font-size: 0.7rem;">Review</button>
            </div>
          </div>
        `).join('');
      }
    }

    // Update Activity Table
    const tbody = document.getElementById('overview-activity-tbody');
    if (tbody) {
      const recent = s.activities.slice(0, 5);
      if (recent.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--muted-grey);">Awaiting activity telemetry...</td></tr>`;
      } else {
        tbody.innerHTML = recent.map(act => `
          <tr>
            <td>${new Date(act.timestamp).toLocaleTimeString()}</td>
            <td><strong>${act.activity}</strong></td>
            <td>
              <div class="confidence-bar-container">
                <div class="confidence-track">
                  <div class="confidence-fill" style="width: ${Math.round(act.confidence * 100)}%;"></div>
                </div>
                <span class="confidence-val">${Math.round(act.confidence * 100)}%</span>
              </div>
            </td>
            <td>${act.context || 'Living Room'}</td>
            <td>
              <span class="telemetry-pill ${act.source === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware'}" style="font-size: 0.65rem; padding: 0.1rem 0.4rem;">
                ${act.source}
              </span>
            </td>
          </tr>
        `).join('');
      }
    }
  }
};

window.OverviewView = OverviewView;
