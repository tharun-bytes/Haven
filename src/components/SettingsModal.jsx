import React, { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import { useApp } from '../app/AppContext';
import { Settings, Sliders, Layers, RotateCcw, Save, Info, Radio, Bell } from 'lucide-react';

export default function SettingsModal() {
  const {
    isSettingsOpen,
    closeSettings,
    monitoredAreas,
    updateAreaConfig,
    resetDemoData,
    showToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState('areas');
  const [selectedAreaId, setSelectedAreaId] = useState(monitoredAreas[0]?.id || 'AREA-01');
  const [editedName, setEditedName] = useState('');
  const [editedDesc, setEditedDesc] = useState('');
  const [editedPolicy, setEditedPolicy] = useState('');

  // When selected area changes or modal opens
  React.useEffect(() => {
    const area = monitoredAreas.find((a) => a.id === selectedAreaId) || monitoredAreas[0];
    if (area) {
      setEditedName(area.name);
      setEditedDesc(area.description);
      setEditedPolicy(area.securityPolicy);
    }
  }, [selectedAreaId, monitoredAreas]);

  const handleSaveArea = (e) => {
    e.preventDefault();
    updateAreaConfig(selectedAreaId, {
      name: editedName,
      description: editedDesc,
      securityPolicy: editedPolicy,
    });
  };

  const handleResetData = () => {
    resetDemoData();
    closeSettings();
  };

  if (!isSettingsOpen) return null;

  return (
    <Modal
      isOpen={isSettingsOpen}
      onClose={closeSettings}
      title="System Settings & Area Configuration"
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Notice banner */}
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '12px',
            color: '#94A3B8',
          }}
        >
          <Info size={16} color="#38BDF8" style={{ flexShrink: 0 }} />
          <span>
            <strong>General-Purpose Configuration:</strong> Customize monitored area labels, access policies,
            and simulation settings. All changes apply in memory to the current demonstration sandbox.
          </span>
        </div>

        {/* Tab navigation */}
        <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid var(--border-card)', paddingBottom: '8px' }}>
          <button
            type="button"
            onClick={() => setActiveTab('areas')}
            className={`ui-button ui-button-sm ${activeTab === 'areas' ? 'ui-button-primary' : 'ui-button-ghost'}`}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            <Layers size={13} style={{ marginRight: '6px' }} />
            Monitored Areas
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            className={`ui-button ui-button-sm ${activeTab === 'preferences' ? 'ui-button-primary' : 'ui-button-ghost'}`}
            style={{ padding: '6px 12px', fontSize: '12px' }}
          >
            <Sliders size={13} style={{ marginRight: '6px' }} />
            Monitoring Preferences
          </button>
        </div>

        {activeTab === 'areas' && (
          <form onSubmit={handleSaveArea} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94A3B8', marginBottom: '6px', fontWeight: 600 }}>
                Select Monitored Area to Edit:
              </label>
              <select
                className="filter-input"
                value={selectedAreaId}
                onChange={(e) => setSelectedAreaId(e.target.value)}
              >
                {monitoredAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name} ({area.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94A3B8', marginBottom: '6px', fontWeight: 600 }}>
                Area Name / Label:
              </label>
              <input
                type="text"
                className="filter-input"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                placeholder="e.g. Zone 1 — North Corridors, Room 204, Factory Floor B"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94A3B8', marginBottom: '6px', fontWeight: 600 }}>
                Description & Purpose:
              </label>
              <input
                type="text"
                className="filter-input"
                value={editedDesc}
                onChange={(e) => setEditedDesc(e.target.value)}
                placeholder="Physical environment context or ingress details"
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#94A3B8', marginBottom: '6px', fontWeight: 600 }}>
                Security Policy / Access Schedule:
              </label>
              <input
                type="text"
                className="filter-input"
                value={editedPolicy}
                onChange={(e) => setEditedPolicy(e.target.value)}
                placeholder="e.g. 24/7 Continuous Watch, Restricted Hours (18:00 - 06:00)"
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <Button variant="ghost" size="sm" type="button" onClick={closeSettings}>
                Close
              </Button>
              <Button variant="primary" size="sm" type="submit" icon={Save}>
                Save Area Label
              </Button>
            </div>
          </form>
        )}

        {activeTab === 'preferences' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', border: '1px solid var(--border-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <Radio size={16} color="#2DD4BF" />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#F3F4F6' }}>Planned Sensing Architecture</span>
              </div>
              <p style={{ fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: 1.5 }}>
                Architecture specifies <strong>ESP32 Wi-Fi CSI</strong> (Primary), supplemented by <strong>PIR motion</strong> and <strong>mmWave radar</strong>.
                Hardware integration is scheduled for Phase 5. No physical sensors are currently connected.
              </p>
            </div>

            <div style={{ padding: '12px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '8px', border: '1px solid var(--border-card)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <Bell size={16} color="#F97066" />
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#F3F4F6' }}>Alert Routing</span>
              </div>
              <p style={{ fontSize: '12px', color: '#94A3B8', margin: 0, lineHeight: 1.5 }}>
                Critical and High alerts are routed directly to the active operator queue. Status transitions are logged to the chronological Activity History.
              </p>
            </div>

            {/* Reset Demo State */}
            <div style={{ marginTop: '8px', paddingTop: '14px', borderTop: '1px solid var(--border-card)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#F87171' }}>Reset Sandbox Baseline</span>
                <p style={{ fontSize: '11px', color: '#94A3B8', margin: '2px 0 0 0' }}>
                  Restore all monitored areas, sensors, and alerts to default prototype data.
                </p>
              </div>
              <Button variant="danger" size="sm" onClick={handleResetData} icon={RotateCcw}>
                Reset Data
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
