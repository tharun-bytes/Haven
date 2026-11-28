/* ==========================================================================
   HEAVEN View: Routine Insights & Behavioral Baselines
   ========================================================================== */

const RoutineInsightsView = {
  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>Routine Insights & Behavioral Baseline</h1>
          <p class="view-subtitle">Contextual analysis of daily activity rhythms and unusual inactivity patterns</p>
        </div>
        <div class="header-actions">
          <button id="btn-reset-routine" class="btn btn-ghost btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            Reset Routine Baseline
          </button>
        </div>
      </div>

      <!-- Contextual Caution Notice -->
      <div class="banner-notice banner-info">
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          <span>
            <strong>HONEST TRANSPARENCY:</strong> Inactivity during nighttime sleeping hours is normal and contextualized. Absence of RF movement is never conflated with sensor disconnection.
          </span>
        </div>
      </div>

      <!-- Routine Summary KPI Cards -->
      <div class="grid-cards">
        <div class="stat-card">
          <span class="stat-title">Daily Movement Ratio</span>
          <div class="stat-value" style="color: var(--teal-primary);">
            32.4%
          </div>
          <div class="stat-meta">
            Active movement vs resting posture
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Estimated Wake Time</span>
          <div class="stat-value">
            06:45 <span style="font-size: 1rem; color: var(--muted-grey);">AM</span>
          </div>
          <div class="stat-meta">
            First sustained morning movement
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Longest Stillness (Day)</span>
          <div class="stat-value">
            42 <span style="font-size: 1rem; color: var(--muted-grey);">min</span>
          </div>
          <div class="stat-meta highlight-good">
            Within healthy threshold (&lt;90m)
          </div>
        </div>

        <div class="stat-card">
          <span class="stat-title">Sensor Reliability</span>
          <div class="stat-value" style="color: #10B981;">
            99.8%
          </div>
          <div class="stat-meta">
            Valid observation window coverage
          </div>
        </div>
      </div>

      <!-- 24-Hour Rhythm Timeline -->
      <div class="panel">
        <div class="panel-header">
          <h2 class="panel-title">
            <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            24-Hour Movement Rhythm Distribution
          </h2>
          <span class="telemetry-pill pill-status-online">BASELINE SYNCED</span>
        </div>
        <div style="margin-bottom: 1rem;">
          <div style="display: flex; height: 32px; border-radius: var(--radius-sm); overflow: hidden; border: 1px solid var(--border-color);">
            <!-- Sleep 00-06 -->
            <div style="flex: 6; background: #374151; display: flex; align-items: center; justify-content: center; color: #E5E7EB; font-size: 0.7rem; font-weight: 600;" title="Sleep / Low Motion (00:00 - 06:00)">Sleep</div>
            <!-- Morning 06-12 -->
            <div style="flex: 6; background: var(--teal-light); display: flex; align-items: center; justify-content: center; color: var(--teal-dark); font-size: 0.7rem; font-weight: 600;" title="Morning Active (06:00 - 12:00)">Morning Active</div>
            <!-- Afternoon 12-18 -->
            <div style="flex: 6; background: #6EE7B7; display: flex; align-items: center; justify-content: center; color: #065F46; font-size: 0.7rem; font-weight: 600;" title="Afternoon Mixed (12:00 - 18:00)">Afternoon</div>
            <!-- Evening 18-24 -->
            <div style="flex: 6; background: #14B8A6; display: flex; align-items: center; justify-content: center; color: var(--pure-white); font-size: 0.7rem; font-weight: 600;" title="Evening (18:00 - 24:00)">Evening</div>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--muted-grey); margin-top: 0.35rem; font-family: var(--font-mono);">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1.5rem;">
          <div style="padding: 1rem; background: var(--off-white); border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            <h4 style="font-size: 0.85rem; color: var(--charcoal); margin-bottom: 0.5rem;">Observed Behavioral Norms</h4>
            <ul style="font-size: 0.8rem; color: var(--charcoal-light); padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem;">
              <li>Resident typically wakes between 06:30 and 07:00 AM.</li>
              <li>Peak mobility occurs during breakfast (08:00 - 09:30 AM).</li>
              <li>Quiet rest period observed in Living Room (01:30 - 03:00 PM).</li>
              <li>Bedtime transition marked by minimal RF perturbations after 10:15 PM.</li>
            </ul>
          </div>

          <div style="padding: 1rem; background: var(--off-white); border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            <h4 style="font-size: 0.85rem; color: var(--charcoal); margin-bottom: 0.5rem;">Anomaly Sensitivity Rules</h4>
            <ul style="font-size: 0.8rem; color: var(--charcoal-light); padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem;">
              <li>Unusual daytime stillness flag: Triggered if &gt; 90 min continuous stillness between 09:00 - 18:00.</li>
              <li>Nighttime stillness flag: Suppressed unless preceded by high-energy disturbance.</li>
              <li>Sensor offline rule: Explicitly logs communication outage rather than false stillness.</li>
            </ul>
          </div>
        </div>
      </div>
    `;

    this.attachEvents(container);
  },

  attachEvents(container) {
    container.querySelector('#btn-reset-routine')?.addEventListener('click', () => {
      if (confirm('Reset learned behavioral baseline to system defaults?')) {
        alert('Routine baseline reset. Re-calibrating observation window.');
      }
    });
  }
};

window.RoutineInsightsView = RoutineInsightsView;
