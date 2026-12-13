import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Navbar } from './components/Navbar';
import { StatCards } from './components/StatCards';
import { MaritimeMap } from './components/MaritimeMap';
import { BoatList } from './components/BoatList';
import { BoatDetailModal } from './components/BoatDetailModal';
import { TrackPlayback } from './components/TrackPlayback';
import { SosIncidentDesk } from './components/SosIncidentDesk';
import { WeatherPfzView } from './components/WeatherPfzView';
import { SimulatorControls } from './components/SimulatorControls';
import { AuditLogView } from './components/AuditLogView';
import { IcgLogin } from './components/IcgLogin';
import { IcgDispatchModal } from './components/IcgDispatchModal';
import { GovDirectoryModal } from './components/GovDirectoryModal';
import { GovFooter } from './components/GovFooter';
import { HardwareLinkView } from './components/HardwareLinkView';
import { FishermanAdvisoryView } from './components/FishermanAdvisoryView';
import { maritimeAudio } from './utils/audio';
import { api } from './services/api';
import { wsClient } from './services/websocket';
import {
  BoatRecord,
  BoundaryRecord,
  DashboardSummary,
  PfzAdvisoryRecord,
  SosEventRecord,
  WeatherForecastRecord,
  AuditLogRecord,
  IcgStation,
  IcgOfficer,
  IcgPatrolAsset,
  HardwareNodeStatus,
} from './types';
import { AlertOctagon, AlertTriangle, Send, X } from 'lucide-react';

export interface AlertBannerState {
  id: string;
  type: 'SOS' | 'BORDER_BREACH';
  title: string;
  message: string;
  boatId: string;
  timestamp: string;
}

