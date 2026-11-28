/* ==========================================================================
   HEAVEN View: Sensor Health & Telemetry Diagnostics
   ========================================================================== */

const SensorHealthView = {
  render(container) {
    const s = AppState;
    const isStale = s.device.heartbeat_stale;
    const isConnected = s.device.connected;

    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>Sensor Health & Hardware Diagnostics</h1>
          <p class="view-subtitle">Heartbeat monitoring, RF packet integrity, and communication telemetry</p>
        </div>
        <div class="header-actions">
          <span class="telemetry-pill ${isConnected ? (isStale ? 'pill-status-stale' : 'pill-status-online') : 'pill-status-offline'}">
            ${isConnected ? (isStale ? 'HEARTBEAT STALE' : 'SYSTEM HEALTHY') : 'DISCONNECTED'}
          </span>
        </div>
      </div>

      <!-- Outage / Stale Warning Banner -->
      ${isStale ? `
        <div class="banner-notice banner-warn">
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <svg class="nav-icon" viewBox="0 0 24 24"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            <span><strong>STALE TELEMETRY DETECTED:</strong> Heartbeat not received within the configured 15-second threshold. Signal may be blocked or device is experiencing Wi-Fi jitter.</span>
          </div>
        </div>
      ` : ''}

      <!-- Health Metrics Grid -->
      <div class="grid-cards">
        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Hardware Connection</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>
          </div>
          <div class="stat-value" style="font-size: 1.4rem;">
            ${s.activeSource === 'esp32_csi' ? (isConnected ? 'Physical ESP32' : 'Disconnected') : 'Simulated Node'}
          </div>
          <div class="stat-meta">
            Target: <strong>ESP32 DevKit (WROOM/S3)</strong>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Heartbeat Status</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
          </div>
          <div class="stat-value" style="font-size: 1.4rem; color: ${isStale ? 'var(--amber-warn)' : '#10B981'};">
            ${isStale ? 'Stale (>15s)' : 'Active (5s rate)'}
          </div>
          <div class="stat-meta">
            Last: <strong id="health-last-heartbeat">${new Date(s.device.last_heartbeat).toLocaleTimeString()}</strong>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">MQTT Transport Broker</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
          </div>
          <div class="stat-value" style="font-size: 1.4rem; color: ${s.device.mqtt_connected ? '#10B981' : 'var(--coral-alert)'};">
            ${s.device.mqtt_connected ? 'CONNECTED' : 'STANDALONE'}
          </div>
          <div class="stat-meta">
            Topic: <code>heaven/home_01/csi</code>
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-header">
            <span class="stat-title">Packet Reception Rate</span>
            <svg class="stat-icon" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div class="stat-value">
            ${s.device.fps.toFixed(1)} <span style="font-size: 1rem; color: var(--muted-grey);">FPS</span>
          </div>
          <div class="stat-meta">
            Target Nominal: <strong>100 Hz</strong>
          </div>
        </div>
      </div>

      <!-- Diagnostic Table Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            Communication Subsystems Status
          </h2>
          <button id="btn-ping-health" class="btn btn-ghost btn-sm">Ping Telemetry</button>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Subsystem</th>
                <th>Channel / Protocol</th>
                <th>Status</th>
                <th>Diagnostic Detail</th>
                <th>Integrity</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>ESP32 CSI Acquisition</strong></td>
                <td>802.11n Wi-Fi HT20 (Ch 6)</td>
                <td>
                  <span class="telemetry-pill ${s.activeSource === 'esp32_csi' ? 'pill-status-online' : 'pill-source-simulated'}">
                    ${s.activeSource === 'esp32_csi' ? 'ACQUIRING' : 'SIMULATOR ACTIVE'}
                  </span>
                </td>
                <td>52 subcarrier bins (I/Q amplitude extracted)</td>
                <td><strong style="color: #10B981;">100% Valid</strong></td>
              </tr>
              <tr>
                <td><strong>Serial Ingestion Port</strong></td>
                <td>USB UART (115200 / 921600 baud)</td>
                <td>
                  <span class="telemetry-pill pill-status-stale">STANDBY</span>
                </td>
                <td>Ready for physical ESP32 COM port connection</td>
                <td>Awaiting device</td>
              </tr>
              <tr>
                <td><strong>MQTT Broker Bridge</strong></td>
                <td>TCP / WebSocket Port 1883</td>
                <td>
                  <span class="telemetry-pill ${s.device.mqtt_connected ? 'pill-status-online' : 'pill-status-stale'}">
                    ${s.device.mqtt_connected ? 'SUBSCRIBED' : 'LOCAL FALLBACK'}
                  </span>
                </td>
                <td>Auto-reconnection loop enabled (5s backoff)</td>
                <td>Good</td>
              </tr>
              <tr>
                <td><strong>Inference Engine</strong></td>
                <td>Python scikit-learn Pipeline</td>
                <td><span class="telemetry-pill pill-status-online">RUNNING</span></td>
                <td>Random Forest 100-trees (UT-HAR baseline feature space)</td>
                <td><strong style="color: #10B981;">Nominal (12ms)</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    `;

    this.attachEvents(container);
  },

  attachEvents(container) {
    container.querySelector('#btn-ping-health')?.addEventListener('click', async () => {
      const res = await API.getDeviceStatus();
      if (res) {
        AppState.updateDevice(res);
        this.render(container);
      }
    });
  }
};

window.SensorHealthView = SensorHealthView;
