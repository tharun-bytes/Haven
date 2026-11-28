/* ==========================================================================
   HEAVEN View: Incidents & Escalation Workflow
   ========================================================================== */

const IncidentsView = {
  activeTab: 'active', // 'active' | 'resolved' | 'all'

  render(container) {
    const s = AppState;
    container.innerHTML = `
      <div class="view-header">
        <div class="view-title-group">
          <h1>Incident Management & Family Escalation</h1>
          <p class="view-subtitle">Review, acknowledge, and resolve detected safety disturbances and alerts</p>
        </div>
        <div class="header-actions">
          <button id="btn-create-manual-incident" class="btn btn-danger btn-sm">
            <svg class="nav-icon" viewBox="0 0 24 24"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            Trigger Manual Test Incident
          </button>
        </div>
      </div>

      <!-- Protocol Disclaimer Banner -->
      <div class="banner-notice banner-warn">
        <div style="display: flex; align-items: center; gap: 0.5rem;">
          <svg class="nav-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>
            <strong>SAFETY PROTOCOL NOTICE:</strong> Heaven is an experimental prototype and not a certified medical device. Automatic emergency dispatch is not initiated; family caregivers must verify alerts directly.
          </span>
        </div>
      </div>

      <!-- Tab Buttons -->
      <div style="display: flex; gap: 0.5rem; margin-bottom: 1.25rem;">
        <button class="btn btn-sm ${this.activeTab === 'active' ? 'btn-primary' : 'btn-ghost'}" id="tab-active-incidents">
          Active Alerts (${s.incidents.filter(i => i.status !== 'resolved' && i.status !== 'dismissed').length})
        </button>
        <button class="btn btn-sm ${this.activeTab === 'resolved' ? 'btn-primary' : 'btn-ghost'}" id="tab-resolved-incidents">
          Resolved History
        </button>
        <button class="btn btn-sm ${this.activeTab === 'all' ? 'btn-primary' : 'btn-ghost'}" id="tab-all-incidents">
          All Events (${s.incidents.length})
        </button>
      </div>

      <!-- Incident Cards / Table -->
      <div class="panel">
        <div id="incidents-container">
          <!-- Populated by JS -->
        </div>
      </div>

      <!-- Incident Detail / Resolution Modal -->
      <div id="incident-modal" class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h3 class="modal-title" id="modal-incident-title">Review Incident</h3>
            <button class="btn btn-ghost btn-sm" id="btn-close-modal">&times;</button>
          </div>
          <div class="modal-body" id="modal-incident-body">
            <!-- Modal details -->
          </div>
          <div class="modal-footer" id="modal-incident-footer">
            <!-- Action buttons -->
          </div>
        </div>
      </div>
    `;

    this.attachEvents(container);
    this.update();
  },

  attachEvents(container) {
    container.querySelector('#tab-active-incidents')?.addEventListener('click', () => {
      this.activeTab = 'active';
      this.render(container);
    });

    container.querySelector('#tab-resolved-incidents')?.addEventListener('click', () => {
      this.activeTab = 'resolved';
      this.render(container);
    });

    container.querySelector('#tab-all-incidents')?.addEventListener('click', () => {
      this.activeTab = 'all';
      this.render(container);
    });

    container.querySelector('#btn-create-manual-incident')?.addEventListener('click', async () => {
      const payload = {
        category: 'fall_disturbance',
        evidence_summary: 'Manual test incident injected via dashboard UI button.',
        source: 'manual_test',
        room_id: 'Living Room',
        confidence: 0.95
      };
      const res = await API.createManualIncident(payload);
      if (res && res.incident) {
        AppState.incidents.unshift(res.incident);
        this.update();
        alert('Manual Test Incident created with [MANUAL TEST] provenance label.');
      }
    });

    container.querySelector('#btn-close-modal')?.addEventListener('click', () => {
      document.getElementById('incident-modal').classList.remove('active');
    });
  },

  update() {
    const s = AppState;
    const container = document.getElementById('incidents-container');
    if (!container) return;

    let items = s.incidents;
    if (this.activeTab === 'active') {
      items = items.filter(i => i.status !== 'resolved' && i.status !== 'dismissed');
    } else if (this.activeTab === 'resolved') {
      items = items.filter(i => i.status === 'resolved' || i.status === 'dismissed');
    }

    if (items.length === 0) {
      container.innerHTML = `
        <div style="padding: 3rem 0; text-align: center; color: var(--muted-grey);">
          <svg style="width: 48px; height: 48px; stroke: #10B981; fill: none; stroke-width: 2; margin: 0 auto 1rem;" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <h3>No ${this.activeTab} incidents found</h3>
          <p style="font-size: 0.85rem; margin-top: 0.25rem;">All safety checks are operating within normal parameters.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(inc => `
      <div style="border: 1px solid var(--border-color); border-radius: var(--radius-sm); padding: 1.25rem; margin-bottom: 1rem; background: var(--off-white); display: flex; flex-direction: column; gap: 0.75rem;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <span class="telemetry-pill ${inc.status === 'resolved' ? 'pill-status-online' : 'pill-status-offline'}">
              ${inc.status.toUpperCase()}
            </span>
            <strong style="color: var(--charcoal); font-size: 1rem;">${inc.category.replace('_', ' ').toUpperCase()}</strong>
            <span class="telemetry-pill ${inc.source === 'manual_test' ? 'pill-source-replay' : (inc.source === 'simulated' ? 'pill-source-simulated' : 'pill-source-hardware')}" style="font-size: 0.65rem;">
              ${inc.source.toUpperCase()}
            </span>
          </div>
          <span style="font-size: 0.75rem; color: var(--muted-grey); font-family: var(--font-mono);">
            ${new Date(inc.created_at).toLocaleString()}
          </span>
        </div>

        <p style="font-size: 0.85rem; color: var(--charcoal-light);">${inc.evidence_summary}</p>

        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; font-size: 0.75rem; color: var(--muted-grey); border-top: 1px solid var(--border-light); padding-top: 0.75rem;">
          <div>
            <span>Room: <strong>${inc.room_id || 'Living Room'}</strong></span> | 
            <span>Watch Window: <strong>${inc.watch_window_seconds || 60}s</strong></span> |
            <span>Confidence: <strong>${Math.round((inc.confidence || 0.85) * 100)}%</strong></span>
          </div>
          <div style="display: flex; gap: 0.5rem;">
            ${inc.status !== 'acknowledged' && inc.status !== 'resolved' ? `
              <button class="btn btn-secondary btn-sm" onclick="IncidentsView.openAcknowledge('${inc.id}')">Acknowledge</button>
            ` : ''}
            ${inc.status !== 'resolved' ? `
              <button class="btn btn-primary btn-sm" onclick="IncidentsView.openResolve('${inc.id}')">Resolve Event</button>
            ` : ''}
            ${inc.status !== 'resolved' ? `
              <button class="btn btn-ghost btn-sm" onclick="IncidentsView.openDismiss('${inc.id}')">Dismiss</button>
            ` : ''}
          </div>
        </div>
      </div>
    `).join('');
  },

  async openAcknowledge(incidentId) {
    const res = await API.updateIncident(incidentId, { status: 'acknowledged', notes: 'Acknowledged by family caregiver.' });
    if (res && res.incident) {
      const idx = AppState.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) AppState.incidents[idx] = res.incident;
      this.update();
    }
  },

  async openResolve(incidentId) {
    const note = prompt('Enter resolution notes (e.g. Resident confirmed safe):', 'Resident confirmed safe on voice call.');
    if (note === null) return;
    const res = await API.updateIncident(incidentId, { status: 'resolved', notes: note });
    if (res && res.incident) {
      const idx = AppState.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) AppState.incidents[idx] = res.incident;
      this.update();
    }
  },

  async openDismiss(incidentId) {
    if (!confirm('Dismiss this incident as false alarm?')) return;
    const res = await API.updateIncident(incidentId, { status: 'dismissed', notes: 'Dismissed as false positive perturbation.' });
    if (res && res.incident) {
      const idx = AppState.incidents.findIndex(i => i.id === incidentId);
      if (idx !== -1) AppState.incidents[idx] = res.incident;
      this.update();
    }
  }
};

window.IncidentsView = IncidentsView;
