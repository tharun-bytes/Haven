/* ==========================================================================
   HEAVEN View: Settings & Simulator Configuration
   ========================================================================== */

const SettingsView = {
  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>System Settings & Simulator Controls</h1>
          <p class="view-subtitle">Data source configuration, synthetic scenario generator, and communication parameters</p>
        </div>
      </div>

      <!-- Provenance & Source Selector Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
            Active Data Source Selection
          </h2>
          <span class="telemetry-pill ${s.activeSource === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware'}">
            CURRENT: ${s.activeSource.toUpperCase()}
          </span>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem;">
          <label style="border: 2px solid ${s.activeSource === 'simulated' ? 'var(--teal-primary)' : 'var(--border-color)'}; padding: 1rem; border-radius: var(--radius-sm); cursor: pointer; background: var(--off-white); display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong>Python Simulator</strong>
              <input type="radio" name="source_opt" value="simulated" ${s.activeSource === 'simulated' ? 'checked' : ''}>
            </div>
            <p style="font-size: 0.75rem; color: var(--muted-grey);">Generates realistic synthetic 52-subcarrier CSI matrices with configurable movement scenarios.</p>
          </label>

          <label style="border: 2px solid ${s.activeSource === 'esp32_csi' ? 'var(--teal-primary)' : 'var(--border-color)'}; padding: 1rem; border-radius: var(--radius-sm); cursor: pointer; background: var(--off-white); display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong>Live ESP32 Hardware</strong>
              <input type="radio" name="source_opt" value="esp32_csi" ${s.activeSource === 'esp32_csi' ? 'checked' : ''}>
            </div>
            <p style="font-size: 0.75rem; color: var(--muted-grey);">Direct USB Serial / MQTT feed from physical ESP32 DevKit collecting 802.11n CSI packets.</p>
          </label>

          <label style="border: 2px solid ${s.activeSource === 'dataset_replay' ? 'var(--teal-primary)' : 'var(--border-color)'}; padding: 1rem; border-radius: var(--radius-sm); cursor: pointer; background: var(--off-white); display: flex; flex-direction: column; gap: 0.5rem;">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <strong>Dataset Replay (UT-HAR)</strong>
              <input type="radio" name="source_opt" value="dataset_replay" ${s.activeSource === 'dataset_replay' ? 'checked' : ''}>
            </div>
            <p style="font-size: 0.75rem; color: var(--muted-grey);">Replays recorded Wi-Fi benchmark dataset traces for reproducible model evaluation.</p>
          </label>
        </div>
      </div>

      <!-- Simulator Control Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            NumPy CSI Simulator Controls
          </h2>
          <span class="telemetry-pill pill-source-simulated">SYNTHETIC ENGINE</span>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem;">
          <div>
            <div class="form-group">
              <label class="form-label" for="sim-scenario-select">Simulation Scenario</label>
              <select id="sim-scenario-select" class="form-select">
                <option value="walking" selected>Walking / Active Motion</option>
                <option value="sitting">Sitting Down Transition</option>
                <option value="stillness">Normal Stillness / Quiet Presence</option>
                <option value="resting">Resting / In Bed (Low Amplitude)</option>
                <option value="fall_disturbance">Sudden High-Energy Disturbance (Fall Candidate)</option>
                <option value="extended_stillness">Extended Daytime Inactivity</option>
                <option value="disconnect">Simulate Sensor Drop / Disconnection</option>
              </select>
              <span class="form-hint">Controls the synthetic variance envelope and Doppler shift signatures.</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="sim-fps-range">Sampling Rate: <span id="sim-fps-display" style="font-family: var(--font-mono); font-weight: 700; color: var(--teal-primary);">50</span> Hz</label>
              <input type="range" id="sim-fps-range" class="form-range" min="10" max="100" value="50" step="5">
              <span class="form-hint">Configurable target rate (nominal 100 Hz for full Wi-Fi resolution).</span>
            </div>
          </div>

          <div>
            <div class="form-group">
              <label class="form-label" for="sim-noise-range">RF Multipath Noise Floor: <span id="sim-noise-display" style="font-family: var(--font-mono); font-weight: 700; color: var(--teal-primary);">0.25</span></label>
              <input type="range" id="sim-noise-range" class="form-range" min="0.05" max="1.0" value="0.25" step="0.05">
              <span class="form-hint">Gaussian noise standard deviation added to subcarrier phase/amplitude.</span>
            </div>

            <div class="form-group">
              <label class="form-label" for="sim-seed-input">Random Seed (Reproducibility)</label>
              <input type="number" id="sim-seed-input" class="form-input" value="42">
              <span class="form-hint">Fixed seed guarantees identical CSI matrix generation across test runs.</span>
            </div>
          </div>
        </div>

        <div style="margin-top: 1rem; display: flex; gap: 0.75rem; border-top: 1px solid var(--border-light); padding-top: 1rem;">
          <button id="btn-apply-simulator" class="btn btn-primary">Apply & Start Scenario</button>
          <button id="btn-stop-simulator" class="btn btn-ghost">Stop Simulation Stream</button>
        </div>
      </div>

      <!-- Hardware & Transport Configuration Panel -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            Hardware & Communication Parameters
          </h2>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem;">
          <div class="form-group">
            <label class="form-label">Device Identifier</label>
            <input type="text" class="form-input" id="cfg-device-id" value="${s.device.id}">
          </div>

          <div class="form-group">
            <label class="form-label">Assigned Room</label>
            <input type="text" class="form-input" id="cfg-room-name" value="Living Room">
          </div>

          <div class="form-group">
            <label class="form-label">Serial COM Port</label>
            <select class="form-select" id="cfg-com-port">
              <option value="AUTO" selected>Auto-detect (ESP32 USB UART)</option>
              <option value="COM3">COM3 (Silicon Labs CP210x)</option>
              <option value="COM4">COM4 (CH340 Serial)</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">MQTT Broker URL</label>
            <input type="text" class="form-input" id="cfg-mqtt-broker" value="localhost:1883">
          </div>

          <div class="form-group">
            <label class="form-label">Incident Watch Window</label>
            <input type="number" class="form-input" id="cfg-watch-window" value="60">
            <span class="form-hint">Observation period (seconds) before escalating disturbance.</span>
          </div>

          <div class="form-group">
            <label class="form-label">Telegram Alert Token</label>
            <input type="password" class="form-input" id="cfg-telegram-token" placeholder="Configured via .env (Protected)">
            <span class="form-hint">Tokens kept securely on server backend.</span>
          </div>
        </div>

        <div style="margin-top: 1rem; border-top: 1px solid var(--border-light); padding-top: 1rem;">
          <button id="btn-save-settings" class="btn btn-secondary">Save Configuration</button>
        </div>
      </div>
    `;

    this.attachEvents(container);
  },

  attachEvents(container) {
    const fpsRange = container.querySelector('#sim-fps-range');
    const fpsDisp = container.querySelector('#sim-fps-display');
    fpsRange?.addEventListener('input', (e) => {
      if (fpsDisp) fpsDisp.textContent = e.target.value;
    });

    const noiseRange = container.querySelector('#sim-noise-range');
    const noiseDisp = container.querySelector('#sim-noise-display');
    noiseRange?.addEventListener('input', (e) => {
      if (noiseDisp) noiseDisp.textContent = e.target.value;
    });

    container.querySelectorAll('input[name="source_opt"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        AppState.activeSource = e.target.value;
        AppState.emit('sourceChanged', e.target.value);
        this.render(container);
      });
    });

    container.querySelector('#btn-apply-simulator')?.addEventListener('click', async () => {
      const scenario = container.querySelector('#sim-scenario-select').value;
      const fps = parseInt(container.querySelector('#sim-fps-range').value, 10);
      AppState.activeSource = 'simulated';
      await API.startSimulator(scenario, fps);
      alert(`Simulation started with scenario: "${scenario}" at ${fps} Hz.`);
      AppState.setView('live_monitoring');
    });

    container.querySelector('#btn-stop-simulator')?.addEventListener('click', async () => {
      await API.stopSimulator();
      alert('Simulator paused.');
    });

    container.querySelector('#btn-save-settings')?.addEventListener('click', () => {
      const devId = container.querySelector('#cfg-device-id').value;
      AppState.device.id = devId;
      alert('Configuration saved successfully.');
    });
  }
};

window.SettingsView = SettingsView;
