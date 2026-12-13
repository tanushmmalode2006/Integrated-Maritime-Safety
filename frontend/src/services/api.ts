import {
  BoatRecord,
  BoundaryRecord,
  DashboardSummary,
  PfzAdvisoryRecord,
  PositionRecord,
  SosEventRecord,
  WeatherForecastRecord,
  AuditLogRecord,
  IcgStation,
  IcgOfficer,
  IcgPatrolAsset,
  HardwareNodeStatus,
  BoatPfzGuidance,
} from '../types';

const API_BASE = '/api';

export const api = {
  // Summary & Activity
  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await fetch(`${API_BASE}/dashboard/summary`);
    if (!res.ok) throw new Error('Failed to fetch summary');
    return res.json();
  },

  // Fleet & Boats
  async getBoats(): Promise<BoatRecord[]> {
    const res = await fetch(`${API_BASE}/boats`);
    if (!res.ok) throw new Error('Failed to fetch boats');
    const data = await res.json();
    return data.boats || [];
  },

  async getBoatById(boatId: string): Promise<BoatRecord> {
    const res = await fetch(`${API_BASE}/boats/${boatId}`);
    if (!res.ok) throw new Error(`Failed to fetch boat ${boatId}`);
    const data = await res.json();
    return data.boat;
  },

  async getBoatTrack(boatId: string, limit = 200): Promise<PositionRecord[]> {
    const res = await fetch(`${API_BASE}/boats/${boatId}/track?limit=${limit}`);
    if (!res.ok) throw new Error(`Failed to fetch track for ${boatId}`);
    const data = await res.json();
    return data.track || [];
  },

  // Boundaries
  async getBoundaries(): Promise<BoundaryRecord[]> {
    const res = await fetch(`${API_BASE}/boundaries`);
    if (!res.ok) throw new Error('Failed to fetch boundaries');
    const data = await res.json();
    return data.boundaries || [];
  },

  // SOS Incidents
  async getSosEvents(status = 'ALL'): Promise<SosEventRecord[]> {
    const res = await fetch(`${API_BASE}/sos?status=${status}`);
    if (!res.ok) throw new Error('Failed to fetch SOS events');
    const data = await res.json();
    return data.events || [];
  },

  async triggerSos(payload: {
    boat_id: string;
    latitude: number;
    longitude: number;
    emergency_category: string;
  }): Promise<SosEventRecord> {
    const res = await fetch(`${API_BASE}/sos/trigger`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to trigger SOS');
    const data = await res.json();
    return data.sos_event;
  },

  async updateSosStatus(
    eventId: string,
    status: 'ACKNOWLEDGED' | 'UNDER_INVESTIGATION' | 'RESOLVED',
    resolutionNotes?: string
  ): Promise<SosEventRecord> {
    const res = await fetch(`${API_BASE}/sos/${eventId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, resolution_notes: resolutionNotes }),
    });
    if (!res.ok) throw new Error(`Failed to update status for ${eventId}`);
    const data = await res.json();
    return data.sos_event;
  },

  // Advisories: Weather & PFZ
  async getWeather(): Promise<{ forecasts: WeatherForecastRecord[] }> {
    const res = await fetch(`${API_BASE}/weather`);
    if (!res.ok) throw new Error('Failed to fetch weather');
    return res.json();
  },

  async getPfzAdvisories(): Promise<{ advisories: PfzAdvisoryRecord[] }> {
    const res = await fetch(`${API_BASE}/pfz`);
    if (!res.ok) throw new Error('Failed to fetch PFZ');
    return res.json();
  },

  // Audit Logs
  async getAuditLogs(): Promise<AuditLogRecord[]> {
    const res = await fetch(`${API_BASE}/audit-logs`);
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    const data = await res.json();
    return data.audit_logs || [];
  },

  // Indian Coast Guard Multi-Station Auth & Operations
  async loginIcg(credentials: {
    username: string;
    password?: string;
    station_code: string;
    service_number?: string;
    full_name?: string;
    rank?: string;
  }): Promise<{ token: string; officer: IcgOfficer; station: IcgStation }> {
    const res = await fetch(`${API_BASE}/auth/icg-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error || 'Authentication failed');
    }
    return res.json();
  },

  async getIcgStations(): Promise<IcgStation[]> {
    const res = await fetch(`${API_BASE}/icg/stations`);
    if (!res.ok) throw new Error('Failed to fetch ICG stations');
    const data = await res.json();
    return data.stations || [];
  },

  async getIcgAssets(): Promise<IcgPatrolAsset[]> {
    const res = await fetch(`${API_BASE}/icg/assets`);
    if (!res.ok) throw new Error('Failed to fetch ICG assets');
    const data = await res.json();
    return data.assets || [];
  },

  async dispatchIcgAsset(params: {
    asset_id: string;
    target_boat_id: string;
    incident_id?: string;
    tasking_order: string;
    officer_name: string;
  }): Promise<{ success: boolean; message: string; asset: IcgPatrolAsset }> {
    const res = await fetch(`${API_BASE}/icg/dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to dispatch ICG patrol asset');
    }
    return res.json();
  },

  async updateIcgAssetStatus(assetId: string, status: string): Promise<IcgPatrolAsset> {
    const res = await fetch(`${API_BASE}/icg/assets/${assetId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) throw new Error('Failed to update asset status');
    const data = await res.json();
    return data.asset;
  },

  // Physical Hardware Telemetry & Diagnostics
  async getHardwareStatus(): Promise<HardwareNodeStatus[]> {
    const res = await fetch(`${API_BASE}/hardware/status`);
    if (!res.ok) throw new Error('Failed to fetch hardware status');
    const data = await res.json();
    return data.nodes || [];
  },

  async ingestHardwareTelemetry(payload: Record<string, any>): Promise<any> {
    const res = await fetch(`${API_BASE}/hardware/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to ingest hardware telemetry');
    return res.json();
  },

  async ingestHardwareSos(payload: Record<string, any>): Promise<any> {
    const res = await fetch(`${API_BASE}/hardware/sos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to ingest hardware SOS');
    return res.json();
  },

  async sendHardwareCommand(boatId: string, command: string): Promise<any> {
    const res = await fetch(`${API_BASE}/hardware/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ boat_id: boatId, command }),
    });
    if (!res.ok) throw new Error('Failed to send command to hardware');
    return res.json();
  },

  // Multilingual Layman PFZ Guidance & Import
  async getBoatPfzGuidance(boatId: string): Promise<BoatPfzGuidance> {
    const res = await fetch(`${API_BASE}/pfz/boat-guidance/${encodeURIComponent(boatId)}`);
    if (!res.ok) throw new Error(`Failed to fetch PFZ guidance for ${boatId}`);
    const data = await res.json();
    return data.guidance;
  },

  async broadcastPfzGuidance(
    boatId: string,
    language: string,
    officerName?: string,
    options?: { deliver_sms?: boolean; phone_number?: string }
  ): Promise<any> {
    const res = await fetch(`${API_BASE}/pfz/broadcast/${encodeURIComponent(boatId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language,
        officer_name: officerName,
        deliver_sms: Boolean(options?.deliver_sms),
        phone_number: options?.phone_number,
      }),
    });
    if (!res.ok) throw new Error('Failed to broadcast PFZ guidance to boat');
    return res.json();
  },

  async importPfzAdvisory(payload: {
    sector: string;
    depth_contour_range_m?: string;
    category?: string;
    coordinates_json: [number, number][];
  }): Promise<PfzAdvisoryRecord> {
    const res = await fetch(`${API_BASE}/pfz/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to import PFZ advisory');
    const data = await res.json();
    return data.advisory;
  },
};
