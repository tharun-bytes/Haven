import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Download,
  RotateCcw,
  Eye,
  Shield,
  Radio,
  KeyRound,
  Server,
  Calendar,
  Layers,
  Cpu,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import Modal from '../../components/Modal';
import DataTable from '../../components/DataTable';
import { useApp } from '../../app/AppContext';
import { api } from '../../services/api';

export default function ActivityHistoryPage() {
  const { activities, showToast, intelligenceOverview } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  const categories = ['All', 'Motion', 'Security', 'Monitoring', 'Access', 'System'];

  const filteredActivities = useMemo(() => {
    return activities.filter((act) => {
      const areaName = act.area || act.location || '';
      const matchesSearch =
        act.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        areaName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        act.id.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesCat =
        selectedCategory === 'All' ||
        act.category.toLowerCase() === selectedCategory.toLowerCase();

      const matchesStatus =
        selectedStatus === 'All' ||
        act.status.toLowerCase() === selectedStatus.toLowerCase();

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [activities, searchQuery, selectedCategory, selectedStatus]);

  useEffect(() => {
    if (!selectedRecord) {
      setAnalysis(null);
      return;
    }
    let isMounted = true;
    setLoadingAnalysis(true);
    api.getLatestEventAnalysis(selectedRecord.id)
      .then((data) => {
        if (isMounted) setAnalysis(data);
      })
      .catch(() => {
        if (isMounted) setAnalysis(null);
      })
      .finally(() => {
        if (isMounted) setLoadingAnalysis(false);
      });
    return () => { isMounted = false; };
  }, [selectedRecord]);

  const handleEvaluate = async (useAi = false) => {
    if (!selectedRecord) return;
    setEvaluating(true);
    try {
      const res = await api.evaluateEvent(selectedRecord.id, useAi);
      setAnalysis(res);
      showToast(
        `Event evaluated: ${res.classification}`,
        res.classification === 'Potential Anomaly' ? 'warning' : 'success'
      );
    } catch (err) {
      showToast(`Evaluation failed: ${err.message}`, 'error');
    } finally {
      setEvaluating(false);
    }
  };

  const handleReviewAnalysis = async (status) => {
    if (!analysis) return;
    setReviewing(true);
    try {
      const res = await api.reviewAnalysis(analysis.id, {
        status,
        notes: `Operator triage updated to ${status} via Activity History console.`,
      });
      setAnalysis(res);
      showToast(`Analysis marked as ${status}`, 'success');
    } catch (err) {
      showToast(`Failed to update review: ${err.message}`, 'error');
    } finally {
      setReviewing(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Event ID', 'Timestamp', 'Monitored Area', 'Category', 'Description', 'Status'];
    const rows = filteredActivities.map((a) => [
      a.id,
      new Date(a.timestamp).toISOString(),
      `"${a.area || a.location || ''}"`,
      a.category,
      `"${a.description.replace(/"/g, '""')}"`,
      a.status,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `haven-activity-history-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast('Activity history exported to CSV', 'success');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedStatus('All');
    showToast('Filters reset to default', 'info');
  };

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
      header: 'Timestamp',
      accessor: 'timestamp',
      sortable: true,
      render: (val) => (
        <span style={{ fontSize: '0.82rem', color: '#94A3B8', fontFamily: 'var(--font-jb)' }}>
          {new Date(val).toLocaleString([], { dateStyle: 'short', timeStyle: 'medium' })}
        </span>
      ),
    },
    {
      header: 'Monitored Area',
      accessor: 'area',
      sortable: true,
      render: (val, row) => <span style={{ fontSize: '0.85rem' }}>{val || row.location}</span>,
    },
    {
      header: 'Category',
      accessor: 'category',
      sortable: true,
      render: (val) => {
        let icon = null;
        if (val === 'Security') icon = <Shield size={12} color="#60A5FA" style={{ marginRight: '5px' }} />;
        if (val === 'Monitoring') icon = <Radio size={12} color="#2DD4BF" style={{ marginRight: '5px' }} />;
        if (val === 'Access') icon = <KeyRound size={12} color="#FBBF24" style={{ marginRight: '5px' }} />;
        if (val === 'System') icon = <Server size={12} color="#A78BFA" style={{ marginRight: '5px' }} />;
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', fontSize: '0.82rem', color: '#E2E8F0' }}>
            {icon}
            {val}
          </span>
        );
      },
    },
    {
      header: 'Description',
      accessor: 'description',
      sortable: false,
      render: (val) => (
        <span style={{ fontSize: '0.85rem', color: '#F3F4F6' }} title={val}>
          {val}
        </span>
      ),
    },
    {
      header: 'State',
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
          onClick={() => setSelectedRecord(row)}
          className="ui-button ui-button-ghost ui-button-sm"
          style={{ padding: '4px 10px', fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
        >
          <Eye size={12} />
          <span>Details</span>
        </button>
      ),
    },
  ];

  return (
    <div className="dashboard-content">
      <PageHeader
        title="Activity History & Audit Trail"
        subtitle="Chronological log of multi-sensor observations, perimeter transits, and system state transitions"
        actions={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button variant="secondary" onClick={handleExportCSV} icon={Download}>
              Export CSV
            </Button>
            <Button variant="ghost" onClick={handleResetFilters} icon={RotateCcw}>
              Reset Filters
            </Button>
          </div>
        }
      />

      {/* Filter Toolbar */}
      <div className="filter-bar" style={{ marginBottom: '20px' }}>
        <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '220px' }}>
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
            placeholder="Search activity description, area, or ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Category filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '12px', color: '#858B98' }}>Category:</span>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`ui-button ui-button-sm ${selectedCategory === cat ? 'ui-button-primary' : 'ui-button-ghost'}`}
              style={{ padding: '5px 10px', fontSize: '11px' }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Status filters */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '12px', color: '#858B98' }}>State:</span>
          {['All', 'Normal', 'Alert'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setSelectedStatus(st)}
              className={`ui-button ui-button-sm ${selectedStatus === st ? 'ui-button-primary' : 'ui-button-ghost'}`}
              style={{ padding: '5px 10px', fontSize: '11px' }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Activities Table */}
      <div className="panel" style={{ padding: '0', overflow: 'hidden' }}>
        <DataTable
          columns={columns}
          data={filteredActivities}
          pageSize={10}
          emptyMessage="No activity events recorded matching the active filters."
        />
      </div>

      {/* Record Inspection Modal */}
      {selectedRecord && (
        <Modal
          isOpen={!!selectedRecord}
          onClose={() => setSelectedRecord(null)}
          title={`Activity Record: ${selectedRecord.id}`}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '12px', borderBottom: '1px solid var(--border-card)' }}>
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#F3F4F6' }}>
                  {selectedRecord.area || selectedRecord.location}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#94A3B8', marginTop: '2px' }}>
                  Recorded at {new Date(selectedRecord.timestamp).toLocaleString()}
                </div>
              </div>
              <StatusBadge status={selectedRecord.status} size="sm" />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Category</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#F3F4F6', marginTop: '2px' }}>
                  {selectedRecord.category}
                </div>
              </div>
              <div style={{ padding: '12px', backgroundColor: '#1A1D24', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>Data Source</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#2DD4BF', marginTop: '2px' }}>
                  Event Audit Stream (No Live Sensors)
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.8rem', color: '#94A3B8', marginBottom: '6px' }}>
                Event Payload:
              </div>
              <div style={{ padding: '12px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '8px', border: '1px solid var(--border-card)', fontSize: '0.88rem', lineHeight: 1.5 }}>
                {selectedRecord.description}
              </div>
            </div>

            {/* Stage 3: Event Processing & Classification Panel */}
            <div style={{ padding: '14px', backgroundColor: '#13161C', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.08)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.9rem', fontWeight: 600, color: '#F3F4F6' }}>
                  <Cpu size={16} color="var(--teal-primary)" />
                  <span>Processing Engine & Anomaly Classification</span>
                </div>
                {!analysis && !loadingAnalysis && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleEvaluate(false)}
                    disabled={evaluating}
                  >
                    {evaluating ? 'Evaluating...' : 'Run Engine Evaluation'}
                  </Button>
                )}
                {analysis && !loadingAnalysis && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEvaluate(false)}
                    disabled={evaluating}
                    style={{ fontSize: '11px', padding: '3px 8px' }}
                  >
                    {evaluating ? 'Re-evaluating...' : 'Re-evaluate'}
                  </Button>
                )}
              </div>

              {loadingAnalysis && (
                <div style={{ fontSize: '0.82rem', color: '#94A3B8', fontStyle: 'italic', padding: '8px 0' }}>
                  Querying persisted analysis records...
                </div>
              )}

              {!loadingAnalysis && !analysis && (
                <div style={{ fontSize: '0.82rem', color: '#858B98', backgroundColor: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '6px' }}>
                  No automated analysis has been recorded for this event yet. Click "Run Engine Evaluation" to evaluate against deterministic security rules and telemetry quality checks.
                </div>
              )}

              {!loadingAnalysis && analysis && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div style={{ padding: '8px 10px', backgroundColor: '#1A1D24', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Classification</div>
                      <div style={{ marginTop: '4px' }}>
                        <StatusBadge status={analysis.classification} size="sm" />
                      </div>
                    </div>
                    <div style={{ padding: '8px 10px', backgroundColor: '#1A1D24', borderRadius: '6px' }}>
                      <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Data Quality</div>
                      <div style={{ marginTop: '4px' }}>
                        <StatusBadge status={analysis.data_quality_status} size="sm" />
                      </div>
                    </div>
                  </div>

                  <div style={{ padding: '8px 10px', backgroundColor: '#1A1D24', borderRadius: '6px' }}>
                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Evaluation Rule</div>
                    <div style={{ fontSize: '0.85rem', color: '#F3F4F6', fontWeight: 500, marginTop: '2px' }}>
                      {analysis.rule_name || 'Standard Baseline'}
                      {analysis.rule_id && (
                        <span style={{ fontSize: '0.75rem', color: '#94A3B8', marginLeft: '6px', fontFamily: 'var(--font-jb)' }}>
                          [{analysis.rule_id}]
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ padding: '8px 10px', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: '6px', fontSize: '0.82rem', lineHeight: 1.4 }}>
                    <div style={{ fontSize: '0.72rem', color: '#64748B', marginBottom: '2px' }}>Evidence Used:</div>
                    <div style={{ color: '#E2E8F0' }}>{analysis.evidence}</div>
                  </div>

                  {analysis.limitations && (
                    <div style={{ padding: '8px 10px', backgroundColor: 'rgba(245, 158, 11, 0.08)', border: '1px solid rgba(245, 158, 11, 0.2)', borderRadius: '6px', fontSize: '0.8rem', color: '#FCD34D' }}>
                      <strong>Telemetry Limitation:</strong> {analysis.limitations}
                    </div>
                  )}

                  <div style={{ padding: '8px 10px', backgroundColor: '#1A1D24', borderRadius: '6px', fontSize: '0.82rem' }}>
                    <div style={{ fontSize: '0.72rem', color: '#64748B' }}>Recommended Action</div>
                    <div style={{ color: '#38BDF8', marginTop: '2px' }}>{analysis.recommended_action}</div>
                  </div>

                  {analysis.ai_assisted && analysis.ai_summary && (
                    <div style={{ padding: '8px 10px', backgroundColor: 'rgba(168, 85, 247, 0.08)', border: '1px solid rgba(168, 85, 247, 0.2)', borderRadius: '6px', fontSize: '0.8rem' }}>
                      <div style={{ fontSize: '0.72rem', color: '#D8B4FE', fontWeight: 600, textTransform: 'uppercase' }}>
                        AI-Assisted Interpretation (Advisory Only)
                      </div>
                      <div style={{ color: '#F3F4F6', marginTop: '3px' }}>{analysis.ai_summary}</div>
                    </div>
                  )}

                  {/* Review bar */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>
                      Human Review:{' '}
                      <strong style={{ color: analysis.human_review_required ? '#FCD34D' : '#86EFAC' }}>
                        {analysis.human_review_required ? 'Required' : 'Not Required'}
                      </strong>
                      {' • '}Status: <span style={{ fontFamily: 'var(--font-jb)', color: '#F3F4F6' }}>{analysis.human_review_status}</span>
                    </div>

                    {analysis.human_review_status === 'Pending' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleReviewAnalysis('Reviewed')}
                        disabled={reviewing}
                        style={{ fontSize: '11px', padding: '3px 10px' }}
                      >
                        {reviewing ? 'Saving...' : 'Mark as Reviewed'}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
              <Button variant="primary" size="sm" onClick={() => setSelectedRecord(null)}>
                Close Record
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Phase 6: Grouped Activity Episodes & Automated Daily/Weekly Reports */}
      {intelligenceOverview && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '20px', marginTop: '24px' }}>
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">Grouped Activity Episodes (120s Window)</div>
                <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>Consecutive area events grouped into coherent episodes</div>
              </div>
              <span className="panel-badge">{intelligenceOverview.episodes?.length || 0} Episodes</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
              {(intelligenceOverview.episodes || []).slice(0, 10).map((ep) => (
                <div key={ep.episode_id} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-jb)', color: 'var(--teal-light)', fontWeight: 600, fontSize: '0.82rem' }}>
                      {ep.episode_id} • {ep.area_name || ep.area_id || 'Unassigned'}
                    </span>
                    <StatusBadge status={ep.max_severity} size="sm" />
                  </div>
                  <div style={{ fontSize: '0.8rem', color: '#E2E8F0', marginTop: '4px' }}>{ep.summary}</div>
                  <div style={{ fontSize: '0.72rem', color: '#94A3B8', marginTop: '3px', fontFamily: 'var(--font-jb)' }}>
                    {new Date(ep.start_time).toLocaleString()} → {new Date(ep.end_time).toLocaleTimeString()} ({ep.dominant_source})
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="panel-title">Automated Daily & Weekly Reports</div>
                <div style={{ fontSize: '0.78rem', color: '#94A3B8' }}>Deterministic summaries grounded strictly in stored DB records</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {[...(intelligenceOverview.weekly_reports || []), ...(intelligenceOverview.daily_reports || [])].map((rep) => (
                <div key={`${rep.period}-${rep.bucket}`} style={{ padding: '10px 12px', borderRadius: '8px', background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.06)' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: '#2DD4BF', fontWeight: 600 }}>
                    {rep.period} Report — {rep.bucket}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#E2E8F0', marginTop: '4px' }}>{rep.narrative}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
