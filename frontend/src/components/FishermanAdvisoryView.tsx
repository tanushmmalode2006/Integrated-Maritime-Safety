import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  BoatRecord,
  BoatPfzGuidance,
  PfzAdvisoryRecord,
  SupportedLanguage,
} from '../types';
import { api } from '../services/api';
import {
  Fish,
  Navigation,
  Volume2,
  VolumeX,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  BellRing,
  Cpu,
  Clock,
  Compass,
} from 'lucide-react';

interface FishermanAdvisoryViewProps {
  boats: BoatRecord[];
  pfzAdvisories: PfzAdvisoryRecord[];
  initialBoatId?: string;
  incomingBroadcast?: {
    boat_id: string;
    language: string;
    delivered_by?: string;
    timestamp: string;
    guidance: BoatPfzGuidance;
  } | null;
}

const LANGUAGES: Array<{
  id: SupportedLanguage;
  native: string;
  english: string;
  speechLang: string;
  goWord: string;
}> = [
  { id: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada', speechLang: 'kn-IN', goWord: 'ಈ ದಿಕ್ಕಿಗೆ ಹೋಗಿ' },
  { id: 'tulu', native: 'ತುಳು', english: 'Tulu', speechLang: 'kn-IN', goWord: 'ಈ ದಿಕ್ಕುಗ್ ಪೋಲೆ' },
  { id: 'en', native: 'English', english: 'English', speechLang: 'en-IN', goWord: 'GO TOWARDS' },
  { id: 'hi', native: 'हिन्दी', english: 'Hindi', speechLang: 'hi-IN', goWord: 'इस दिशा में जाएं' },
  { id: 'ml', native: 'മലയാളം', english: 'Malayalam', speechLang: 'ml-IN', goWord: 'ഈ ദിശയിലേക്ക് പോകുക' },
];

export const FishermanAdvisoryView: React.FC<FishermanAdvisoryViewProps> = ({
  boats,
  pfzAdvisories,
  initialBoatId,
  incomingBroadcast,
}) => {
  const [boatId, setBoatId] = useState<string>(() => {
    if (initialBoatId) return initialBoatId;
    const hw = boats.find((b) => b.boat_id === 'LIVE_HW_01' && b.latest_position?.gps_valid);
    return hw ? hw.boat_id : boats[0]?.boat_id || 'BOAT_001';
  });
  const [language, setLanguage] = useState<SupportedLanguage>('kn');
  const [guidance, setGuidance] = useState<BoatPfzGuidance | null>(null);
  const [autoSpeak, setAutoSpeak] = useState<boolean>(true);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [oledSyncNote, setOledSyncNote] = useState<string>('');
  const [lastShoreBanner, setLastShoreBanner] = useState<string>('');
  const lastSpokenStampRef = useRef<string>('');

  useEffect(() => {
    if (initialBoatId) setBoatId(initialBoatId);
  }, [initialBoatId]);

  const speakMessage = useCallback(
    (msgText: string, langId: SupportedLanguage) => {
      if (!msgText || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const meta = LANGUAGES.find((l) => l.id === langId);
      const utter = new SpeechSynthesisUtterance(msgText);
      utter.lang = meta?.speechLang || 'en-IN';
      utter.rate = 0.9;
      utter.onstart = () => setIsSpeaking(true);
      utter.onend = () => setIsSpeaking(false);
      utter.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utter);
    },
    []
  );

  const loadGuidance = useCallback(async () => {
    if (!boatId) return;
    try {
      const g = await api.getBoatPfzGuidance(boatId);
      setGuidance(g);
    } catch (err) {
      console.error('Fisherman guidance error:', err);
    }
  }, [boatId]);

  useEffect(() => {
    loadGuidance();
  }, [loadGuidance, pfzAdvisories, boats]);

  // Receive live shore broadcast (even auto-speaks if turned on!)
  useEffect(() => {
    if (!incomingBroadcast) return;
    if (incomingBroadcast.boat_id !== boatId) return;
    if (lastSpokenStampRef.current === incomingBroadcast.timestamp) return;

    lastSpokenStampRef.current = incomingBroadcast.timestamp;
    setGuidance(incomingBroadcast.guidance);
    setLastShoreBanner(
      `New PFZ bulletin received from ${incomingBroadcast.delivered_by || 'Shore Control'} at ${new Date(
        incomingBroadcast.timestamp
      ).toLocaleTimeString('en-IN')}`
    );

    const activeLang = (incomingBroadcast.language as SupportedLanguage) || language;
    if (LANGUAGES.some((l) => l.id === activeLang)) {
      setLanguage(activeLang);
    }
    if (autoSpeak) {
      const spoken =
        incomingBroadcast.guidance.messages[activeLang] ||
        incomingBroadcast.guidance.messages.en;
      speakMessage(spoken, activeLang);
    }
  }, [incomingBroadcast, boatId, language, autoSpeak, speakMessage]);

  const handleSyncToOled = async () => {
    if (!boatId) return;
    try {
      const res = await api.broadcastPfzGuidance(boatId, language, 'FISHERMAN_WHEELHOUSE');
      setOledSyncNote(`Queued on ${boatId} Boat OLED: "${res.oled_compact}"`);
      setTimeout(() => setOledSyncNote(''), 5000);
    } catch (err: any) {
      setOledSyncNote(`Sync error: ${err.message}`);
    }
  };

  const langMeta = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
  const pfz = guidance?.nearest_pfz || null;
  const dir = guidance?.direction || null;
  const msg = guidance ? guidance.messages[language] || guidance.messages.en : '';

  const turnBadge = (() => {
    if (!dir) return null;
    if (dir.relative_turn === 'STEADY_COURSE') return 'GO STRAIGHT AHEAD';
    if (dir.relative_turn === 'STEER_STARBOARD') return 'TURN RIGHT ->';
    return '<- TURN LEFT';
  })();

  return (
    <div className="max-w-4xl mx-auto space-y-5 font-sans pb-8">
      {/* Header Control Bar for Boat Crew */}
      <div className="bg-[#0B2545] text-white rounded-2xl p-5 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-300/40 flex items-center justify-center">
            <Fish className="w-7 h-7 text-cyan-300" />
          </div>
          <div>
            <div className="text-[11px] font-mono font-bold uppercase tracking-widest text-amber-300">
              BOAT WHEELHOUSE DISPLAY • FISHERMAN MODE
            </div>
            <h2 className="text-xl font-extrabold tracking-tight">
              Where is the Nearest Fishing Zone (PFZ)?
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={boatId}
            onChange={(e) => setBoatId(e.target.value)}
            className="bg-slate-900 border border-cyan-400/50 text-white text-xs font-bold rounded-xl px-3 py-2 outline-none"
          >
            {boats.map((b) => (
              <option key={b.boat_id} value={b.boat_id}>
                {b.boat_id} — {b.name} {b.latest_position?.gps_valid ? '(GPS OK)' : '(No GPS)'}
              </option>
            ))}
          </select>

          <button
            onClick={() => setAutoSpeak((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border ${
              autoSpeak
                ? 'bg-emerald-600 border-emerald-400 text-white'
                : 'bg-slate-800 border-slate-600 text-slate-300'
            }`}
            title="Automatically read aloud when Coast Guard sends a new zone"
          >
            {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{autoSpeak ? 'Auto-Voice ON' : 'Auto-Voice OFF'}</span>
          </button>

          <button
            onClick={loadGuidance}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
            title="Refresh latest GPS & PFZ"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Shore Broadcast Banner */}
      {lastShoreBanner && (
        <div className="p-4 rounded-2xl bg-cyan-600 text-white shadow flex items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <BellRing className="w-5 h-5 text-amber-300 flex-shrink-0" />
            <span>{lastShoreBanner}</span>
          </div>
          <button
            onClick={() => setLastShoreBanner('')}
            className="text-xs font-bold px-2.5 py-1 rounded bg-white/20 hover:bg-white/30"
          >
            OK
          </button>
        </div>
      )}

      {/* Language Picker (Huge Touch Pills) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {LANGUAGES.map((l) => (
          <button
            key={l.id}
            onClick={() => setLanguage(l.id)}
            className={`py-3 px-3 rounded-2xl border-2 text-center transition-all ${
              language === l.id
                ? 'bg-blue-900 border-blue-900 text-white shadow-md scale-[1.01]'
                : 'bg-white border-slate-200 text-slate-800 hover:border-cyan-500'
            }`}
          >
            <div className="text-base font-extrabold">{l.native}</div>
            <div className={`text-[10px] font-mono ${language === l.id ? 'text-cyan-300' : 'text-slate-500'}`}>
              {l.english}
            </div>
          </button>
        ))}
      </div>

      {/* Main High-Contrast Fisherman Navigation Card */}
      {guidance && pfz && dir ? (
        <div className="bg-white border-2 border-slate-200 rounded-3xl shadow-lg overflow-hidden">
          {/* Weather Clearance Ribbon */}
          <div
            className={`px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold ${
              guidance.weather_status.safe_to_proceed
                ? 'bg-emerald-600 text-white'
                : 'bg-rose-600 text-white animate-pulse'
            }`}
          >
            <div className="flex items-center gap-2">
              {guidance.weather_status.safe_to_proceed ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
              <span>
                {guidance.weather_status.safe_to_proceed
                  ? `SEA SAFE FOR SAILING (${guidance.weather_status.sea_condition})`
                  : `ROUGH SEA WARNING — DO NOT PROCEED (${guidance.weather_status.sea_condition})`}
              </span>
            </div>
            <span className="font-mono text-xs bg-black/20 px-2.5 py-0.5 rounded-full">
              Wind {guidance.weather_status.wind_speed_knots} kt • Wave {guidance.weather_status.wave_height_m}m
            </span>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Left: Giant Arrow Compass */}
            <div className="md:col-span-5 flex flex-col items-center justify-center bg-slate-50 rounded-3xl p-6 border border-slate-200 text-center">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-800 mb-2">
                {langMeta.goWord}
              </div>

              <div className="relative w-44 h-44 rounded-full bg-white border-4 border-blue-900 shadow-inner flex items-center justify-center">
                <span className="absolute top-2 text-xs font-black text-rose-600">N</span>
                <span className="absolute bottom-2 text-xs font-bold text-slate-400">S</span>
                <span className="absolute left-2.5 text-xs font-bold text-slate-400">W</span>
                <span className="absolute right-2.5 text-xs font-bold text-slate-400">E</span>
                <div
                  className="transition-transform duration-700 ease-out"
                  style={{ transform: `rotate(${dir.bearing_deg}deg)` }}
                >
                  <Navigation className="w-20 h-20 text-cyan-600 fill-cyan-500" />
                </div>
              </div>

              <div className="mt-4 text-3xl font-black text-[#0B2545]">
                {dir.labels[language]}
              </div>
              <div className="mt-1 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold border border-amber-300">
                {turnBadge} • {dir.bearing_deg}°
              </div>
            </div>

            {/* Right: Simple Numbers + Local Language Voice Card */}
            <div className="md:col-span-7 space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 text-center">
                  <div className="text-[11px] font-bold text-blue-700 uppercase">Distance</div>
                  <div className="text-2xl sm:text-3xl font-black text-[#0B2545] mt-1">
                    {pfz.distance_nm} NM
                  </div>
                  <div className="text-xs text-slate-600 font-mono">({pfz.distance_km} km)</div>
                </div>

                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-center">
                  <div className="text-[11px] font-bold text-emerald-700 uppercase flex items-center justify-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> Boat Time
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1">
                    {pfz.eta_minutes} m
                  </div>
                  <div className="text-xs text-slate-600 font-mono">@ ~8 knots</div>
                </div>

                <div className="col-span-2 sm:col-span-1 bg-cyan-50 border border-cyan-200 rounded-2xl p-4 text-center">
                  <div className="text-[11px] font-bold text-cyan-800 uppercase">Water Depth</div>
                  <div className="text-xl font-black text-cyan-950 mt-2">
                    {pfz.depth_contour_range_m}
                  </div>
                  <div className="text-[11px] text-cyan-700 font-semibold">{pfz.sector}</div>
                </div>
              </div>

              {/* Plain Fisherman Spoken Card */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-50 via-white to-cyan-50 border-2 border-amber-300 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-900 flex items-center justify-between">
                  <span>Fisherman Message ({langMeta.native})</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    OLED Text: {guidance.oled_compact}
                  </span>
                </div>
                <p className="text-xl font-extrabold text-[#0B2545] leading-relaxed">{msg}</p>
              </div>

              {/* Big Action Buttons */}
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => speakMessage(msg, language)}
                  className="flex-1 min-w-[200px] py-4 px-5 bg-amber-500 hover:bg-amber-600 text-blue-950 font-black text-sm rounded-2xl shadow-md flex items-center justify-center gap-2.5 transition-colors"
                >
                  <Volume2 className={`w-5 h-5 ${isSpeaking ? 'animate-bounce' : ''}`} />
                  <span>{isSpeaking ? 'Speaking Now...' : `Speak in ${langMeta.native}`}</span>
                </button>

                <button
                  onClick={handleSyncToOled}
                  className="py-4 px-5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-sm rounded-2xl shadow-md flex items-center justify-center gap-2 transition-colors"
                >
                  <Cpu className="w-5 h-5 text-cyan-300" />
                  <span>Send to Boat OLED Screen</span>
                </button>
              </div>

              {oledSyncNote && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-mono font-bold">
                  ✅ {oledSyncNote}
                </div>
              )}
            </div>
          </div>

          <div className="px-6 py-3 bg-slate-100 border-t border-slate-200 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong>Offline Continuity:</strong> Once synced via Wi-Fi, USB, or Harbor GSM, the boat ESP32 saves PFZ coordinates in memory and updates distance offline at sea.
            </span>
            <span className="font-mono text-slate-500">
              INCOIS Thermal/Chlorophyll Front Advisory • Not sonar fish detection
            </span>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-3 shadow-sm">
          <Compass className="w-12 h-12 text-amber-500 mx-auto" />
          <h3 className="text-lg font-extrabold text-slate-900">
            Waiting for Boat GPS Location ({boatId})
          </h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            As soon as your NEO-6M GPS gets a satellite fix—or select a vessel like <strong>BOAT_001</strong> above—the compass will point straight to the nearest INCOIS fishing zone.
          </p>
        </div>
      )}
    </div>
  );
};
