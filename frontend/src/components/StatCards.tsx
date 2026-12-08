import React from 'react';
import { DashboardSummary } from '../types';
import { Ship, Radio, AlertOctagon, ShieldAlert, Fish, CloudLightning } from 'lucide-react';

interface StatCardsProps {
  summary: DashboardSummary | null;
}

export const StatCards: React.FC<StatCardsProps> = ({ summary }) => {
  if (!summary) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-4">
      {/* 1. Total Registered Fleet */}
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Registered Fleet</span>
          <div className="p-1 rounded-md bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400">
            <Ship className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="text-2xl font-bold text-slate-900 dark:text-white">{summary.totalRegisteredBoats}</span>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{summary.liveBoats} Active Live</span>
        </div>
      </div>

      {/* 2. Signal Freshness */}
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Signal Freshness</span>
          <div className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
            <Radio className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{summary.liveBoats}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {summary.recentlyReportedBoats} Rec / {summary.staleBoats} Stale
          </span>
        </div>
      </div>

      {/* 3. Approaching Boundary (Yellow Caution) */}
      <div className={`rounded-xl p-4 flex flex-col justify-between shadow-sm transition-all ${
        summary.approachingBoundaryCount > 0
          ? 'bg-amber-50/80 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80'
          : 'bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800'
      }`}>
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Border Caution</span>
          <div className="p-1 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-600 dark:text-amber-400">
            <AlertOctagon className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className={`text-2xl font-bold ${summary.approachingBoundaryCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-800 dark:text-slate-200'}`}>
            {summary.approachingBoundaryCount}
          </span>
          <span className="text-xs text-amber-700 dark:text-amber-300 font-semibold">&lt;1000m Buffer</span>
        </div>
      </div>

      {/* 4. Critical Boundary Breach (Red Alert) */}
      <div className={`rounded-xl p-4 flex flex-col justify-between shadow-sm transition-all ${
        summary.criticalBoundaryCount > 0
          ? 'bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 animate-pulse'
          : 'bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800'
      }`}>
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Border Breach</span>
          <div className="p-1 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className={`text-2xl font-bold ${summary.criticalBoundaryCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'}`}>
            {summary.criticalBoundaryCount}
          </span>
          <span className="text-xs text-rose-700 dark:text-rose-300 font-bold">Exclusion Line</span>
        </div>
      </div>

      {/* 5. Active SOS Emergency */}
      <div className={`rounded-xl p-4 flex flex-col justify-between shadow-sm transition-all ${
        summary.activeSosIncidents > 0
          ? 'bg-rose-100/90 dark:bg-rose-950/80 border-2 border-rose-500 animate-pulse'
          : 'bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800'
      }`}>
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Active SOS Alarms</span>
          <div className="p-1 rounded-md bg-rose-200 dark:bg-rose-900 text-rose-700 dark:text-rose-300 animate-bounce">
            <AlertOctagon className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className={`text-2xl font-bold ${summary.activeSosIncidents > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-800 dark:text-slate-200'}`}>
            {summary.activeSosIncidents}
          </span>
          <span className="text-xs text-rose-700 dark:text-rose-300 font-bold">Incident Desk</span>
        </div>
      </div>

      {/* 6. Potential Fishing Zone (PFZ) & Weather Status */}
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between shadow-sm hover:shadow transition-shadow">
        <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs">
          <span className="font-semibold uppercase tracking-wider">Advisory Feed</span>
          <div className="p-1 rounded-md bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400">
            <Fish className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 flex items-baseline justify-between">
          <span className="text-2xl font-bold text-cyan-600 dark:text-cyan-400">{summary.pfzAdvisoriesCount}</span>
          <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
            <CloudLightning className="w-3.5 h-3.5" /> WX: {summary.weatherAlertLevel}
          </span>
        </div>
      </div>
    </div>
  );
};
