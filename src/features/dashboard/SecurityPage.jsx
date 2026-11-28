import React, { useState, useMemo } from 'react';
import {
  Shield,
  ShieldAlert,
  Lock,
  Search,
  Filter,
  Eye,
  AlertTriangle,
  Info,
  Clock,
  Sparkles,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import DataTable from '../../components/DataTable';
import { useApp } from '../../app/AppContext';

export default function SecurityPage() {
  const { monitoredAreas, alerts, triggerTestAlert, intelligenceOverview } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedIncident, setSelectedIncident] = useState(null);

  // Filter restricted areas
  const restrictedAreas = useMemo(() => {
    return monitoredAreas.filter((a) => a.isRestricted || a.status === 'Attention Needed');
  }, [monitoredAreas]);

  // Security-specific alerts
  const securityAlerts = useMemo(() => {
    return alerts
      .filter((a) => a.category === 'Security' || a.category === 'Access')
      .filter((a) => {
        const matchesSearch =
          a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
          a.id.toLowerCase().includes(searchQuery.toLowerCase());

        const matchesStatus =
          statusFilter === 'All' || a.status.toLowerCase() === statusFilter.toLowerCase();

        return matchesSearch && matchesStatus;
      });
  }, [alerts, searchQuery, statusFilter]);

  const columns = [
    {
      header: 'Event ID',
      accessor: 'id',
      sortable: true,
      render: (val) => (
        <span style={{ fontFamily: 'var(--font-jb)', fontWeight: 600, color: 'var(--teal-light)' }}>
          {val}
        </span>
      ),
    },
    {
      header: 'Severity',
      accessor: 'severity',
      sortable: true,
      render: (val) => <StatusBadge status={val} size="sm" />,
    },
    {
      header: 'Security Event Details',
      accessor: 'title',
      sortable: false,
      render: (val, row) => (
        <div>
          <div style={{ fontWeight: 600, color: '#F3F4F6', fontSize: '0.9rem' }}>{val}</div>
          <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>
            {row.description}
          </div>
        </div>
      ),
    },
    {
      header: 'Monitored Area',
      accessor: 'location',
      sortable: true,
      render: (val) => <span style={{ fontSize: '0.85rem' }}>{val}</span>,
    },
    {
      header: 'Recorded At',
      accessor: 'timestamp',
      sortable: true,
      render: (val) => (
        <span style={{ fontSize: '0.8rem', color: '#94A3B8', fontFamily: 'var(--font-jb)' }}>
          {new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      header: 'Review Status',
      accessor: 'status',
      sortable: true,
      render: (val) => <StatusBadge status={val} size="sm" />,
    },
    {
      header: 'Action',
      accessor: 'actions',
      sortable: false,
      render: (_, row) => (
        <button
          onClick={() => setSelectedIncident(row)}
          className="ui-button ui-button-ghost ui-button-sm"
          style={{ padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <Eye size={13} />
          <span>Details</span>
        </button>
      ),
    },
  ];

  return (
    <div className="dashboard-content">
      <PageHeader
        title="Security Monitoring & Restricted Areas"
        subtitle="Monitored spatial boundaries, restricted facility policies, and unusual-activity detection"
        actions={
          <Button
            variant="primary"
            onClick={() => triggerTestAlert('AREA-03', 'Critical')}
            icon={Sparkles}
          >
            Simulate Restricted Event
          </Button>
        }
      />

      {/* Honest Capabilities Clarification Banner */}
      <div
        style={{
          padding: '12px 16px',
          borderRadius: '12px',
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '24px',
        }}
      >
        <Info size={18} color="#38BDF8" style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.84rem', color: '#94A3B8', lineHeight: 1.5 }}>
          <strong style={{ color: '#E2E8F0' }}>Capability & Privacy Notice:</strong> Haven monitors spatial boundaries using
          Wi-Fi CSI RF disturbance (ESP32), PIR motion, and mmWave radar. It does not perform optical surveillance, biometric identity recognition,
          or guaranteed automated intrusion classification. Physical hardware integration is planned for Phase 5; no physical sensors are currently connected.
        </div>
      </div>

      {/* Configured Restricted Areas Section */}
      <div style={{ marginBottom: '28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
          <Lock size={17} color="#2DD4BF" />
          <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#F3F4F6', margin: 0 }}>
            Active Restricted Monitored Areas
          </h2>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
          {restrictedAreas.map((area) => (
            <div key={area.id} className="panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#F3F4F6' }}>{area.name}</div>
                  <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>{area.type}</div>
                </div>
                <StatusBadge status={area.status} size="sm" />
              </div>

              <div style={{ fontSize: '0.82rem', color: '#94A3B8', lineHeight: 1.4 }}>
                {area.description}
              </div>

              <div style={{ paddingTop: '8px', borderTop: '1px solid rgba(255,255,255,0.06)', display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span style={{ color: '#64748B' }}>Policy:</span>
                <span style={{ color: '#E2E8F0', fontWeight: 500 }}>{area.securityPolicy}</span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span style={{ color: '#64748B' }}>Sensors:</span>
                <span style={{ color: area.sensorsConnected > 0 ? '#6EE7B7' : '#F59E0B', fontFamily: 'var(--font-jb)' }}>{area.sensorsConnected > 0 ? `${area.sensorsConnected} Connected (Live)` : '0 Connected (Unconfigured)'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Security Events & Incident Tracking Table */}
      <div className="panel" style={{ padding: '0', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(255,255,255,0.08)', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <div className="panel-title">Security Event Log & Incident Tracking</div>
            <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginTop: '2px' }}>
              Chronological log of perimeter, restricted access, and unusual activity observations
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', minWidth: '220px' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#64748B',
                }}
              />
              <input
                type="text"
                className="filter-input"
                style={{ paddingLeft: '32px', fontSize: '13px', padding: '6px 12px 6px 32px' }}
                placeholder="Filter events or area..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              {['All', 'New', 'Under Review', 'Resolved'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`ui-button ui-button-sm ${statusFilter === st ? 'ui-button-primary' : 'ui-button-ghost'}`}
                  style={{ padding: '4px 10px', fontSize: '11px' }}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DataTable
          columns={columns}
          data={securityAlerts}
          pageSize={6}
          emptyMessage="No security events recorded matching the active filters."
        />
      </div>

      {/* Event Details Modal */}
      {selectedIncident && (
        <Modal
          isOpen={!!selectedIncident}
          onClose={() => setSelectedIncident(null)}
          title={`Security Event: ${selectedIncident.id}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-card)' }}>
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#F3F4F6' }}>
                  {selectedIncident.title}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#94A3B8', marginTop: '2px' }}>
                  {selectedIncident.location} &bull; Recorded at {new Date(selectedIncident.timestamp).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <StatusBadge status={selectedIncident.severity} size="sm" />
                <StatusBadge status={selectedIncident.status} size="sm" />
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '6px' }}>
                Observed Sensor Evidence:
              </div>
              <div style={{ padding: '12px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '8px', border: '1px solid var(--border-card)', fontSize: '0.88rem', lineHeight: 1.5 }}>
                {selectedIncident.evidence}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Assigned Reviewer</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#F3F4F6', marginTop: '2px' }}>
                  {selectedIncident.assignedTo}
                </div>
              </div>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Detection Method</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#2DD4BF', marginTop: '2px' }}>
                  Wi-Fi CSI RF Disturbance
                </div>
              </div>
            </div>

            {selectedIncident.notes && (
              <div>
                <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '4px' }}>
                  Operator Notes:
                </div>
                <div style={{ padding: '10px', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '8px', fontSize: '0.84rem', color: '#94A3B8' }}>
                  {selectedIncident.notes}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <Button variant="primary" size="sm" onClick={() => setSelectedIncident(null)}>
                Close Event Details
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Phase 6: Explainable Statistical Anomaly Assessments */}
      {intelligenceOverview?.statistical_anomalies?.length > 0 && (
        <div className="panel" style={{ marginTop: '24px' }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">Explainable Anomaly Assessments (Statistical Z-Score)</div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>
                Deterministic statistical deviations (|z| ≥ 2.0σ) computed from verified DB measurements (distinct from optional AI)
              </div>
            </div>
            <span className="panel-badge">{intelligenceOverview.statistical_anomalies.length} Detected</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
            {intelligenceOverview.statistical_anomalies.slice(0, 6).map((anom) => (
              <div key={anom.event_id} style={{ padding: '12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(249,112,102,0.25)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontFamily: 'var(--font-jb)', fontSize: '0.8rem', color: 'var(--teal-light)', fontWeight: 600 }}>{anom.event_id}</span>
                  <StatusBadge status={anom.severity} size="sm" />
                </div>
                <div style={{ fontSize: '0.82rem', color: '#E2E8F0', lineHeight: 1.4 }}>{anom.explanation}</div>
                <div style={{ fontSize: '0.74rem', color: '#94A3B8', marginTop: '6px', fontFamily: 'var(--font-jb)' }}>
                  CSI: {anom.raw_csi} | Z-Score: {anom.z_score}σ | Method: {anom.method}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
