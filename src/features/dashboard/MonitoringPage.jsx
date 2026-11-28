import React, { useState } from 'react';
import {
  Layers,
  Radio,
  WifiOff,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import { useApp } from '../../app/AppContext';

export default function MonitoringPage() {
  const { monitoredAreas, sensors, plannedHardware, connectedSensorsCount, intelligenceOverview, liveStreamStatus } = useApp();
  const [selectedAreaFilter, setSelectedAreaFilter] = useState('All');

  const filteredAreas = monitoredAreas.filter(
    (a) => selectedAreaFilter === 'All' || a.type === selectedAreaFilter
  );

  const areaTypes = ['All', ...new Set(monitoredAreas.map((a) => a.type))];

  const sensorColumns = [
    {
      header: 'Sensor ID',
      accessor: 'id',
      sortable: true,
      render: (val) => (
        <span style={{ fontFamily: 'var(--font-jb)', color: 'var(--teal-light)', fontWeight: 600 }}>
          {val}
        </span>
      ),
    },
    {
      header: 'Hardware Node',
      accessor: 'name',
      sortable: true,
      render: (val, row) => (
        <div>
          <div style={{ fontWeight: 600, color: '#F3F4F6', fontSize: '0.9rem' }}>{val}</div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8', fontFamily: 'var(--font-jb)' }}>
            {row.sensor_type}
          </div>
        </div>
      ),
    },
    {
      header: 'Assigned Area',
      accessor: 'area_name',
      sortable: true,
      render: (val, row) => <span style={{ fontSize: '0.85rem' }}>{val || row.area_id || 'Unassigned'}</span>,
    },
    {
      header: 'Physical Connection',
      accessor: 'connection_status',
      sortable: true,
      render: (val) => <StatusBadge status={val} size="sm" />,
    },
    {
      header: 'Telemetry Freshness',
      accessor: 'data_freshness',
      sortable: true,
      render: (val) => <StatusBadge status={val === 'live' ? 'valid' : val.replace('_', ' ')} label={val.replace('_', ' ')} size="sm" />,
    },
    {
      header: 'Live Telemetry Stream',
      accessor: 'device_metadata',
      sortable: false,
      render: (val) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.78rem', color: '#CBD5E1' }}>
          {val || 'Awaiting serial telemetry...'}
        </span>
      ),
    },
  ];

  const plannedColumns = [
    {
      header: 'Hardware Model',
      accessor: 'name',
      sortable: true,
      render: (val, row) => (
        <div>
          <div style={{ fontWeight: 600, color: '#F3F4F6', fontSize: '0.9rem' }}>{val}</div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>{row.category}</div>
        </div>
      ),
    },
    {
      header: 'Role in Architecture',
      accessor: 'hardwareTier',
      sortable: true,
      render: (val) => (
        <span style={{ fontSize: '0.82rem', color: val.includes('Primary') ? 'var(--teal-light)' : '#60A5FA', fontWeight: 600 }}>
          {val}
        </span>
      ),
    },
    {
      header: 'Hardware Status',
      accessor: 'status',
      sortable: true,
      render: (val) => <StatusBadge status={val} label={val === 'valid' ? 'Configured' : val} size="sm" />,
    },
    {
      header: 'Physical Connection',
      accessor: 'connectionState',
      sortable: true,
      render: (val) => <StatusBadge status={val} size="sm" />,
    },
    {
      header: 'Planned Inputs / Interface',
      accessor: 'interface',
      sortable: false,
      render: (val) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.8rem', color: '#94A3B8' }}>
          {val}
        </span>
      ),
    },
  ];

  return (
    <div className="dashboard-content">
      <PageHeader
        title="Area Monitoring & Hardware Availability"
        subtitle="Configured physical spaces, sensor availability, and hardware integration readiness"
        badge={connectedSensorsCount > 0 ? 'LIVE HARDWARE' : 'DEMO DATA'}
      />

      {/* Hardware Status Notice Banner */}
      <div
        style={{
          padding: '14px 18px',
          borderRadius: '12px',
          background: connectedSensorsCount > 0 ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)',
          border: `1px solid ${connectedSensorsCount > 0 ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.25)'}`,
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        {connectedSensorsCount > 0 ? (
          <CheckCircle2 size={20} color="#10B981" style={{ flexShrink: 0, marginTop: '2px' }} />
        ) : (
          <AlertCircle size={20} color="#F59E0B" style={{ flexShrink: 0, marginTop: '2px' }} />
        )}
        <div style={{ fontSize: '0.85rem', color: '#94A3B8', lineHeight: 1.5 }}>
          {connectedSensorsCount > 0 ? (
            <>
              <strong style={{ color: '#6EE7B7' }}>Phase 5 Hardware Integration Active:</strong>{' '}
              <strong>{connectedSensorsCount} physical sensor(s)</strong> (ESP32 Wi-Fi CSI Receiver Hub, HC-SR501 PIR Motion, and HLK-LD2402 24GHz mmWave Radar) are connected and streaming live telemetry at 115200 baud.
            </>
          ) : (
            <>
              <strong style={{ color: '#FCD34D' }}>Hardware Integration Status:</strong> Sensor hardware has not been connected or is currently offline.
              Haven's architecture specifies <strong>ESP32 Wi-Fi CSI</strong> as primary input, supplemented by <strong>PIR motion</strong> and <strong>mmWave radar</strong>.
            </>
          )}
        </div>
      </div>

      {/* 1. Monitored Areas Section */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={18} color="#2DD4BF" />
            <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#F3F4F6', margin: 0 }}>
              Configured Physical Spaces ({filteredAreas.length})
            </h2>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {areaTypes.map((type) => (
              <button
                key={type}
                onClick={() => setSelectedAreaFilter(type)}
                className={`ui-button ui-button-sm ${selectedAreaFilter === type ? 'ui-button-primary' : 'ui-button-ghost'}`}
                style={{ padding: '4px 10px', fontSize: '11px' }}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Areas Cards Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
          {filteredAreas.map((area) => (
            <div key={area.id} className="panel" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: '#F3F4F6' }}>{area.name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>
                    {area.type}
                  </div>
                </div>
                <StatusBadge
                  status={area.sensorsConnected > 0 ? 'connected' : 'not configured'}
                  label={area.sensorsConnected > 0 ? 'Live Monitoring' : 'Unconfigured'}
                  size="sm"
                />
              </div>

              <div style={{ fontSize: '0.82rem', color: '#94A3B8', lineHeight: 1.4 }}>
                {area.description}
              </div>

              {/* Reading Status */}
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: '8px',
                  backgroundColor: 'rgba(0, 0, 0, 0.4)',
                  border: '1px solid rgba(255, 255, 255, 0.05)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#858B98' }}>
                  {area.sensorsConnected > 0 ? (
                    <Radio size={14} color="#10B981" />
                  ) : (
                    <WifiOff size={14} color="#64748B" />
                  )}
                  <span>Telemetry State:</span>
                </div>
                <StatusBadge
                  status={area.dataFreshness}
                  label={area.dataFreshness === 'valid' ? 'Live Stream' : area.dataFreshness}
                  size="sm"
                />
              </div>

              {/* Policy & Hardware State */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', color: '#64748B', paddingTop: '4px' }}>
                <span style={{ color: '#858B98' }}>
                  Policy: <strong style={{ color: '#CBD5E1' }}>{area.securityPolicy}</strong>
                </span>
                <span style={{ color: area.sensorsConnected > 0 ? '#6EE7B7' : '#F59E0B', fontFamily: 'var(--font-jb)', fontWeight: 600 }}>
                  {area.sensorsConnected} / {area.sensorsAssigned} Sensors Online
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Registered Physical Sensors State */}
      <div className="panel" style={{ marginBottom: '32px' }}>
        <div className="panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Radio size={18} color="#2DD4BF" />
            <span className="panel-title">Active Sensor Fleet (Physical Hardware)</span>
          </div>
          <StatusBadge
            status={connectedSensorsCount > 0 ? 'connected' : 'disconnected'}
            label={`${connectedSensorsCount} Connected`}
            size="sm"
          />
        </div>

        {sensors.length === 0 ? (
          <div
            style={{
              padding: '36px 20px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                backgroundColor: 'rgba(245, 158, 11, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '4px',
              }}
            >
              <WifiOff size={24} color="#F59E0B" />
            </div>
            <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#F3F4F6' }}>
              No physical sensors connected
            </div>
            <p style={{ fontSize: '0.85rem', color: '#94A3B8', maxWidth: '480px', margin: 0, lineHeight: 1.5 }}>
              Run serial_hardware_bridge.py to stream live ESP32 CSI, PIR, and mmWave Radar telemetry into Haven.
            </p>
          </div>
        ) : (
          <DataTable columns={sensorColumns} data={sensors} pageSize={5} />
        )}
      </div>

      {/* 3. Planned Hardware Architecture Section */}
      <div className="panel" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div className="panel-title">Hardware Sensing Architecture (Phase 5 Specification)</div>
            <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
              Architectural sensor inputs specified for Haven.
            </div>
          </div>
          <span className="panel-badge">3 Intended Sensor Types</span>
        </div>

        <DataTable
          columns={plannedColumns}
          data={plannedHardware}
          pageSize={5}
          emptyMessage="No planned hardware types defined."
        />
      </div>

      {/* Phase 6: Predictive Sensor Health & Multi-Sensor Correlation */}
      {intelligenceOverview && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginTop: '24px' }}>
          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">Predictive Sensor Health</div>
              <span className="panel-badge">{intelligenceOverview.predictive_sensor_health?.length || 0} Nodes</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {(intelligenceOverview.predictive_sensor_health || []).map((s) => {
                const liveInfo = liveStreamStatus?.sensors?.[s.sensor_id];
                return (
                <div key={s.sensor_id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-jb)', fontWeight: 600, color: '#F3F4F6', fontSize: '0.84rem' }}>{s.sensor_id} ({s.sensor_type})</span>
                    <StatusBadge
                      status={liveInfo?.freshness_status === 'LIVE' ? 'connected' : s.health_status === 'Healthy' ? 'valid' : 'stale data'}
                      label={liveInfo?.freshness_status || s.health_status}
                      size="sm"
                    />
                  </div>
                  <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '4px' }}>
                    {(s.risk_factors || []).join(' ')}
                  </div>
                  {liveInfo && (
                    <div style={{ fontSize: '0.74rem', color: '#CBD5E1', marginTop: '4px', fontFamily: 'var(--font-jb)' }}>
                      Pkts: {liveInfo.packets_received}
                      {liveInfo.packet_rate_hz != null ? ` | Rate: ${liveInfo.packet_rate_hz} Hz` : ''}
                      {liveInfo.rssi_current != null ? ` | RSSI: ${liveInfo.rssi_current} dBm` : ''}
                      {liveInfo.rssi_std_dev != null ? ` | RSSI σ: ${liveInfo.rssi_std_dev}` : ''}
                      {liveInfo.missing_packets != null ? ` | Missing: ${liveInfo.missing_packets} (${liveInfo.packet_loss_pct}%)` : ''}
                      {liveInfo.avg_latency_ms != null ? ` | Latency: ${liveInfo.avg_latency_ms} ms` : ''}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div className="panel-title">Multi-Sensor Observation Correlation</div>
              <span className="panel-badge">
                {intelligenceOverview.multi_sensor_correlation?.multi_sensor_agreement_rate != null
                  ? `${intelligenceOverview.multi_sensor_correlation.multi_sensor_agreement_rate}% Agreement`
                  : 'N/A'}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.84rem' }}>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Total Hardware Events</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#2DD4BF', marginTop: '4px' }}>
                  {intelligenceOverview.multi_sensor_correlation?.total_hardware_events ?? 0}
                </div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Triple Fusion (CSI+PIR+Radar)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#6EE7B7', marginTop: '4px' }}>
                  {intelligenceOverview.multi_sensor_correlation?.triple_fusion_events ?? 0}
                </div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>CSI + PIR Only</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#60A5FA', marginTop: '4px' }}>
                  {intelligenceOverview.multi_sensor_correlation?.csi_plus_pir_events ?? 0}
                </div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>CSI Only</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#CBD5E1', marginTop: '4px' }}>
                  {intelligenceOverview.multi_sensor_correlation?.csi_only_events ?? 0}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Phase 7: Hardware Diagnostics & Recent Packet Inspector */}
      {liveStreamStatus && (
        <div className="panel" style={{ marginTop: '24px' }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">USB Serial Hardware Diagnostics & Recent Packet Inspector</div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>
                Port: {liveStreamStatus.serial_port || 'N/A'} | Baud: {liveStreamStatus.baud_rate || 'N/A'} | Rate: {liveStreamStatus.packet_rate_hz ?? 0} pkt/s | Invalid: {liveStreamStatus.invalid_packet_count}
              </div>
            </div>
            <StatusBadge
              status={liveStreamStatus.serial_connected ? 'connected' : 'disconnected'}
              label={liveStreamStatus.serial_connected ? 'SERIAL CONNECTED' : 'SERIAL DISCONNECTED'}
              size="sm"
            />
          </div>
          {liveStreamStatus.recent_errors?.length > 0 && (
            <div style={{ marginBottom: '12px', padding: '10px', borderRadius: '8px', background: 'rgba(249,112,102,0.1)', border: '1px solid rgba(249,112,102,0.3)', fontSize: '0.78rem', color: '#FCA5A5' }}>
              <strong>Parsing / Stream Errors:</strong> {liveStreamStatus.recent_errors.slice(-3).join(' | ')}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '220px', overflowY: 'auto' }}>
            {(liveStreamStatus.recent_packets || []).length === 0 ? (
              <div style={{ color: '#94A3B8', fontSize: '0.82rem' }}>No live packets received yet.</div>
            ) : (
              (liveStreamStatus.recent_packets || []).map((pkt, idx) => (
                <div key={idx} style={{ padding: '8px 10px', borderRadius: '6px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', fontFamily: 'var(--font-jb)', fontSize: '0.76rem', color: '#CBD5E1', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <span>{pkt.raw_packet}</span>
                  <span style={{ color: '#64748B' }}>{new Date(pkt.timestamp).toLocaleTimeString()}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
