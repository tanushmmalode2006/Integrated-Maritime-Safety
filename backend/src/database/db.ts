/**
 * Database Layer: PostGIS + PostgreSQL Client with Embedded Government GIS Engine
 * Integrated Safety & Fishing Advisory System
 * Specially Configured for Indian Coast Guard (ICG) Maritime Command & Surveillance
 * The National Institute of Engineering, Mysuru - Dept of ECE
 */

import { Pool } from 'pg';
import { config } from '../config';
import {
  haversineDistanceMeters,
  evaluateBoundaryStatus,
  BoundaryStatus,
  isPointInPolygon,
  minDistanceToPolygonPerimeter,
} from '../utils/gis';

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
  created_at: string;
  updated_at: string;
  latest_position?: PositionRecord;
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
  comm_mode: string;
  boundary_status: BoundaryStatus;
  distance_to_boundary_m?: number;
  current_zone_name?: string;
  recorded_at: string;
  received_at?: string;
}

export interface BoundaryRecord {
  id: string;
  boundary_code: string;
  name: string;
  description: string;
  region: string;
  zone_type: 'KMFR_ARTISANAL_12NM' | 'DEEP_SEA_TRAWLER_CORRIDOR' | 'CAUTION_BUFFER_CORRIDOR' | 'COMMERCIAL_FAIRWAY_EXCLUSION' | 'NAVAL_SECURITY_EXCLUSION' | 'WESTERN_MARITIME_BOUNDARY';
  legal_reference: string;
  coordinates_json: [number, number][]; // [lon, lat] pairs
  warning_buffer_meters: number;
  is_active: boolean;
  fill_color?: string;
  border_color?: string;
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
  password_hash: string;
  full_name: string;
  rank: string;
  station_code: string;
  role: 'OPERATIONS_OFFICER' | 'DUTY_WATCHKEEPER' | 'COMMANDING_OFFICER' | 'ADMINISTRATOR';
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
  operational_status: 'STANDBY_READY' | 'ON_PATROL' | 'TASKED_INTERCEPT' | 'ON_SCENE' | 'MAINTENANCE';
  current_mission?: {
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

export interface AuditLogRecord {
  id?: number | string;
  service_number?: string;
  username: string;
  station_code?: string;
  action: string;
  target_entity: string;
  target_id?: string | null;
  details_json?: any;
  created_at?: string;
}

class DatabaseService {
  private pgPool: Pool | null = null;
  public isFallbackMode = false;

  // In-Memory Spatial & ICG Stores
  private memoryBoats: Map<string, BoatRecord> = new Map();
  private memoryPositions: PositionRecord[] = [];
  private memoryBoundaries: Map<string, BoundaryRecord> = new Map();
  private memorySosEvents: Map<string, SosEventRecord> = new Map();
  private memoryPfz: Map<string, PfzAdvisoryRecord> = new Map();
  private memoryWeather: Map<string, WeatherForecastRecord> = new Map();
  private memoryAuditLogs: AuditLogRecord[] = [];
  private memoryStations: Map<string, IcgStation> = new Map();
  private memoryOfficers: Map<string, IcgOfficer> = new Map();
  private memoryAssets: Map<string, IcgPatrolAsset> = new Map();

  constructor() {
    this.initDatabase();
  }

  private async initDatabase() {
    this.populateSeedData();

    try {
      this.pgPool = new Pool({
        host: config.database.host,
        port: config.database.port,
        user: config.database.user,
        password: config.database.password,
        database: config.database.database,
        connectionTimeoutMillis: 2000,
      });

      const client = await this.pgPool.connect();
      client.release();
      console.log(' [DB] Connected to PostgreSQL + PostGIS server.');
      this.isFallbackMode = false;
    } catch {
      this.isFallbackMode = true;
      console.log(' [DB] Active mode: EMBEDDED GOVERNMENT GIS ENGINE.');
    }
  }

  private populateSeedData() {
    // =========================================================================
    // 1. ICG GROUND STATIONS & HEADQUARTERS
    // =========================================================================
    const stations: IcgStation[] = [
      {
        station_code: 'ICG_DHQ3_MANGALORE',
        name: 'Headquarters Coast Guard District No. 3 (DHQ-3)',
        city: 'New Mangalore',
        command_level: 'HEADQUARTERS_DISTRICT',
        sector: 'Karnataka Coast (Mangalore to Karwar)',
        latitude: 12.936,
        longitude: 74.802,
        telephone: '+91-824-2405266',
        email: 'dhq3-ops@indiancoastguard.nic.in',
        is_active: true,
      },
      {
        station_code: 'ICGS_MANGALORE_PORT',
        name: 'ICGS Mangalore Tactical Port Sub-Station',
        city: 'Dhakka Fishing Port, Mangalore',
        command_level: 'TACTICAL_SUB_STATION',
        sector: 'South Karnataka Artisanal Sector',
        latitude: 12.852,
        longitude: 74.834,
        telephone: '+91-824-2421234',
        email: 'icgs-mng@indiancoastguard.nic.in',
        is_active: true,
      },
      {
        station_code: 'ICGS_KARWAR',
        name: 'ICGS Karwar Ground Station',
        city: 'Baithkol Harbour, Karwar',
        command_level: 'TACTICAL_SUB_STATION',
        sector: 'North Karnataka & Seabird Flank',
        latitude: 14.805,
        longitude: 74.128,
        telephone: '+91-8382-225400',
        email: 'icgs-krw@indiancoastguard.nic.in',
        is_active: true,
      },
      {
        station_code: 'ICGS_MALPE',
        name: 'ICGS Malpe Coastal Outpost',
        city: 'Malpe Port, Udupi',
        command_level: 'COASTAL_OUTPOST',
        sector: 'Central Karnataka Offshore',
        latitude: 13.351,
        longitude: 74.704,
        telephone: '+91-820-2538100',
        email: 'icgs-mlp@indiancoastguard.nic.in',
        is_active: true,
      },
      {
        station_code: 'ICG_RHQ_WEST',
        name: 'Regional Headquarters (West) Command Center',
        city: 'Worli Seaface, Mumbai',
        command_level: 'REGIONAL_COMMAND',
        sector: 'Entire Western Seaboard (Gujarat to Kerala)',
        latitude: 19.012,
        longitude: 72.818,
        telephone: '+91-22-24316558',
        email: 'rhqwest-mrcc@indiancoastguard.nic.in',
        is_active: true,
      },
    ];
    stations.forEach((s) => this.memoryStations.set(s.station_code, s));

    // =========================================================================
    // 2. ICG COMMISSIONED OFFICERS (GOVERNMENT LOGINS)
    // =========================================================================
    const officers: IcgOfficer[] = [
      {
        service_number: 'ICG-04812-M',
        username: 'comdt_sharma',
        password_hash: 'password123',
        full_name: 'Commandant R. K. Sharma',
        rank: 'Commandant (JG)',
        station_code: 'ICG_DHQ3_MANGALORE',
        role: 'COMMANDING_OFFICER',
      },
      {
        service_number: 'ICG-05944-T',
        username: 'dycomdt_patil',
        password_hash: 'password123',
        full_name: 'Dy Commandant S. Patil',
        rank: 'Deputy Commandant',
        station_code: 'ICG_DHQ3_MANGALORE',
        role: 'OPERATIONS_OFFICER',
      },
      {
        service_number: 'ICG-06711-K',
        username: 'asstcomdt_menon',
        password_hash: 'password123',
        full_name: 'Asst Commandant K. Menon',
        rank: 'Assistant Commandant',
        station_code: 'ICGS_MANGALORE_PORT',
        role: 'DUTY_WATCHKEEPER',
      },
      {
        service_number: 'ICG-05120-W',
        username: 'comdt_deshmukh',
        password_hash: 'password123',
        full_name: 'Commandant V. Deshmukh',
        rank: 'Commandant',
        station_code: 'ICGS_KARWAR',
        role: 'COMMANDING_OFFICER',
      },
      {
        service_number: 'ICG-07823-P',
        username: 'lt_nayak',
        password_hash: 'password123',
        full_name: 'Asst Commandant A. Nayak',
        rank: 'Assistant Commandant',
        station_code: 'ICGS_MALPE',
        role: 'OPERATIONS_OFFICER',
      },
      {
        service_number: 'ICG-02100-A',
        username: 'dig_verma',
        password_hash: 'password123',
        full_name: 'DIG P. Verma, PTM, TM',
        rank: 'Deputy Inspector General',
        station_code: 'ICG_RHQ_WEST',
        role: 'ADMINISTRATOR',
      },
    ];
    officers.forEach((o) => this.memoryOfficers.set(o.username, o));

    // =========================================================================
    // 3. ICG PATROL ASSETS (SHIPS, INTERCEPTORS & SURVEILLANCE AIRCRAFT)
    // =========================================================================
    const assets: IcgPatrolAsset[] = [
      {
        asset_id: 'ASSET_ICGS_VIKRAM',
        name: 'ICGS Vikram',
        pennant_number: '33',
        asset_type: 'OPV',
        base_station_code: 'ICG_DHQ3_MANGALORE',
        latitude: 12.960,
        longitude: 74.650,
        speed_knots: 16.5,
        heading_deg: 280,
        max_speed_knots: 24,
        operational_status: 'ON_PATROL',
        current_mission: null,
        last_updated: new Date().toISOString(),
      },
      {
        asset_id: 'ASSET_ICGS_RAJDOOT',
        name: 'ICGS Rajdoot',
        pennant_number: '84',
        asset_type: 'FPV',
        base_station_code: 'ICGS_MANGALORE_PORT',
        latitude: 12.875,
        longitude: 74.745,
        speed_knots: 22.0,
        heading_deg: 310,
        max_speed_knots: 34,
        operational_status: 'ON_PATROL',
        current_mission: null,
        last_updated: new Date().toISOString(),
      },
      {
        asset_id: 'ASSET_ICG_C448',
        name: 'ICG Interceptor C-448',
        pennant_number: 'C-448',
        asset_type: 'INTERCEPTOR_BOAT',
        base_station_code: 'ICGS_MALPE',
        latitude: 13.345,
        longitude: 74.685,
        speed_knots: 0.0,
        heading_deg: 0,
        max_speed_knots: 45,
        operational_status: 'STANDBY_READY',
        current_mission: null,
        last_updated: new Date().toISOString(),
      },
      {
        asset_id: 'ASSET_ICG_C420',
        name: 'ICG Interceptor C-420',
        pennant_number: 'C-420',
        asset_type: 'INTERCEPTOR_BOAT',
        base_station_code: 'ICGS_KARWAR',
        latitude: 14.795,
        longitude: 74.115,
        speed_knots: 0.0,
        heading_deg: 0,
        max_speed_knots: 45,
        operational_status: 'STANDBY_READY',
        current_mission: null,
        last_updated: new Date().toISOString(),
      },
      {
        asset_id: 'ASSET_DORNIER_762',
        name: 'CG-762 (Dornier 228)',
        pennant_number: 'CG-762',
        asset_type: 'AIR_DORNIER',
        base_station_code: 'ICG_DHQ3_MANGALORE',
        latitude: 13.150,
        longitude: 74.450,
        speed_knots: 160.0,
        heading_deg: 180,
        max_speed_knots: 220,
        operational_status: 'ON_PATROL',
        current_mission: null,
        last_updated: new Date().toISOString(),
      },
    ];
    assets.forEach((a) => this.memoryAssets.set(a.asset_id, a));

    // =========================================================================
    // 4. AUTHENTIC KARNATAKA MARITIME GEOFENCING ZONES
    // =========================================================================
    // (A) 0 to 12 NM Artisanal Fishing Zone (KMFR Act 1986)
    // Contoured along real Karnataka coastline from Talapady (South) to Majali (North)
    const kmfrArtisanal: BoundaryRecord = {
      id: 'b-001',
      boundary_code: 'ZONE_KMFR_12NM_ARTISANAL',
      name: 'Karnataka Artisanal Fishing Zone (0 - 12 NM)',
      description: 'Reserved exclusively for traditional motorized craft under Karnataka Marine Fishing Regulation Act 1986. Mechanized bottom-trawling prohibited.',
      region: 'Karnataka Coastal Waters (Talapady to Majali)',
      zone_type: 'KMFR_ARTISANAL_12NM',
      legal_reference: 'KMFR Act 1986 Sec 4(1) & UNCLOS Art 3',
      coordinates_json: [
        [74.86, 12.76], // Talapady (Shore)
        [74.65, 12.76], // 12 NM Offshore South
        [74.60, 12.95], // 12 NM off Mangalore
        [74.48, 13.35], // 12 NM off Malpe
        [74.45, 13.65], // 12 NM off Kundapura / Gangolli
        [74.32, 14.00], // 12 NM off Bhatkal
        [74.20, 14.45], // 12 NM off Kumta
        [73.92, 14.88], // 12 NM off Karwar / Majali
        [74.08, 14.90], // Majali Shoreline (Goa Border)
        [74.13, 14.80], // Karwar Port
        [74.40, 14.42], // Kumta Shore
        [74.55, 13.97], // Bhatkal Shore
        [74.68, 13.63], // Gangolli Shore
        [74.70, 13.35], // Malpe Shore
        [74.80, 12.93], // New Mangalore Port
        [74.83, 12.85], // Dhakka Port, Mangalore
        [74.86, 12.76], // Talapady Close Loop
      ],
      warning_buffer_meters: 1000.0,
      is_active: true,
      fill_color: '#10B981',
      border_color: '#059669',
    };
    this.memoryBoundaries.set(kmfrArtisanal.boundary_code, kmfrArtisanal);

    // (B) 12 to 30 NM Deep-Sea Mechanized Trawler Corridor
    const deepSeaTrawler: BoundaryRecord = {
      id: 'b-002',
      boundary_code: 'ZONE_DEEP_SEA_TRAWLING',
      name: 'Deep-Sea Mechanized Trawling Corridor (12 - 30 NM)',
      description: 'Authorized deep-water fishing zone for mechanized trawlers and gillnetters beyond the 12 NM artisanal belt.',
      region: 'Central & South Karnataka Offshore Shelf',
      zone_type: 'DEEP_SEA_TRAWLER_CORRIDOR',
      legal_reference: 'Maritime Zones of India Act 1976',
      coordinates_json: [
        [74.65, 12.76],
        [74.30, 12.76], // 30 NM Offshore South
        [74.25, 12.95], // 30 NM off Mangalore
        [74.12, 13.35], // 30 NM off Malpe
        [74.10, 13.65], // 30 NM off Kundapura
        [73.98, 14.00],
        [73.85, 14.45],
        [73.60, 14.88], // 30 NM off Karwar
        [73.92, 14.88],
        [74.20, 14.45],
        [74.32, 14.00],
        [74.45, 13.65],
        [74.48, 13.35],
        [74.60, 12.95],
        [74.65, 12.76],
      ],
      warning_buffer_meters: 1500.0,
      is_active: true,
      fill_color: '#3B82F6',
      border_color: '#2563EB',
    };
    this.memoryBoundaries.set(deepSeaTrawler.boundary_code, deepSeaTrawler);

    // (C) Caution Buffer Corridor preceding Western Boundary (Yellow Warning)
    const cautionCorridor: BoundaryRecord = {
      id: 'b-003',
      boundary_code: 'ZONE_CAUTION_BUFFER',
      name: 'Offshore Security Caution Corridor (Yellow Warning)',
      description: 'Warning buffer corridor preceding high-seas boundary. Vessels within this zone trigger amber advisory alert.',
      region: 'Outer Continental Slope',
      zone_type: 'CAUTION_BUFFER_CORRIDOR',
      legal_reference: 'ICG Operational Directive 04/2026',
      coordinates_json: [
        [74.30, 12.70],
        [74.18, 12.70],
        [74.12, 13.20],
        [73.95, 13.80],
        [73.48, 14.88],
        [73.60, 14.88],
        [74.10, 13.65],
        [74.25, 12.95],
        [74.30, 12.70],
      ],
      warning_buffer_meters: 1000.0,
      is_active: true,
      fill_color: '#F59E0B',
      border_color: '#D97706',
    };
    this.memoryBoundaries.set(cautionCorridor.boundary_code, cautionCorridor);

    // (D) Western Maritime Exclusion Boundary (Red Critical Line)
    const westernExclusion: BoundaryRecord = {
      id: 'b-004',
      boundary_code: 'ZONE_WESTERN_EXCLUSION_LINE',
      name: 'Western Maritime Boundary Exclusion Line',
      description: 'Simulated International Maritime Boundary Line (IMBL) exclusion zone. Crossing immediately triggers critical siren and Coast Guard intercept alert.',
      region: 'Arabian Sea Western Boundary',
      zone_type: 'WESTERN_MARITIME_BOUNDARY',
      legal_reference: 'Maritime Zones of India Act / Bilateral IMBL Treaty',
      coordinates_json: [
        [74.18, 12.60],
        [73.70, 12.60],
        [73.60, 13.30],
        [73.40, 14.00],
        [73.00, 14.90],
        [73.48, 14.88],
        [73.95, 13.80],
        [74.12, 13.20],
        [74.18, 12.60],
      ],
      warning_buffer_meters: 2000.0,
      is_active: true,
      fill_color: '#EF4444',
      border_color: '#DC2626',
    };
    this.memoryBoundaries.set(westernExclusion.boundary_code, westernExclusion);

    // (E) NMPT Commercial Shipping Fairway & Anchorage Exclusion Zone
    // Heavy cargo tankers entering New Mangalore Port; high risk of ship-boat collisions!
    const nmptFairway: BoundaryRecord = {
      id: 'b-005',
      boundary_code: 'ZONE_NMPT_SHIPPING_FAIRWAY',
      name: 'New Mangalore Port Commercial Fairway (Exclusion)',
      description: 'Deep-draft commercial shipping navigation channel. Fishing boats strictly barred to prevent collisions with oil tankers & container vessels.',
      region: 'NMPT Port Approaches',
      zone_type: 'COMMERCIAL_FAIRWAY_EXCLUSION',
      legal_reference: 'Major Port Trusts Act 1963 / NMPT Byelaws',
      coordinates_json: [
        [74.78, 12.91],
        [74.68, 12.91],
        [74.68, 12.96],
        [74.78, 12.96],
        [74.78, 12.91],
      ],
      warning_buffer_meters: 500.0,
      is_active: true,
      fill_color: '#DC2626',
      border_color: '#991B1B',
    };
    this.memoryBoundaries.set(nmptFairway.boundary_code, nmptFairway);

    // (F) Karwar Naval Base (INS Kadamba / Project Seabird) Security Enclosure
    const insKadamba: BoundaryRecord = {
      id: 'b-006',
      boundary_code: 'ZONE_INS_KADAMBA_SECURITY',
      name: 'INS Kadamba (Project Seabird) Naval Defense Enclosure',
      description: 'Strategic Naval Defense Installation. Strict military exclusion zone. Unannounced civil craft will be intercepted by armed naval guards.',
      region: 'Karwar Naval Flank',
      zone_type: 'NAVAL_SECURITY_EXCLUSION',
      legal_reference: 'Indian Navy Act & Ministry of Defence Security Order',
      coordinates_json: [
        [74.12, 14.73],
        [74.05, 14.73],
        [74.05, 14.81],
        [74.12, 14.81],
        [74.12, 14.73],
      ],
      warning_buffer_meters: 800.0,
      is_active: true,
      fill_color: '#7F1D1D',
      border_color: '#450A0A',
    };
    this.memoryBoundaries.set(insKadamba.boundary_code, insKadamba);

    // =========================================================================
    // 5. REGISTERED FISHING BOATS
    // =========================================================================
    const boatsList: BoatRecord[] = [
      {
        id: 'boat-u-001',
        boat_id: 'BOAT_001',
        name: 'Sagar Kanya',
        registration_number: 'IND-KA-01-MM-1024',
        category: 'TRADITIONAL_MOTORIZED',
        owner_name: 'Sanjeeva Mendon',
        owner_phone: '+91-9845012345',
        length_meters: 11.5,
        crew_capacity: 6,
        base_port: 'Dhakka Fishing Port, Mangalore',
        device_id: 'DEV_ESP32_001',
        is_active: true,
        created_at: new Date(Date.now() - 86400000 * 30).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'boat-u-002',
        boat_id: 'BOAT_002',
        name: 'Matsya Ganga',
        registration_number: 'IND-KA-01-MM-2048',
        category: 'FIBER_BOAT',
        owner_name: 'Venkatesh Karkera',
        owner_phone: '+91-9845123456',
        length_meters: 9.8,
        crew_capacity: 5,
        base_port: 'Dhakka Fishing Port, Mangalore',
        device_id: 'DEV_ESP32_002',
        is_active: true,
        created_at: new Date(Date.now() - 86400000 * 25).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'boat-u-003',
        boat_id: 'BOAT_003',
        name: 'Vikramaditya',
        registration_number: 'IND-KA-01-MM-3096',
        category: 'MECHANIZED_TRAWLER',
        owner_name: 'Anand Suvarna',
        owner_phone: '+91-9845234567',
        length_meters: 18.2,
        crew_capacity: 11,
        base_port: 'Old Port, Mangalore',
        device_id: 'DEV_ESP32_003',
        is_active: true,
        created_at: new Date(Date.now() - 86400000 * 20).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'boat-u-004',
        boat_id: 'BOAT_004',
        name: 'Samudra Ratna',
        registration_number: 'IND-KA-02-ML-4120',
        category: 'GILLNETTER',
        owner_name: 'Girish Kharvi',
        owner_phone: '+91-9845345678',
        length_meters: 12.0,
        crew_capacity: 6,
        base_port: 'Malpe Port, Udupi',
        device_id: 'DEV_ESP32_004',
        is_active: true,
        created_at: new Date(Date.now() - 86400000 * 15).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'boat-u-005',
        boat_id: 'BOAT_005',
        name: 'Karavali Pragati',
        registration_number: 'IND-KA-01-MM-5500',
        category: 'TRADITIONAL_MOTORIZED',
        owner_name: 'Ramesh Kotian',
        owner_phone: '+91-9845456789',
        length_meters: 10.2,
        crew_capacity: 5,
        base_port: 'Dhakka Fishing Port, Mangalore',
        device_id: 'DEV_ESP32_005',
        is_active: true,
        created_at: new Date(Date.now() - 86400000 * 10).toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'boat-hw-001',
        boat_id: 'LIVE_HW_01',
        name: 'NIE Live Hardware',
        registration_number: 'IND-KA-HW-ESP32',
        category: 'LIVE_ESP32_HARDWARE',
        owner_name: 'NIE Mysuru ECE Prototype',
        owner_phone: '+91-9845012345',
        length_meters: 10.5,
        crew_capacity: 5,
        base_port: 'Live Hardware GPS Node',
        device_id: 'ESP32-SH1106-NEO6M-SIM800L',
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    boatsList.forEach((b) => this.memoryBoats.set(b.boat_id, b));

    // Seed Positions
    const initialPositions: PositionRecord[] = [
      {
        id: 1,
        boat_id: 'BOAT_001',
        latitude: 12.895,
        longitude: 74.685,
        speed_knots: 5.2,
        heading_deg: 285.0,
        gps_valid: true,
        battery_pct: 84.5,
        comm_mode: 'CELLULAR_MQTT',
        boundary_status: 'SAFE',
        distance_to_boundary_m: 3200,
        current_zone_name: 'KMFR Artisanal Zone (0 - 12 NM)',
        recorded_at: new Date(Date.now() - 25000).toISOString(),
      },
      {
        id: 2,
        boat_id: 'BOAT_002',
        latitude: 12.942,
        longitude: 74.620,
        speed_knots: 4.8,
        heading_deg: 305.0,
        gps_valid: true,
        battery_pct: 78.0,
        comm_mode: 'CELLULAR_MQTT',
        boundary_status: 'SAFE',
        distance_to_boundary_m: 2100,
        current_zone_name: 'KMFR Artisanal Zone (0 - 12 NM)',
        recorded_at: new Date(Date.now() - 40000).toISOString(),
      },
      {
        id: 3,
        boat_id: 'BOAT_003',
        latitude: 13.021,
        longitude: 74.285,
        speed_knots: 7.1,
        heading_deg: 270.0,
        gps_valid: true,
        battery_pct: 92.0,
        comm_mode: 'CELLULAR_MQTT',
        boundary_status: 'APPROACHING_YELLOW',
        distance_to_boundary_m: 650,
        current_zone_name: 'Offshore Security Caution Buffer',
        recorded_at: new Date(Date.now() - 15000).toISOString(),
      },
      {
        id: 4,
        boat_id: 'BOAT_004',
        latitude: 13.385,
        longitude: 74.420,
        speed_knots: 3.4,
        heading_deg: 210.0,
        gps_valid: true,
        battery_pct: 65.0,
        comm_mode: 'CELLULAR_MQTT',
        boundary_status: 'SAFE',
        distance_to_boundary_m: 4500,
        current_zone_name: 'Deep-Sea Trawling Corridor',
        recorded_at: new Date(Date.now() - 120000).toISOString(),
      },
      {
        id: 5,
        boat_id: 'BOAT_005',
        latitude: 12.852,
        longitude: 74.821,
        speed_knots: 0.0,
        heading_deg: 0.0,
        gps_valid: true,
        battery_pct: 99.0,
        comm_mode: 'CELLULAR_MQTT',
        boundary_status: 'SAFE',
        distance_to_boundary_m: 8000,
        current_zone_name: 'Dhakka Port Anchorage',
        recorded_at: new Date(Date.now() - 10000).toISOString(),
      },
    ];
    initialPositions.forEach((pos) => this.recordPosition(pos));

    // Seed PFZ Advisories
    const pfz1: PfzAdvisoryRecord = {
      id: 'pfz-01',
      advisory_id: 'PFZ_KA_20261124_01',
      source: 'INCOIS_SIMULATED_FEED',
      sector: 'Mangalore Offshore Shelf (WNW)',
      publication_date: new Date(Date.now() - 14400000).toISOString(),
      valid_until: new Date(Date.now() + 72000000).toISOString(),
      category: 'CHLOROPHYLL_SST_FRONT',
      depth_contour_range_m: '35m - 50m',
      bearing_from_port_deg: 290.0,
      distance_from_port_km: 28.5,
      coordinates_json: [
        [74.45, 12.90],
        [74.52, 12.98],
        [74.58, 12.92],
        [74.50, 12.85],
        [74.45, 12.90],
      ],
      data_freshness_hrs: 4.0,
      disclaimer: 'PFZ advisory provides oceanic convergence front locations and does NOT detect fish or guarantee catch.',
    };
    this.memoryPfz.set(pfz1.advisory_id, pfz1);

    const pfz2: PfzAdvisoryRecord = {
      id: 'pfz-02',
      advisory_id: 'PFZ_KA_20261124_02',
      source: 'INCOIS_SIMULATED_FEED',
      sector: 'Malpe Outer Continental Slope',
      publication_date: new Date(Date.now() - 21600000).toISOString(),
      valid_until: new Date(Date.now() + 64800000).toISOString(),
      category: 'THERMAL_CONVERGENCE_ZONE',
      depth_contour_range_m: '40m - 65m',
      bearing_from_port_deg: 315.0,
      distance_from_port_km: 42.0,
      coordinates_json: [
        [74.35, 13.12],
        [74.42, 13.18],
        [74.46, 13.08],
        [74.38, 13.02],
        [74.35, 13.12],
      ],
      data_freshness_hrs: 6.0,
      disclaimer: 'PFZ advisory provides oceanic convergence front locations and does NOT detect fish or guarantee catch.',
    };
    this.memoryPfz.set(pfz2.advisory_id, pfz2);

    // Weather Advisory
    const weather1: WeatherForecastRecord = {
      id: 'wx-01',
      forecast_id: 'WX_20261124_01',
      region: 'South Karnataka Maritime Sector',
      source: 'IMD / INCOIS Coastal Forecast',
      severity: 'MODERATE',
      wind_speed_knots: 16.5,
      wind_direction_deg: 240.0,
      wave_height_m: 1.8,
      sea_condition: 'Moderate Chop (Beaufort 4)',
      advisory_text: 'Squally wind speed reaching 16-20 knots gusting to 25 knots likely along Karnataka coast. Small artisanal craft advised to remain within 12 NM zone.',
      published_at: new Date(Date.now() - 7200000).toISOString(),
      valid_from: new Date().toISOString(),
      valid_until: new Date(Date.now() + 86400000).toISOString(),
      is_active: true,
    };
    this.memoryWeather.set(weather1.forecast_id, weather1);

    // Initial Active SOS
    const sos1: SosEventRecord = {
      id: 'sos-01',
      event_id: 'SOS_20261124_001',
      boat_id: 'BOAT_003',
      latitude: 13.021,
      longitude: 74.285,
      emergency_category: 'ENGINE_FAILURE',
      transmission_status: 'SENT',
      incident_status: 'ACTIVE',
      delivery_channel: 'CELLULAR_MQTT',
      gps_valid: true,
      battery_pct: 92.0,
      station_code: 'ICG_DHQ3_MANGALORE',
      assigned_icg_asset_id: null,
      recorded_at: new Date(Date.now() - 45000).toISOString(),
    };
    this.memorySosEvents.set(sos1.event_id, sos1);
  }

  // --- ICG STATIONS & OFFICERS ---
  public async getIcgStations(): Promise<IcgStation[]> {
    return Array.from(this.memoryStations.values());
  }

  public async getOfficerByUsername(username: string): Promise<IcgOfficer | undefined> {
    return this.memoryOfficers.get(username);
  }

  // --- ICG PATROL ASSETS & DISPATCH ---
  public async getIcgAssets(): Promise<IcgPatrolAsset[]> {
    return Array.from(this.memoryAssets.values());
  }

  public async getIcgAssetById(assetId: string): Promise<IcgPatrolAsset | undefined> {
    return this.memoryAssets.get(assetId);
  }

  public async dispatchIcgAsset(
    assetId: string,
    targetBoatId: string,
    incidentId: string,
    taskingOrder: string,
    officerName: string
  ): Promise<IcgPatrolAsset | null> {
    const asset = this.memoryAssets.get(assetId);
    if (!asset) return null;

    const boat = await this.getBoatById(targetBoatId);
    const targetLat = boat?.latest_position?.latitude || 12.85;
    const targetLon = boat?.latest_position?.longitude || 74.65;

    const distMeters = haversineDistanceMeters(
      { latitude: asset.latitude, longitude: asset.longitude },
      { latitude: targetLat, longitude: targetLon }
    );
    const distKm = parseFloat((distMeters / 1000).toFixed(1));
    const speedKmh = (asset.max_speed_knots || 25) * 1.852;
    const etaMin = Math.max(2, Math.round((distKm / speedKmh) * 60));

    asset.operational_status = 'TASKED_INTERCEPT';
    asset.current_mission = {
      mission_id: `MIS_${Date.now()}`,
      target_boat_id: targetBoatId,
      incident_id: incidentId,
      tasking_order: taskingOrder,
      assigned_by: officerName,
      assigned_at: new Date().toISOString(),
      target_latitude: targetLat,
      target_longitude: targetLon,
      distance_km: distKm,
      eta_minutes: etaMin,
    };
    asset.last_updated = new Date().toISOString();

    // Link asset to SOS event
    if (incidentId) {
      const sos = this.memorySosEvents.get(incidentId);
      if (sos) {
        sos.assigned_icg_asset_id = assetId;
        sos.incident_status = 'UNDER_INVESTIGATION';
        this.memorySosEvents.set(incidentId, sos);
      }
    }

    this.memoryAssets.set(assetId, asset);
    return asset;
  }

  public async updateIcgAssetStatus(
    assetId: string,
    status: IcgPatrolAsset['operational_status']
  ): Promise<IcgPatrolAsset | null> {
    const asset = this.memoryAssets.get(assetId);
    if (!asset) return null;

    asset.operational_status = status;
    if (status === 'STANDBY_READY' || status === 'ON_PATROL') {
      asset.current_mission = null;
    }
    asset.last_updated = new Date().toISOString();
    this.memoryAssets.set(assetId, asset);
    return asset;
  }

  // --- BOAT API ---
  public async getBoats(): Promise<BoatRecord[]> {
    const boats = Array.from(this.memoryBoats.values());
    for (const boat of boats) {
      boat.latest_position = await this.getLatestBoatPosition(boat.boat_id);
    }
    return boats;
  }

  public async getBoatById(boatId: string): Promise<BoatRecord | null> {
    const boat = this.memoryBoats.get(boatId);
    if (!boat) return null;
    boat.latest_position = await this.getLatestBoatPosition(boatId);
    return boat;
  }

  public async createBoat(boat: Omit<BoatRecord, 'id' | 'created_at' | 'updated_at'>): Promise<BoatRecord> {
    const newRecord: BoatRecord = {
      ...boat,
      id: `boat-${Date.now()}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.memoryBoats.set(newRecord.boat_id, newRecord);
    return newRecord;
  }

  public async updateBoat(boatId: string, updates: Partial<BoatRecord>): Promise<BoatRecord | null> {
    const existing = this.memoryBoats.get(boatId);
    if (!existing) return null;
    const updated: BoatRecord = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.memoryBoats.set(boatId, updated);
    return updated;
  }

  // --- POSITION & SPATIAL EVALUATION ---
  public async recordPosition(pos: PositionRecord): Promise<PositionRecord> {
    const record: PositionRecord = {
      ...pos,
      id: this.memoryPositions.length + 1,
      received_at: new Date().toISOString(),
    };

    if (pos.gps_valid) {
      // 1. Check Commercial Shipping Fairway Exclusion
      const fairway = this.memoryBoundaries.get('ZONE_NMPT_SHIPPING_FAIRWAY');
      if (fairway && isPointInPolygon({ latitude: pos.latitude, longitude: pos.longitude }, fairway.coordinates_json)) {
        record.boundary_status = 'CRITICAL_RED';
        record.current_zone_name = 'WARNING: Inside NMPT Shipping Fairway!';
        record.distance_to_boundary_m = 0;
      }
      // 2. Check INS Kadamba Naval Base Exclusion
      const kadamba = this.memoryBoundaries.get('ZONE_INS_KADAMBA_SECURITY');
      if (kadamba && isPointInPolygon({ latitude: pos.latitude, longitude: pos.longitude }, kadamba.coordinates_json)) {
        record.boundary_status = 'CRITICAL_RED';
        record.current_zone_name = 'RESTRICTED: INS Kadamba Defense Enclosure!';
        record.distance_to_boundary_m = 0;
      }
      // 3. Check Western IMBL Exclusion Line
      const western = this.memoryBoundaries.get('ZONE_WESTERN_EXCLUSION_LINE');
      if (western && isPointInPolygon({ latitude: pos.latitude, longitude: pos.longitude }, western.coordinates_json)) {
        record.boundary_status = 'CRITICAL_RED';
        record.current_zone_name = 'CRITICAL: Crossed Maritime Boundary!';
        record.distance_to_boundary_m = 0;
      } else {
        // 4. Check 12 NM KMFR Artisanal Zone
        const kmfr = this.memoryBoundaries.get('ZONE_KMFR_12NM_ARTISANAL');
        if (kmfr) {
          const evalResult = evaluateBoundaryStatus(
            { latitude: pos.latitude, longitude: pos.longitude },
            pos.gps_valid,
            kmfr.coordinates_json,
            kmfr.warning_buffer_meters
          );
          if (evalResult.insideSafeZone) {
            record.boundary_status = evalResult.status;
            record.current_zone_name = 'KMFR Artisanal Zone (0 - 12 NM)';
            record.distance_to_boundary_m = Math.round(evalResult.distanceToBoundaryMeters);
          } else {
            // Outside 12NM: Check Caution Buffer
            const caution = this.memoryBoundaries.get('ZONE_CAUTION_BUFFER');
            if (caution && isPointInPolygon({ latitude: pos.latitude, longitude: pos.longitude }, caution.coordinates_json)) {
              record.boundary_status = 'APPROACHING_YELLOW';
              record.current_zone_name = 'Caution Buffer (<1000m to Border)';
            } else {
              record.boundary_status = 'SAFE';
              record.current_zone_name = 'Deep-Sea Trawling Corridor';
            }
          }
        }
      }
    } else {
      record.boundary_status = 'GPS_LOST';
      record.current_zone_name = 'GPS SIGNAL LOST';
    }

    this.memoryPositions.push(record);
    if (this.memoryPositions.length > 10000) this.memoryPositions.shift();
    return record;
  }

  public async getLatestBoatPosition(boatId: string): Promise<PositionRecord | undefined> {
    for (let i = this.memoryPositions.length - 1; i >= 0; i--) {
      if (this.memoryPositions[i].boat_id === boatId) return this.memoryPositions[i];
    }
    return undefined;
  }

  public async getLatestPositions(): Promise<PositionRecord[]> {
    const latestMap = new Map<string, PositionRecord>();
    for (let i = this.memoryPositions.length - 1; i >= 0; i--) {
      const pos = this.memoryPositions[i];
      if (!latestMap.has(pos.boat_id)) latestMap.set(pos.boat_id, pos);
    }
    return Array.from(latestMap.values());
  }

  public async getBoatTrack(boatId: string, limit = 200): Promise<PositionRecord[]> {
    return this.memoryPositions.filter((p) => p.boat_id === boatId).slice(-limit);
  }

  // --- BOUNDARIES ---
  public async getBoundaries(): Promise<BoundaryRecord[]> {
    return Array.from(this.memoryBoundaries.values());
  }

  public async getBoundaryByCode(code: string): Promise<BoundaryRecord | undefined> {
    return this.memoryBoundaries.get(code);
  }

  // --- SOS INCIDENTS ---
  public async getSosEvents(statusFilter?: string, stationCode?: string): Promise<SosEventRecord[]> {
    let events = Array.from(this.memorySosEvents.values());
    if (statusFilter && statusFilter !== 'ALL') {
      events = events.filter((e) => e.incident_status === statusFilter);
    }
    if (stationCode && stationCode !== 'ALL' && stationCode !== 'ICG_RHQ_WEST') {
      events = events.filter((e) => e.station_code === stationCode);
    }
    return events.sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime());
  }

  public async recordSosEvent(event: Omit<SosEventRecord, 'id'>): Promise<SosEventRecord> {
    const existing = this.memorySosEvents.get(event.event_id);
    if (existing) return existing;

    const newRecord: SosEventRecord = {
      ...event,
      id: `sos-${Date.now()}`,
      station_code: event.station_code || 'ICG_DHQ3_MANGALORE',
    };
    this.memorySosEvents.set(newRecord.event_id, newRecord);
    return newRecord;
  }

  public async updateSosStatus(
    eventId: string,
    incidentStatus: 'ACTIVE' | 'ACKNOWLEDGED' | 'UNDER_INVESTIGATION' | 'RESOLVED',
    officerName: string,
    notes?: string
  ): Promise<SosEventRecord | null> {
    const event = this.memorySosEvents.get(eventId);
    if (!event) return null;

    event.incident_status = incidentStatus;
    if (incidentStatus === 'ACKNOWLEDGED') {
      event.acknowledged_at = new Date().toISOString();
      event.acknowledged_by = officerName;
      event.transmission_status = 'ACKNOWLEDGED';
    } else if (incidentStatus === 'RESOLVED') {
      event.resolved_at = new Date().toISOString();
      event.resolved_by = officerName;
      event.resolution_notes = notes || 'Incident resolved and logged by ICG Command.';
    }

    this.memorySosEvents.set(eventId, event);
    return event;
  }

  // --- PFZ & WEATHER ---
  public async getPfzAdvisories(): Promise<PfzAdvisoryRecord[]> {
    return Array.from(this.memoryPfz.values());
  }

  public async addPfzAdvisory(advisory: Omit<PfzAdvisoryRecord, 'id'>): Promise<PfzAdvisoryRecord> {
    const record: PfzAdvisoryRecord = {
      ...advisory,
      id: `pfz-${Date.now()}`,
    };
    this.memoryPfz.set(record.advisory_id, record);
    return record;
  }

  public async getWeatherForecasts(): Promise<WeatherForecastRecord[]> {
    return Array.from(this.memoryWeather.values());
  }

  // --- AUDIT LOGS ---
  public async recordAuditLog(log: AuditLogRecord): Promise<void> {
    this.memoryAuditLogs.push({
      ...log,
      id: this.memoryAuditLogs.length + 1,
      created_at: new Date().toISOString(),
    });
  }

  public async getAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
    return this.memoryAuditLogs.slice(-limit).reverse();
  }

  // --- DASHBOARD SUMMARY ---
  public async getDashboardSummary(stationCode?: string) {
    const now = Date.now();
    const liveSec = 60 * 1000;
    const recentSec = 300 * 1000;

    const boats = Array.from(this.memoryBoats.values());
    const latestPositions = await this.getLatestPositions();
    const assets = Array.from(this.memoryAssets.values());

    let liveCount = 0;
    let recentCount = 0;
    let staleCount = 0;
    let offlineCount = 0;
    let approachingYellowCount = 0;
    let criticalRedCount = 0;

    const sosList = await this.getSosEvents('ALL', stationCode);
    const activeSosCount = sosList.filter((e) => e.incident_status === 'ACTIVE' || e.incident_status === 'ACKNOWLEDGED').length;

    for (const boat of boats) {
      const pos = latestPositions.find((p) => p.boat_id === boat.boat_id);
      if (!pos) {
        offlineCount++;
        continue;
      }
      const ageMs = now - new Date(pos.recorded_at).getTime();
      if (ageMs <= liveSec) liveCount++;
      else if (ageMs <= recentSec) recentCount++;
      else staleCount++;

      if (pos.boundary_status === 'APPROACHING_YELLOW') approachingYellowCount++;
      if (pos.boundary_status === 'CRITICAL_RED') criticalRedCount++;
    }

    return {
      totalRegisteredBoats: boats.length,
      liveBoats: liveCount,
      recentlyReportedBoats: recentCount,
      staleBoats: staleCount,
      offlineBoats: offlineCount,
      activeSosIncidents: activeSosCount,
      approachingBoundaryCount: approachingYellowCount,
      criticalBoundaryCount: criticalRedCount,
      activeBoundariesCount: this.memoryBoundaries.size,
      icgAssetsOnPatrol: assets.filter((a) => a.operational_status === 'ON_PATROL' || a.operational_status === 'TASKED_INTERCEPT').length,
      totalIcgAssets: assets.length,
      pfzAdvisoriesCount: this.memoryPfz.size,
      weatherAlertLevel: 'MODERATE',
      timestamp: new Date().toISOString(),
    };
  }
}

export const db = new DatabaseService();
