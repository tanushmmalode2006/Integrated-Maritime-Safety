import React, { useState } from 'react';
import { BoatRecord, IcgPatrolAsset } from '../types';
import {
  Ship,
  Radio,
  AlertTriangle,
  ShieldCheck,
  Battery,
  Navigation,
  Search,
  Filter,
  Anchor,
  Plane,
  Send,
  Clock,
} from 'lucide-react';

interface BoatListProps {
  boats: BoatRecord[];
  icgAssets?: IcgPatrolAsset[];
  onSelectBoat: (boat: BoatRecord) => void;
  onDispatchBoat?: (boat: BoatRecord) => void;
  selectedBoatId?: string;
}

export const BoatList: React.FC<BoatListProps> = ({
  boats,
  icgAssets = [],
  onSelectBoat,
  onDispatchBoat,
  selectedBoatId,
}) => {
  const [activeView, setActiveView] = useState<'FLEET' | 'ICG_ASSETS'>('FLEET');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const filteredBoats = boats.filter((b) => {
    const matchesSearch =
      b.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.boat_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      b.owner_name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'ALL' || b.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm font-sans">
      {/* Top Toggle: Fishing Fleet vs ICG Patrol Fleet */}
      <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="flex bg-slate-200/70 p-1 rounded-lg">
            <button
              onClick={() => setActiveView('FLEET')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                activeView === 'FLEET'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Ship className="w-3.5 h-3.5" />
              <span>Fishing Fleet ({boats.length})</span>
            </button>
            <button
              onClick={() => setActiveView('ICG_ASSETS')}
              className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                activeView === 'ICG_ASSETS'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 text-amber-400" />
              <span>ICG Patrol Fleet ({icgAssets.length})</span>
            </button>
          </div>
        </div>

        {activeView === 'FLEET' && (
          <div className="flex items-center space-x-2">
            {/* Search Box */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search vessel or owner..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-600 w-48 font-medium"
              />
            </div>

            {/* Category Filter */}
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 font-sans focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="ALL">All Boat Types</option>
              <option value="TRADITIONAL_MOTORIZED">Traditional Motorized</option>
              <option value="MECHANIZED_TRAWLER">Mechanized Trawler</option>
              <option value="GILLNETTER">Gillnetter</option>
              <option value="FIBER_BOAT">Fiber Boat</option>
            </select>
          </div>
        )}
      </div>

      {/* VIEW 1: Monitored Fishing Fleet Table */}
      {activeView === 'FLEET' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-100 uppercase font-mono text-[11px] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Boat ID</th>
                <th className="px-4 py-3">Vessel Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Owner / Contact</th>
                <th className="px-4 py-3">Coordinates</th>
                <th className="px-4 py-3">Speed</th>
                <th className="px-4 py-3">Battery</th>
                <th className="px-4 py-3">Zone State</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {filteredBoats.map((boat) => {
                const pos = boat.latest_position;
                const isSelected = boat.boat_id === selectedBoatId;

                let statusBadge = (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                    SAFE ZONE
                  </span>
                );

                if (!pos || !pos.gps_valid) {
                  statusBadge = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-300">
                      GPS LOST
                    </span>
                  );
                } else if (pos.boundary_status === 'CRITICAL_RED') {
                  statusBadge = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-300 animate-pulse">
                      BORDER BREACH
                    </span>
                  );
                } else if (pos.boundary_status === 'APPROACHING_YELLOW') {
                  statusBadge = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-300">
                      APPROACHING
                    </span>
                  );
                }

                const isCritical = pos && (pos.boundary_status === 'CRITICAL_RED' || pos.boundary_status === 'APPROACHING_YELLOW');

                return (
                  <tr
                    key={boat.boat_id}
                    onClick={() => onSelectBoat(boat)}
                    className={`hover:bg-slate-50 cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/70 border-l-4 border-blue-900' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-bold text-blue-900">
                      <div className="flex items-center gap-1.5">
                        <span>{boat.boat_id}</span>
                        {(boat.boat_id === 'LIVE_HW_01' || boat.category === 'LIVE_ESP32_HARDWARE') && (
                          <span className="px-1.5 py-0.2 rounded bg-cyan-100 text-cyan-800 border border-cyan-300 text-[9px] font-extrabold">
                            📡 LIVE HW
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-sans font-semibold text-slate-900">
                      {boat.name}
                      <div className="text-[10px] text-slate-400 font-mono">{boat.registration_number}</div>
                    </td>
                    <td className="px-4 py-3 font-sans text-slate-600">{boat.category}</td>
                    <td className="px-4 py-3 font-sans">
                      <div className="text-slate-800 font-medium">{boat.owner_name}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{boat.owner_phone}</div>
                    </td>
                    <td className="px-4 py-3">
                      {pos && pos.gps_valid ? (
                        <span>
                          {pos.latitude.toFixed(4)}°N, {pos.longitude.toFixed(4)}°E
                        </span>
                      ) : (
                        <span className="text-slate-400">No Fix</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {pos && pos.gps_valid ? `${pos.speed_knots} kt` : '-'}
                    </td>
                    <td className="px-4 py-3 text-emerald-700 font-bold">
                      {pos?.battery_pct ? `${pos.battery_pct}%` : '-'}
                    </td>
                    <td className="px-4 py-3">{statusBadge}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end space-x-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBoat(boat);
                          }}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[11px] font-sans font-medium transition-colors border border-slate-300"
                        >
                          Telemetry
                        </button>
                        {isCritical && onDispatchBoat && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDispatchBoat(boat);
                            }}
                            className="px-2.5 py-1 bg-blue-900 hover:bg-blue-800 text-white rounded text-[11px] font-sans font-semibold transition-colors flex items-center gap-1 shadow-sm"
                          >
                            <Send className="w-3 h-3 text-amber-300" />
                            <span>Task ICG</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* VIEW 2: Indian Coast Guard Active Patrol Fleet */
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-100 uppercase font-mono text-[11px] text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Pennant No.</th>
                <th className="px-4 py-3">Vessel / Aircraft Name</th>
                <th className="px-4 py-3">Class / Type</th>
                <th className="px-4 py-3">Home Ground Base</th>
                <th className="px-4 py-3">Patrol Coordinates</th>
                <th className="px-4 py-3">Current Speed</th>
                <th className="px-4 py-3">Max Flank Speed</th>
                <th className="px-4 py-3">Operational State</th>
                <th className="px-4 py-3 text-right">Mission Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {icgAssets.map((asset) => {
                const isAir = asset.asset_type === 'AIR_DORNIER';
                const isTasked = asset.operational_status === 'TASKED_INTERCEPT';

                let statePill = (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-900 border border-blue-200">
                    {asset.operational_status}
                  </span>
                );

                if (isTasked) {
                  statePill = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300 animate-pulse">
                      TASKED INTERCEPT
                    </span>
                  );
                } else if (asset.operational_status === 'STANDBY_READY') {
                  statePill = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                      STANDBY READY
                    </span>
                  );
                }

                return (
                  <tr key={asset.asset_id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-bold text-blue-900">{asset.pennant_number}</td>
                    <td className="px-4 py-3 font-sans font-bold text-slate-900 flex items-center gap-2">
                      {isAir ? (
                        <Plane className="w-4 h-4 text-purple-600 flex-shrink-0" />
                      ) : (
                        <Anchor className="w-4 h-4 text-blue-900 flex-shrink-0" />
                      )}
                      <span>{asset.name}</span>
                    </td>
                    <td className="px-4 py-3 font-sans text-slate-600">{asset.asset_type}</td>
                    <td className="px-4 py-3 font-sans text-slate-700 font-medium">{asset.base_station_code}</td>
                    <td className="px-4 py-3">
                      {asset.latitude.toFixed(4)}°N, {asset.longitude.toFixed(4)}°E
                    </td>
                    <td className="px-4 py-3 font-semibold text-blue-800">{asset.speed_knots} kts</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{asset.max_speed_knots} kts</td>
                    <td className="px-4 py-3">{statePill}</td>
                    <td className="px-4 py-3 text-right">
                      {asset.current_mission ? (
                        <span className="text-[11px] text-amber-800 font-bold bg-amber-50 px-2 py-1 rounded border border-amber-200">
                          Intercepting {asset.current_mission.target_boat_id} (ETA ~{asset.current_mission.eta_minutes}m)
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px]">Routine Patrol</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
