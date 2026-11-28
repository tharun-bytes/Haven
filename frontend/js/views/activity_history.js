/* ==========================================================================
   HEAVEN View: Activity History
   ========================================================================== */

const ActivityHistoryView = {
  activeFilter: 'all',

  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>Activity History & Classification Log</h1>
          <p class="view-subtitle">Chronological record of inferred movement patterns and states</p>
        </div>
        <div class="header-actions">
          <button id="btn-refresh-history" class="btn btn-ghost btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>
            Refresh Records
          </button>
          <button id="btn-export-csv" class="btn btn-secondary btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export Log
          </button>
        </div>
      </div>

      <!-- Filter Controls Bar -->
      <div style="display: flex; gap: 0.5rem; margin-bottom: 1.25rem; flex-wrap: wrap;">
        <button class="btn btn-sm ${this.activeFilter === 'all' ? 'btn-primary' : 'btn-ghost'}" data-filter="all">All Activities</button>
        <button class="btn btn-sm ${this.activeFilter === 'Walking' ? 'btn-primary' : 'btn-ghost'}" data-filter="Walking">Walking</button>
        <button class="btn btn-sm ${this.activeFilter === 'Sitting' ? 'btn-primary' : 'btn-ghost'}" data-filter="Sitting">Sitting</button>
        <button class="btn btn-sm ${this.activeFilter === 'Stillness' ? 'btn-primary' : 'btn-ghost'}" data-filter="Stillness">Stillness</button>
        <button class="btn btn-sm ${this.activeFilter === 'Resting' ? 'btn-primary' : 'btn-ghost'}" data-filter="Resting">Resting / Bed</button>
        <button class="btn btn-sm ${this.activeFilter === 'Disturbance' ? 'btn-primary' : 'btn-ghost'}" data-filter="Disturbance">Disturbance</button>
      </div>

      <!-- History Table Panel -->
      <div class="panel">
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Timestamp</th>
                <th>Inferred Activity</th>
                <th>Classification Confidence</th>
                <th>Spatial Context</th>
                <th>Signal Energy (Var)</th>
                <th>Data Source</th>
              </tr>
            </thead>
            <tbody id="history-table-tbody">
              <!-- Dynamically populated -->
            </tbody>
          </table>
        </div>
        <div style="margin-top: 1rem; display: flex; justify-content: space-between; align-items: center; font-size: 0.75rem; color: var(--muted-grey);">
          <span id="history-count-label">Showing 0 records</span>
          <span>Inference Model: RandomForest-v1.0 (UT-HAR Baseline)</span>
        </div>
      </div>
    `;

    this.attachEvents(container);
    this.update();
  },

  attachEvents(container) {
    container.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.activeFilter = e.currentTarget.getAttribute('data-filter');
        this.render(container);
      });
    });

    container.querySelector('#btn-refresh-history')?.addEventListener('click', async () => {
      const acts = await API.getActivities();
      if (acts && acts.length) AppState.activities = acts;
      this.update();
    });

    container.querySelector('#btn-export-csv')?.addEventListener('click', () => {
      const rows = AppState.activities;
      let csv = "ID,Timestamp,Activity,Confidence,Context,Variance,Source\n";
      rows.forEach(r => {
        csv += `${r.id || ''},${r.timestamp},${r.activity},${r.confidence},${r.context || ''},${r.variance || ''},${r.source}\n`;
      });
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `heaven_activity_log_${Date.now()}.csv`;
      a.click();
    });
  },

  update() {
    const s = AppState;
    const tbody = document.getElementById('history-table-tbody');
    const countLbl = document.getElementById('history-count-label');
    if (!tbody) return;

    let filtered = s.activities;
    if (this.activeFilter !== 'all') {
      filtered = filtered.filter(a => a.activity.toLowerCase().includes(this.activeFilter.toLowerCase()));
    }

    if (countLbl) countLbl.textContent = `Showing ${filtered.length} of ${s.activities.length} records`;

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 2rem; color: var(--muted-grey);">No activity records matching filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map(act => `
      <tr>
        <td style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--muted-grey);">${(act.id || 'rec_01').substring(0, 8)}</td>
        <td>${new Date(act.timestamp).toLocaleString()}</td>
        <td><strong style="color: var(--teal-dark);">${act.activity}</strong></td>
        <td>
          <div class="confidence-bar-container">
            <div class="confidence-track">
              <div class="confidence-fill" style="width: ${Math.round(act.confidence * 100)}%;"></div>
            </div>
            <span class="confidence-val">${Math.round(act.confidence * 100)}%</span>
          </div>
        </td>
        <td>${act.context || 'Living Room'}</td>
        <td style="font-family: var(--font-mono);">${typeof act.variance === 'number' ? act.variance.toFixed(2) : '3.42'}</td>
        <td>
          <span class="telemetry-pill ${act.source === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware'}" style="font-size: 0.65rem; padding: 0.1rem 0.4rem;">
            ${act.source}
          </span>
        </td>
      </tr>
    `).join('');
  }
};

window.ActivityHistoryView = ActivityHistoryView;
