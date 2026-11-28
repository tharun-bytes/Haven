import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Activity,
  RefreshCw,
  Info,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import DataTable from '../../components/DataTable';
import { api } from '../../services/api';

function formatTimestamp(ts) {
  if (!ts) return 'Unavailable';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? 'Unavailable' : d.toLocaleString();
}

export default function DatasetHealthPage() {
  const [health, setHealth] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [hRes, pRes] = await Promise.all([
        api.getDatasetHealth({ motion_window_seconds: 10 }),
        api.getCleanupPreview({}),
      ]);
      setHealth(hRes);
      setPreview(pRes);
    } catch (err) {
      setError(err.message || 'Failed to load dataset health metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const summary = health?.summary;
  const coverage = health?.coverage;

  const sensorColumns = [
    {
      header: 'Sensor',
      accessor: 'sensor_id',
      sortable: true,
      render: (val, row) => (
        <div>
          <div style={{ fontFamily: 'var(--font-jb)', color: 'var(--teal-light)', fontWeight: 600 }}>{val}</div>
          <div style={{ fontSize: '0.76rem', color: '#94A3B8' }}>{row.sensor_name} ({row.sensor_type})</div>
        </div>
      ),
    },
    {
      header: 'Freshness & Last Rx',
      accessor: 'data_freshness',
      sortable: true,
      render: (val, row) => (
        <div>
          <StatusBadge status={val === 'live' ? 'valid' : val.replace('_', ' ')} label={val.replace('_', ' ')} size="sm" />
          <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: '4px', fontFamily: 'var(--font-jb)' }}>
            {formatTimestamp(row.last_data_received_at)}
          </div>
        </div>
      ),
    },
    {
      header: 'Events (Valid / Total)',
      accessor: 'total_related_events',
      sortable: true,
      render: (val, row) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.84rem', color: '#E2E8F0' }}>
          {row.valid_events} / {val}
        </span>
      ),
    },
    {
      header: 'Flags (Dup / Inc / OOR / Zero)',
      accessor: 'duplicate_events',
      sortable: false,
      render: (_, row) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.8rem', color: '#CBD5E1' }}>
          {row.duplicate_events} / {row.incomplete_events} / {row.out_of_range_events} / {row.zero_value_events}
        </span>
      ),
    },
    {
      header: 'Quality %',
      accessor: 'quality_percentage',
      sortable: true,
      render: (val) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontWeight: 600, color: val == null ? '#94A3B8' : val >= 85 ? '#6EE7B7' : '#FCD34D' }}>
          {val != null ? `${val}%` : 'N/A'}
        </span>
      ),
    },
    {
      header: 'Diagnostic Explanation',
      accessor: 'flag_reasons',
      sortable: false,
      render: (reasons) => (
        <div style={{ fontSize: '0.78rem', color: '#94A3B8', maxWidth: '280px' }}>
          {(reasons || []).join(' ')}
        </div>
      ),
    },
  ];

  const zoneEntries = Object.entries(coverage?.zone_counts || {});

  return (
    <div className="dashboard-content">
      <PageHeader
        title="Dataset Health & Data Quality"
        subtitle="Read-only inspection of telemetry completeness, sensor freshness, duplicate patterns, and historical coverage"
        badge="READ-ONLY AUDIT"
        actions={
          <Button variant="ghost" size="sm" onClick={loadHealth} icon={<RefreshCw size={14} />}>
            Refresh Audit
          </Button>
        }
      />

      {/* Read-Only Informational Notice */}
      <div
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          background: 'rgba(45, 212, 191, 0.08)',
          border: '1px solid rgba(45, 212, 191, 0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '20px',
        }}
      >
        <Info size={18} color="#2DD4BF" style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.84rem', color: '#CBD5E1', lineHeight: 1.5 }}>
          <strong>Strict Non-Destructive Mode:</strong> All metrics and dry-run findings below are computed from stored SQLite records without modifying, archiving, or deleting any data.
        </div>
      </div>

      {error && (
        <div className="panel" style={{ borderColor: 'rgba(249, 112, 102, 0.5)', marginBottom: '20px', color: '#FCA5A5' }}>
          Error loading dataset health: {error}
        </div>
      )}

      {/* 4 Core KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Overall Dataset Quality</span>
            <ShieldCheck size={18} color="#2DD4BF" />
          </div>
          <div className="kpi-value" style={{ color: '#2DD4BF' }}>
            {loading ? '...' : summary?.dataset_quality_percentage != null ? `${summary.dataset_quality_percentage}%` : 'N/A'}
          </div>
          <div className="kpi-subtext">
            {summary ? `${summary.valid_records} valid / ${summary.total_records} total records` : 'Awaiting audit'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Event Data Completeness</span>
            <CheckCircle2 size={18} color="#10B981" />
          </div>
          <div className="kpi-value" style={{ color: '#6EE7B7' }}>
            {loading ? '...' : summary?.completeness_percentage != null ? `${summary.completeness_percentage}%` : 'N/A'}
          </div>
          <div className="kpi-subtext">
            {summary ? `${summary.missing_measurements} incomplete / ${summary.total_events} events` : 'Awaiting audit'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Duplicates & Repetitive Alerts</span>
            <AlertTriangle size={18} color="#F59E0B" />
          </div>
          <div className="kpi-value" style={{ color: '#FCD34D' }}>
            {loading ? '...' : summary ? `${summary.duplicate_events + summary.near_duplicate_motion_events} / ${summary.repetitive_alerts}` : '0 / 0'}
          </div>
          <div className="kpi-subtext">
            {summary ? `${summary.duplicate_events} exact + ${summary.near_duplicate_motion_events} motion patterns` : 'Events / Alerts'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Historical Coverage</span>
            <Clock size={18} color="#60A5FA" />
          </div>
          <div className="kpi-value" style={{ color: '#93C5FD' }}>
            {loading ? '...' : coverage?.coverage_hours != null ? `${coverage.coverage_hours} hrs` : 'N/A'}
          </div>
          <div className="kpi-subtext">
            {coverage?.earliest_event_at ? `From ${new Date(coverage.earliest_event_at).toLocaleDateString()}` : 'No historical events'}
          </div>
        </div>
      </div>

      {/* Sensor Data Freshness & Quality Table */}
      <div className="panel" style={{ marginBottom: '24px' }}>
        <div className="panel-header">
          <div>
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={18} color="#2DD4BF" />
              <span>Sensor Freshness & Data Quality Breakdown</span>
            </div>
            <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
              Distinguishes unavailable (null) telemetry from zero-valued readings; explains every quality flag
            </div>
          </div>
          <span className="panel-badge">{health?.sensor_quality?.length ?? 0} Sensors</span>
        </div>
        <DataTable
          columns={sensorColumns}
          data={health?.sensor_quality || []}
          emptyMessage="No physical sensors registered in the database."
        />
      </div>

      {/* Event & Alert Quality + Informational Dry-Run Preview */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginBottom: '24px' }}>
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Event & Alert Quality Breakdown</div>
            <span className="panel-badge">DB Audit</span>
          </div>
          {summary ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.84rem' }}>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Confirmed Exact Duplicates</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#FCD34D', marginTop: '4px' }}>{summary.duplicate_events}</div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Repeated Motion Patterns (10s)</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#60A5FA', marginTop: '4px' }}>{summary.near_duplicate_motion_events}</div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Repetitive Open Alerts</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#F97066', marginTop: '4px' }}>{summary.repetitive_alerts}</div>
              </div>
              <div className="kpi-card" style={{ padding: '12px' }}>
                <div style={{ color: '#94A3B8' }}>Demo / Test & Stale Records</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#CBD5E1', marginTop: '4px' }}>
                  {summary.demo_test_records} / {summary.stale_records}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ color: '#94A3B8', fontSize: '0.85rem' }}>Loading breakdown...</div>
          )}
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Informational Dry-Run Cleanup Preview</div>
            <StatusBadge status="standby" label="NO CLEANUP EXECUTED" size="sm" />
          </div>
          {preview ? (
            <div style={{ fontSize: '0.84rem', color: '#CBD5E1', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
                <span>Events (Before → Flagged → Preserved)</span>
                <strong style={{ fontFamily: 'var(--font-jb)', color: '#2DD4BF' }}>
                  {preview.events_before} → -{preview.events_to_remove} → {preview.events_after}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
                <span>Alerts (Before → Repetitive → Preserved)</span>
                <strong style={{ fontFamily: 'var(--font-jb)', color: '#F97066' }}>
                  {preview.alerts_before} → -{preview.alerts_to_remove} → {preview.alerts_after}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: '8px' }}>
                <span>Event Analyses</span>
                <strong style={{ fontFamily: 'var(--font-jb)', color: '#6EE7B7' }}>
                  {preview.analyses_before} → -{preview.analyses_to_remove} → {preview.analyses_after}
                </strong>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#94A3B8' }}>
                Preserves all {preview.preserved_genuine_events} genuine historical & audit events. Execution requires explicit operator approval.
              </div>
            </div>
          ) : (
            <div style={{ color: '#94A3B8', fontSize: '0.85rem' }}>Loading preview...</div>
          )}
        </div>
      </div>

      {/* Historical Quality Trends & Zone-Level Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px' }}>
        <div className="panel">
          <div className="panel-header">
            <div>
              <div className="panel-title">Historical Data Quality Trends</div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>Hourly valid vs. duplicate event counts & quality %</div>
            </div>
          </div>
          <div style={{ width: '100%', height: '210px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={health?.quality_trends || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <XAxis dataKey="bucket" stroke="#64748B" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} />
                <Tooltip contentStyle={{ backgroundColor: '#1A1D24', borderColor: '#343944', borderRadius: '8px', color: '#F3F4F6', fontSize: '12px' }} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="valid_events" fill="#10B981" radius={[4, 4, 0, 0]} name="Valid Events" />
                <Bar dataKey="duplicate_events" fill="#F59E0B" radius={[4, 4, 0, 0]} name="Duplicates" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <MapPin size={16} color="#2DD4BF" />
              <span>Historical Zone Coverage (No Fabricated X/Y)</span>
            </div>
            <span className="panel-badge">{zoneEntries.length} Zones</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.84rem' }}>
            {zoneEntries.length === 0 ? (
              <div style={{ color: '#94A3B8' }}>No zone records available.</div>
            ) : (
              zoneEntries.map(([zone, count]) => (
                <div key={zone} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <span style={{ color: '#F3F4F6', fontWeight: 500 }}>{zone}</span>
                  <span style={{ fontFamily: 'var(--font-jb)', color: '#2DD4BF', fontWeight: 600 }}>{count} events</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
