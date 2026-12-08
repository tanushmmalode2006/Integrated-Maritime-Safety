import React, { useState } from 'react';
import { BoatRecord } from '../types';
import { api } from '../services/api';
import { Play, ShieldAlert, AlertTriangle, Radio, Navigation, RefreshCw } from 'lucide-react';

interface SimulatorControlsProps {
  boats: BoatRecord[];
  onRefresh: () => void;
}

export const SimulatorControls: React.FC<SimulatorControlsProps> = ({ boats, onRefresh }) => {
  const [selectedBoatId, setSelectedBoatId] = useState<string>('BOAT_001');
  const [loading, setLoading] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');

  const triggerSos = async (category: string) => {
    setLoading(true);
    try {
      const boat = boats.find((b) => b.boat_id === selectedBoatId);
      const lat = boat?.latest_position?.latitude || 12.895;
      const lon = boat?.latest_position?.longitude || 74.685;

      await api.triggerSos({
        boat_id: selectedBoatId,
        latitude: lat,
        longitude: lon,
        emergency_category: category,
      });

      setMessage(`Simulated SOS (${category}) triggered successfully for ${selectedBoatId}! Check SOS Desk.`);
      setTimeout(() => setMessage(''), 6000);
      onRefresh();
    } catch (err: any) {
      alert(`Simulation error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <Radio className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Hardware-Free Fleet &amp; GPS Scenario Simulator
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Execute real-time GPS coordinate streams, boundary breach scenarios, and distress alarms without physical ESP32.
          </p>
        </div>
        <span className="text-xs font-mono bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-3 py-1 rounded-full border border-emerald-300 dark:border-emerald-800 font-bold">
          SIMULATOR READY
        </span>
      </div>

      {message && (
        <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-mono font-semibold">
          {message}
        </div>
      )}

      {/* Target Boat Selector */}
      <div className="flex items-center space-x-3 bg-slate-50 dark:bg-navy-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
        <label className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 uppercase">Select Target Vessel:</label>
        <select
          value={selectedBoatId}
          onChange={(e) => setSelectedBoatId(e.target.value)}
          className="bg-white dark:bg-navy-900 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          {boats.map((b) => (
            <option key={b.boat_id} value={b.boat_id}>
              {b.boat_id} - {b.name} ({b.latest_position?.boundary_status || 'UNKNOWN'})
            </option>
          ))}
        </select>
      </div>

      {/* Scenario Triggers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Scenario 1: Medical Distress SOS */}
        <button
          disabled={loading}
          onClick={() => triggerSos('MEDICAL_EMERGENCY')}
          className="p-4 bg-slate-50 hover:bg-rose-50 dark:bg-navy-950 dark:hover:bg-rose-950/50 border border-slate-200 hover:border-rose-300 dark:border-slate-800 dark:hover:border-rose-700 rounded-xl text-left transition-all shadow-sm group"
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 text-xs font-bold font-mono">
            <span>TRIGGER SOS</span>
            <ShieldAlert className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Medical Emergency</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Transmits high-priority SOS packet via MQTT &amp; activates audio-visual incident desk.
          </p>
        </button>

        {/* Scenario 2: Engine Breakdown SOS */}
        <button
          disabled={loading}
          onClick={() => triggerSos('ENGINE_FAILURE')}
          className="p-4 bg-slate-50 hover:bg-amber-50 dark:bg-navy-950 dark:hover:bg-amber-950/50 border border-slate-200 hover:border-amber-300 dark:border-slate-800 dark:hover:border-amber-700 rounded-xl text-left transition-all shadow-sm group"
        >
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 text-xs font-bold font-mono">
            <span>TRIGGER SOS</span>
            <AlertTriangle className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Engine Failure</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Simulates vessel adrift offshore with immediate shore-station acknowledgment.
          </p>
        </button>

        {/* Scenario 3: Man Overboard */}
        <button
          disabled={loading}
          onClick={() => triggerSos('MAN_OVERBOARD')}
          className="p-4 bg-slate-50 hover:bg-rose-50 dark:bg-navy-950 dark:hover:bg-rose-950/50 border border-slate-200 hover:border-rose-300 dark:border-slate-800 dark:hover:border-rose-700 rounded-xl text-left transition-all shadow-sm group"
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 text-xs font-bold font-mono">
            <span>TRIGGER SOS</span>
            <ShieldAlert className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Man Overboard</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Distress alert with exact GPS coordinates for swift Coast Guard SAR dispatch.
          </p>
        </button>

        {/* Scenario 4: Vessel Distress (Collision) */}
        <button
          disabled={loading}
          onClick={() => triggerSos('VESSEL_DISTRESS')}
          className="p-4 bg-slate-50 hover:bg-rose-50 dark:bg-navy-950 dark:hover:bg-rose-950/50 border border-slate-200 hover:border-rose-300 dark:border-slate-800 dark:hover:border-rose-700 rounded-xl text-left transition-all shadow-sm group"
        >
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 text-xs font-bold font-mono">
            <span>TRIGGER SOS</span>
            <ShieldAlert className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white mt-1">Vessel Distress (Collision)</div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            Simulates critical hull or net damage reported during field visit to Dhakka port.
          </p>
        </button>
      </div>
    </div>
  );
};
