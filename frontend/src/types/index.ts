export type BoundaryStatus = 'SAFE' | 'APPROACHING_YELLOW' | 'CRITICAL_RED' | 'GPS_LOST';

export type CommMode =
  | 'CELLULAR_MQTT'
  | 'LORA_SX1262'
  | 'SMS_FALLBACK'
  | 'OFFLINE_STORE_FORWARD'
  | 'WIFI_HTTP'
  | 'SIM800L_GPRS'
  | 'USB_SERIAL_BRIDGE';

export type TelemetryFreshness = 'LIVE' | 'RECENT' | 'STALE' | 'OFFLINE';

export interface HardwareNodeStatus {
  boat_id: string;
  device_id: string;
  hardware_profile: string;
  transport_mode: string;
  gps: {
    module: string;
    fix_valid: boolean;
    latitude: number;
    longitude: number;
    speed_knots: number;
    heading_deg: number;
    altitude_m: number;
    satellites: number;
    hdop: number;
    utc_time: string;
  };
  cellular: {
    module: string;
    at_ready: boolean;
    sim_inserted: boolean;
    network_registered: boolean;
    registration_text: string;
    csq: number;
    rssi_dbm: number | null;
    operator_name: string;
  };
  boundary: {
    local_state: BoundaryStatus;
    server_state: string;
    distance_to_boundary_m: number;
    zone_name: string;
  };
  sensors?: {
    temperature_c: number | null;
    humidity_pct: number | null;
    dht11_ok: boolean;
    ultrasonic_cm: number | null;
    obstacle_alert: boolean;
    buzzer_active: boolean;
    sos_switch_on: boolean;
  };
  battery_percentage: number | null;
  sos_active: boolean;
  packet_count: number;
  last_seen_at: string;
  raw_nmea?: string;
}

export interface PositionRecord {
  id?: number | string;
  boat_id: string;
  latitude: number;
  longitude: number;
  speed_knots: number;
  heading_deg: number;
  altitude_m?: number;
  hdop?: number;
  satellites?: number;
  gps_valid: boolean;
  battery_pct?: number | null;
  comm_mode: CommMode;
  boundary_status: BoundaryStatus;
  distance_to_boundary_m?: number;
  recorded_at: string;
  received_at?: string;
}

export interface BoatRecord {
  id: string;
  boat_id: string;
  name: string;
  registration_number: string;
  category: string;
  owner_name: string;
  owner_phone: string;
  length_meters: number;
  crew_capacity: number;
  base_port: string;
  device_id: string;
  is_active: boolean;
  latest_position?: PositionRecord;
}

export interface BoundaryRecord {
  id: string;
  boundary_code: string;
  name: string;
  description: string;
  region: string;
  zone_type:
    | 'KMFR_ARTISANAL_12NM'
    | 'DEEP_SEA_TRAWLER_CORRIDOR'
    | 'CAUTION_BUFFER_CORRIDOR'
    | 'WESTERN_MARITIME_BOUNDARY'
    | 'COMMERCIAL_FAIRWAY_EXCLUSION'
    | 'MILITARY_SECURITY_ENCLOSURE'
    | 'SAFE_FISHING_ZONE'
    | 'WARNING_BUFFER_ZONE'
    | 'RESTRICTED_BORDER_ZONE'
    | 'SYNTHETIC_TEST_BOUNDARY';
  legal_reference?: string;
  coordinates_json: [number, number][]; // [lon, lat] pairs
  warning_buffer_meters: number;
  is_active: boolean;
  fill_color?: string;
  border_color?: string;
}

export interface SosEventRecord {
  id: string;
  event_id: string;
  boat_id: string;
  latitude: number;
  longitude: number;
  emergency_category: string;
  transmission_status: 'PENDING' | 'SENT' | 'ACKNOWLEDGED' | 'FAILED';
  incident_status: 'ACTIVE' | 'ACKNOWLEDGED' | 'UNDER_INVESTIGATION' | 'RESOLVED';
  delivery_channel: string;
  gps_valid: boolean;
  battery_pct?: number | null;
  station_code?: string;
  assigned_icg_asset_id?: string | null;
  recorded_at: string;
  acknowledged_at?: string | null;
  acknowledged_by?: string | null;
  resolved_at?: string | null;
  resolved_by?: string | null;
  resolution_notes?: string | null;
}

