import React, { useState } from 'react';
import { SosEventRecord } from '../types';
import { AlertOctagon, CheckCircle2, Radio, Send, FileText, Copy, Check } from 'lucide-react';
import { api } from '../services/api';

interface SosIncidentDeskProps {
  events: SosEventRecord[];
  onRefresh: () => void;
  onDispatch?: (boatId: string, event: SosEventRecord) => void;
}

export const SosIncidentDesk: React.FC<SosIncidentDeskProps> = ({ events, onRefresh, onDispatch }) => {
  const [filter, setFilter] = useState<string>('ALL');
  const [selectedEvent, setSelectedEvent] = useState<SosEventRecord | null>(null);
  const [notes, setNotes] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [copiedSitrep, setCopiedSitrep] = useState<boolean>(false);

  const filteredEvents = events.filter((e) => {
    if (filter === 'ALL') return true;
    return e.incident_status === filter;
  });

  const handleUpdateStatus = async (status: 'ACKNOWLEDGED' | 'RESOLVED') => {
    if (!selectedEvent) return;
    setActionLoading(true);
    try {
      await api.updateSosStatus(selectedEvent.event_id, status, notes);
      setNotes('');
      setSelectedEvent(null);
      onRefresh();
    } catch (err: any) {
      alert(`Status update failed: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Generate standardized Indian Coast Guard MRCC SITREP
  const generateSitrep = (evt: SosEventRecord): string => {
    return `====================================================
INDIAN COAST GUARD MRCC SITREP (SAR DISTRESS ALERT)
====================================================
1. INCIDENT ID     : ${evt.event_id}
2. VESSEL ID       : ${evt.boat_id}
3. NATURE OF DISTR : ${evt.emergency_category}
4. POSITION        : ${evt.latitude.toFixed(6)} N, ${evt.longitude.toFixed(6)} E
5. TIME OF INCIDENT: ${new Date(evt.recorded_at).toUTCString()}
6. COMM CHANNEL    : ${evt.delivery_channel}
7. BASE PORT       : Dhakka Fishing Port, Mangalore
8. CURRENT STATUS  : ${evt.incident_status}
9. ACKNOWLEDGED BY : ${evt.acknowledged_by || 'PENDING'}
10. OPS LOG / NOTE : ${evt.resolution_notes || notes || 'Active coordination in progress'}
====================================================`;
  };

  const copySitrep = () => {
    if (!selectedEvent) return;
    const text = generateSitrep(selectedEvent);
    navigator.clipboard.writeText(text);
    setCopiedSitrep(true);
    setTimeout(() => setCopiedSitrep(false), 3000);
  };

  return (
    <div className="space-y-4">
      {/* Top Banner Notice */}
      <div className="p-4 bg-rose-50 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 rounded-xl flex items-center justify-between text-rose-900 dark:text-rose-200 shadow-sm">
        <div className="flex items-center space-x-3.5">
          <div className="w-10 h-10 rounded-lg bg-rose-600 flex items-center justify-center text-white shadow-md shadow-rose-600/30">
            <AlertOctagon className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="font-bold text-sm tracking-wide uppercase">
              Emergency Distress Response Command Desk
            </h3>
            <p className="text-xs text-rose-700 dark:text-rose-300">
              Real-time SOS packets received from boat-side ESP32 via A7670C Cellular &amp; SX1262 LoRa links.
            </p>
          </div>
        </div>
        <div className="text-xs font-mono bg-rose-100 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200 px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 font-semibold">
          STATUS: ACTIVE MONITORING
        </div>
      </div>

      {/* Main Incident Management Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Incident Table */}
        <div className="lg:col-span-2 bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-navy-950/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-300 uppercase">
              Incident Registry ({filteredEvents.length})
            </span>
            <div className="flex space-x-1.5 text-xs font-mono">
              {['ALL', 'ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'].map((s) => (
                <button
                  key={s}
                  onClick={() => setFilter(s)}
                  className={`px-2.5 py-1 rounded-md transition-colors ${
                    filter === s
                      ? 'bg-rose-600 text-white font-bold shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
              <thead className="bg-slate-100/70 dark:bg-navy-950/60 uppercase font-mono text-[11px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3">Event ID</th>
                  <th className="px-4 py-3">Vessel ID</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Coordinates</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                {filteredEvents.map((evt) => {
                  const isSelected = selectedEvent?.event_id === evt.event_id;
                  let badge = (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 dark:bg-rose-950 text-rose-700 dark:text-rose-400 border border-rose-300 dark:border-rose-800 animate-pulse">
                      ACTIVE ALARM
                    </span>
                  );
                  if (evt.incident_status === 'ACKNOWLEDGED') {
                    badge = (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border border-amber-300 dark:border-amber-800">
                        ACKNOWLEDGED
                      </span>
                    );
                  } else if (evt.incident_status === 'RESOLVED') {
                    badge = (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
                        RESOLVED
                      </span>
                    );
                  }

                  return (
                    <tr
                      key={evt.event_id}
                      onClick={() => setSelectedEvent(evt)}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors ${
                        isSelected ? 'bg-rose-50 dark:bg-rose-950/40 border-l-4 border-rose-600' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">{evt.event_id}</td>
                      <td className="px-4 py-3 font-bold text-sky-700 dark:text-sky-400">{evt.boat_id}</td>
                      <td className="px-4 py-3 font-sans text-rose-700 dark:text-rose-300 font-semibold">{evt.emergency_category}</td>
                      <td className="px-4 py-3">{evt.latitude.toFixed(4)}°N, {evt.longitude.toFixed(4)}°E</td>
                      <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">{evt.delivery_channel}</td>
                      <td className="px-4 py-3">{badge}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400">
                        {new Date(evt.recorded_at).toLocaleTimeString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Incident Action Panel */}
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between shadow-sm">
          {selectedEvent ? (
            <div className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400 font-bold uppercase tracking-wider">
                  INCIDENT RESPONSE DETAIL
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white font-sans mt-0.5">{selectedEvent.event_id}</h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">Target Vessel: <strong>{selectedEvent.boat_id}</strong></div>
              </div>

              <div className="space-y-2 text-xs font-mono bg-slate-50 dark:bg-navy-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="flex justify-between"><span className="text-slate-500">Category:</span> <span className="text-rose-600 dark:text-rose-400 font-bold">{selectedEvent.emergency_category}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Latitude:</span> <span className="text-slate-900 dark:text-slate-100 font-semibold">{selectedEvent.latitude.toFixed(6)}°N</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Longitude:</span> <span className="text-slate-900 dark:text-slate-100 font-semibold">{selectedEvent.longitude.toFixed(6)}°E</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Delivery Channel:</span> <span className="text-slate-900 dark:text-slate-100">{selectedEvent.delivery_channel}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Reported Time:</span> <span className="text-slate-900 dark:text-slate-100">{new Date(selectedEvent.recorded_at).toLocaleString()}</span></div>
                {selectedEvent.acknowledged_by && (
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5">
                    <span className="text-slate-500">Acknowledged By:</span>
                    <span className="text-amber-700 dark:text-amber-400 font-semibold">{selectedEvent.acknowledged_by}</span>
                  </div>
                )}
                {selectedEvent.resolved_by && (
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5">
                    <span className="text-slate-500">Resolved By:</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{selectedEvent.resolved_by}</span>
                  </div>
                )}
                {selectedEvent.assigned_icg_asset_id && (
                  <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5 bg-amber-50 dark:bg-amber-950/40 p-2 rounded">
                    <span className="text-amber-800 dark:text-amber-400 font-bold">Assigned ICG Asset:</span>
                    <span className="text-blue-900 dark:text-amber-300 font-bold">{selectedEvent.assigned_icg_asset_id}</span>
                  </div>
                )}
              </div>

              {/* Task ICG Patrol Ship/Boat Button */}
              {onDispatch && selectedEvent.incident_status !== 'RESOLVED' && (
                <button
                  type="button"
                  onClick={() => onDispatch(selectedEvent.boat_id, selectedEvent)}
                  className="w-full py-2.5 bg-blue-900 hover:bg-blue-800 text-white font-bold rounded-lg text-xs transition-all flex items-center justify-center gap-2 shadow-md hover:shadow-lg border border-blue-950"
                >
                  <Send className="w-3.5 h-3.5 text-amber-300" />
                  <span>FORWARD &amp; TASK ICG PATROL ASSET</span>
                </button>
              )}

              {/* Coast Guard SITREP Generator Button */}
              <button
                onClick={copySitrep}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-2 border border-slate-300 dark:border-slate-700 shadow-sm"
              >
                {copiedSitrep ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedSitrep ? 'SITREP Copied to Clipboard!' : 'Copy Coast Guard MRCC SITREP'}
              </button>

              {selectedEvent.incident_status !== 'RESOLVED' && (
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-xs text-slate-600 dark:text-slate-400 font-semibold block mb-1">
                      Action Notes / Search &amp; Rescue Log:
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Enter operational coordination notes or Coast Guard dispatch..."
                      rows={3}
                      className="w-full bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </div>

                  <div className="flex space-x-2">
                    {selectedEvent.incident_status === 'ACTIVE' && (
                      <button
                        disabled={actionLoading}
                        onClick={() => handleUpdateStatus('ACKNOWLEDGED')}
                        className="flex-1 py-2 bg-amber-600 hover:bg-amber-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        Acknowledge &amp; Send ACK
                      </button>
                    )}
                    <button
                      disabled={actionLoading}
                      onClick={() => handleUpdateStatus('RESOLVED')}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Close &amp; Mark Resolved
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
              <AlertOctagon className="w-12 h-12 text-slate-300 dark:text-slate-700 mb-2" />
              <p className="text-xs">Select an SOS incident from the registry to view details and coordinate rescue response.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
