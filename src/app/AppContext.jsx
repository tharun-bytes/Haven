import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import api from '../services/api';

const AppContext = createContext(null);

function normalizeUtcTimestamp(ts) {
  if (!ts) return new Date().toISOString();
  const s = String(ts).trim().replace(' ', 'T');
  if (s.includes('T') && !s.endsWith('Z') && !/[+-]\d{2}:?\d{2}$/.test(s)) {
    return `${s}Z`;
  }
  return s;
}

export function AppProvider({ children }) {
  const [monitoredAreas, setMonitoredAreas] = useState([]);
  const [sensors, setSensors] = useState([]);
  const [plannedHardware, setPlannedHardware] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [activities, setActivities] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [signalAnalytics, setSignalAnalytics] = useState(null);
  const [intelligenceOverview, setIntelligenceOverview] = useState(null);
  const [liveSeries, setLiveSeries] = useState([]);
  const [motionTrail, setMotionTrail] = useState([]);

  // Phase 3-6 Real-Time WebSocket & Live Telemetry State
  const [streamMode, setStreamMode] = useState('LIVE'); // 'LIVE' | 'HISTORICAL'
  const [isStreamPaused, setIsStreamPaused] = useState(false);
  const [liveBuffer, setLiveBuffer] = useState([]);
  const [liveStreamStatus, setLiveStreamStatus] = useState(null);
  const [packetCount, setPacketCount] = useState(0);
  const [lastPacketAt, setLastPacketAt] = useState(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [streamError, setStreamError] = useState(null);
  const isPausedRef = useRef(false);
  isPausedRef.current = isStreamPaused;
  const [liveTracking, setLiveTracking] = useState({
    connected: false,
    isMoving: false,
    signal: null,
    posX: null,
    posY: null,
    zone: 'Unavailable (Sensor Offline)',
    vector: 'Awaiting Verified Telemetry',
    rssi: null,
    meanAmp: null,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [backendConnected, setBackendConnected] = useState(false);
  const [backendError, setBackendError] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => setToast({ message, type }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const mapArea = useCallback((a, allSensors = []) => {
    const areaSensors = allSensors.filter((s) => s.area_id === a.id);
    const connectedCount = areaSensors.filter((s) => s.connection_status === 'connected').length;
    const isLive = areaSensors.some((s) => s.data_freshness === 'live');
    return {
      id: a.id,
      name: a.name,
      description: a.description || 'Monitored Wi-Fi CSI field.',
      type: a.type || 'RF Zone',
      isRestricted: a.is_restricted ?? false,
      securityPolicy: a.security_policy || 'Standard Access',
      sensorsAssigned: a.sensors_count || areaSensors.length,
      sensorsConnected: connectedCount,
      hardwareStatus: connectedCount > 0 ? `${connectedCount} physical sensor(s) online` : 'No physical sensors connected',
      dataFreshness: isLive ? 'valid' : connectedCount > 0 ? 'stale data' : 'data unavailable',
      status: 'Nominal',
    };
  }, []);

  const mapAlert = (a) => ({
    id: a.id,
    eventId: a.event_id,
    title: a.title,
    description: a.description,
    location: a.area_name || a.area_id || 'Wi-Fi Zone',
    areaId: a.area_id,
    timestamp: normalizeUtcTimestamp(a.created_at),
    severity: a.severity,
    status: a.status,
    category: 'Monitoring',
    evidence: a.evidence || '',
    assignedTo: a.assigned_to || 'Operator',
    notes: a.resolution_notes,
  });

  const mapEvent = (e) => ({
    id: e.id,
    timestamp: normalizeUtcTimestamp(e.timestamp),
    area: e.area_name || e.area_id || 'Corridor',
    location: e.area_name || e.area_id || 'Corridor',
    category: e.category,
    description: e.description,
    severity: e.severity,
    status: e.review_status,
    source: e.source,
  });

  const mapPlanned = useCallback((p, allSensors = []) => {
    const typeMap = { 'PLAN-CSI': 'esp32_csi', 'PLAN-PIR': 'pir_motion', 'PLAN-RADAR': 'mmwave_radar' };
    const matched = allSensors.find((s) => s.sensor_type === typeMap[p.id]);
    const isConn = matched && matched.connection_status === 'connected';
    return {
      id: p.id,
      name: p.name,
      category: p.category,
      hardwareTier: p.hardware_tier,
      status: matched ? (isConn ? 'valid' : 'stale data') : p.status,
      connectionState: matched ? matched.connection_status : p.connection_state,
      interface: p.interface,
    };
  }, []);

  const updateLiveChartFromSensors = useCallback((sensorsList) => {
    const csiSensor = sensorsList.find((s) => s.sensor_type === 'esp32_csi' && s.connection_status === 'connected');
    const lastRxMs = csiSensor?.last_data_received_at
      ? Date.parse(normalizeUtcTimestamp(csiSensor.last_data_received_at))
      : NaN;
    const isFresh = Number.isFinite(lastRxMs) && (Date.now() - lastRxMs) <= 300_000;

    if (csiSensor && isFresh && csiSensor.device_metadata) {
      const meta = csiSensor.device_metadata;
      const stdMatch = meta.match(/(?:Turbulence\s*Std|Std)\s*:\s*([0-9.]+)/i);
      const stateMatch = meta.match(/State\s*:\s*([A-Z_]+)/i);
      const movingMatch = meta.match(/Moving\s*:\s*([01])/i);
      const posXMatch = meta.match(/PosX\s*:\s*(-?[0-9.]+)(m?)/i);
      const posYMatch = meta.match(/PosY\s*:\s*(-?[0-9.]+)(m?)/i);
      const zoneMatch = meta.match(/Zone\s*:\s*([^|]+)/i);
      const vectorMatch = meta.match(/Vector\s*:\s*([^|]+)/i);
      const rssiMatch = meta.match(/RSSI\s*:\s*(-?[0-9]+)/i);
      const meanMatch = meta.match(/Mean\s*Amp\s*:\s*([0-9.]+)/i);

      const rawSig = stdMatch ? parseFloat(stdMatch[1]) : 0.0;
      const corridorState = stateMatch ? stateMatch[1].toUpperCase() : null;
      const isMoving = corridorState
        ? corridorState === 'OBJECT_IN_CORRIDOR'
        : (movingMatch ? movingMatch[1] === '1' : (rawSig >= 0.25));
      const sigVal = isMoving && rawSig >= 0.25 ? Number(rawSig.toFixed(2)) : 0.0;

      let posXVal = posXMatch ? parseFloat(posXMatch[1]) : null;
      let posYVal = posYMatch ? parseFloat(posYMatch[1]) : null;
      // Convert legacy 0-100% values to 0.00-1.00m if needed
      if (posXVal !== null && !posXMatch[2] && posXVal > 1.0) {
        posXVal = Number((posXVal / 100.0).toFixed(2));
      }
      if (posYVal !== null && !posYMatch[2] && Math.abs(posYVal) > 1.0) {
        posYVal = Number((((posYVal - 50.0) / 100.0) * 0.4).toFixed(2));
      }
      if (!isMoving) {
        posXVal = null;
        posYVal = null;
      }

      const zoneStr = zoneMatch ? zoneMatch[1].trim() : (isMoving ? '1.0m Corridor' : '1.0m Corridor Clear');
      const vectorStr = vectorMatch ? vectorMatch[1].trim() : (isMoving ? 'Object in Corridor' : 'Corridor Clear (0.00)');
      const rssiVal = rssiMatch ? parseInt(rssiMatch[1], 10) : null;
      const meanVal = meanMatch ? parseFloat(meanMatch[1]) : null;

      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });

      setLiveTracking({
        connected: true,
        isMoving,
        state: corridorState || (isMoving ? 'OBJECT_IN_CORRIDOR' : 'CORRIDOR_CLEAR'),
        signal: isMoving ? sigVal : 0.0,
        posX: posXVal,
        posY: posYVal,
        zone: zoneStr,
        vector: vectorStr,
        rssi: rssiVal,
        meanAmp: meanVal,
      });

      if (isMoving && posXVal !== null && posYVal !== null) {
        setMotionTrail((prev) => [
          ...prev.slice(-19),
          { x: posXVal, y: posYVal, time: nowLabel },
        ]);
      }

      setLiveSeries((prev) => {
        const clean = prev.filter((pt) => (pt.time.match(/:/g) || []).length >= 2);
        return [
          ...clean.slice(-39),
          {
            time: nowLabel,
            referenceVariance: sigVal,
            rssi: rssiVal,
            meanAmp: meanVal !== null ? Number(meanVal.toFixed(2)) : null,
          },
        ];
      });
    } else {
      setLiveTracking((prev) => ({
        ...prev,
        connected: false,
        isMoving: false,
        state: 'OFFLINE',
        signal: 0.0,
        posX: null,
        posY: null,
      }));
    }
  }, []);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [areasRes, sensorsRes, plannedRes, alertsRes, eventsRes, summaryRes, analyticsRes, intelRes] = await Promise.all([
        api.getAreas(),
        api.getSensors(),
        api.getPlannedHardware(),
        api.getAlerts({ page_size: 100 }),
        api.getEvents({ page_size: 100 }),
        api.getDashboardSummary(),
        api.getSignalAnalytics({ limit: 200, window_size: 5 }).catch(() => null),
        api.getIntelligenceOverview().catch(() => null),
      ]);
      setSensors(sensorsRes);
      setMonitoredAreas(areasRes.map((a) => mapArea(a, sensorsRes)));
      setPlannedHardware(plannedRes.map((p) => mapPlanned(p, sensorsRes)));
      setAlerts(alertsRes.items ? alertsRes.items.map(mapAlert) : []);
      setActivities(eventsRes.items ? eventsRes.items.map(mapEvent) : []);
      setSummaryData(summaryRes);
      if (analyticsRes) {
        setSignalAnalytics(analyticsRes);
      }
      if (intelRes) {
        setIntelligenceOverview(intelRes);
      }
      updateLiveChartFromSensors(sensorsRes);
      setBackendConnected(true);
    } catch (err) {
      setBackendConnected(false);
      setBackendError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [mapArea, mapPlanned, updateLiveChartFromSensors]);

  useEffect(() => {
    fetchData();
    const fastInterval = setInterval(async () => {
      try {
        const [sensorsRes, liveRes] = await Promise.all([
          api.getSensors(),
          api.getLiveStatus().catch(() => null),
        ]);
        setSensors(sensorsRes);
        updateLiveChartFromSensors(sensorsRes);
        if (liveRes) {
          setLiveStreamStatus(liveRes);
          if (liveRes.total_packets_received > 0) {
            setPacketCount((prev) => Math.max(prev, liveRes.total_packets_received));
          }
          if (liveRes.last_packet_at) {
            setLastPacketAt(liveRes.last_packet_at);
          }
        }
      } catch (e) {}
    }, 300);

    // Poll /api/events and /api/alerts every 1500ms so Activity History, Alerts, and Overview stay live
    const eventsAlertsInterval = setInterval(async () => {
      try {
        const [alertsRes, eventsRes] = await Promise.all([
          api.getAlerts({ page_size: 100 }),
          api.getEvents({ page_size: 100 }),
        ]);
        setAlerts(alertsRes.items ? alertsRes.items.map(mapAlert) : []);
        setActivities(eventsRes.items ? eventsRes.items.map(mapEvent) : []);
      } catch (e) {}
    }, 1500);

    // Refresh historical analytics periodically while live stream is active
    const analyticsInterval = setInterval(async () => {
      try {
        const analyticsRes = await api.getSignalAnalytics({ limit: 200, window_size: 5 }).catch(() => null);
        if (analyticsRes) setSignalAnalytics(analyticsRes);
      } catch (e) {}
    }, 10000);

    return () => {
      clearInterval(fastInterval);
      clearInterval(eventsAlertsInterval);
      clearInterval(analyticsInterval);
    };
  }, [fetchData, updateLiveChartFromSensors]);

  // WebSocket subscription to /api/live/ws with auto-reconnect
  useEffect(() => {
    let ws = null;
    let reconnectTimer = null;
    let closedByCleanup = false;
    let attempt = 0;

    const connectWs = () => {
      if (closedByCleanup) return;
      const wsUrl = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001/api')
        .replace(/^http/, 'ws') + '/live/ws';
      try {
        ws = new WebSocket(wsUrl);
        ws.onopen = () => {
          setWsConnected(true);
          setReconnectAttempts(0);
          setStreamError(null);
          attempt = 0;
        };
        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg.type !== 'telemetry') return;
            setPacketCount((c) => c + 1);
            setLastPacketAt(msg.timestamp);
            setStreamError(null);

            const isMoving = msg.csi_disturbance >= 2.0 || msg.pir === 1 || msg.radar === 1;
            setLiveTracking({
              connected: true,
              isMoving,
              signal: msg.csi_disturbance,
              posX: msg.pos_x ?? null,
              posY: msg.pos_y ?? null,
              zone: msg.zone || 'Verified Sensor Zone',
              vector: msg.motion_class || (isMoving ? 'Active Motion' : 'Calm Field'),
              rssi: msg.rssi,
              meanAmp: msg.mean_amp,
            });

            if (isPausedRef.current) return;

            setLiveBuffer((prev) => {
              const nextRaw = [
                ...prev.slice(-79),
                {
                  event_id: `LIVE-${msg.sequence ?? Date.now()}`,
                  timestamp: msg.timestamp,
                  label: msg.label,
                  raw_csi_signal: msg.csi_disturbance,
                  raw_rssi: msg.rssi,
                  raw_mean_amp: msg.mean_amp,
                  pir_active: msg.pir,
                  radar_active: msg.radar,
                  is_gap_marker: false,
                },
              ];
              // Compute rolling avg (w=5) & median filter (w=5) dynamically
              return nextRaw.map((pt, idx) => {
                const win = nextRaw.slice(Math.max(0, idx - 4), idx + 1);
                const csiVals = win.map((w) => w.raw_csi_signal).filter((v) => v != null);
                const rssiVals = win.map((w) => w.raw_rssi).filter((v) => v != null);
                const sortedCsi = [...csiVals].sort((a, b) => a - b);
                const mid = Math.floor(sortedCsi.length / 2);
                const medianCsi = sortedCsi.length % 2 !== 0 ? sortedCsi[mid] : (sortedCsi[mid - 1] + sortedCsi[mid]) / 2;
                const avgCsi = csiVals.reduce((s, v) => s + v, 0) / csiVals.length;
                const avgRssi = rssiVals.reduce((s, v) => s + v, 0) / rssiVals.length;
                return {
                  ...pt,
                  rolling_avg_csi: Number(avgCsi.toFixed(3)),
                  median_filtered_csi: Number(medianCsi.toFixed(3)),
                  rolling_avg_rssi: Number(avgRssi.toFixed(2)),
                };
              });
            });
          } catch (parseErr) {
            setStreamError(`Packet parse error: ${parseErr.message}`);
          }
        };
        ws.onerror = () => {
          setStreamError('WebSocket connection error');
        };
        ws.onclose = () => {
          setWsConnected(false);
          if (!closedByCleanup) {
            attempt += 1;
            setReconnectAttempts(attempt);
            reconnectTimer = setTimeout(connectWs, Math.min(1000 * attempt, 5000));
          }
        };
      } catch (err) {
        setStreamError(err.message);
      }
    };

    connectWs();
    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, []);

  const liveStatus = useMemo(() => {
    if (streamError) return 'ERROR';
    if (!lastPacketAt) return 'DISCONNECTED';
    const ageSec = (Date.now() - Date.parse(normalizeUtcTimestamp(lastPacketAt))) / 1000;
    if (!Number.isFinite(ageSec)) return 'DISCONNECTED';
    if (ageSec <= 5) return 'LIVE';
    if (ageSec <= 60) return 'STALE';
    return 'DISCONNECTED';
  }, [lastPacketAt, streamError, sensors]);

  const connectedSensorsCount = useMemo(
    () => sensors.filter((s) => s.connection_status === 'connected').length,
    [sensors]
  );

  const systemStatus = useMemo(() => {
    if (connectedSensorsCount > 0) {
      return {
        label: liveTracking.isMoving ? 'ACTIVE MOTION IN FIELD' : 'FIELD MONITORING NOMINAL',
        state: 'nominal',
        desc: 'Camera-free 2D Wi-Fi CSI Visualizer Field Active',
      };
    }
    return {
      label: 'Hardware Offline',
      state: 'standby',
      desc: 'Start serial_hardware_bridge.py to activate radar field',
    };
  }, [connectedSensorsCount, liveTracking.isMoving]);

  const activeAlertsCount = useMemo(
    () => alerts.filter((a) => a.status === 'New' || a.status === 'Under Review').length,
    [alerts]
  );

  const motionDetections = useMemo(
    () => activities.filter((a) => a.category === 'Motion' || a.source === 'ESP32_CSI_1M_BRIDGE'),
    [activities]
  );

  const updateAlertStatus = useCallback(async (alertId, nextStatus, resolutionNotes = '') => {
    try {
      await api.updateAlert(alertId, { status: nextStatus, resolution_notes: resolutionNotes });
      await fetchData();
      showToast(`Alert ${alertId} updated to ${nextStatus}`, 'success');
    } catch (err) {
      showToast(`Failed to update alert: ${err.message}`, 'error');
    }
  }, [fetchData, showToast]);

  const updateAreaConfig = useCallback(async (areaId, payload) => {
    try {
      await api.updateArea(areaId, payload);
      await fetchData();
      showToast(`Area ${areaId} updated`, 'success');
    } catch (err) {
      showToast(`Failed to update area: ${err.message}`, 'error');
    }
  }, [fetchData, showToast]);

  return (
    <AppContext.Provider
      value={{
        monitoredAreas,
        sensors,
        plannedHardware,
        alerts,
        activities,
        motionDetections,
        summaryData,
        signalAnalytics,
        intelligenceOverview,
        streamMode,
        setStreamMode,
        isStreamPaused,
        toggleStreamPause: () => setIsStreamPaused((p) => !p),
        liveBuffer,
        clearLiveBuffer: () => setLiveBuffer([]),
        liveStatus,
        liveStreamStatus,
        packetCount,
        lastPacketAt,
        wsConnected,
        reconnectAttempts,
        streamError,
        referenceBaseline: liveSeries,
        liveTracking,
        motionTrail,
        clearTrail: () => setMotionTrail([]),
        activeAlertsCount,
        connectedSensorsCount,
        systemStatus,
        updateAlertStatus,
        triggerTestAlert: async () => {},
        updateAreaConfig,
        resetDemoData: fetchData,
        refreshData: fetchData,
        isLoading,
        backendConnected,
        backendError,
        isSettingsOpen,
        openSettings: () => setIsSettingsOpen(true),
        closeSettings: () => setIsSettingsOpen(false),
        showToast,
        toast,
        closeToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
