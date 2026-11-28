/* ==========================================================================
   HEAVEN State Management
   Single source of truth for UI state, telemetry, and real-time feeds.
   ========================================================================== */

const AppState = {
  activeView: 'overview',
  activeSource: 'simulated', // 'esp32_csi' | 'simulated' | 'dataset_replay' | 'manual_test'
  device: {
    id: 'ESP32_HEAVEN_01',
    connected: true,
    heartbeat_stale: false,
    last_heartbeat: new Date().toISOString(),
    fps: 50.0,
    rssi: -58,
    mqtt_connected: true,
    signal_quality: 'good',
    channel: 6,
    subcarriers_count: 52
  },
  currentInference: {
    activity: 'Walking',
    confidence: 0.88,
    is_experimental_fall: false,
    variance: 4.82,
    state: 'normal',
    timestamp: new Date().toISOString()
  },
  monitoringStream: {
    paused: false,
    bufferSize: 60,
    subcarrierHistory: [], // 2D matrix of subcarrier amplitudes
    varianceHistory: []
  },
  incidents: [],
  activities: [],
  routine: null,
  summary: null,
  listeners: {},

  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  },

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  },

  setView(viewName) {
    this.activeView = viewName;
    this.emit('viewChanged', viewName);
  },

  updateDevice(deviceData) {
    this.device = { ...this.device, ...deviceData };
    if (deviceData.source) this.activeSource = deviceData.source;
    this.emit('deviceUpdated', this.device);
  },

  updateInference(inferData) {
    this.currentInference = { ...this.currentInference, ...inferData };
    this.emit('inferenceUpdated', this.currentInference);
  },

  addCsiSample(sample) {
    if (this.monitoringStream.paused) return;

    // Maintain recent amplitudes (52 subcarriers)
    if (sample.amplitudes && sample.amplitudes.length) {
      this.monitoringStream.subcarrierHistory.push(sample.amplitudes);
      if (this.monitoringStream.subcarrierHistory.length > 50) {
        this.monitoringStream.subcarrierHistory.shift();
      }
    }

    if (typeof sample.variance === 'number') {
      this.monitoringStream.varianceHistory.push(sample.variance);
      if (this.monitoringStream.varianceHistory.length > 80) {
        this.monitoringStream.varianceHistory.shift();
      }
    }

    this.emit('csiStream', sample);
  }
};

window.AppState = AppState;
