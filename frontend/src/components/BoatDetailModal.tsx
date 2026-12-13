import React, { useEffect, useState } from 'react';
import { BoatPfzGuidance, BoatRecord, SupportedLanguage } from '../types';
import { api } from '../services/api';
import { X, Navigation, Radio, Battery, Compass, Shield, Clock, AlertTriangle, Fish, Volume2 } from 'lucide-react';

interface BoatDetailModalProps {
  boat: BoatRecord | null;
  onClose: () => void;
  onViewTrack: (boatId: string) => void;
}

export const BoatDetailModal: React.FC<BoatDetailModalProps> = ({ boat, onClose, onViewTrack }) => {
  const [pfzGuidance, setPfzGuidance] = useState<BoatPfzGuidance | null>(null);
  const [pfzLang, setPfzLang] = useState<SupportedLanguage>('kn');

  useEffect(() => {
    if (!boat) {
      setPfzGuidance(null);
      return;
    }
    let cancelled = false;
    api.getBoatPfzGuidance(boat.boat_id)
      .then((res) => {
        if (!cancelled) setPfzGuidance(res);
      })
      .catch(() => {
        if (!cancelled) setPfzGuidance(null);
      });
    return () => {
      cancelled = true;
    };
  }, [boat?.boat_id, boat?.latest_position?.latitude, boat?.latest_position?.longitude]);

  if (!boat) return null;
  const pos = boat.latest_position;

  const speakGuidance = () => {
    if (!pfzGuidance || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(pfzGuidance.messages[pfzLang]);
    const voiceMap: Record<SupportedLanguage, string> = {
      en: 'en-IN',
      kn: 'kn-IN',
      tulu: 'kn-IN',
      hi: 'hi-IN',
      ml: 'ml-IN',
    };
    utterance.lang = voiceMap[pfzLang];
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  };

  return (
    <>
      {/* Backdrop Overlay */}
      <div
        className="fixed inset-0 z-[99998] bg-slate-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div className="fixed inset-y-0 right-0 w-full sm:w-[480px] bg-white border-l border-slate-200 z-[99999] shadow-2xl flex flex-col justify-between overflow-y-auto animate-in slide-in-from-right duration-300">
      <div>
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-navy-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 font-bold uppercase tracking-wider">
              VESSEL TELEMETRY PROFILE
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white font-sans mt-0.5">{boat.name}</h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">{boat.boat_id} • {boat.registration_number}</div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 text-sm">
          {/* Status Alert Banner */}
          <div className={`p-4 rounded-xl border font-mono ${
            pos?.boundary_status === 'CRITICAL_RED'
              ? 'bg-rose-50 dark:bg-rose-950/80 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200'
              : pos?.boundary_status === 'APPROACHING_YELLOW'
              ? 'bg-amber-50 dark:bg-amber-950/80 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
              : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}>
            <div className="flex items-center justify-between font-bold text-base">
              <span>{pos?.boundary_status || 'UNKNOWN'}</span>
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-xs mt-1.5 text-slate-700 dark:text-slate-300">
              Distance to Boundary Perimeter: <strong>{pos?.distance_to_boundary_m ?? 'N/A'} meters</strong>
            </div>
          </div>

          {/* Real-Time Navigation Grid */}
          <div className="grid grid-cols-2 gap-3 font-mono">
            <div className="bg-slate-50 dark:bg-navy-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Latitude</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                {pos?.latitude ? `${pos.latitude.toFixed(6)}°` : 'NO FIX'}
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-navy-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Longitude</div>
              <div className="text-base font-bold text-slate-900 dark:text-white mt-1">
                {pos?.longitude ? `${pos.longitude.toFixed(6)}°` : 'NO FIX'}
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-navy-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Speed Over Ground (SOG)</div>
              <div className="text-base font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {pos?.speed_knots ?? 0} knots
              </div>
            </div>
            <div className="bg-slate-50 dark:bg-navy-900 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Course Over Ground (COG)</div>
              <div className="text-base font-bold text-sky-600 dark:text-sky-400 mt-1">
                {pos?.heading_deg ?? 0}°
              </div>
            </div>
          </div>

          {/* Hardware & Diagnostic Metrics */}
          <div className="bg-slate-50 dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3 font-mono text-xs">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1">
              Embedded Hardware Diagnostics
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Main Controller:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">ESP32 DevKit V1 (30-Pin)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">GPS Module:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">u-blox NEO-M8N</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Primary Cellular Modem:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">SIMCom A7670C 4G LTE</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">LoRa Transceiver:</span>
              <span className="text-slate-800 dark:text-slate-200 font-semibold">Core1262 SX1262 (868MHz)</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Battery Level:</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">{pos?.battery_pct ?? 'N/A'}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">GPS Satellites Locked:</span>
              <span className="text-slate-800 dark:text-slate-200 font-bold">{pos?.satellites ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Last Telemetry:</span>
              <span className="text-slate-800 dark:text-slate-200">{pos?.recorded_at ? new Date(pos.recorded_at).toLocaleTimeString() : 'N/A'}</span>
            </div>
          </div>

          {/* Vessel Profile */}
          <div className="bg-slate-50 dark:bg-navy-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1 font-mono">
              Vessel Operational Record
            </div>
            <div className="flex justify-between"><span className="text-slate-500">Category:</span> <span className="font-semibold text-slate-800 dark:text-white">{boat.category}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Length:</span> <span className="font-semibold text-slate-800 dark:text-white">{boat.length_meters}m</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Crew Size:</span> <span className="font-semibold text-slate-800 dark:text-white">{boat.crew_capacity} Persons</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Owner Name:</span> <span className="font-semibold text-slate-800 dark:text-white">{boat.owner_name}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Owner Phone:</span> <span className="font-semibold text-sky-600 dark:text-sky-400">{boat.owner_phone}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Home Port:</span> <span className="font-semibold text-slate-800 dark:text-white">{boat.base_port}</span></div>
          </div>

          {/* Nearest PFZ Layman Guidance Card */}
          {pfzGuidance && pfzGuidance.nearest_pfz && pfzGuidance.direction && (
            <div className="p-3.5 rounded-lg bg-cyan-50/70 border border-cyan-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-800">
                  <Fish className="w-3.5 h-3.5" />
                  Nearest PFZ ({pfzGuidance.nearest_pfz.distance_nm} NM {pfzGuidance.direction.code})
                </div>
                <button
                  onClick={speakGuidance}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-700 text-white text-[10px] font-bold"
                  title="Read aloud in local coastal language"
                >
                  <Volume2 className="w-3 h-3" />
                  Speak
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {(['en', 'kn', 'tulu', 'hi', 'ml'] as SupportedLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setPfzLang(lang)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                      pfzLang === lang
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'kn' ? 'ಕನ್ನಡ' : lang === 'tulu' ? 'ತುಳು' : lang === 'hi' ? 'हिन्दी' : lang === 'ml' ? 'മലയാളം' : 'EN'}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-800 leading-relaxed font-medium">
                {pfzGuidance.messages[pfzLang]}
              </p>
              <div className="text-[10px] text-cyan-800 font-mono flex items-center justify-between pt-1 border-t border-cyan-200/70">
                <span>Bear: {pfzGuidance.nearest_pfz.bearing_deg}° ({pfzGuidance.direction.relative_turn.replace('_', ' ')})</span>
                <span>Est: ~{pfzGuidance.nearest_pfz.eta_minutes} mins @ 8kt</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Action Footer */}
      <div className="p-4 bg-slate-50 dark:bg-navy-900 border-t border-slate-200 dark:border-slate-800 flex space-x-3">
        <button
          onClick={() => onViewTrack(boat.boat_id)}
          className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-2 shadow-sm"
        >
          <Compass className="w-4 h-4" />
          View Historical GPS Track
        </button>
      </div>
    </div>
  </>
);
};
