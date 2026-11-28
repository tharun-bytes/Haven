/* ==========================================================================
   HEAVEN View: Live Monitoring (52-Subcarrier Heatmap & Waveform)
   ========================================================================== */

const LiveMonitoringView = {
  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>Live CSI Monitoring & RF Sensing</h1>
          <p class="view-subtitle">Subcarrier amplitude spectrogram and real-time movement analysis</p>
        </div>
        <div class="header-actions">
          <button id="btn-toggle-stream" class="btn ${s.monitoringStream.paused ? 'btn-primary' : 'btn-ghost'} btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            ${s.monitoringStream.paused ? 'Resume Stream' : 'Pause Stream'}
          </button>
          <span class="telemetry-pill ${s.activeSource === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware'}">
            ${s.activeSource === 'simulated' ? 'SIMULATOR MODE' : 'LIVE HARDWARE'}
          </span>
        </div>
      </div>

      <!-- Real-time Status Card -->
      <div class="grid-cards" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 1.25rem;">
        <div class="stat-card">
          <span class="stat-title">Current Motion State</span>
          <div class="stat-value" id="live-activity-val" style="color: var(--teal-primary);">
            ${s.currentInference.activity}
          </div>
          <div class="stat-meta">
            Model: <strong>RandomForest-Baseline</strong>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Classification Confidence</span>
          <div class="stat-value" id="live-confidence-val">
            ${Math.round(s.currentInference.confidence * 100)}%
          </div>
          <div class="confidence-bar-container" style="max-width: 100%; margin-top: 0.5rem;">
            <div class="confidence-track">
              <div class="confidence-fill" id="live-confidence-bar" style="width: ${Math.round(s.currentInference.confidence * 100)}%;"></div>
            </div>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Movement Variance</span>
          <div class="stat-value" id="live-variance-val">
            ${s.currentInference.variance.toFixed(2)}
          </div>
          <div class="stat-meta">
            Threshold: <strong>12.00 (Disturbance)</strong>
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Acquisition Frame Rate</span>
          <div class="stat-value" id="live-fps-val">
            ${s.device.fps.toFixed(1)} <span style="font-size: 1rem; color: var(--muted-grey);">Hz</span>
          </div>
          <div class="stat-meta">
            Target: <strong>~100 Hz</strong> | Bins: <strong>52</strong>
          </div>
        </div>
      </div>

      <!-- Heatmap Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/></svg>
            52-Subcarrier CSI Amplitude Waterfall (Spectrogram)
          </h2>
          <div style="display: flex; gap: 0.5rem; font-size: 0.75rem; align-items: center; color: var(--muted-grey);">
            <span>Scale:</span>
            <div style="display: flex; align-items: center; gap: 4px;">
              <span style="display:inline-block; width:12px; height:12px; background: #0B1E24; border:1px solid #333;"></span> Still
              <span style="display:inline-block; width:12px; height:12px; background: #0F766E;"></span>
              <span style="display:inline-block; width:12px; height:12px; background: #2DD4BF;"></span> Motion
              <span style="display:inline-block; width:12px; height:12px; background: #F97066;"></span> Spike
            </div>
          </div>
        </div>
        <div class="chart-box" style="height: 280px;">
          <canvas id="live-heatmap-canvas" width="900" height="280"></canvas>
          <div class="chart-overlay-controls">
            <span class="chart-chip">ESP32 802.11n 20MHz Channel 6</span>
            <span class="chart-chip">Window: 50 Frames</span>
          </div>
        </div>
      </div>

      <!-- Temporal Variance Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
            Subcarrier Variance & Sudden Disturbance Detection
          </h2>
          <span class="telemetry-pill ${s.currentInference.variance > 12 ? 'pill-status-offline' : 'pill-status-online'}">
            ${s.currentInference.variance > 12 ? 'HIGH ENERGY DISTURBANCE' : 'NORMAL ENVELOPE'}
          </span>
        </div>
        <div class="chart-box" style="height: 220px;">
          <canvas id="live-variance-canvas" width="900" height="220"></canvas>
        </div>
        <div style="margin-top: 0.5rem; font-size: 0.75rem; color: var(--muted-grey);">
          Disturbances exceeding threshold trigger a 60-second observation watch window before escalating to an incident.
        </div>
      </div>
    `;

    this.attachEvents(container);
    this.update();
  },

  attachEvents(container) {
    container.querySelector('#btn-toggle-stream')?.addEventListener('click', () => {
      AppState.monitoringStream.paused = !AppState.monitoringStream.paused;
      this.render(container);
    });
  },

  update() {
    const s = AppState;
    const heatmapCanvas = document.getElementById('live-heatmap-canvas');
    if (heatmapCanvas) {
      ChartVisualizer.renderHeatmap(heatmapCanvas, s.monitoringStream.subcarrierHistory);
    }

    const varianceCanvas = document.getElementById('live-variance-canvas');
    if (varianceCanvas) {
      ChartVisualizer.renderVarianceWaveform(varianceCanvas, s.monitoringStream.varianceHistory);
    }

    const actVal = document.getElementById('live-activity-val');
    if (actVal) actVal.textContent = s.currentInference.activity;

    const confVal = document.getElementById('live-confidence-val');
    if (confVal) confVal.textContent = `${Math.round(s.currentInference.confidence * 100)}%`;

    const confBar = document.getElementById('live-confidence-bar');
    if (confBar) confBar.style.width = `${Math.round(s.currentInference.confidence * 100)}%`;

    const varVal = document.getElementById('live-variance-val');
    if (varVal) varVal.textContent = s.currentInference.variance.toFixed(2);

    const fpsVal = document.getElementById('live-fps-val');
    if (fpsVal) fpsVal.innerHTML = `${s.device.fps.toFixed(1)} <span style="font-size: 1rem; color: var(--muted-grey);">Hz</span>`;
  }
};

window.LiveMonitoringView = LiveMonitoringView;
