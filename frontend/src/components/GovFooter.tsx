import React, { useState } from 'react';
import {
  OfficialIcgCrest,
  OfficialMinistryLogo,
  OfficialNieLogo,
} from './OfficialLogos';
import {
  PhoneCall,
  Shield,
  Globe,
  Radio,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ChevronRight as ArrowRightIcon,
  Twitter,
  Facebook,
  Instagram,
  Youtube,
} from 'lucide-react';

interface GovFooterProps {
  onOpenDirectory: () => void;
}

export const GovFooter: React.FC<GovFooterProps> = ({ onOpenDirectory }) => {
  const [carouselIndex, setCarouselIndex] = useState(0);

  const initiatives = [
    {
      title: 'ECHS',
      subtitle: 'Ex-Servicemen Contributory Health Scheme',
      badge: 'DEFENCE',
      color: 'border-blue-500 text-blue-900',
    },
    {
      title: 'NVSP',
      subtitle: 'राष्ट्रीय मतदाता सेवा पोर्टल • Election Commission of India',
      badge: 'GOV.IN',
      color: 'border-amber-500 text-amber-900',
    },
    {
      title: 'india.gov.in',
      subtitle: 'The National Portal of India • Single Window Access',
      badge: 'NATIONAL',
      color: 'border-orange-500 text-orange-900',
    },
    {
      title: 'Har Ghar Tiranga',
      subtitle: 'हर घर तिरंगा • Azadi Ka Amrit Mahotsav',
      badge: 'CULTURE',
      color: 'border-emerald-500 text-emerald-900',
    },
    {
      title: 'Beti Bachao Beti Padhao',
      subtitle: 'बेटी बचाओ, बेटी पढ़ाओ • Women & Child Development',
      badge: 'WELFARE',
      color: 'border-rose-500 text-rose-900',
    },
    {
      title: 'NIE Mysuru - ECE',
      subtitle: 'The National Institute of Engineering • Hardware & AI R&D',
      badge: 'ACADEMIC',
      color: 'border-indigo-500 text-indigo-900',
    },
    {
      title: 'Digital India',
      subtitle: 'डिजिटल भारत • Power To Empower',
      badge: 'DIGITAL',
      color: 'border-sky-500 text-sky-900',
    },
    {
      title: 'Make in India',
      subtitle: 'आत्मनिर्भर भारत • Indigenous Maritime Tech',
      badge: 'DEFENCE',
      color: 'border-teal-500 text-teal-900',
    },
  ];

  const handlePrev = () => {
    setCarouselIndex((prev) => (prev === 0 ? initiatives.length - 4 : prev - 1));
  };

  const handleNext = () => {
    setCarouselIndex((prev) => (prev >= initiatives.length - 4 ? 0 : prev + 1));
  };

  return (
    <footer className="mt-12 select-none font-sans">
      {/* 1. Indian Government Partner Initiatives Carousel (Matching indiancoastguard.gov.in) */}
      <div className="bg-slate-100 py-6 border-t border-b border-slate-300">
        <div className="max-w-[1740px] mx-auto px-6 relative">
          <div className="flex items-center justify-between mb-3 px-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              National Maritime &amp; Government Initiatives
            </span>
            <div className="flex items-center space-x-1">
              <button
                onClick={handlePrev}
                className="w-7 h-7 rounded-full bg-white border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                title="Previous Initiatives"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNext}
                className="w-7 h-7 rounded-full bg-white border border-slate-300 flex items-center justify-center text-slate-600 hover:bg-slate-50 transition-colors shadow-sm"
                title="Next Initiatives"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {initiatives.slice(carouselIndex, carouselIndex + 6).map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl border border-slate-200 p-3 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-blue-400 transition-all text-center min-h-[96px]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {item.badge}
                  </span>
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                </div>
                <div className="my-1.5">
                  <div className="font-extrabold text-xs text-[#0B2545]">{item.title}</div>
                  <div className="text-[10px] text-slate-500 line-clamp-1 mt-0.5 leading-snug">
                    {item.subtitle}
                  </div>
                </div>
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Main Deep Navy Footer (Exact Layout from official indiancoastguard.gov.in) */}
      <div className="bg-[#0C2340] text-slate-200">
        {/* National Tricolor Line */}
        <div className="w-full h-1 flex">
          <div className="w-1/3 bg-[#FF9933]" />
          <div className="w-1/3 bg-white" />
          <div className="w-1/3 bg-[#138808]" />
        </div>

        <div className="max-w-[1740px] mx-auto px-6 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Useful Links Columns (Spans 8 columns on large screens) */}
            <div className="lg:col-span-8">
              <h4 className="font-black text-sm text-white uppercase tracking-wider mb-4 border-b border-slate-700/80 pb-2">
                USEFUL LINKS
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-300">
                {/* Column 1 */}
                <ul className="space-y-2">
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Accessibility Statement</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Terms and Conditions</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Photo Gallery</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Disclaimer</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Sitemap</span>
                    </a>
                  </li>
                  <li>
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-500" />
                      <span>Cookie Settings</span>
                    </span>
                  </li>
                </ul>

                {/* Column 2 */}
                <ul className="space-y-2">
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Privacy Policy</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Terms of Use</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Feedback</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Hyperlink Policy</span>
                    </a>
                  </li>
                  <li>
                    <button
                      onClick={onOpenDirectory}
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5 text-left text-amber-200"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-amber-400" />
                      <span>Official Govt Directory</span>
                    </button>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Contact Us</span>
                    </a>
                  </li>
                </ul>

                {/* Column 3 */}
                <ul className="space-y-2">
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Security Policy</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Help</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Copyright Policy</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://indiancoastguard.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
                      <span>Website Policies</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://incois.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5 text-sky-300"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-sky-400" />
                      <span>INCOIS Ocean Advisory</span>
                    </a>
                  </li>
                  <li>
                    <a
                      href="https://mausam.imd.gov.in"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-amber-300 transition-colors flex items-center gap-1.5 text-emerald-300"
                    >
                      <ArrowRightIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>IMD Mausam Coastal Radar</span>
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            {/* Right: Subscribe for Updates, Social Handles & india.gov.in badge */}
            <div className="lg:col-span-4 space-y-5">
              <div>
                <h4 className="font-black text-sm text-white uppercase tracking-wider mb-3 border-b border-slate-700/80 pb-2">
                  SUBSCRIBE FOR UPDATES
                </h4>
                {/* Social media handles from indiancoastguard.gov.in */}
                <div className="flex items-center space-x-3 mb-4">
                  <a
                    href="https://x.com/IndiaCoastGuard"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors border border-slate-700"
                    title="Follow on X (Twitter)"
                  >
                    <Twitter className="w-4 h-4" />
                  </a>
                  <a
                    href="https://www.facebook.com/IndianCoastGuard/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors border border-slate-700"
                    title="Follow on Facebook"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                  <a
                    href="https://www.instagram.com/indiancoastguard_official/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors border border-slate-700"
                    title="Follow on Instagram"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                  <a
                    href="https://www.youtube.com/channel/UCf5w8jU08sJg3dFmS7ZpG_w"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center transition-colors border border-slate-700"
                    title="Watch on YouTube"
                  >
                    <Youtube className="w-4 h-4" />
                  </a>
                </div>

                {/* Official india.gov.in National Portal Badge */}
                <a
                  href="https://www.india.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block bg-white rounded-lg p-2.5 text-slate-900 border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm"
                >
                  <div className="text-[9px] uppercase font-bold text-slate-500 tracking-wider">
                    The National Portal of India
                  </div>
                  <div className="text-base font-black tracking-tight text-blue-950 flex items-center gap-1.5">
                    <span>india.gov.in</span>
                    <ExternalLink className="w-3.5 h-3.5 text-blue-700" />
                  </div>
                </a>
              </div>

              {/* 24/7 MRCC Distress Hotline */}
              <div className="p-3.5 rounded-xl bg-slate-800/90 border border-slate-700 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-white flex items-center gap-1.5">
                    <PhoneCall className="w-4 h-4 text-rose-400 animate-pulse" />
                    <span>MRCC SAR Helpline (24/7):</span>
                  </span>
                  <span className="font-mono font-black text-sm text-amber-300 bg-slate-900 px-2 py-0.5 rounded border border-amber-400/50">
                    1554
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 font-mono">
                  DHQ-3 Ops Room: +91-824-2405266 | VHF Ch: 16
                </div>
              </div>
            </div>
          </div>

          {/* 3. Official Legal & Technical Disclaimer Bar (Verbatim from Screenshot 2) */}
          <div className="mt-10 pt-6 border-t border-slate-700/80 text-xs text-slate-400 space-y-2 leading-relaxed">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
              <p className="font-bold text-slate-300">
                This website belongs to Indian Coast Guard Head Quarters, Ministry of Defence, Government of India.
              </p>
              <div className="text-[11px] font-mono text-amber-300 font-extrabold uppercase tracking-wide">
                LAST UPDATED ON: 24.11.2026
              </div>
            </div>

            <p className="text-[11px]">
              Copyright © 2026 - All Rights Reserved - Official Website of Indian Coast Guard Head Quarters, New Delhi, Ministry of Defence, Government of India.
              Developed in academic &amp; engineering R&amp;D collaboration with{' '}
              <strong className="text-slate-200">The National Institute of Engineering (NIE), Mysuru</strong> — Department of Electronics &amp; Communication Engineering (Project Team: Tanush M Malode, Skanda Bharadwaj H A, Shivani K G, Soundarya M S • Guide: Mr. Nitesh K A).
            </p>

            <p className="text-[10px] text-slate-500">
              For any query regarding this website, please contact the web information manager • Name: Comdt(JG) PL Shinde, Designation: Deputy Director, Email ID: dte-adm[at]indiancoastguard[dot]nic[dot]in, Contact No.: +91-011-23115242
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 border-t border-slate-800 text-[10px] text-slate-500 gap-2 font-mono">
              <div>
                Note: The operational content on this console is published and managed by Indian Coast Guard Ground Stations &amp; Tactical Command Desks.
              </div>
              <div className="text-slate-400">
                Supports: Google Chrome 125+ | Firefox 126+ | Microsoft Edge Version 125+ | Safari 17+
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

