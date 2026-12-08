import React from 'react';
import { PfzAdvisoryRecord, WeatherForecastRecord } from '../types';
import { Fish, CloudLightning, Wind, Waves, AlertTriangle, ShieldCheck, Compass, Info } from 'lucide-react';

interface WeatherPfzViewProps {
  pfzAdvisories: PfzAdvisoryRecord[];
  weatherForecasts: WeatherForecastRecord[];
}

export const WeatherPfzView: React.FC<WeatherPfzViewProps> = ({ pfzAdvisories, weatherForecasts }) => {
  return (
    <div className="space-y-6">
      {/* Disclaimer Banner */}
      <div className="p-4 bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 rounded-xl flex items-start space-x-3 text-sky-900 dark:text-sky-200 shadow-sm">
        <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 mt-0.5 flex-shrink-0" />
        <div className="text-xs leading-relaxed">
          <strong className="text-slate-900 dark:text-white">OPERATIONAL ADVISORY NOTICE:</strong> Potential Fishing Zone (PFZ) intelligence is generated from satellite ocean color (Oceansat-3 OCM) and sea surface temperature (SST) thermal front analysis provided by INCOIS.
          <span className="text-amber-700 dark:text-amber-300 font-semibold block mt-1">
            PFZ data provides prospective oceanic convergence guidance only and does NOT detect fish or guarantee catch. Internet connectivity is never required on the boat for boundary geofencing safety.
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PFZ Advisories Panel */}
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <Fish className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Potential Fishing Zones (INCOIS Feed)
            </h3>
            <span className="text-xs font-mono text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950 px-2.5 py-0.5 rounded-full border border-cyan-200 dark:border-cyan-800 font-semibold">
              {pfzAdvisories.length} Zones Active
            </span>
          </div>

          <div className="space-y-3">
            {pfzAdvisories.map((pfz) => (
              <div key={pfz.advisory_id} className="bg-slate-50 dark:bg-navy-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-cyan-700 dark:text-cyan-400 font-mono">{pfz.advisory_id}</span>
                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded font-semibold">
                    Advisory Age: {pfz.data_freshness_hrs} hrs
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white font-sans">{pfz.sector}</div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono text-slate-600 dark:text-slate-300">
                  <div>Depth Range: <strong className="text-slate-900 dark:text-slate-100">{pfz.depth_contour_range_m}</strong></div>
                  <div>Bearing: <strong className="text-slate-900 dark:text-slate-100">{pfz.bearing_from_port_deg}°</strong></div>
                  <div>Port Distance: <strong className="text-slate-900 dark:text-slate-100">{pfz.distance_from_port_km} km</strong></div>
                  <div>Ocean Feature: <strong className="text-slate-900 dark:text-slate-100">{pfz.category}</strong></div>
                </div>
                <div className="text-[11px] text-slate-500 font-mono border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between">
                  <span>Source: {pfz.source}</span>
                  <span>Valid Until: {new Date(pfz.valid_until).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Marine Weather Forecasts Panel */}
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <CloudLightning className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Coastal Marine Weather &amp; Sea State
            </h3>
            <span className="text-xs font-mono text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 px-2.5 py-0.5 rounded-full border border-amber-200 dark:border-amber-800 font-semibold">
              IMD Coastal Warning
            </span>
          </div>

          <div className="space-y-3">
            {weatherForecasts.map((wx) => (
              <div key={wx.forecast_id} className="bg-slate-50 dark:bg-navy-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400 font-mono">{wx.forecast_id}</span>
                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                    SEVERITY: {wx.severity}
                  </span>
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white font-sans">{wx.region}</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 font-sans leading-relaxed bg-white dark:bg-navy-900/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  {wx.advisory_text}
                </p>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-slate-500 dark:text-slate-400 text-[10px]">WIND SPEED</div>
                    <div className="text-emerald-700 dark:text-emerald-400 font-bold mt-0.5">{wx.wind_speed_knots} kt</div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-slate-500 dark:text-slate-400 text-[10px]">WAVE HEIGHT</div>
                    <div className="text-sky-700 dark:text-sky-400 font-bold mt-0.5">{wx.wave_height_m} m</div>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-center">
                    <div className="text-slate-500 dark:text-slate-400 text-[10px]">SEA STATE</div>
                    <div className="text-amber-700 dark:text-amber-300 font-bold mt-0.5">{wx.sea_condition}</div>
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