export interface IcgStation {
  station_code: string;
  name: string;
  city: string;
  command_level: 'HEADQUARTERS_DISTRICT' | 'TACTICAL_SUB_STATION' | 'COASTAL_OUTPOST' | 'REGIONAL_COMMAND';
  sector: string;
  latitude: number;
  longitude: number;
  telephone: string;
  email: string;
  is_active: boolean;
}

export interface IcgOfficer {
  service_number: string;
  username: string;
  full_name: string;
  rank: string;
  station_code: string;
  role: 'COMMANDING_OFFICER' | 'OPERATIONS_OFFICER' | 'DUTY_WATCHKEEPER' | 'ADMINISTRATOR';
}

export interface IcgPatrolAsset {
  asset_id: string;
  name: string;
  pennant_number: string;
  asset_type: 'OPV' | 'FPV' | 'INTERCEPTOR_BOAT' | 'AIR_DORNIER';
  base_station_code: string;
  latitude: number;
  longitude: number;
  speed_knots: number;
  heading_deg: number;
  max_speed_knots: number;
  operational_status:
    | 'STANDBY_READY'
    | 'ON_PATROL'
    | 'TASKED_INTERCEPT'
    | 'ON_SCENE'
    | 'RESCUE_COMPLETED'
    | 'MAINTENANCE';
  current_mission: {
    mission_id: string;
    target_boat_id: string;
    incident_id: string;
    tasking_order: string;
    assigned_by: string;
    assigned_at: string;
    target_latitude: number;
    target_longitude: number;
    distance_km: number;
    eta_minutes: number;
  } | null;
  last_updated: string;
}

export type SupportedLanguage = 'en' | 'kn' | 'tulu' | 'hi' | 'ml';

export interface BoatPfzGuidance {
  boat_id: string;
  boat_name: string;
  gps_valid: boolean;
  boat_position: { latitude: number; longitude: number } | null;
  nearest_pfz: {
    advisory_id: string;
    sector: string;
    category: string;
    depth_contour_range_m: string;
    source: string;
    centroid: { latitude: number; longitude: number };
    distance_km: number;
    distance_nm: number;
    eta_minutes: number;
    bearing_deg: number;
    freshness_hrs: number;
    is_stale: boolean;
  } | null;
  direction: {
    code: 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
    bearing_deg: number;
    relative_turn: string;
    labels: Record<SupportedLanguage, string>;
  } | null;
  weather_status: {
    severity: string;
    sea_condition: string;
    wind_speed_knots: number;
    wave_height_m: number;
    safe_to_proceed: boolean;
  };
  messages: Record<SupportedLanguage, string>;
  oled_compact: string;
  disclaimer: string;
  generated_at: string;
}

export interface PfzAdvisoryRecord {
  id: string;
  advisory_id: string;
  source: string;
  sector: string;
  publication_date: string;
  valid_until: string;
  category: string;
  depth_contour_range_m: string;
  bearing_from_port_deg: number;
  distance_from_port_km: number;
  coordinates_json: [number, number][];
  data_freshness_hrs: number;
  disclaimer: string;
}

export interface WeatherForecastRecord {
  id: string;
  forecast_id: string;
  region: string;
  source: string;
  severity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
  wind_speed_knots: number;
  wind_direction_deg: number;
  wave_height_m: number;
  sea_condition: string;
  advisory_text: string;
  published_at: string;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
}

export interface DashboardSummary {
  totalRegisteredBoats: number;
  liveBoats: number;
  recentlyReportedBoats: number;
  staleBoats: number;
  offlineBoats: number;
  activeSosIncidents: number;
  approachingBoundaryCount: number;
  criticalBoundaryCount: number;
  activeBoundariesCount: number;
  pfzAdvisoriesCount: number;
  weatherAlertLevel: string;
  timestamp: string;
}

export interface AuditLogRecord {
  id: number | string;
  username: string;
  action: string;
  target_entity: string;
  target_id?: string;
  details_json?: any;
  created_at: string;
}
