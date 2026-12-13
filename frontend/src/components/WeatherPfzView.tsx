import React, { useEffect, useState, useCallback } from 'react';
import {
  BoatRecord,
  BoatPfzGuidance,
  PfzAdvisoryRecord,
  SupportedLanguage,
  WeatherForecastRecord,
} from '../types';
import { api } from '../services/api';
import {
  Fish,
  CloudLightning,
  Compass,
  Info,
  Volume2,
  Send,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  RefreshCw,
} from 'lucide-react';

interface WeatherPfzViewProps {
  boats: BoatRecord[];
  pfzAdvisories: PfzAdvisoryRecord[];
  weatherForecasts: WeatherForecastRecord[];
  officerName?: string;
  onRefresh?: () => void;
  onOpenFishermanView?: (boatId: string) => void;
}

const LANGUAGE_OPTIONS: Array<{ id: SupportedLanguage; label: string; native: string; speechLang: string }> = [
  { id: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', speechLang: 'kn-IN' },
  { id: 'tulu', label: 'Tulu', native: 'ತುಳು', speechLang: 'kn-IN' },
  { id: 'en', label: 'English', native: 'English', speechLang: 'en-IN' },
  { id: 'hi', label: 'Hindi', native: 'हिंदी', speechLang: 'hi-IN' },
  { id: 'ml', label: 'Malayalam', native: 'മലയാളം', speechLang: 'ml-IN' },
];

export const WeatherPfzView: React.FC<WeatherPfzViewProps> = ({
  boats,
  pfzAdvisories,
  weatherForecasts,
  officerName,
  onRefresh,
  onOpenFishermanView,
}) => {
  // Prefer LIVE_HW_01 if it has a valid GPS fix, otherwise BOAT_001
  const [selectedBoatId, setSelectedBoatId] = useState<string>(() => {
    const hw = boats.find((b) => b.boat_id === 'LIVE_HW_01' && b.latest_position?.gps_valid);
    return hw ? hw.boat_id : boats[0]?.boat_id || 'BOAT_001';
  });
  const [language, setLanguage] = useState<SupportedLanguage>('kn');
  const [guidance, setGuidance] = useState<BoatPfzGuidance | null>(null);
  const [loadingGuidance, setLoadingGuidance] = useState<boolean>(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string>('');
  const [deliverSms, setDeliverSms] = useState<boolean>(true);
  const [fishermanPhone, setFishermanPhone] = useState<string>('+919845012345');
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  // Import PFZ Form state
  const [showImportForm, setShowImportForm] = useState<boolean>(false);
  const [importSector, setImportSector] = useState<string>('Custom Coastal PFZ Front');
  const [importDepth, setImportDepth] = useState<string>('30m - 50m');
  const [importCoordsText, setImportCoordsText] = useState<string>(
    '[[74.40, 12.88], [74.48, 12.95], [74.54, 12.89], [74.46, 12.82], [74.40, 12.88]]'
  );
  const [importing, setImporting] = useState<boolean>(false);

  const loadGuidance = useCallback(async () => {
    if (!selectedBoatId) return;
    setLoadingGuidance(true);
    try {
      const g = await api.getBoatPfzGuidance(selectedBoatId);
      setGuidance(g);
    } catch (err) {
      console.error('PFZ guidance load error:', err);
    } finally {
      setLoadingGuidance(false);
    }
  }, [selectedBoatId]);

  useEffect(() => {
    loadGuidance();
  }, [loadGuidance, pfzAdvisories, boats]);

  useEffect(() => {
    const matched = boats.find((b) => b.boat_id === selectedBoatId);
    if (matched?.owner_phone) {
      setFishermanPhone(matched.owner_phone);
    }
  }, [selectedBoatId, boats]);

  const handleSpeakAdvisory = () => {
    if (!guidance || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const msg = guidance.messages[language] || guidance.messages.en;
    const langMeta = LANGUAGE_OPTIONS.find((l) => l.id === language);
    const utterance = new SpeechSynthesisUtterance(msg);
    utterance.lang = langMeta?.speechLang || 'en-IN';
    utterance.rate = 0.92;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };

  const handlePushToBoat = async () => {
    if (!selectedBoatId) return;
    try {
      const res = await api.broadcastPfzGuidance(selectedBoatId, language, officerName, {
        deliver_sms: deliverSms,
        phone_number: fishermanPhone,
      });
      const smsStatus = res.delivery_channels?.sms
        ? ` • SMS: ${res.delivery_channels.sms.status_text}`
        : '';
      setBroadcastFeedback(
        `Delivered to ${selectedBoatId}: OLED Screen Queued ("${res.oled_compact}") • MQTT + Wheelhouse Audio${smsStatus}`
      );
      setTimeout(() => setBroadcastFeedback(''), 8000);
      onRefresh?.();
    } catch (err: any) {
      alert(`Broadcast error: ${err.message}`);
    }
  };

  const handleLoadTestZoneNearBoat = () => {
    const b = boats.find((x) => x.boat_id === selectedBoatId);
    const lat = b?.latest_position?.latitude || 12.895;
    const lon = b?.latest_position?.longitude || 74.685;
    // Create a clean synthetic PFZ zone ~10 km North-West of the boat
    const cLat = parseFloat((lat + 0.06).toFixed(4));
    const cLon = parseFloat((lon - 0.07).toFixed(4));
    const box: [number, number][] = [
      [parseFloat((cLon - 0.03).toFixed(4)), parseFloat((cLat - 0.03).toFixed(4))],
      [parseFloat((cLon + 0.03).toFixed(4)), parseFloat((cLat - 0.03).toFixed(4))],
      [parseFloat((cLon + 0.03).toFixed(4)), parseFloat((cLat + 0.03).toFixed(4))],
      [parseFloat((cLon - 0.03).toFixed(4)), parseFloat((cLat + 0.03).toFixed(4))],
      [parseFloat((cLon - 0.03).toFixed(4)), parseFloat((cLat - 0.03).toFixed(4))],
    ];
    setImportSector(`Near-${b?.boat_id || 'Vessel'} Test Thermal Front`);
    setImportCoordsText(JSON.stringify(box));
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImporting(true);
    try {
      const parsed = JSON.parse(importCoordsText);
      await api.importPfzAdvisory({
        sector: importSector,
        depth_contour_range_m: importDepth,
        coordinates_json: parsed,
      });
      setShowImportForm(false);
      onRefresh?.();
      await loadGuidance();
    } catch (err: any) {
      alert(`Invalid PFZ coordinates JSON: ${err.message}`);
    } finally {
      setImporting(false);
    }
  };

  const activeMessage = guidance ? guidance.messages[language] || guidance.messages.en : '';
  const bearing = guidance?.direction?.bearing_deg ?? 0;

  return (
    <div className="space-y-6 font-sans">
      {/* Disclaimer Banner */}
      <div className="p-4 bg-sky-50 border border-sky-200 rounded-xl flex items-start space-x-3 text-sky-950 shadow-sm">
        <Info className="w-5 h-5 text-sky-700 mt-0.5 flex-shrink-0" />
        <div className="text-xs leading-relaxed">
          <strong>OPERATIONAL ADVISORY NOTICE:</strong> Potential Fishing Zone (PFZ) intelligence is generated from satellite ocean color (Oceansat-3 OCM) and sea surface temperature (SST) thermal front analysis (INCOIS).
          <span className="text-amber-800 font-semibold block mt-1">
            PFZ guidance translates raw satellite zones into simple directional navigation in local coastal languages (Kannada, Tulu, Hindi, Malayalam, English). It does NOT detect fish via sonar or guarantee catch.
          </span>
        </div>
      </div>

      {/* SIGNATURE FEATURE: LIVE MULTILINGUAL LAYMAN PFZ NAVIGATOR */}
      <div className="bg-white border-2 border-cyan-600/30 rounded-2xl shadow-md overflow-hidden">
        <div className="bg-gradient-to-r from-[#0B2545] via-blue-900 to-cyan-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-300/40 flex items-center justify-center">
              <Compass className="w-6 h-6 text-cyan-300" />
            </div>
            <div>
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-amber-300">
                LOCAL FISHERMAN LAYMAN ADVISORY ENGINE
              </span>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                Live Boat-to-PFZ Directional &amp; Voice Guidance
              </h2>
            </div>
          </div>

          {/* Boat & Refresh Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedBoatId}
              onChange={(e) => setSelectedBoatId(e.target.value)}
              className="bg-white text-slate-900 font-mono font-bold text-xs px-3 py-2 rounded-lg border border-cyan-300 focus:outline-none shadow-sm cursor-pointer"
            >
              {boats.map((b) => (
                <option key={b.boat_id} value={b.boat_id}>
                  {b.boat_id} — {b.name} {b.latest_position?.gps_valid ? '📍' : '(No GPS)'}
                </option>
              ))}
            </select>

            <button
              onClick={loadGuidance}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Recalculate guidance from latest GPS"
            >
              <RefreshCw className={`w-4 h-4 ${loadingGuidance ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Language Selector Strip */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 mr-1">
              Fisherman Language:
            </span>
            {LANGUAGE_OPTIONS.map((lang) => (
              <button
                key={lang.id}
                onClick={() => setLanguage(lang.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                  language === lang.id
                    ? 'bg-blue-900 text-white border-blue-900 shadow-sm'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50'
                }`}
              >
                {lang.native} <span className="opacity-75 font-normal">({lang.label})</span>
              </button>
            ))}
          </div>

          {guidance?.oled_compact && (
            <div className="text-[11px] font-mono bg-slate-900 text-emerald-300 px-3 py-1 rounded-lg border border-slate-700">
              BOAT OLED: <strong>{guidance.oled_compact}</strong>
            </div>
          )}
        </div>

        {/* Guidance Content Grid */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Left: Live Visual Compass & Distance Metrics */}
          <div className="lg:col-span-4 flex flex-col items-center justify-center p-5 rounded-2xl bg-gradient-to-b from-slate-50 to-cyan-50/50 border border-slate-200 text-center space-y-3">
            {guidance?.gps_valid && guidance.direction && guidance.nearest_pfz ? (
              <>
                {/* Visual Rotating Compass */}
                <div className="relative w-36 h-36 rounded-full border-4 border-blue-900 bg-white shadow-inner flex items-center justify-center">
                  <span className="absolute top-1.5 text-[10px] font-mono font-black text-rose-700">N</span>
                  <span className="absolute bottom-1.5 text-[10px] font-mono font-bold text-slate-400">S</span>
                  <span className="absolute right-2 text-[10px] font-mono font-bold text-slate-400">E</span>
                  <span className="absolute left-2 text-[10px] font-mono font-bold text-slate-400">W</span>

                  {/* Rotating Pointer Arrow */}
                  <div
                    className="transition-transform duration-700 ease-out flex items-center justify-center"
                    style={{ transform: `rotate(${bearing}deg)` }}
                  >
                    <Navigation className="w-14 h-14 text-cyan-600 fill-cyan-500 drop-shadow" />
                  </div>
                </div>

                <div>
                  <div className="text-xs font-mono uppercase text-slate-500 font-bold">
                    Heading to Nearest PFZ
                  </div>
                  <div className="text-2xl font-black text-[#0B2545] mt-0.5">
                    {guidance.direction.labels[language]}
                  </div>
                  <div className="text-xs font-mono font-bold text-cyan-700 mt-0.5">
                    Compass {bearing}° • {guidance.direction.relative_turn}
                  </div>
                </div>

                <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 font-mono text-xs">
                  <div className="bg-white p-2 rounded-lg border border-slate-200">
                    <div className="text-[9px] text-slate-500">DISTANCE</div>
                    <div className="font-black text-blue-900">{guidance.nearest_pfz.distance_nm} NM</div>
                    <div className="text-[10px] text-slate-500">{guidance.nearest_pfz.distance_km} km</div>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200">
                    <div className="text-[9px] text-slate-500">EST. TIME</div>
                    <div className="font-black text-emerald-700">{guidance.nearest_pfz.eta_minutes} min</div>
                    <div className="text-[10px] text-slate-500">@ cruising</div>
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200">
                    <div className="text-[9px] text-slate-500">DEPTH</div>
                    <div className="font-black text-slate-800 text-[11px]">
                      {guidance.nearest_pfz.depth_contour_range_m}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="py-10 text-slate-500 space-y-2">
                <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
                <div className="font-bold text-sm text-slate-800">GPS Signal Required</div>
                <p className="text-xs max-w-xs">
                  Select a vessel with a valid GPS fix (e.g., <strong>BOAT_001</strong> or locked <strong>LIVE_HW_01</strong>) to compute live direction.
                </p>
              </div>
            )}
          </div>

          {/* Right: Large Layman Fisherman Message + Voice Audio + Push to Boat */}
          <div className="lg:col-span-8 space-y-4">
            {/* Weather Sea-Safety Clearance Pill */}
            {guidance && (
              <div
                className={`px-4 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-bold ${
                  guidance.weather_status.safe_to_proceed
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900 animate-pulse'
                }`}
              >
                <div className="flex items-center gap-2">
                  {guidance.weather_status.safe_to_proceed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  )}
                  <span>
                    SEA-WEATHER CHECK: {guidance.weather_status.sea_condition} • Wind{' '}
                    {guidance.weather_status.wind_speed_knots} kt • Wave {guidance.weather_status.wave_height_m}m
                  </span>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white border border-current">
                  {guidance.weather_status.safe_to_proceed ? 'ADVISORY CLEAR' : 'WEATHER WARNING'}
                </span>
              </div>
            )}

            {/* Main Layman Output Message Card */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 via-white to-cyan-50 border-2 border-blue-200 shadow-inner space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-blue-900 font-bold uppercase">
                <span>Layman Fisherman Advisory ({LANGUAGE_OPTIONS.find((l) => l.id === language)?.label})</span>
                {guidance?.nearest_pfz && (
                  <span className={guidance.nearest_pfz.is_stale ? 'text-rose-700' : 'text-emerald-700'}>
                    Data Age: {guidance.nearest_pfz.freshness_hrs} hrs{' '}
                    {guidance.nearest_pfz.is_stale ? '(STALE)' : '(FRESH)'}
                  </span>
                )}
              </div>

              <p className="text-lg sm:text-xl font-bold text-[#0B2545] leading-relaxed">
                {activeMessage || 'Loading vessel PFZ guidance...'}
              </p>

              {/* Also show English translation underneath when local language is selected */}
              {language !== 'en' && guidance?.messages.en && (
                <p className="text-xs text-slate-600 border-t border-blue-100 pt-2 leading-relaxed">
                  <strong>English:</strong> {guidance.messages.en}
                </p>
              )}
            </div>

            {/* Fisherman Phone + SMS Delivery Options */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={deliverSms}
                  onChange={(e) => setDeliverSms(e.target.checked)}
                  className="rounded border-slate-300 text-blue-900"
                />
                <span>Also Send SMS to Fisherman Phone:</span>
              </label>
              <input
                type="text"
                value={fishermanPhone}
                onChange={(e) => setFishermanPhone(e.target.value)}
                disabled={!deliverSms}
                placeholder="+919845012345"
                className="px-2.5 py-1 rounded border border-slate-300 bg-white font-mono text-xs text-slate-900 disabled:opacity-50"
              />
            </div>

            {/* Interactive Actions: Speak Out Loud, Deliver to Fisherman Boat, & Open Fisherman Screen */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleSpeakAdvisory}
                disabled={!guidance}
                className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-blue-950 font-extrabold text-xs rounded-xl shadow flex items-center gap-2 transition-colors"
              >
                <Volume2 className={`w-4 h-4 ${isSpeaking ? 'animate-bounce' : ''}`} />
                <span>{isSpeaking ? 'Speaking Advisory...' : 'Speak Advisory (Local Voice)'}</span>
              </button>

              <button
                onClick={handlePushToBoat}
                disabled={!guidance}
                className="px-4 py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs rounded-xl shadow flex items-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4 text-cyan-300" />
                <span>Deliver to Fisherman (OLED + SMS + Voice)</span>
              </button>

              {onOpenFishermanView && (
                <button
                  onClick={() => onOpenFishermanView(selectedBoatId)}
                  className="px-4 py-2.5 bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs rounded-xl shadow flex items-center gap-2 transition-colors"
                >
                  <Fish className="w-4 h-4 text-amber-300" />
                  <span>Open Fisherman Boat Screen</span>
                </button>
              )}
            </div>

            {broadcastFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono font-bold">
                ✅ {broadcastFeedback}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: INCOIS PFZ Zones + Importer | Coastal Marine Weather */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PFZ Advisories Panel + Live Importer */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-200 pb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Fish className="w-4 h-4 text-cyan-600" />
              Potential Fishing Zones (INCOIS Feed)
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-cyan-700 bg-cyan-50 px-2.5 py-0.5 rounded-full border border-cyan-200 font-semibold">
                {pfzAdvisories.length} Zones Active
              </span>
              <button
                onClick={() => setShowImportForm(!showImportForm)}
                className="px-2.5 py-1 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 text-cyan-300" />
                <span>Import PFZ Zone</span>
              </button>
            </div>
          </div>

          {showImportForm && (
            <form onSubmit={handleImportSubmit} className="p-4 bg-cyan-50/60 border border-cyan-200 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-blue-950 uppercase">Import Custom / INCOIS PFZ Polygon</strong>
                <button
                  type="button"
                  onClick={handleLoadTestZoneNearBoat}
                  className="text-[11px] font-bold text-cyan-800 underline hover:text-cyan-950"
                >
                  Load Test Zone Near {selectedBoatId}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={importSector}
                  onChange={(e) => setImportSector(e.target.value)}
                  placeholder="Sector Name"
                  required
                  className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900"
                />
                <input
                  type="text"
                  value={importDepth}
                  onChange={(e) => setImportDepth(e.target.value)}
                  placeholder="Depth e.g. 30m - 50m"
                  className="px-2.5 py-1.5 rounded border border-slate-300 bg-white text-slate-900"
                />
              </div>
              <textarea
                rows={2}
                value={importCoordsText}
                onChange={(e) => setImportCoordsText(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-mono text-[11px] text-slate-900"
                placeholder="[[lon, lat], ...]"
              />
              <button
                type="submit"
                disabled={importing}
                className="w-full py-2 bg-cyan-700 hover:bg-cyan-600 text-white font-bold rounded-lg transition-colors"
              >
                {importing ? 'Importing...' : 'Save & Plot PFZ Zone on Satellite Map'}
              </button>
            </form>
          )}

          <div className="space-y-3">
            {pfzAdvisories.map((pfz) => (
              <div key={pfz.advisory_id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-700 font-mono">{pfz.advisory_id}</span>
                  <span className="text-[10px] font-mono text-slate-600 bg-slate-200 px-2 py-0.5 rounded font-semibold">
                    Advisory Age: {pfz.data_freshness_hrs} hrs
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">{pfz.sector}</div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-600">
                  <div>Depth Range: <strong className="text-slate-900">{pfz.depth_contour_range_m}</strong></div>
                  <div>Bearing: <strong className="text-slate-900">{pfz.bearing_from_port_deg}°</strong></div>
                  <div>Port Distance: <strong className="text-slate-900">{pfz.distance_from_port_km} km</strong></div>
                  <div>Ocean Feature: <strong className="text-slate-900">{pfz.category}</strong></div>
                </div>
                <div className="text-[11px] text-slate-500 font-mono border-t border-slate-200 pt-2 flex justify-between">
                  <span>Source: {pfz.source}</span>
                  <span>Valid Until: {new Date(pfz.valid_until).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Marine Weather Forecasts Panel */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-200 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <CloudLightning className="w-4 h-4 text-amber-600" />
              Coastal Marine Weather &amp; Sea State
            </h3>
            <span className="text-xs font-mono text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 font-semibold">
              IMD Coastal Warning
            </span>
          </div>

          <div className="space-y-3">
            {weatherForecasts.map((wx) => (
              <div key={wx.forecast_id} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-700 font-mono">{wx.forecast_id}</span>
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                    SEVERITY: {wx.severity}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900">{wx.region}</div>
                <p className="text-xs text-slate-700 leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
                  {wx.advisory_text}
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center">
                    <div className="text-slate-500 text-[10px]">WIND SPEED</div>
                    <div className="text-emerald-700 font-bold mt-0.5">{wx.wind_speed_knots} kt</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center">
                    <div className="text-slate-500 text-[10px]">WAVE HEIGHT</div>
                    <div className="text-sky-700 font-bold mt-0.5">{wx.wave_height_m} m</div>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-center">
                    <div className="text-slate-500 text-[10px]">SEA STATE</div>
                    <div className="text-amber-700 font-bold mt-0.5">{wx.sea_condition}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
