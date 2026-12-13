import React, { useState, useEffect } from 'react';
import {
  Radio,
  Volume2,
  VolumeX,
  LogOut,
  Building2,
  User,
  ExternalLink,
  PhoneCall,
  BellRing,
  Search,
  Pause,
  Play,
  Globe,
  Shield,
  LifeBuoy,
} from 'lucide-react';
import { IcgOfficer, IcgStation } from '../types';
import {
  OfficialIcgCrest,
  OfficialMinistryLogo,
  OfficialNieLogo,
  OfficialIndiaEmblem,
} from './OfficialLogos';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  activeSosCount: number;
  wsConnected: boolean;
  isAudioMuted: boolean;
  toggleAudio: () => void;
  onTestAudioSiren: () => void;
  activeOfficer: IcgOfficer | null;
  activeStation: IcgStation | null;
  stations: IcgStation[];
  onSelectStation: (stationCode: string) => void;
  onLogout: () => void;
  onOpenGovDirectory: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  activeSosCount,
  wsConnected,
  isAudioMuted,
  toggleAudio,
  onTestAudioSiren,
  activeOfficer,
  activeStation,
  stations,
  onSelectStation,
  onLogout,
  onOpenGovDirectory,
  searchQuery = '',
  onSearchChange,
}) => {
  const [utcTime, setUtcTime] = useState<string>('');
  const [istTime, setIstTime] = useState<string>('');
  const [isTickerPaused, setIsTickerPaused] = useState<boolean>(false);
  const [fontSizeLevel, setFontSizeLevel] = useState<number>(1); // 0 = A-, 1 = A, 2 = A+
  const [langHindi, setLangHindi] = useState<boolean>(false);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setUtcTime(now.toUTCString().replace('GMT', 'UTC'));
      setIstTime(
        now.toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }) + ' IST'
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const navItems = [
    { id: 'map', label: 'Tactical Satellite Map' },
    { id: 'hardware', label: 'Live Hardware Link' },
    { id: 'fleet', label: 'Fleet & ICG Assets' },
    { id: 'playback', label: 'Track Playback' },
    { id: 'sos', label: 'SOS Incident Desk', badge: activeSosCount },
    { id: 'advisories', label: 'Weather & INCOIS PFZ' },
    { id: 'fisherman', label: 'Fisherman View' },
    { id: 'simulator', label: 'Maritime Simulator' },
    { id: 'audit', label: 'Command Audit Logs' },
  ];

  const tickerAlerts = [
    'INCOIS Ocean State Forecast: Moderate sea condition (Beaufort 4) along Karnataka Coast • Wave heights 1.2m - 1.8m',
    'Coast Guard SAR Distress Hotline: 1554 (Toll-Free, 24/7 Watch at MRCC Mumbai / DHQ-3 Ops Room)',
    'Emergency VHF Marine Calling: VHF Channel 16 (156.800 MHz) continuous guard monitored by ICG stations',
    'KMFR Act 1986: Non-mechanized artisanal fishing zone protected up to 12 Nautical Miles',
    'INCOIS Advisory: PFZ thermal front convergence active off New Mangalore & Malpe offshore fairways',
    'ICGS Vikram & ICGS Varaha on active maritime reconnaissance patrol in South Karnataka sector',
  ];

  return (
    <header className="bg-white border-b border-slate-200 select-none shadow-sm font-sans">
      {/* Official Top National Tricolor Ribbon */}
      <div className="w-full h-1.5 flex">
        <div className="w-1/3 bg-[#FF9933]" />
        <div className="w-1/3 bg-white border-y border-slate-200" />
        <div className="w-1/3 bg-[#138808]" />
      </div>

      {/* Topmost Official Government Utility Header (GIGW Compliant) */}
      <div className="px-6 py-1 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between text-[11px] text-slate-700">
        <div className="flex items-center space-x-3">
          <span className="font-extrabold text-[#78350F] uppercase tracking-wide">
            भारत सरकार • GOVERNMENT OF INDIA
          </span>
          <span className="text-slate-300">|</span>
          <span className="font-bold text-[#0B2545] uppercase tracking-wide">
            रक्षा मंत्रालय • MINISTRY OF DEFENCE
          </span>
        </div>

        <div className="flex items-center space-x-4">
          {/* Accessibility Font Size Switcher */}
          <div className="flex items-center space-x-1 font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-slate-300">
            <button
              onClick={() => setFontSizeLevel(0)}
              className={`px-1 rounded hover:bg-slate-100 ${fontSizeLevel === 0 ? 'font-bold text-blue-900 bg-slate-100' : 'text-slate-500'}`}
              title="Decrease Font Size"
            >
              A-
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => setFontSizeLevel(1)}
              className={`px-1 rounded hover:bg-slate-100 ${fontSizeLevel === 1 ? 'font-bold text-blue-900 bg-slate-100' : 'text-slate-500'}`}
              title="Standard Font Size"
            >
              A
            </button>
            <span className="text-slate-300">|</span>
            <button
              onClick={() => setFontSizeLevel(2)}
              className={`px-1 rounded hover:bg-slate-100 ${fontSizeLevel === 2 ? 'font-bold text-blue-900 bg-slate-100' : 'text-slate-500'}`}
              title="Increase Font Size"
            >
              A+
            </button>
          </div>

          {/* Bilingual Language Switcher */}
          <button
            onClick={() => setLangHindi(!langHindi)}
            className="flex items-center space-x-1 px-2 py-0.5 rounded bg-white border border-slate-300 text-blue-950 font-bold hover:bg-slate-50 transition-colors"
          >
            <span>{langHindi ? 'English' : 'हिंदी (Hindi)'}</span>
          </button>

          {/* Time Displays */}
          <div className="hidden md:flex items-center space-x-2 font-mono text-[11px]">
            <span className="text-slate-700 font-semibold">{istTime}</span>
            <span className="text-slate-300">|</span>
            <span className="text-blue-900 font-bold">{utcTime.substring(17, 25)} UTC</span>
          </div>

          {/* Telemetry Live Status */}
          <div className="flex items-center space-x-1.5 bg-white px-2 py-0.5 rounded border border-slate-300">
            <div className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
            <span className="font-bold text-[10px] text-slate-700 font-mono">
              {wsConnected ? 'TELEMETRY LIVE' : 'OFFLINE'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Indian Coast Guard Brand Header Lockup (Matching indiancoastguard.gov.in) */}
      <div className="px-6 py-3 flex flex-wrap items-center justify-between border-b border-slate-200 bg-white gap-4">
        {/* Left: Indian Coast Guard Crest + Official Bilingual Titles */}
        <div className="flex items-center space-x-4">
          <OfficialIcgCrest size={62} />

          <div className="flex flex-col justify-center leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-[#78350F] tracking-wide">
                भारत सरकार
              </span>
              <span className="text-slate-300">|</span>
              <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Government of India
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-black text-[#0B2545] tracking-tight mt-0.5">
              भारतीय तटरक्षक / INDIAN COAST GUARD
            </h1>
            <p className="text-xs text-slate-600 font-semibold tracking-wide">
              Coastal Maritime Surveillance, Boundary Early Warning &amp; Fishermen Safety System (ICG-MCSS)
            </p>
          </div>
        </div>

        {/* Center: Ministry of Defence & NIE Mysuru Partnership Logos */}
        <div className="hidden lg:flex items-center space-x-6 border-l border-r border-slate-200 px-6">
          <div className="flex items-center space-x-2.5">
            <OfficialMinistryLogo height={48} />
          </div>

          <div className="flex items-center space-x-2.5">
            <OfficialNieLogo size={46} />
            <div className="text-left leading-tight">
              <span className="block text-[11px] font-extrabold text-[#0B2545]">
                The National Institute of Engineering, Mysuru
              </span>
              <span className="block text-[10px] text-slate-500 font-medium">
                Dept. of ECE • Academic &amp; Engineering Partner
              </span>
              <span className="text-[9px] text-sky-800 font-bold uppercase tracking-wider">
                Field Validated @ ICGS Vikram &amp; Dhakka Port
              </span>
            </div>
          </div>
        </div>

        {/* Right: Operational Controls, Station Selector & Officer Desk */}
        <div className="flex items-center flex-wrap gap-2.5 text-xs font-mono">
          {/* Official Govt Portals Quick Link */}
          <button
            onClick={onOpenGovDirectory}
            title="Open Directory of Official Government & Defence Portals"
            className="flex items-center space-x-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded-lg px-3 py-1.5 text-blue-900 font-bold transition-colors shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5 text-blue-800" />
            <span className="text-[11px]">GOVT DIRECTORY</span>
          </button>

          {/* 1554 SAR Toll-Free Hotline */}
          <div className="flex items-center space-x-1.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-lg px-2.5 py-1.5 shadow-sm">
            <PhoneCall className="w-3.5 h-3.5 text-rose-600 animate-pulse" />
            <span className="text-[11px] font-bold">MRCC: 1554</span>
          </div>

          {/* Ground Station Dropdown */}
          <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 shadow-sm">
            <Building2 className="w-3.5 h-3.5 text-blue-800 flex-shrink-0" />
            <select
              value={activeStation?.station_code || ''}
              onChange={(e) => onSelectStation(e.target.value)}
              className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
            >
              {stations.map((s) => (
                <option key={s.station_code} value={s.station_code}>
                  {s.city} ({s.command_level === 'REGIONAL_COMMAND' ? 'RHQ' : s.station_code.includes('DHQ') ? 'DHQ' : 'ICGS'})
                </option>
              ))}
            </select>
          </div>

          {/* Officer Session Profile */}
          {activeOfficer && (
            <div className="flex items-center space-x-2 bg-blue-50 border border-blue-200 rounded-lg px-2.5 py-1.5 shadow-sm text-slate-800">
              <User className="w-3.5 h-3.5 text-blue-800" />
              <div className="flex flex-col text-left leading-tight">
                <span className="font-bold text-[11px] text-blue-950">
                  {activeOfficer.rank} {activeOfficer.full_name}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {activeOfficer.service_number}
                </span>
              </div>
              <button
                onClick={onLogout}
                title="Sign Out / Switch Ground Station"
                className="ml-1 p-1 hover:bg-blue-100 rounded text-slate-500 hover:text-rose-700 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Audio Siren Mute & Test Button */}
          <div className="flex items-center space-x-1 bg-white border border-slate-300 rounded-lg p-1 shadow-sm">
            <button
              onClick={toggleAudio}
              title={isAudioMuted ? 'Unmute Emergency Siren' : 'Mute Emergency Siren'}
              className={`p-1.5 rounded-md transition-colors ${
                isAudioMuted
                  ? 'bg-slate-100 text-slate-400'
                  : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
              }`}
            >
              {isAudioMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              onClick={onTestAudioSiren}
              title="Test Maritime DSC / SAR Dual-Tone Siren Sound"
              className="px-2 py-1 text-[10px] font-bold uppercase rounded bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 transition-colors flex items-center gap-1"
            >
              <BellRing className="w-3 h-3 text-amber-600" />
              <span>Test Siren</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Government Navigation Bar (Deep Navy Theme Matching indiancoastguard.gov.in) */}
      <div className="px-6 flex items-center justify-between bg-[#0B2545] text-white">
        <nav className="flex space-x-1 overflow-x-auto py-0">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`px-4 py-3 text-xs font-bold tracking-wide uppercase transition-all border-b-2 flex items-center gap-2 whitespace-nowrap ${
                activeTab === item.id
                  ? 'border-amber-400 text-amber-300 bg-white/10'
                  : 'border-transparent text-slate-200 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.label}
              {Boolean(item.badge && item.badge > 0) && (
                <span className="px-1.5 py-0.2 text-[10px] bg-rose-600 text-white rounded-full font-bold animate-pulse">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Search Bar Input (Matching Government Header) */}
        <div className="hidden md:flex items-center space-x-2 pl-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search vessel, MMSI, alert..."
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              className="bg-white/10 text-white placeholder-slate-300 text-xs rounded-lg pl-8 pr-3 py-1.5 border border-white/20 focus:outline-none focus:bg-white focus:text-slate-900 focus:placeholder-slate-400 w-56 transition-all"
            />
            <Search className="w-3.5 h-3.5 text-slate-300 absolute left-2.5 top-2 pointer-events-none" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-400 text-[#0B2545] text-xs font-extrabold font-serif shadow-sm">
            <span>वयम् रक्षामः</span>
          </div>
        </div>
      </div>

      {/* Operational Ticker / Marquee Banner (Replicating Official Indian Coast Guard Portal) */}
      <div className="bg-[#EBF3FC] border-b border-blue-200 px-6 py-2 flex items-center justify-between gap-4 text-xs font-sans">
        <div className="flex items-center space-x-2.5 flex-shrink-0">
          <span className="bg-[#0B2545] text-white font-extrabold text-[11px] px-2.5 py-0.5 rounded tracking-wide uppercase flex items-center gap-1">
            <span>📢 Latest Updates:</span>
          </span>
        </div>

        {/* Marquee Content */}
        <div className="overflow-hidden whitespace-nowrap flex-1 relative">
          <div
            className={`inline-block text-[#0B2545] font-medium transition-all ${
              isTickerPaused ? '' : 'animate-marquee'
            }`}
          >
            {tickerAlerts.map((alert, idx) => (
              <span key={idx} className="mr-8 inline-flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-700 inline-block" />
                <span>{alert}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Ticker Play / Pause Toggle */}
        <button
          onClick={() => setIsTickerPaused(!isTickerPaused)}
          title={isTickerPaused ? 'Resume Updates Ticker' : 'Pause Updates Ticker'}
          className="p-1 rounded bg-white hover:bg-blue-100 text-[#0B2545] border border-blue-200 transition-colors flex-shrink-0"
        >
          {isTickerPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};