export const App: React.FC = () => {
  // Navigation & Authentication
  const [activeTab, setActiveTab] = useState<string>('map');
  const [stations, setStations] = useState<IcgStation[]>([]);
  const [activeStation, setActiveStation] = useState<IcgStation | null>(null);
  const [activeOfficer, setActiveOfficer] = useState<IcgOfficer | null>(() => {
    try {
      const stored = localStorage.getItem('icg_active_officer');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  // System Core Telemetry & Stores
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [boats, setBoats] = useState<BoatRecord[]>([]);
  const [boundaries, setBoundaries] = useState<BoundaryRecord[]>([]);
  const [pfzAdvisories, setPfzAdvisories] = useState<PfzAdvisoryRecord[]>([]);
  const [weatherForecasts, setWeatherForecasts] = useState<WeatherForecastRecord[]>([]);
  const [sosEvents, setSosEvents] = useState<SosEventRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [icgAssets, setIcgAssets] = useState<IcgPatrolAsset[]>([]);
  const [hardwareNodes, setHardwareNodes] = useState<HardwareNodeStatus[]>([]);
  const [fishermanBoatId, setFishermanBoatId] = useState<string>('LIVE_HW_01');
  const [lastPfzBroadcast, setLastPfzBroadcast] = useState<any>(null);

  // Selected State & Modals
  const [selectedBoat, setSelectedBoat] = useState<BoatRecord | null>(null);
  const [dispatchTargetBoat, setDispatchTargetBoat] = useState<BoatRecord | null>(null);
  const [dispatchIncident, setDispatchIncident] = useState<SosEventRecord | null>(null);
  const [showGovDirectory, setShowGovDirectory] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [isAudioMuted, setIsAudioMuted] = useState<boolean>(() => maritimeAudio.getIsMuted());
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Real-time Emergency Audio Tracking: Fire ONLY on NEW active SOS alarms or NEW border breaches!
  const prevActiveSosIds = useRef<Set<string>>(new Set());
  const prevCriticalBoatIds = useRef<Set<string>>(new Set());
  const isInitialDataLoaded = useRef<boolean>(false);
  const [alertBanner, setAlertBanner] = useState<AlertBannerState | null>(null);

  // Audio Mute Toggle
  const toggleAudio = () => {
    const newMuted = maritimeAudio.toggleMute();
    setIsAudioMuted(newMuted);
  };

  const handleTestSiren = () => {
    maritimeAudio.playSosDistressSiren();
    setAlertBanner({
      id: `TEST_SIREN_${Date.now()}`,
      type: 'SOS',
      title: '🚨 ACOUSTIC SIREN TEST VERIFICATION',
      message: 'Maritime SAR Dual-Tone DSC Siren (800Hz / 1020Hz) operational and verified.',
      boatId: 'TEST_DRILL',
      timestamp: new Date().toLocaleTimeString(),
    });
  };

  // Load All System Data with Resilient Settled Fallback
  const fetchData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        api.getDashboardSummary(),
        api.getBoats(),
        api.getBoundaries(),
        api.getPfzAdvisories(),
        api.getWeather(),
        api.getSosEvents('ALL'),
        api.getAuditLogs(),
        api.getIcgStations(),
        api.getIcgAssets(),
        api.getHardwareStatus(),
      ]);

      const sum = results[0].status === 'fulfilled' ? results[0].value : null;
      const bList = results[1].status === 'fulfilled' ? results[1].value : [];
      const bndList = results[2].status === 'fulfilled' ? results[2].value : [];
      const pfzData = results[3].status === 'fulfilled' ? results[3].value : { advisories: [] };
      const wxData = results[4].status === 'fulfilled' ? results[4].value : { forecasts: [] };
      const sosList = results[5].status === 'fulfilled' ? results[5].value : [];
      const logs = results[6].status === 'fulfilled' ? results[6].value : [];
      const stnList = results[7].status === 'fulfilled' && results[7].value.length > 0 ? results[7].value : [];
      const assetList = results[8].status === 'fulfilled' ? results[8].value : [];
      const hwList = results[9].status === 'fulfilled' ? results[9].value : [];

      if (sum) setSummary(sum);
      if (bList.length > 0) setBoats(bList);
      if (bndList.length > 0) setBoundaries(bndList);
      setPfzAdvisories(pfzData.advisories || []);
      setWeatherForecasts(wxData.forecasts || []);
      setSosEvents(sosList);
      setAuditLogs(logs);
      if (stnList.length > 0) setStations(stnList);
      if (assetList.length > 0) setIcgAssets(assetList);
      setHardwareNodes(hwList);

      // Station Selection Sync
      if (!activeStation && stnList.length > 0) {
        const storedStation = localStorage.getItem('icg_active_station');
        if (storedStation) {
          try {
            setActiveStation(JSON.parse(storedStation));
          } catch {
            setActiveStation(stnList[0]);
          }
        } else {
          setActiveStation(stnList[0]);
        }
      }

      // =========================================================================
      // AUDIO TRIGGER LOGIC: Trigger ONLY on NEW Active SOS Alarms or Border Breaches!
      // =========================================================================
      const activeSosList = sosList.filter((e) => e.incident_status === 'ACTIVE');
      const criticalBreachBoats = bList.filter(
        (b) => b.latest_position?.boundary_status === 'CRITICAL_RED'
      );

      if (!isInitialDataLoaded.current) {
        // First load: seed historical IDs without playing siren
        prevActiveSosIds.current = new Set(activeSosList.map((e) => e.event_id));
        prevCriticalBoatIds.current = new Set(criticalBreachBoats.map((b) => b.boat_id));
        isInitialDataLoaded.current = true;
      } else {
        // 1. Check for genuine NEW Active SOS events
        const newSosList = activeSosList.filter(
          (e) => !prevActiveSosIds.current.has(e.event_id)
        );
        if (newSosList.length > 0) {
          const freshSos = newSosList[0];
          maritimeAudio.playSosDistressSiren();
          setAlertBanner({
            id: freshSos.event_id,
            type: 'SOS',
            title: '🚨 NEW ACTIVE EMERGENCY DISTRESS ALARM (SOS)',
            message: `Vessel ${freshSos.boat_id} initiated emergency transmission: ${freshSos.emergency_category}`,
            boatId: freshSos.boat_id,
            timestamp: new Date().toLocaleTimeString(),
          });
          // Update tracking set
          activeSosList.forEach((e) => prevActiveSosIds.current.add(e.event_id));
        }

        // 2. Check for genuine NEW Border Breach events
        const newBreaches = criticalBreachBoats.filter(
          (b) => !prevCriticalBoatIds.current.has(b.boat_id)
        );
        if (newBreaches.length > 0) {
          const freshBreach = newBreaches[0];
          maritimeAudio.playBorderBreachSiren();
          setAlertBanner({
            id: `BREACH_${freshBreach.boat_id}_${Date.now()}`,
            type: 'BORDER_BREACH',
            title: '⚠️ CRITICAL MARITIME BOUNDARY BREACH DETECTED',
            message: `Vessel ${freshBreach.name} (${freshBreach.boat_id}) breached Western Exclusion Line!`,
            boatId: freshBreach.boat_id,
            timestamp: new Date().toLocaleTimeString(),
          });
          // Update tracking set
          criticalBreachBoats.forEach((b) => prevCriticalBoatIds.current.add(b.boat_id));
        }
      }
    } catch (err) {
      console.error('Data refresh error:', err);
    }
  }, [activeStation]);

  // Initial Load & Polling (5 seconds)
  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // WebSocket Bi-Directional Realtime Connection
  useEffect(() => {
    wsClient.connect();
    setWsConnected(true);

    const unsubscribe = wsClient.subscribe((type, data) => {
      if (type === 'POSITION_UPDATE') {
        setBoats((prev) => {
          const exists = prev.some((b) => b.boat_id === data.boat_id);
          if (!exists) {
            fetchData();
            return prev;
          }
          return prev.map((b) => (b.boat_id === data.boat_id ? { ...b, latest_position: data } : b));
        });
        // Live check if position update crossed into CRITICAL_RED
        if (
          data.boundary_status === 'CRITICAL_RED' &&
          !prevCriticalBoatIds.current.has(data.boat_id)
        ) {
          maritimeAudio.playBorderBreachSiren();
          prevCriticalBoatIds.current.add(data.boat_id);
          setAlertBanner({
            id: `LIVE_BREACH_${data.boat_id}_${Date.now()}`,
            type: 'BORDER_BREACH',
            title: '⚠️ LIVE BORDER BREACH (IMBL CROSSING)',
            message: `Vessel ${data.boat_id} has entered the Western Exclusion Line buffer!`,
            boatId: data.boat_id,
            timestamp: new Date().toLocaleTimeString(),
          });
        }
      } else if (type === 'SOS_ALERT') {
        if (data && data.event_id && !prevActiveSosIds.current.has(data.event_id)) {
          maritimeAudio.playSosDistressSiren();
          prevActiveSosIds.current.add(data.event_id);
          setAlertBanner({
            id: data.event_id,
            type: 'SOS',
            title: '🚨 LIVE EMERGENCY DISTRESS TRANSMISSION (SOS)',
            message: `Vessel ${data.boat_id} transmitting SOS: ${data.emergency_category}`,
            boatId: data.boat_id,
            timestamp: new Date().toLocaleTimeString(),
          });
        }
        fetchData();
      } else if (type === 'ACK_UPDATE' || type === 'PFZ_UPDATE') {
        fetchData();
      } else if (type === 'PFZ_GUIDANCE' && data) {
        setLastPfzBroadcast(data);
        fetchData();
      } else if (type === 'HARDWARE_TELEMETRY' && data) {
        setHardwareNodes((prev) => {
          const others = prev.filter((n) => n.boat_id !== data.boat_id);
          return [data, ...others];
        });
      }
    });

    return () => {
      unsubscribe();
      wsClient.disconnect();
    };
  }, [fetchData]);

  const activeSosCount = sosEvents.filter(
    (e) => e.incident_status === 'ACTIVE' || e.incident_status === 'ACKNOWLEDGED'
  ).length;

  // Station Switch Handler
  const handleSelectStation = (stationCode: string) => {
    const found = stations.find((s) => s.station_code === stationCode);
    if (found) {
      setActiveStation(found);
      localStorage.setItem('icg_active_station', JSON.stringify(found));
    }
  };

  // Login Success Handler
  const handleLoginSuccess = (officer: IcgOfficer, station: IcgStation) => {
    maritimeAudio.resumeAudioContext();
    setActiveOfficer(officer);
    setActiveStation(station);
  };

  // Sign Out Handler
  const handleLogout = () => {
    localStorage.removeItem('icg_auth_token');
    localStorage.removeItem('icg_active_officer');
    localStorage.removeItem('icg_active_station');
    setActiveOfficer(null);
  };

  // Dispatch Action Opener
  const handleOpenDispatch = (boat: BoatRecord, incident?: SosEventRecord) => {
    setDispatchTargetBoat(boat);
    setDispatchIncident(incident || null);
  };

  // If officer not logged in, show the official multi-station government portal login
  if (!activeOfficer) {
    return (
      <IcgLogin
        stations={stations}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  // Filtered boats based on search query
  const filteredBoats = boats.filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.name.toLowerCase().includes(q) ||
      b.boat_id.toLowerCase().includes(q) ||
      b.registration_number.toLowerCase().includes(q) ||
      b.owner_name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans transition-colors">
      {/* Official Top Operations Center Header */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeSosCount={activeSosCount}
        wsConnected={wsConnected}
        isAudioMuted={isAudioMuted}
        toggleAudio={toggleAudio}
        onTestAudioSiren={handleTestSiren}
        activeOfficer={activeOfficer}
        activeStation={activeStation}
        stations={stations}
        onSelectStation={handleSelectStation}
        onLogout={handleLogout}
        onOpenGovDirectory={() => setShowGovDirectory(true)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Floating Critical Alert Toast Notification */}
      {alertBanner && (
        <div className="fixed top-24 right-6 z-[99990] max-w-md w-full bg-white border-2 border-rose-500 rounded-xl shadow-2xl overflow-hidden animate-in slide-in-from-top-4 duration-300">
          <div className="p-4 bg-rose-600 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <AlertOctagon className="w-5 h-5 animate-pulse text-amber-300" />
              <span className="font-extrabold text-xs tracking-wider uppercase">
                {alertBanner.title}
              </span>
            </div>
            <button
              onClick={() => setAlertBanner(null)}
              className="text-white/80 hover:text-white p-1 rounded hover:bg-rose-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 bg-rose-50/80 space-y-3 text-xs">
            <p className="text-rose-950 font-semibold leading-relaxed">
              {alertBanner.message}
            </p>
            <div className="flex items-center justify-between text-[11px] font-mono text-rose-800 border-t border-rose-200 pt-2">
              <span>Timestamp: <strong>{alertBanner.timestamp}</strong></span>
              <button
                onClick={() => {
                  const target = boats.find((b) => b.boat_id === alertBanner.boatId) || {
                    id: alertBanner.boatId,
                    boat_id: alertBanner.boatId,
                    name: `Distressed Vessel (${alertBanner.boatId})`,
                    registration_number: 'IND-KA-01-MM-3096',
                    category: 'MECHANIZED_TRAWLER',
                    owner_name: 'Alert Master',
                    owner_phone: '+91-9845012345',
                    length_meters: 14,
                    crew_capacity: 8,
                    base_port: 'Dhakka Port, Mangalore',
                    device_id: 'ESP32_MNG_03',
                    is_active: true,
                    latest_position: {
                      boat_id: alertBanner.boatId,
                      latitude: 12.85,
                      longitude: 74.65,
                      speed_knots: 0,
                      heading_deg: 0,
                      gps_valid: true,
                      comm_mode: 'CELLULAR_MQTT',
                      boundary_status: 'CRITICAL_RED',
                      recorded_at: new Date().toISOString(),
                    },
                  };
                  handleOpenDispatch(target);
                  setAlertBanner(null);
                }}
                className="px-3 py-1 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded shadow flex items-center gap-1 uppercase tracking-wide"
              >
                <Send className="w-3 h-3 text-amber-300" />
                <span>Task ICG Ship</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Operations Container */}
      <main className="flex-1 p-6 max-w-[1740px] w-full mx-auto space-y-4">
        {/* Top Metric Cards */}
        <StatCards summary={summary} />

        {/* Tab 1: Tactical Satellite Map View */}
        {activeTab === 'map' && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-3">
              <MaritimeMap
                boats={filteredBoats}
                boundaries={boundaries}
                pfzAdvisories={pfzAdvisories}
                weatherForecasts={weatherForecasts}
                activeSosEvents={sosEvents}
                icgAssets={icgAssets}
                onSelectBoat={(b) => setSelectedBoat(b)}
                onDispatchBoat={(b) => handleOpenDispatch(b)}
                selectedBoatId={selectedBoat?.boat_id}
              />
            </div>
            <div className="lg:col-span-1">
              <BoatList
                boats={filteredBoats}
                icgAssets={icgAssets}
                onSelectBoat={(b) => setSelectedBoat(b)}
                onDispatchBoat={(b) => handleOpenDispatch(b)}
                selectedBoatId={selectedBoat?.boat_id}
              />
            </div>
          </div>
        )}

        {/* Tab 2: Fleet Management View (Fishing Boats & ICG Patrol Ships) */}
        {activeTab === 'fleet' && (
          <BoatList
            boats={filteredBoats}
            icgAssets={icgAssets}
            onSelectBoat={(b) => setSelectedBoat(b)}
            onDispatchBoat={(b) => handleOpenDispatch(b)}
            selectedBoatId={selectedBoat?.boat_id}
          />
        )}

        {/* Tab 3: Historical GPS Track Playback & Forensics */}
        {activeTab === 'playback' && <TrackPlayback boats={boats} />}

        {/* Tab 4: SOS Emergency Incident Desk with Direct ICG Dispatch */}
        {activeTab === 'sos' && (
          <SosIncidentDesk
            events={sosEvents}
            onRefresh={fetchData}
            onDispatch={(boatId, evt) => {
              const matchedBoat = boats.find((b) => b.boat_id === boatId) || {
                id: boatId,
                boat_id: boatId,
                name: `Distressed Vessel (${boatId})`,
                registration_number: 'IND-KA-01-MM-3096',
                category: 'MECHANIZED_TRAWLER',
                owner_name: 'Alert Master',
                owner_phone: '+91-9845012345',
                length_meters: 14,
                crew_capacity: 8,
                base_port: 'Dhakka Port, Mangalore',
                device_id: 'ESP32_MNG_03',
                is_active: true,
                latest_position: {
                  boat_id: boatId,
                  latitude: evt.latitude,
                  longitude: evt.longitude,
                  speed_knots: 0,
                  heading_deg: 0,
                  gps_valid: true,
                  comm_mode: 'CELLULAR_MQTT',
                  boundary_status: 'CRITICAL_RED',
                  recorded_at: evt.recorded_at,
                },
              };
              handleOpenDispatch(matchedBoat, evt);
            }}
          />
        )}

        {/* Tab 5: Weather & INCOIS PFZ Advisories */}
        {activeTab === 'advisories' && (
          <WeatherPfzView
            boats={boats}
            pfzAdvisories={pfzAdvisories}
            weatherForecasts={weatherForecasts}
            officerName={activeOfficer?.full_name}
            onRefresh={fetchData}
            onOpenFishermanView={(boatId) => {
              setFishermanBoatId(boatId);
              setActiveTab('fisherman');
            }}
          />
        )}

        {/* Tab: Dedicated Boat Wheelhouse Screen for Fisherman */}
        {activeTab === 'fisherman' && (
          <FishermanAdvisoryView
            boats={boats}
            pfzAdvisories={pfzAdvisories}
            initialBoatId={fishermanBoatId}
            incomingBroadcast={lastPfzBroadcast}
          />
        )}

        {/* Tab 6: Fleet Simulation & Drill Engine */}
        {activeTab === 'simulator' && (
          <SimulatorControls boats={boats} onRefresh={fetchData} />
        )}

        {/* Tab: Live Physical ESP32 Hardware Link (kept mounted so USB Serial stays active across tabs!) */}
        <div className={activeTab === 'hardware' ? 'block' : 'hidden'}>
          <HardwareLinkView
            hardwareNodes={hardwareNodes}
            onRefresh={fetchData}
            onLocateBoatOnMap={(boatId) => {
              const target = boats.find((b) => b.boat_id === boatId);
              if (target) setSelectedBoat(target);
              setActiveTab('map');
            }}
          />
        </div>

        {/* Tab 7: Official Government Command Audit Logs */}
        {activeTab === 'audit' && <AuditLogView logs={auditLogs} />}
      </main>

      {/* Official Government of India / ICG Footer */}
      <GovFooter onOpenDirectory={() => setShowGovDirectory(true)} />

      {/* Slide-out Vessel Telemetry Profile Drawer */}
      <BoatDetailModal
        boat={selectedBoat}
        onClose={() => setSelectedBoat(null)}
        onViewTrack={(_bId) => {
          setSelectedBoat(null);
          setActiveTab('playback');
        }}
      />

      {/* Official ICG Operational Intercept & Dispatch Modal */}
      <IcgDispatchModal
        isOpen={Boolean(dispatchTargetBoat)}
        onClose={() => {
          setDispatchTargetBoat(null);
          setDispatchIncident(null);
        }}
        targetBoat={dispatchTargetBoat}
        incident={dispatchIncident}
        activeOfficer={activeOfficer}
        activeStation={activeStation}
        assets={icgAssets}
        onDispatchComplete={(_asset) => {
          fetchData();
        }}
      />

      {/* Official Government Portals Directory Modal */}
      <GovDirectoryModal
        isOpen={showGovDirectory}
        onClose={() => setShowGovDirectory(false)}
      />
    </div>
  );
};
