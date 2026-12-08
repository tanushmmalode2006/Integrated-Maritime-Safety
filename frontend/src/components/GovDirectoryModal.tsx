import React from 'react';
import { ExternalLink, X, PhoneCall, Radio, Shield, Globe, Award, Anchor } from 'lucide-react';
import { OfficialIcgCrest, OfficialMinistryLogo } from './OfficialLogos';

interface GovDirectoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const OFFICIAL_GOVT_LINKS = [
  {
    category: 'Central Government & Defence Portals',
    links: [
      {
        name: 'Indian Coast Guard Headquarters (ICG)',
        hindi: 'भारतीय तटरक्षक मुख्यालय',
        url: 'https://indiancoastguard.gov.in',
        description: 'Official apex portal for Indian Coast Guard operations, maritime law enforcement, and MRCC coordination.',
        badge: 'GOV.IN',
      },
      {
        name: 'Ministry of Defence (MoD)',
        hindi: 'रक्षा मंत्रालय',
        url: 'https://mod.gov.in',
        description: 'Government of India Ministry of Defence official administrative portal.',
        badge: 'GOV.IN',
      },
      {
        name: 'National Portal of India',
        hindi: 'भारत का राष्ट्रीय पोर्टल',
        url: 'https://www.india.gov.in',
        description: 'Single-window access to information and services being provided by the Indian Government.',
        badge: 'PORTAL',
      },
    ],
  },
  {
    category: 'Oceanographic, Weather & Port Authorities',
    links: [
      {
        name: 'INCOIS - Marine Weather & PFZ Bulletins',
        hindi: 'भारतीय राष्ट्रीय महासागर सूचना सेवा केंद्र',
        url: 'https://incois.gov.in',
        description: 'Satellite thermal front potential fishing zones, ocean state forecasts, and coastal multi-hazard warning bulletins.',
        badge: 'RESEARCH',
      },
      {
        name: 'IMD Mausam - Coastal Weather & Cyclone Warning',
        hindi: 'भारत मौसम विज्ञान विभाग',
        url: 'https://mausam.imd.gov.in',
        description: 'India Meteorological Department real-time cyclone tracking and sea conditions along the Karnataka coast.',
        badge: 'WEATHER',
      },
      {
        name: 'New Mangalore Port Authority (NMPT)',
        hindi: 'नव मंगलूर पत्तन प्राधिकरण',
        url: 'https://newmangaloreport.gov.in',
        description: 'Navigational channel fairway regulations, commercial anchorage charts, and shipping movement logs.',
        badge: 'PORT',
      },
      {
        name: 'Department of Fisheries, Karnataka',
        hindi: 'मत्स्य पालन विभाग (कर्नाटक)',
        url: 'https://fisheries.karnataka.gov.in',
        description: 'Karnataka Marine Fishing Regulation Act (KMFR 1986), artisanal boat registration, and fishermen welfare schemes.',
        badge: 'STATE',
      },
    ],
  },
  {
    category: 'Academic & Engineering Development Partner',
    links: [
      {
        name: 'The National Institute of Engineering (NIE), Mysuru',
        hindi: 'राष्ट्रीय इंजीनियरिंग संस्थान, मैसूरु',
        url: 'https://nie.ac.in',
        description: 'Department of Electronics and Communication Engineering. Complete hardware-firmware and software design.',
        badge: 'ACADEMIC',
      },
    ],
  },
];

export const GovDirectoryModal: React.FC<GovDirectoryModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col font-sans animate-in fade-in zoom-in-95 duration-200">
        {/* National Tricolor Top Ribbon */}
        <div className="w-full h-1.5 flex">
          <div className="w-1/3 bg-[#FF9933]" />
          <div className="w-1/3 bg-white border-y border-slate-200" />
          <div className="w-1/3 bg-[#138808]" />
        </div>

        {/* Modal Header */}
        <div className="p-5 bg-gradient-to-r from-blue-950 via-blue-900 to-slate-900 text-white flex items-center justify-between border-b border-blue-900">
          <div className="flex items-center space-x-3.5">
            <OfficialIcgCrest size={46} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-amber-300 tracking-wider uppercase">
                  OFFICIAL GOVERNMENT OF INDIA DIRECTORY
                </span>
                <span className="text-xs text-blue-200">|</span>
                <span className="text-[10px] font-bold text-emerald-300 uppercase">
                  VERIFIED PORTAL CONNECTIONS
                </span>
              </div>
              <h2 className="text-base font-bold tracking-tight">
                Indian Coast Guard &amp; Maritime Enclave Network
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Emergency SAR Hotline Banner */}
        <div className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2.5 text-amber-900">
            <PhoneCall className="w-4 h-4 text-rose-600 animate-pulse" />
            <span>
              <strong>MRCC National Maritime Distress Toll-Free Hotline:</strong>
            </span>
            <span className="font-mono font-extrabold text-sm text-rose-700 bg-rose-100 px-2.5 py-0.5 rounded border border-rose-300">
              1554
            </span>
          </div>

          <div className="flex items-center space-x-2 text-slate-700 font-mono text-[11px]">
            <Radio className="w-3.5 h-3.5 text-blue-700" />
            <span>Emergency VHF Marine Distress Calling: <strong>VHF CH 16 (156.800 MHz)</strong></span>
          </div>
        </div>

        {/* Body Link Categories */}
        <div className="p-6 overflow-y-auto space-y-6">
          {OFFICIAL_GOVT_LINKS.map((cat, idx) => (
            <div key={idx} className="space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-950 border-b border-slate-200 pb-1.5 flex items-center justify-between">
                <span>{cat.category}</span>
                <span className="text-[10px] text-slate-400 font-mono font-normal">SECURE HTTPS</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {cat.links.map((link, lIdx) => (
                  <a
                    key={lIdx}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl border border-slate-200 hover:border-blue-600 hover:bg-blue-50/50 transition-all flex flex-col justify-between group shadow-sm bg-slate-50/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div>
                          <div className="font-bold text-xs text-blue-950 group-hover:text-blue-800 transition-colors flex items-center gap-1.5">
                            <span>{link.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                          </div>
                          <div className="text-[11px] text-amber-800 font-medium">{link.hindi}</div>
                        </div>
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 uppercase flex-shrink-0">
                          {link.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1.5 leading-relaxed">
                        {link.description}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-slate-100 text-[10px] font-mono text-blue-700 group-hover:underline">
                      {link.url}
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center space-x-2">
            <Globe className="w-3.5 h-3.5 text-blue-700" />
            <span className="text-[11px]">Links open official Indian Government &amp; Academic domains in new tab</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-blue-900 hover:bg-blue-800 text-white font-semibold text-xs rounded-lg transition-colors"
          >
            Close Directory
          </button>
        </div>
      </div>
    </div>
  );
};
