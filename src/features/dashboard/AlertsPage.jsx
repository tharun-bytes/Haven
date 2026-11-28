import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ShieldAlert,
  PlusCircle,
  FileText,
  UserCheck,
  Send,
  Eye,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import DataTable from '../../components/DataTable';
import { useApp } from '../../app/AppContext';

export default function AlertsPage() {
  const { alerts, monitoredAreas, updateAlertStatus, triggerTestAlert, intelligenceOverview } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatusTab, setSelectedStatusTab] = useState('All');
  const [selectedSeverity, setSelectedSeverity] = useState('All');
  const [selectedArea, setSelectedArea] = useState('All');

  // Modal states
  const [triageAlert, setTriageAlert] = useState(null);
  const [targetStatus, setTargetStatus] = useState('Under Review');
  const [triageNotes, setTriageNotes] = useState('');
  const [detailAlert, setDetailAlert] = useState(null);

  // Filtered alerts
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alt) => {
      const matchesSearch =
        alt.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        alt.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        alt.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        selectedStatusTab === 'All' || alt.status.toLowerCase() === selectedStatusTab.toLowerCase();

      const matchesSeverity =
        selectedSeverity === 'All' || alt.severity.toLowerCase() === selectedSeverity.toLowerCase();

      const matchesArea =
        selectedArea === 'All' || alt.location === selectedArea;

      return matchesSearch && matchesStatus && matchesSeverity && matchesArea;
    });
  }, [alerts, searchQuery, selectedStatusTab, selectedSeverity, selectedArea]);

  const handleOpenTriage = (alt) => {
    setTriageAlert(alt);
    setTargetStatus(
      alt.status === 'New' ? 'Under Review' : alt.status === 'Under Review' ? 'Resolved' : 'New'
    );
    setTriageNotes('');
  };

  const handleSubmitTriage = (e) => {
    e.preventDefault();
    if (!triageAlert) return;
    updateAlertStatus(triageAlert.id, targetStatus, triageNotes);
    setTriageAlert(null);
    setTriageNotes('');
  };

  const columns = [
    {
      header: 'Alert ID',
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
      header: 'Event & Description',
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
      header: 'Affected Area',
      accessor: 'location',
      sortable: true,
      render: (val) => <span style={{ fontSize: '0.85rem' }}>{val}</span>,
    },
    {
      header: 'Timestamp',
      accessor: 'timestamp',
      sortable: true,
      render: (val) => (
        <span style={{ fontSize: '0.8rem', color: '#94A3B8', fontFamily: 'var(--font-jb)' }}>
          {new Date(val).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      sortable: true,
      render: (val) => <StatusBadge status={val} size="sm" />,
    },
    {
      header: 'Review Actions',
      accessor: 'actions',
      sortable: false,
      render: (_, row) => (
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => setDetailAlert(row)}
            className="ui-button ui-button-ghost ui-button-sm"
            style={{ padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            title="Inspect Event Details"
          >
            <Eye size={12} />
            <span>Details</span>
          </button>
          <button
            onClick={() => handleOpenTriage(row)}
            className="ui-button ui-button-secondary ui-button-sm"
            style={{ padding: '4px 8px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            title="Update Status"
          >
            <UserCheck size={12} />
            <span>Triage</span>
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="dashboard-content">
      <PageHeader
        title="Alerts & Incident Tracking"
        subtitle="Centralized management of events requiring attention, operational triage, and resolution sign-off"
        actions={
          <Button
            variant="primary"
            onClick={() => triggerTestAlert()}
            icon={PlusCircle}
          >
            Generate Test Alert
          </Button>
        }
      />

      {/* KPI Status Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
        <div
          onClick={() => setSelectedStatusTab('All')}
          style={{
            cursor: 'pointer',
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: selectedStatusTab === 'All' ? '#1A1D24' : '#15171D',
            border: `1px solid ${selectedStatusTab === 'All' ? '#2DD4BF' : 'rgba(255, 255, 255, 0.1)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              All Events
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#F3F4F6', marginTop: '2px' }}>
              {alerts.length}
            </div>
          </div>
          <Clock size={20} color="#2DD4BF" />
        </div>

        <div
          onClick={() => setSelectedStatusTab('New')}
          style={{
            cursor: 'pointer',
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: selectedStatusTab === 'New' ? 'rgba(239, 68, 68, 0.15)' : '#15171D',
            border: `1px solid ${selectedStatusTab === 'New' ? '#EF4444' : 'rgba(255, 255, 255, 0.1)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: '#FCA5A5', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              New / Unhandled
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#FCA5A5', marginTop: '2px' }}>
              {alerts.filter((a) => a.status === 'New').length}
            </div>
          </div>
          <AlertTriangle size={20} color="#EF4444" />
        </div>

        <div
          onClick={() => setSelectedStatusTab('Under Review')}
          style={{
            cursor: 'pointer',
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: selectedStatusTab === 'Under Review' ? 'rgba(245, 158, 11, 0.15)' : '#15171D',
            border: `1px solid ${selectedStatusTab === 'Under Review' ? '#F59E0B' : 'rgba(255, 255, 255, 0.1)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: '#FCD34D', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Under Review
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#FCD34D', marginTop: '2px' }}>
              {alerts.filter((a) => a.status === 'Under Review').length}
            </div>
          </div>
          <ShieldAlert size={20} color="#F59E0B" />
        </div>

        <div
          onClick={() => setSelectedStatusTab('Resolved')}
          style={{
            cursor: 'pointer',
            padding: '14px 18px',
            borderRadius: '12px',
            backgroundColor: selectedStatusTab === 'Resolved' ? 'rgba(16, 185, 129, 0.15)' : '#15171D',
            border: `1px solid ${selectedStatusTab === 'Resolved' ? '#10B981' : 'rgba(255, 255, 255, 0.1)'}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: '0.75rem', color: '#86EFAC', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Resolved
            </div>
            <div style={{ fontSize: '1.4rem', fontWeight: 700, color: '#86EFAC', marginTop: '2px' }}>
              {alerts.filter((a) => a.status === 'Resolved').length}
            </div>
          </div>
          <CheckCircle2 size={20} color="#10B981" />
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="filter-bar" style={{ marginBottom: '20px' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#858B98',
            }}
          />
          <input
            type="text"
            className="filter-input"
            style={{ paddingLeft: '34px' }}
            placeholder="Search alerts by title, ID, or area..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Severity filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', color: '#858B98' }}>Severity:</span>
          {['All', 'Critical', 'High', 'Medium', 'Low'].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSelectedSeverity(sev)}
              className={`ui-button ui-button-sm ${selectedSeverity === sev ? 'ui-button-primary' : 'ui-button-ghost'}`}
              style={{ padding: '5px 10px', fontSize: '11px' }}
            >
              {sev}
            </button>
          ))}
        </div>

        {/* Monitored Area dropdown filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '12px', color: '#858B98' }}>Area:</span>
          <select
            className="filter-input"
            style={{ width: 'auto', padding: '6px 12px', fontSize: '12px' }}
            value={selectedArea}
            onChange={(e) => setSelectedArea(e.target.value)}
          >
            <option value="All">All Areas</option>
            {monitoredAreas.map((area) => (
              <option key={area.id} value={area.name}>
                {area.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Alerts DataTable */}
      <div className="panel" style={{ padding: '0', overflow: 'hidden' }}>
        <DataTable
          columns={columns}
          data={filteredAlerts}
          pageSize={8}
          emptyMessage="No alerts matching the selected filters."
        />
      </div>

      {/* Triage Status Update Modal */}
      {triageAlert && (
        <Modal
          isOpen={!!triageAlert}
          onClose={() => setTriageAlert(null)}
          title={`Update Alert Status: ${triageAlert.id}`}
        >
          <form onSubmit={handleSubmitTriage} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: '#858B98', textTransform: 'uppercase' }}>
                Event Summary
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 600, color: '#F3F4F6', marginTop: '2px' }}>
                {triageAlert.title}
              </div>
              <div style={{ fontSize: '0.82rem', color: '#94A3B8', marginTop: '4px' }}>
                Area: {triageAlert.location} &bull; Current Status: <strong>{triageAlert.status}</strong>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#F3F4F6', marginBottom: '8px' }}>
                Set New Review Status:
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                {[
                  { id: 'New', label: 'New' },
                  { id: 'Under Review', label: 'Under Review' },
                  { id: 'Resolved', label: 'Resolved' },
                ].map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setTargetStatus(st.id)}
                    className={`ui-button ${targetStatus === st.id ? 'ui-button-primary' : 'ui-button-ghost'}`}
                    style={{ padding: '8px', fontSize: '12px' }}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 500, color: '#F3F4F6', marginBottom: '6px' }}>
                Operator Review Notes:
              </label>
              <textarea
                rows={3}
                className="filter-input"
                style={{ width: '100%', resize: 'vertical' }}
                placeholder="Enter inspection confirmation, false-positive rationale, or dispatch log..."
                value={triageNotes}
                onChange={(e) => setTriageNotes(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <Button variant="ghost" size="sm" type="button" onClick={() => setTriageAlert(null)}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" icon={Send}>
                Save Status Transition
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Alert Details Modal */}
      {detailAlert && (
        <Modal
          isOpen={!!detailAlert}
          onClose={() => setDetailAlert(null)}
          title={`Alert Details: ${detailAlert.id}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-card)' }}>
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#F3F4F6' }}>
                  {detailAlert.title}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#94A3B8', marginTop: '2px' }}>
                  {detailAlert.location} &bull; {new Date(detailAlert.timestamp).toLocaleString()}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '6px' }}>
                <StatusBadge status={detailAlert.severity} size="sm" />
                <StatusBadge status={detailAlert.status} size="sm" />
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '6px' }}>
                Evidence & Sensor Trigger:
              </div>
              <div style={{ padding: '12px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '8px', border: '1px solid var(--border-card)', fontSize: '0.88rem', lineHeight: 1.5 }}>
                {detailAlert.evidence}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Assigned To</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#F3F4F6', marginTop: '2px' }}>
                  {detailAlert.assignedTo}
                </div>
              </div>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Category</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#F3F4F6', marginTop: '2px' }}>
                  {detailAlert.category}
                </div>
              </div>
            </div>

            {detailAlert.notes && (
              <div>
                <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '4px' }}>
                  Triage History:
                </div>
                <div style={{ padding: '10px', backgroundColor: 'rgba(255,255,255,0.02)', borderRadius: '8px', fontSize: '0.84rem', color: '#94A3B8' }}>
                  {detailAlert.notes}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <Button variant="primary" size="sm" onClick={() => setDetailAlert(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Phase 6: Correlated Alert Groups & Duplicate Suppression */}
      {intelligenceOverview?.correlated_alerts?.length > 0 && (
        <div className="panel" style={{ marginTop: '24px' }}>
          <div className="panel-header">
            <div>
              <div className="panel-title">Correlated Alert Clusters & Duplicate Suppression</div>
              <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '2px' }}>
                Groups repetitive alerts by title, area, and status with explainable trigger factors (non-destructive)
              </div>
            </div>
            <span className="panel-badge">{intelligenceOverview.correlated_alerts.length} Groups</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {intelligenceOverview.correlated_alerts.map((grp) => (
              <div key={grp.group_id} style={{ padding: '12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ fontWeight: 600, color: '#F3F4F6', fontSize: '0.9rem' }}>
                    {grp.title} <span style={{ color: '#94A3B8', fontSize: '0.78rem' }}>({grp.canonical_alert_id})</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <StatusBadge status={grp.severity} size="sm" />
                    <span className="panel-badge">{grp.total_occurrences}x ({grp.suppressed_duplicates} suppressible)</span>
                  </div>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#94A3B8', marginTop: '6px' }}>
                  {(grp.explanation_factors || []).join(' • ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
