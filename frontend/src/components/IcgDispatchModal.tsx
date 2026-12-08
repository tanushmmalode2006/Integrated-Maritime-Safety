import React, { useState, useMemo } from 'react';
import {
  Shield,
  Radio,
  Navigation,
  Send,
  X,
  Clock,
  Compass,
  CheckCircle2,
  AlertOctagon,
  Anchor,
  Plane,
} from 'lucide-react';
import { BoatRecord, IcgPatrolAsset, IcgOfficer, IcgStation, SosEventRecord } from '../types';
import { api } from '../services/api';

interface IcgDispatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetBoat: BoatRecord | null;
  incident?: SosEventRecord | null;
  activeOfficer: IcgOfficer | null;
  activeStation: IcgStation | null;
  assets: IcgPatrolAsset[];
  onDispatchComplete: (asset: IcgPatrolAsset) => void;
}

// Calculate Haversine distance in km
function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return parseFloat((R * c).toFixed(1));
}

export const IcgDispatchModal: React.FC<IcgDispatchModalProps> = ({
  isOpen,
  onClose,
  targetBoat,
  incident,
  activeOfficer,
  activeStation,
  assets,
  onDispatchComplete,
}) => {
  const [selectedAssetId, setSelectedAssetId] = useState<string>(
    assets[0]?.asset_id || 'ASSET_ICGS_VIKRAM'
  );
  const [selectedPreset, setSelectedPreset] = useState<string>('SAR');
  const [taskingOrder, setTaskingOrder] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string>('');

  const targetLat = targetBoat?.latest_position?.latitude || 12.85;
  const targetLon = targetBoat?.latest_position?.longitude || 74.65;

  // Ranked assets by proximity to the target distressed vessel
  const rankedAssets = useMemo(() => {
    return assets.map((asset) => {
      const distKm = calculateDistanceKm(asset.latitude, asset.longitude, targetLat, targetLon);
      const distNm = parseFloat((distKm * 0.539957).toFixed(1));
      const speedKmh = (asset.max_speed_knots || 25) * 1.852;
      const etaMin = Math.max(2, Math.round((distKm / speedKmh) * 60));
      return {
        ...asset,
        distKm,
        distNm,
        etaMin,
      };
    }).sort((a, b) => a.distKm - b.distKm);
  }, [assets, targetLat, targetLon]);

  const selectedAsset = rankedAssets.find((a) => a.asset_id === selectedAssetId) || rankedAssets[0];

  // Presets
  const PRESET_DIRECTIVES = [
    {
      id: 'SAR',
      title: 'SAR Distress Intercept',
      desc: 'Immediate Search & Rescue, medical triage, and emergency boat towing.',
      generateText: (vessel: string, asset: string, eta: number) =>
        `IMMEDIATE SAR ACTION ORDER: ${asset} to proceed at maximum speed to intercept vessel ${vessel}. ETA ~${eta} mins. Establish communication on Marine VHF Ch 16 (156.800 MHz). Render medical assistance and secure vessel safety. Report on-scene conditions to DHQ-3 Ops Room.`,
    },
    {
      id: 'BORDER_ESCORT',
      title: 'Border Warning & Escort',
      desc: 'Halt vessel approaching maritime boundary and escort to safe coastal zone.',
      generateText: (vessel: string, asset: string, eta: number) =>
        `BORDER SECURITY INTERCEPT: ${asset} task to intercept vessel ${vessel} approaching sensitive maritime boundary. Transmit loudhailer / VHF warning. Escort vessel eastward back into safe artisanal coastal zone. Log master details.`,
    },
    {
      id: 'FAIRWAY_CLEARANCE',
      title: 'Commercial Fairway Clearance',
      desc: 'Clear vessel from NMPT high-risk shipping lane to prevent cargo collision.',
      generateText: (vessel: string, asset: string, eta: number) =>
        `COLLISION HAZARD INTERCEPT: Vessel ${vessel} is encroaching NMPT deep-draft shipping fairway. ${asset} to intercept and direct vessel clear of inbound container traffic immediately.`,
    },
  ];

  // Update order text when asset or preset changes
  React.useEffect(() => {
    if (!targetBoat || !selectedAsset) return;
    const directive = PRESET_DIRECTIVES.find((d) => d.id === selectedPreset) || PRESET_DIRECTIVES[0];
    setTaskingOrder(directive.generateText(targetBoat.name, selectedAsset.name, selectedAsset.etaMin));
  }, [selectedAssetId, selectedPreset, targetBoat]);

  if (!isOpen || !targetBoat) return null;

  const handleDispatch = async () => {
    setIsSubmitting(true);
    setSuccessMessage('');
    try {
      const officerName = activeOfficer
        ? `${activeOfficer.rank} ${activeOfficer.full_name} (${activeOfficer.service_number})`
        : 'Commandant R. K. Sharma (ICG-04812-M)';

      const res = await api.dispatchIcgAsset({
        asset_id: selectedAsset.asset_id,
        target_boat_id: targetBoat.boat_id,
        incident_id: incident?.event_id || '',
        tasking_order: taskingOrder,
        officer_name: officerName,
      });

      setSuccessMessage(res.message);
      setTimeout(() => {
        onDispatchComplete(res.asset);
        onClose();
      }, 1800);
    } catch (err: any) {
      alert(`Dispatch failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* National Tricolor Top Strip */}
        <div className="w-full h-1.5 flex">
          <div className="w-1/3 bg-[#FF9933]" />
          <div className="w-1/3 bg-white border-y border-slate-200" />
          <div className="w-1/3 bg-[#138808]" />
        </div>

        {/* Modal Header */}
        <div className="p-5 bg-blue-950 text-white flex items-center justify-between border-b border-blue-900">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-lg bg-blue-900 border border-amber-400 flex items-center justify-center text-amber-300 shadow">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-amber-300 tracking-wider uppercase">
                  INDIAN COAST GUARD • MRCC TACTICAL DESK
                </span>
                <span className="text-xs text-blue-300 font-mono">
                  [{activeStation?.city || 'DHQ-3 New Mangalore'}]
                </span>
              </div>
              <h2 className="text-base font-bold tracking-tight">
                Forward Action Order to ICG Patrol Asset
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-blue-900 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-800 text-xs">
          {successMessage ? (
            <div className="p-6 bg-emerald-50 border border-emerald-300 rounded-xl text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-base font-bold text-emerald-900 uppercase">
                Action Order Successfully Transmitted
              </h3>
              <p className="text-xs text-emerald-800 max-w-lg mx-auto">{successMessage}</p>
              <div className="font-mono text-[11px] text-emerald-700">
                Intercept vector plotted on Tactical Satellite Map. Asset status: TASKED_INTERCEPT
              </div>
            </div>
          ) : (
            <>
              {/* Target Distressed Vessel Summary Card */}
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-sm">
                    <AlertOctagon className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">{targetBoat.name}</span>
                      <span className="font-mono text-[11px] text-rose-700 font-bold bg-rose-100 px-2 py-0.5 rounded">
                        {targetBoat.boat_id}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Registration: <strong className="font-mono">{targetBoat.registration_number}</strong> • Base Port: {targetBoat.base_port}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right font-mono text-[11px] bg-white sm:bg-transparent p-2 sm:p-0 rounded-lg border sm:border-0 border-rose-200">
                  <span className="text-slate-500 block text-[10px]">CURRENT TARGET COORDINATES:</span>
                  <span className="font-bold text-slate-900">
                    {targetLat.toFixed(5)}°N, {targetLon.toFixed(5)}°E
                  </span>
                </div>
              </div>

              {/* Asset Selection Grid */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-2 flex items-center justify-between">
                  <span>Select Nearest Coast Guard Patrol Asset to Intercept:</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    Sorted by proximity &amp; calculated ETA
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rankedAssets.map((asset) => {
                    const isSelected = selectedAsset.asset_id === asset.asset_id;
                    const isAir = asset.asset_type === 'AIR_DORNIER';
                    return (
                      <div
                        key={asset.asset_id}
                        onClick={() => setSelectedAssetId(asset.asset_id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20 shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center space-x-2">
                            {isAir ? (
                              <Plane className="w-4 h-4 text-purple-600" />
                            ) : (
                              <Anchor className="w-4 h-4 text-blue-700" />
                            )}
                            <span className="font-bold text-slate-900 text-xs">{asset.name}</span>
                          </div>
                          <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                            {asset.pennant_number}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1 mt-2 text-[11px] font-mono text-slate-600 bg-white/80 p-1.5 rounded border border-slate-100">
                          <div>
                            <span className="text-[9px] text-slate-400 block uppercase">Distance</span>
                            <span className="font-bold text-slate-800">{asset.distNm} NM</span>
                            <span className="text-[10px] text-slate-400"> ({asset.distKm} km)</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 block uppercase">Flank Speed</span>
                            <span className="font-bold text-blue-800">{asset.max_speed_knots} kts</span>
                          </div>
                          <div>
                            <span className="text-[9px] text-slate-400 block uppercase">ETA to Scene</span>
                            <span className="font-bold text-emerald-700">{asset.etaMin} mins</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Operational Directives Presets */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  Select Mission Directive Template:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {PRESET_DIRECTIVES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedPreset(d.id)}
                      className={`text-left p-2.5 rounded-lg border text-xs transition-all ${
                        selectedPreset === d.id
                          ? 'border-blue-600 bg-blue-50/80 font-bold text-blue-950 shadow-sm'
                          : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="font-bold mb-0.5">{d.title}</div>
                      <div className="text-[10px] text-slate-500 font-normal leading-tight">{d.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Editable Official Order Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-blue-700" />
                    Coast Guard Tasking Directive (VHF Ch 16 / Sat Link)
                  </label>
                  <span className="text-[10px] font-mono text-slate-400">
                    SOP REF: ICG-SOP-SAR-2026
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={taskingOrder}
                  onChange={(e) => setTaskingOrder(e.target.value)}
                  className="w-full text-xs font-mono p-3 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                />
              </div>

              {/* Authorizing Officer Stamping */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between text-xs gap-2">
                <div className="flex items-center space-x-2">
                  <span className="font-bold text-slate-700">Authorizing Ground Officer:</span>
                  <span className="font-semibold text-blue-900">
                    {activeOfficer
                      ? `${activeOfficer.rank} ${activeOfficer.full_name}`
                      : 'Commandant R. K. Sharma'}
                  </span>
                  <span className="font-mono text-slate-500 text-[11px]">
                    ({activeOfficer?.service_number || 'ICG-04812-M'})
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono">
                  RADIO: VHF CH 16 (156.800 MHz)
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        {!successMessage && (
          <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDispatch}
              disabled={isSubmitting}
              className="py-2.5 px-5 bg-blue-900 hover:bg-blue-800 text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-md hover:shadow-lg transition-all flex items-center space-x-2 disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>TRANSMITTING ORDER...</span>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>TRANSMIT INTERCEPT ORDER TO {selectedAsset.name}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
