/* ==========================================================================
   HEAVEN Main Application Orchestrator
   Handles Intro Hero Screen <-> Live Monitoring Dashboard Transitions,
   Routing, WebSockets, and Telemetry Synchronization.
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  const introScreen = document.getElementById('screen-intro');
  const dashboardScreen = document.getElementById('screen-dashboard');
  const howItWorksModal = document.getElementById('modal-how-it-works');

  const views = {
    overview: OverviewView,
    live_monitoring: LiveMonitoringView,
    activity_history: ActivityHistoryView,
    incidents: IncidentsView,
    sensor_health: SensorHealthView,
    routine_insights: RoutineInsightsView,
    daily_summary: DailySummaryView,
    settings: SettingsView
  };

  const mainContainer = document.getElementById('view-content-root');

  function showIntroScreen() {
    if (introScreen) introScreen.classList.remove('hidden');
    if (dashboardScreen) dashboardScreen.style.display = 'none';
    window.location.hash = '#intro';
  }

  function showDashboard(viewName = 'overview') {
    if (introScreen) introScreen.classList.add('hidden');
    if (dashboardScreen) dashboardScreen.style.display = 'flex';
    renderView(viewName);
  }

  function renderView(viewName) {
    if (!views[viewName]) viewName = 'overview';
    AppState.activeView = viewName;

    // Update navigation active states
    document.querySelectorAll('.nav-item').forEach(item => {
      if (item.getAttribute('data-view') === viewName) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });

    // Render corresponding view module
    views[viewName].render(mainContainer);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    updateHeaderTelemetry();
  }

  function updateHeaderTelemetry() {
    const s = AppState;
    const sourcePill = document.getElementById('hdr-source-pill');
    if (sourcePill) {
      if (s.activeSource === 'simulated') {
        sourcePill.className = 'telemetry-pill pill-source-simulated';
        sourcePill.innerHTML = '<span class="indicator-dot"></span> SIMULATOR MODE';
      } else if (s.activeSource === 'esp32_csi') {
        sourcePill.className = 'telemetry-pill pill-source-hardware';
        sourcePill.innerHTML = '<span class="indicator-dot"></span> LIVE HARDWARE';
      } else {
        sourcePill.className = 'telemetry-pill pill-source-replay';
        sourcePill.innerHTML = `<span class="indicator-dot"></span> ${s.activeSource.toUpperCase()}`;
      }
    }

    const connPill = document.getElementById('hdr-conn-pill');
    if (connPill) {
      if (!s.device.connected) {
        connPill.className = 'telemetry-pill pill-status-offline';
        connPill.innerHTML = '<span class="indicator-dot"></span> DISCONNECTED';
      } else if (s.device.heartbeat_stale) {
        connPill.className = 'telemetry-pill pill-status-stale';
        connPill.innerHTML = '<span class="indicator-dot"></span> STALE (&gt;15s)';
      } else {
        connPill.className = 'telemetry-pill pill-status-online';
        connPill.innerHTML = '<span class="indicator-dot"></span> ONLINE (50Hz)';
      }
    }

    const incBadge = document.getElementById('nav-incidents-badge');
    const openCount = s.incidents.filter(i => i.status !== 'resolved' && i.status !== 'dismissed').length;
    if (incBadge) {
      incBadge.textContent = openCount;
      incBadge.style.display = openCount > 0 ? 'inline-block' : 'none';
    }
  }

  // Navigation Click Handlers
  document.querySelectorAll('.nav-item').forEach(nav => {
    nav.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = e.currentTarget.getAttribute('data-view');
      window.location.hash = `#${targetView}`;
      showDashboard(targetView);
    });
  });

  // Intro Screen Buttons
  document.getElementById('btn-hero-open-dashboard')?.addEventListener('click', () => {
    window.location.hash = '#overview';
    showDashboard('overview');
  });

  document.getElementById('btn-intro-top-open')?.addEventListener('click', () => {
    window.location.hash = '#overview';
    showDashboard('overview');
  });

  document.querySelectorAll('.intro-nav-link[data-target-view]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = e.currentTarget.getAttribute('data-target-view');
      window.location.hash = `#${target}`;
      showDashboard(target);
    });
  });

  // Header Logo Click -> Toggle back to Intro Screen
  document.getElementById('btn-brand-home')?.addEventListener('click', () => {
    showIntroScreen();
  });

  document.getElementById('btn-toggle-intro-screen')?.addEventListener('click', () => {
    showIntroScreen();
  });

  // "How It Works" Modal Handlers
  const openModal = () => howItWorksModal?.classList.add('active');
  const closeModal = () => howItWorksModal?.classList.remove('active');

  document.getElementById('btn-hero-how-it-works')?.addEventListener('click', openModal);
  document.getElementById('link-how-it-works')?.addEventListener('click', openModal);
  document.getElementById('btn-close-how-modal')?.addEventListener('click', closeModal);
  document.getElementById('btn-modal-open-dash')?.addEventListener('click', () => {
    closeModal();
    window.location.hash = '#overview';
    showDashboard('overview');
  });

  AppState.on('viewChanged', (v) => renderView(v));
  AppState.on('sourceChanged', () => updateHeaderTelemetry());
  AppState.on('deviceUpdated', () => updateHeaderTelemetry());

  // WebSocket Connection for Live Telemetry
  let ws = null;
  function connectWebSocket() {
    const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsHost = window.location.origin.includes('http') && !window.location.protocol.startsWith('file')
      ? window.location.host
      : '127.0.0.1:8000';
    const wsUrl = `${wsProto}//${wsHost}/api/ws/monitoring`;

    try {
      ws = new WebSocket(wsUrl);
      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'csi_sample') {
            AppState.addCsiSample(data);
          } else if (data.type === 'inference') {
            AppState.updateInference(data);
          } else if (data.type === 'device_status') {
            AppState.updateDevice(data);
          }
        } catch (e) {
          // Non-critical parsing
        }
      };

      ws.onclose = () => setTimeout(connectWebSocket, 3000);
      ws.onerror = () => { if (ws) ws.close(); };
    } catch (err) {
      setTimeout(connectWebSocket, 5000);
    }
  }

  // Periodic Telemetry Sync via REST
  async function syncBackendState() {
    try {
      const dev = await API.getDeviceStatus();
      if (dev) AppState.updateDevice(dev);

      const incs = await API.getIncidents();
      if (incs && incs.length) AppState.incidents = incs;

      const acts = await API.getActivities(20);
      if (acts && acts.length) AppState.activities = acts;

      updateHeaderTelemetry();
      if (views[AppState.activeView]?.update) {
        views[AppState.activeView].update();
      }
    } catch (e) {
      console.warn('Sync error:', e);
    }
  }

  // Initial Sample Data Population
  function initDefaultData() {
    for (let t = 0; t < 40; t++) {
      const frame = [];
      const base = 12 + Math.sin(t * 0.2) * 5;
      for (let s = 0; s < 52; s++) {
        frame.push(base + Math.sin(s * 0.4 + t * 0.1) * 4 + (Math.random() - 0.5) * 3);
      }
      AppState.monitoringStream.subcarrierHistory.push(frame);
      AppState.monitoringStream.varianceHistory.push(3.5 + Math.sin(t * 0.3) * 2.1 + (Math.random() - 0.5));
    }

    AppState.incidents = [
      {
        id: 'inc_84f9a1',
        category: 'fall_disturbance',
        evidence_summary: 'Sudden RF multipath surge (Variance 15.8) followed by 60s stillness in living room.',
        source: 'simulated',
        room_id: 'Living Area',
        confidence: 0.91,
        status: 'suspected',
        watch_window_seconds: 60,
        created_at: new Date(Date.now() - 1000 * 60 * 12).toISOString()
      }
    ];

    AppState.activities = [
      { id: 'act_01', timestamp: new Date(Date.now() - 1000 * 20).toISOString(), activity: 'Walking', confidence: 0.92, context: 'Living Room', variance: 4.8, source: 'simulated' },
      { id: 'act_02', timestamp: new Date(Date.now() - 1000 * 80).toISOString(), activity: 'Sitting', confidence: 0.86, context: 'Living Room', variance: 1.9, source: 'simulated' },
      { id: 'act_03', timestamp: new Date(Date.now() - 1000 * 160).toISOString(), activity: 'Stillness', confidence: 0.95, context: 'Living Room', variance: 0.8, source: 'simulated' },
      { id: 'act_04', timestamp: new Date(Date.now() - 1000 * 240).toISOString(), activity: 'Walking', confidence: 0.89, context: 'Kitchen', variance: 5.2, source: 'simulated' },
      { id: 'act_05', timestamp: new Date(Date.now() - 1000 * 320).toISOString(), activity: 'Resting', confidence: 0.91, context: 'Bedroom', variance: 0.5, source: 'simulated' }
    ];
  }

  // Animation Loop for live chart fluid updates
  function animLoop() {
    if (!AppState.monitoringStream.paused) {
      if (AppState.activeSource === 'simulated' && AppState.monitoringStream.varianceHistory.length > 0) {
        const lastV = AppState.monitoringStream.varianceHistory[AppState.monitoringStream.varianceHistory.length - 1];
        const nextV = Math.max(0.2, lastV * 0.85 + (AppState.currentInference.variance + (Math.random() - 0.5) * 1.2) * 0.15);
        AppState.monitoringStream.varianceHistory.push(nextV);
        if (AppState.monitoringStream.varianceHistory.length > 80) {
          AppState.monitoringStream.varianceHistory.shift();
        }

        const nextFrame = [];
        const baseAmp = 10 + nextV * 1.5;
        for (let s = 0; s < 52; s++) {
          nextFrame.push(baseAmp + Math.sin(s * 0.3) * 3 + (Math.random() - 0.5) * 2.5);
        }
        AppState.monitoringStream.subcarrierHistory.push(nextFrame);
        if (AppState.monitoringStream.subcarrierHistory.length > 50) {
          AppState.monitoringStream.subcarrierHistory.shift();
        }
      }

      if (views[AppState.activeView]?.update) {
        views[AppState.activeView].update();
      }
    }
    requestAnimationFrame(animLoop);
  }

  // Route Handling
  const hashMap = {
    '': 'intro',
    'home': 'intro',
    'intro': 'intro',
    'overview': 'overview',
    'live': 'live_monitoring',
    'live_monitoring': 'live_monitoring',
    'history': 'activity_history',
    'activity_history': 'activity_history',
    'incidents': 'incidents',
    'health': 'sensor_health',
    'sensor_health': 'sensor_health',
    'routine': 'routine_insights',
    'routine_insights': 'routine_insights',
    'summary': 'daily_summary',
    'daily_summary': 'daily_summary',
    'settings': 'settings'
  };

  function handleRoute() {
    const rawHash = window.location.hash.replace('#', '');
    const mapped = hashMap[rawHash] || 'intro';

    if (mapped === 'intro') {
      showIntroScreen();
    } else {
      showDashboard(mapped);
    }
  }

  initDefaultData();
  handleRoute();
  window.addEventListener('hashchange', handleRoute);
  connectWebSocket();
  syncBackendState();
  setInterval(syncBackendState, 2000);
  requestAnimationFrame(animLoop);
});
