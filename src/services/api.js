/**
 * Centralized API Client for Haven REST Backend
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8001/api';

class ApiError extends Error {
  constructor(message, status = null, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function request(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  try {
    const response = await fetch(url, config);
    if (response.status === 204) {
      return null;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errorMsg = data?.detail || data?.message || `Request failed with status ${response.status}`;
      throw new ApiError(errorMsg, response.status, data);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    // Network or connectivity failure
    throw new ApiError(`Network connection to Haven backend failed: ${error.message}`, 0, null);
  }
}

export const api = {
  // Health
  getHealth: () => request('/health'),

  // Dashboard Summary
  getDashboardSummary: () => request('/dashboard/summary'),

  // Monitored Areas
  getAreas: (activeOnly = false) => request(`/areas${activeOnly ? '?active_only=true' : ''}`),
  getArea: (id) => request(`/areas/${id}`),
  createArea: (areaData) =>
    request('/areas', {
      method: 'POST',
      body: JSON.stringify(areaData),
    }),
  updateArea: (id, areaData) =>
    request(`/areas/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(areaData),
    }),
  deleteArea: (id) =>
    request(`/areas/${id}`, {
      method: 'DELETE',
    }),

  // Sensors
  getSensors: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/sensors${query ? `?${query}` : ''}`);
  },
  getPlannedHardware: () => request('/sensors/planned'),
  getSensor: (id) => request(`/sensors/${id}`),
  registerSensor: (sensorData) =>
    request('/sensors', {
      method: 'POST',
      body: JSON.stringify(sensorData),
    }),
  updateSensor: (id, sensorData) =>
    request(`/sensors/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(sensorData),
    }),

  // Events / Activity Audit Trail
  getEvents: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/events${query ? `?${query}` : ''}`);
  },
  getEvent: (id) => request(`/events/${id}`),
  createEvent: (eventData) =>
    request('/events', {
      method: 'POST',
      body: JSON.stringify(eventData),
    }),

  // Alerts & Incidents
  getAlerts: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/alerts${query ? `?${query}` : ''}`);
  },
  getAlert: (id) => request(`/alerts/${id}`),
  createAlert: (alertData) =>
    request('/alerts', {
      method: 'POST',
      body: JSON.stringify(alertData),
    }),
  updateAlert: (id, alertData) =>
    request(`/alerts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(alertData),
    }),

  // Event Processing & AI Analysis
  getProcessingStatus: () => request('/processing/status'),
  evaluateEvent: (eventId, useAi = false) =>
    request(`/processing/evaluate/${eventId}${useAi ? '?use_ai=true' : ''}`, {
      method: 'POST',
    }),
  evaluatePayload: (payload) =>
    request('/processing/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getEventAnalyses: (eventId) => request(`/processing/events/${eventId}/analyses`),
  getLatestEventAnalysis: (eventId) => request(`/events/${eventId}/analysis`),
  getAnalyses: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/processing/analyses${query ? `?${query}` : ''}`);
  },
  reviewAnalysis: (analysisId, reviewData) =>
    request(`/processing/analyses/${analysisId}/review`, {
      method: 'PATCH',
      body: JSON.stringify(reviewData),
    }),

  // Signal Analytics & Timelines (Phase 4)
  getSignalAnalytics: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/analytics/signals${query ? `?${query}` : ''}`);
  },
  getTimelineAnalytics: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/analytics/timelines${query ? `?${query}` : ''}`);
  },

  // Dataset Health & Read-Only Dry-Run Preview (Phase 5)
  getDatasetHealth: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/dataset/health${query ? `?${query}` : ''}`);
  },
  getCleanupPreview: (options = {}) =>
    request('/dataset/cleanup/preview', {
      method: 'POST',
      body: JSON.stringify(options),
    }),

  // Event Intelligence & Advanced Analytics (Phase 6)
  getIntelligenceOverview: (params = {}) => {
    const query = new URLSearchParams(params).toString();
    return request(`/intelligence/overview${query ? `?${query}` : ''}`);
  },

  // Live Hardware Stream Status
  getLiveStatus: () => request('/live/status'),
};

export default api;
