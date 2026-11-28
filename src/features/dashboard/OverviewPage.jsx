import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Radio, Activity, Navigation, RotateCcw, Wifi, Eye, Signal, AlertTriangle, History } from 'lucide-react';
import {
  AreaChart,
  Area,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import { useApp } from '../../app/AppContext';

export default function OverviewPage() {
  const {
    referenceBaseline,
    liveTracking,
    motionTrail,
    clearTrail,
    connectedSensorsCount,
    motionDetections,
    alerts,
    activeAlertsCount,
  } = useApp();

  const isMoving = Boolean(liveTracking?.isMoving);
  const isConnected = Boolean(liveTracking?.connected) || connectedSensorsCount > 0;
  const hasPos =
    isMoving &&
    liveTracking?.posX !== null &&
    liveTracking?.posX !== undefined &&
    liveTracking?.posY !== null &&
    liveTracking?.posY !== undefined;

  // Map 0.00m..1.00m -> SVG X (12..88), and -0.20m..+0.20m -> SVG Y (22..78)
  const toSvgX = (xm) => 12 + Math.max(0, Math.min(1, xm)) * 76;
  const toSvgY = (ym) => 50 - Math.max(-0.2, Math.min(0.2, ym)) * 140;

  const targetSvgX = hasPos ? toSvgX(liveTracking.posX) : null;
  const targetSvgY = hasPos ? toSvgY(liveTracking.posY) : null;

  const waveformData = useMemo(() => {
    if (referenceBaseline && referenceBaseline.length > 0) {
      return referenceBaseline;
    }
    return [];
  }, [referenceBaseline]);

  return (
    <div className="dashboard-content">
      <PageHeader
        title="1.0m Planar Wi-Fi CSI Corridor Visualizer"
        subtitle="High-precision, low-noise 1.0-meter Line-of-Sight hardware telemetry & object trajectory monitor"
        badge={isConnected ? (isMoving ? 'MOTION DETECTED' : 'CORRIDOR CLEAR') : 'HARDWARE OFFLINE'}
        actions={
          <Button variant="ghost" size="sm" onClick={clearTrail} icon={<RotateCcw size={14} />}>
            Clear Motion Trail
          </Button>
        }
      />

      {/* 4 Core Hardware Telemetry KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(215px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <div className="kpi-card" style={{ borderColor: isMoving ? '#2DD4BF' : 'rgba(255,255,255,0.08)' }}>
          <div className="kpi-header">
            <span className="kpi-title">1.0m Corridor Status</span>
            <Activity size={18} color={isMoving ? '#2DD4BF' : '#64748B'} />
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem', color: isMoving ? '#2DD4BF' : '#94A3B8' }}>
            {isMoving ? 'MOTION DETECTED' : 'CORRIDOR CLEAR'}
          </div>
          <div className="kpi-subtext">
            {isMoving ? (liveTracking?.vector || 'Object in 1.0m LOS Corridor') : '4.8-MAD noise gate active (0.00)'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Tracked Position (TX -&gt; RX)</span>
            <Navigation size={18} className="kpi-icon" />
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem', color: hasPos ? '#6EE7B7' : '#94A3B8' }}>
            {hasPos ? `${liveTracking.posX.toFixed(2)}m X / ${liveTracking.posY >= 0 ? '+' : ''}${liveTracking.posY.toFixed(2)}m Y` : 'Corridor Clear'}
          </div>
          <div className="kpi-subtext">
            {liveTracking?.zone || '0.00m (TX) to 1.00m (RX)'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">CSI Disturbance (Denoised)</span>
            <Radio size={18} color={isMoving ? '#10B981' : '#64748B'} />
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem', color: isMoving ? '#FCD34D' : '#6EE7B7' }}>
            {isMoving && liveTracking?.signal != null ? liveTracking.signal.toFixed(2) : '0.00'}
          </div>
          <div className="kpi-subtext">
            7-pt median + persistence hysteresis
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">RF Link &amp; Subcarrier Mean</span>
            <Signal size={18} color="#60A5FA" />
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem', color: '#93C5FD' }}>
            {liveTracking?.rssi != null ? `${liveTracking.rssi} dBm` : 'N/A'}
          </div>
          <div className="kpi-subtext">
            Mean Amp: {liveTracking?.meanAmp != null ? liveTracking.meanAmp.toFixed(2) : 'N/A'}
          </div>
        </div>
      </div>

      {/* Interactive 2D SVG Spatial Tracker */}
      <div className="panel" style={{ marginBottom: '24px', padding: '22px' }}>
        <div className="panel-header" style={{ marginBottom: '14px' }}>
          <div>
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Eye size={18} color="#2DD4BF" />
              <span>1.0-Meter Planar Fresnel Corridor (ESP32 #1 TX ↔ ESP32 #2 RX)</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
              Tracks smoothed object position (0.00m–1.00m X, ±0.16m Y) and trajectory trail from live ESP32 hardware
            </div>
          </div>
          <StatusBadge
            status={isMoving ? 'connected' : isConnected ? 'valid' : 'disconnected'}
            label={isMoving ? 'OBJECT IN CORRIDOR' : isConnected ? 'CORRIDOR CLEAR' : 'OFFLINE'}
          />
        </div>

        <div
          style={{
            width: '100%',
            height: '300px',
            backgroundColor: '#060F14',
            borderRadius: '12px',
            border: `1.5px solid ${isMoving ? 'rgba(45, 212, 191, 0.6)' : 'rgba(255, 255, 255, 0.08)'}`,
            position: 'relative',
            overflow: 'hidden',
            boxShadow: isMoving ? '0 0 25px rgba(45, 212, 191, 0.15)' : 'none',
            transition: 'border-color 0.3s ease, box-shadow 0.3s ease',
          }}
        >
          <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
            {[0, 0.25, 0.5, 0.75, 1.0].map((m) => {
              const x = toSvgX(m);
              return (
                <g key={m}>
                  <line x1={x} y1="12" x2={x} y2="86" stroke="rgba(45, 212, 191, 0.14)" strokeWidth="0.3" strokeDasharray="1.2,1.2" />
                  <text x={x} y="92" textAnchor="middle" fill="#64748B" fontSize="2.6" fontFamily="monospace">
                    {m.toFixed(2)}m
                  </text>
                </g>
              );
            })}

            <line x1="12" y1="50" x2="88" y2="50" stroke={isMoving ? '#2DD4BF' : 'rgba(45, 212, 191, 0.28)'} strokeWidth={isMoving ? '0.6' : '0.35'} strokeDasharray={isMoving ? 'none' : '1.5,1.5'} />

            <ellipse
              cx="50"
              cy="50"
              rx="38"
              ry="26"
              fill={isMoving ? 'rgba(45, 212, 191, 0.06)' : 'rgba(255, 255, 255, 0.02)'}
              stroke={isMoving ? 'rgba(45, 212, 191, 0.5)' : 'rgba(255, 255, 255, 0.12)'}
              strokeWidth="0.5"
            />

            {motionTrail.length > 1 && (
              <polyline
                fill="none"
                stroke="#2DD4BF"
                strokeWidth="0.8"
                strokeOpacity="0.65"
                points={motionTrail.map((pt) => `${toSvgX(pt.x)},${toSvgY(pt.y)}`).join(' ')}
              />
            )}

            {motionTrail.map((pt, idx) => (
              <circle
                key={idx}
                cx={toSvgX(pt.x)}
                cy={toSvgY(pt.y)}
                r={0.8 + (idx / motionTrail.length) * 0.9}
                fill="#2DD4BF"
                fillOpacity={((idx + 1) / motionTrail.length) * 0.5}
              />
            ))}

            {hasPos && (
              <g style={{ transition: 'all 0.15s ease-out' }}>
                <circle cx={targetSvgX} cy={targetSvgY} r="5.5" fill="rgba(249, 112, 102, 0.28)" />
                <circle cx={targetSvgX} cy={targetSvgY} r="3.2" fill="rgba(249, 112, 102, 0.5)" />
                <circle cx={targetSvgX} cy={targetSvgY} r="1.7" fill="#F97066" stroke="#FFFFFF" strokeWidth="0.4" />
              </g>
            )}
          </svg>

          <div
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'rgba(15, 118, 110, 0.35)',
              border: '1.5px solid #2DD4BF',
              borderRadius: '8px',
              padding: '8px 12px',
              textAlign: 'center',
            }}
          >
            <Wifi size={16} color="#2DD4BF" />
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#FFFFFF', fontFamily: 'var(--font-jb)' }}>ESP32 #1</div>
            <div style={{ fontSize: '9px', color: '#2DD4BF', fontFamily: 'var(--font-jb)' }}>TX (0.00m)</div>
          </div>

          <div
            style={{
              position: 'absolute',
              right: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: 'rgba(16, 185, 129, 0.35)',
              border: '1.5px solid #10B981',
              borderRadius: '8px',
              padding: '8px 12px',
              textAlign: 'center',
            }}
          >
            <Radio size={16} color="#10B981" />
            <div style={{ fontSize: '11px', fontWeight: 700, color: '#FFFFFF', fontFamily: 'var(--font-jb)' }}>ESP32 #2</div>
            <div style={{ fontSize: '9px', color: '#6EE7B7', fontFamily: 'var(--font-jb)' }}>RX (1.00m)</div>
          </div>
        </div>
      </div>

      {/* 2 Hardware Telemetry Charts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Denoised 1.0m CSI Disturbance Waveform</div>
              <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
                Flat 0.00 when corridor is empty; rises smoothly on object entry
              </div>
            </div>
            <span className="panel-badge" style={{ color: isMoving ? '#FCD34D' : '#6EE7B7' }}>
              {isMoving ? 'MOTION SPIKE' : '0.00 BASELINE'}
            </span>
          </div>

          <div style={{ width: '100%', height: '210px' }}>
            {waveformData.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '0.85rem' }}>
                Awaiting live ESP32 hardware telemetry...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={waveformData} margin={{ top: 10, right: 12, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="corridorGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={isMoving ? '#F97066' : '#2DD4BF'} stopOpacity={0.4} />
                      <stop offset="95%" stopColor={isMoving ? '#F97066' : '#2DD4BF'} stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} minTickGap={20} />
                  <YAxis stroke="#64748B" fontSize={11} tickLine={false} domain={[0, 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#1A1D24', borderColor: '#343944', borderRadius: '8px', color: '#F3F4F6', fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="referenceVariance"
                    stroke={isMoving ? '#F97066' : '#2DD4BF'}
                    strokeWidth={2.2}
                    isAnimationActive={false}
                    fillOpacity={1}
                    fill="url(#corridorGrad)"
                    name="CSI Disturbance"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Live Hardware RSSI (dBm) &amp; Mean Subcarrier Amplitude</div>
              <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
                Direct ESP32 #2 RF link &amp; subcarrier amplitude stream
              </div>
            </div>
            <span className="panel-badge">
              {liveTracking?.rssi != null ? `${liveTracking.rssi} dBm` : 'NO DATA'}
            </span>
          </div>

          <div style={{ width: '100%', height: '210px' }}>
            {waveformData.length === 0 ? (
              <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748B', fontSize: '0.85rem' }}>
                Awaiting live RSSI &amp; MeanAmp readings...
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={waveformData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                  <XAxis dataKey="time" stroke="#64748B" fontSize={11} tickLine={false} minTickGap={20} />
                  <YAxis yAxisId="rssi" stroke="#60A5FA" fontSize={11} tickLine={false} domain={['auto', 'auto']} />
                  <YAxis yAxisId="amp" orientation="right" stroke="#10B981" fontSize={11} tickLine={false} domain={[0, 'auto']} />
                  <Tooltip contentStyle={{ backgroundColor: '#1A1D24', borderColor: '#343944', borderRadius: '8px', color: '#F3F4F6', fontSize: '12px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line yAxisId="rssi" type="monotone" dataKey="rssi" stroke="#60A5FA" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} name="RSSI (dBm)" />
                  <Line yAxisId="amp" type="monotone" dataKey="meanAmp" stroke="#10B981" strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} name="Mean Subcarrier Amp" />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Recent Motion Detections & Corridor Alerts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px', marginTop: '24px' }}>
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <History size={16} color="#2DD4BF" />
              <span>Recent Motion Detections</span>
            </div>
            <Link to="/activity" style={{ fontSize: '0.78rem', color: '#2DD4BF', textDecoration: 'none', fontWeight: 600 }}>
              View Activity History →
            </Link>
          </div>
          {(motionDetections || []).length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#64748B', padding: '12px 0' }}>
              No in-corridor motion events logged yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(motionDetections || []).slice(0, 5).map((ev) => (
                <div key={ev.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.78rem', color: '#2DD4BF', fontWeight: 600 }}>{ev.id}</span>
                    <span style={{ fontSize: '0.74rem', color: '#94A3B8', fontFamily: 'var(--font-jb)' }}>
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#E2E8F0' }}>{ev.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={16} color="#F97066" />
              <span>Corridor Alerts &amp; Incidents ({activeAlertsCount} Open)</span>
            </div>
            <Link to="/alerts" style={{ fontSize: '0.78rem', color: '#2DD4BF', textDecoration: 'none', fontWeight: 600 }}>
              View Alerts &amp; Incidents →
            </Link>
          </div>
          {(alerts || []).length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#64748B', padding: '12px 0' }}>
              No corridor alerts triggered (threshold: signal ≥ 4.5).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {(alerts || []).slice(0, 5).map((alt) => (
                <div key={alt.id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(249,112,102,0.06)', border: '1px solid rgba(249,112,102,0.22)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.82rem', color: '#F3F4F6' }}>{alt.title}</span>
                    <StatusBadge status={alt.status} size="sm" />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#CBD5E1' }}>{alt.description}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
