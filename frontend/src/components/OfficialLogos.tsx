import React from 'react';

/**
 * Official State Emblem of India (Lion Capital of Ashoka)
 * Detailed SVG representation with 4 Asiatic Lions, Ashoka Chakra, Bull, Horse,
 * and the national motto 'सत्यमेव जयते' (Satyameva Jayate - Truth Alone Triumphs)
 */
export const StateEmblemOfIndia: React.FC<{ className?: string; color?: string; size?: number }> = ({
  className = 'w-10 h-10',
  color = '#B45309', // Government Gold/Bronze
  size = 40,
}) => (
  <svg
    viewBox="0 0 100 120"
    width={size}
    height={size * 1.2}
    className={`inline-block flex-shrink-0 ${className}`}
    fill="currentColor"
    aria-label="State Emblem of India - Lion Capital of Ashoka"
  >
    {/* Crown of Asiatic Lions */}
    <g fill={color}>
      {/* Central Lion Head & Mane */}
      <path d="M50 8 C46 8, 43 12, 43 16 C43 18, 44 20, 46 22 C42 22, 38 25, 38 30 C38 34, 41 38, 45 40 C44 42, 44 45, 45 47 L47 48 C46 51, 47 54, 49 56 L50 56 L51 56 C53 54, 54 51, 53 48 L55 47 C56 45, 56 42, 55 40 C59 38, 62 34, 62 30 C62 25, 58 22, 54 22 C56 20, 57 18, 57 16 C57 12, 54 8, 50 8 Z" />
      <circle cx="47.5" cy="20" r="1.5" fill="#FFFFFF" />
      <circle cx="52.5" cy="20" r="1.5" fill="#FFFFFF" />
      <path d="M47 25 C48 27, 52 27, 53 25" stroke="#FFFFFF" strokeWidth="1" fill="none" />

      {/* Left Lion Profile */}
      <path d="M38 18 C34 18, 30 22, 30 26 C30 29, 32 31, 34 33 C29 34, 26 38, 26 43 C26 47, 29 51, 33 53 C32 55, 33 58, 35 60 C37 62, 40 63, 43 62 L42 57 C38 56, 36 53, 36 49 C36 46, 38 43, 41 42 L40 37 C37 36, 35 33, 36 30 C36 27, 38 25, 40 24 Z" />
      <circle cx="33" cy="28" r="1.2" fill="#FFFFFF" />

      {/* Right Lion Profile */}
      <path d="M62 18 C66 18, 70 22, 70 26 C70 29, 68 31, 66 33 C71 34, 74 38, 74 43 C74 47, 71 51, 67 53 C68 55, 67 58, 65 60 C63 62, 60 63, 57 62 L58 57 C62 56, 64 53, 64 49 C64 46, 62 43, 59 42 L60 37 C63 36, 65 33, 64 30 C64 27, 62 25, 60 24 Z" />
      <circle cx="67" cy="28" r="1.2" fill="#FFFFFF" />

      {/* Lion Bodies Column */}
      <path d="M43 56 L43 67 L57 67 L57 56 Z" />
      <path d="M35 60 L35 67 L43 67 L43 58 Z" />
      <path d="M65 60 L65 67 L57 67 L57 58 Z" />

      {/* Abacus / Capital Base */}
      <rect x="20" y="68" width="60" height="4" rx="1.5" />
      
      {/* Central Ashoka Chakra on Abacus */}
      <circle cx="50" cy="80" r="8" fill="none" stroke={color} strokeWidth="1.5" />
      <circle cx="50" cy="80" r="2" fill={color} />
      {/* 24 Spokes representation */}
      <line x1="50" y1="72" x2="50" y2="88" stroke={color} strokeWidth="0.8" />
      <line x1="42" y1="80" x2="58" y2="80" stroke={color} strokeWidth="0.8" />
      <line x1="44.3" y1="74.3" x2="55.7" y2="85.7" stroke={color} strokeWidth="0.8" />
      <line x1="44.3" y1="85.7" x2="55.7" y2="74.3" stroke={color} strokeWidth="0.8" />

      {/* Left Bull relief figure */}
      <path d="M26 81 C26 78, 29 76, 32 77 C34 77, 36 79, 36 82 C35 84, 32 85, 29 84 C27 84, 26 83, 26 81 Z" />
      <path d="M30 76 L28 73 M33 76 L34 73" stroke={color} strokeWidth="1" />

      {/* Right Horse relief figure */}
      <path d="M74 81 C74 78, 71 76, 68 77 C66 77, 64 79, 64 82 C65 84, 68 85, 71 84 C73 84, 74 83, 74 81 Z" />
      <path d="M71 76 L73 73 M68 76 L67 73" stroke={color} strokeWidth="1" />

      {/* Base Bell Lotus / Lower Pedestal */}
      <path d="M22 89 L78 89 L74 97 L26 97 Z" />
      <line x1="28" y1="93" x2="72" y2="93" stroke="#FFFFFF" strokeWidth="0.7" />

      {/* Plaque ribbon with motto 'सत्यमेव जयते' */}
      <rect x="18" y="101" width="64" height="15" rx="3" fill="#0F2B5C" stroke={color} strokeWidth="1" />
      <text
        x="50"
        y="112"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="bold"
        fill="#FFFFFF"
        fontFamily="serif"
      >
        सत्यमेव जयते
      </text>
    </g>
  </svg>
);

/**
 * Official Indian Coast Guard Crest / Seal
 * Authentic circular naval crest with Ashoka Lion Capital on top, fouled anchor,
 * tricolor roundel, navy blue outer ring with 'भारतीय तटरक्षक' & 'INDIAN COAST GUARD',
 * and golden banner with official motto 'वयम् रक्षामः' (We Protect).
 */
export const IndianCoastGuardLogo: React.FC<{ className?: string; size?: number }> = ({
  className = 'w-12 h-12',
  size = 48,
}) => (
  <svg
    viewBox="0 0 140 150"
    width={size}
    height={size * 1.07}
    className={`inline-block flex-shrink-0 ${className}`}
    aria-label="Indian Coast Guard Official Seal"
  >
    <defs>
      {/* Curved Paths for Text */}
      <path id="icg-top-curve" d="M 24 70 A 46 46 0 0 1 116 70" fill="none" />
      <path id="icg-bottom-curve" d="M 116 70 A 46 46 0 0 1 24 70" fill="none" />
      
      {/* Gold gradient */}
      <linearGradient id="icgGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#F59E0B" />
        <stop offset="50%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>

      {/* Navy gradient */}
      <linearGradient id="icgNavyGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#0B2545" />
        <stop offset="100%" stopColor="#031427" />
      </linearGradient>
    </defs>

    {/* Top State Emblem Lion Representation */}
    <g transform="translate(48, 2) scale(0.44)">
      <StateEmblemOfIndia size={40} color="#D97706" />
    </g>

    {/* Outer Gold Border Ring */}
    <circle cx="70" cy="72" r="58" fill="url(#icgGoldGrad)" stroke="#78350F" strokeWidth="1" />
    
    {/* Navy Blue Outer Text Ring */}
    <circle cx="70" cy="72" r="54" fill="url(#icgNavyGrad)" />
    <circle cx="70" cy="72" r="38" fill="none" stroke="url(#icgGoldGrad)" strokeWidth="1.8" />

    {/* Upper Text: भारतीय तटरक्षक in Hindi (Curved) */}
    <text fill="#FEF3C7" fontSize="10.5" fontWeight="bold" letterSpacing="0.8">
      <textPath href="#icg-top-curve" startOffset="50%" textAnchor="middle">
        भारतीय तटरक्षक
      </textPath>
    </text>

    {/* Lower Text: INDIAN COAST GUARD (Curved) */}
    <text fill="#FFFFFF" fontSize="8" fontWeight="bold" letterSpacing="1.2">
      <textPath href="#icg-bottom-curve" startOffset="50%" textAnchor="middle">
        INDIAN COAST GUARD
      </textPath>
    </text>

    {/* Inner White / Light Shield Core */}
    <circle cx="70" cy="72" r="36" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />

    {/* Indian National Tricolor Diagonal Stripes in Inner Core */}
    <g clipPath="url(#core-clip)">
      <clipPath id="core-clip">
        <circle cx="70" cy="72" r="35" />
      </clipPath>
      <rect x="35" y="45" width="70" height="18" fill="#FF9933" opacity="0.9" />
      <rect x="35" y="63" width="70" height="18" fill="#FFFFFF" />
      <rect x="35" y="81" width="70" height="18" fill="#138808" opacity="0.9" />
    </g>

    {/* Central Fouled Anchor (Naval Symbol) */}
    <g stroke="#0F2B5C" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Anchor Ring */}
      <circle cx="70" cy="55" r="4" fill="#F8FAFC" strokeWidth="2" />
      {/* Anchor Stock */}
      <line x1="58" y1="60" x2="82" y2="60" strokeWidth="3" stroke="#B45309" />
      {/* Anchor Shank */}
      <line x1="70" y1="59" x2="70" y2="87" strokeWidth="3.5" stroke="#0F2B5C" />
      {/* Anchor Arms / Flukes */}
      <path d="M54 77 C56 87, 84 87, 86 77" strokeWidth="3" />
      <polygon points="52,77 56,77 54,73" fill="#0F2B5C" stroke="none" />
      <polygon points="84,77 88,77 86,73" fill="#0F2B5C" stroke="none" />
      {/* Anchor Cable / Rope coiled around shank */}
      <path d="M68 56 C64 61, 76 65, 71 70 C66 75, 75 79, 71 84" stroke="#D97706" strokeWidth="1.2" />
    </g>

    {/* Golden Scroll Banner at Bottom with Motto 'वयम् रक्षामः' */}
    <g transform="translate(10, 118)">
      {/* Scroll Background */}
      <path
        d="M10 12 L22 2 L98 2 L110 12 L98 22 L22 22 Z"
        fill="#FEF3C7"
        stroke="#B45309"
        strokeWidth="1.5"
      />
      {/* Scroll Side Tails */}
      <polygon points="10,12 2,6 4,18" fill="#D97706" />
      <polygon points="110,12 118,6 116,18" fill="#D97706" />
      {/* Motto Text */}
      <text
        x="60"
        y="15"
        textAnchor="middle"
        fontSize="10"
        fontWeight="bold"
        fill="#78350F"
        fontFamily="serif"
      >
        वयम् रक्षामः
      </text>
    </g>
  </svg>
);

/**
 * National Emblem + Title Official Indian Government Header Lockup
 */
export const GovtIndiaHeaderLockup: React.FC<{ isCompact?: boolean }> = ({ isCompact = false }) => (
  <div className="flex items-center space-x-3.5">
    {/* State Emblem of India */}
    <StateEmblemOfIndia size={isCompact ? 32 : 40} color="#78350F" />

    {/* Bilingual Official Hierarchy */}
    <div className="flex flex-col justify-center leading-tight">
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[11px] font-extrabold text-[#78350F] tracking-wide">
          भारत सरकार
        </span>
        <span className="text-slate-300">|</span>
        <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">
          GOVERNMENT OF INDIA
        </span>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
        <span className="text-[11px] font-bold text-[#0F2B5C]">
          रक्षा मंत्रालय
        </span>
        <span className="text-slate-300">|</span>
        <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider">
          MINISTRY OF DEFENCE
        </span>
      </div>

      <div className="flex items-center gap-1.5 mt-1">
        <h1 className="text-sm md:text-base font-extrabold text-[#0B2545] tracking-tight uppercase">
          भारतीय तटरक्षक / INDIAN COAST GUARD
        </h1>
      </div>
    </div>
  </div>
);

/**
 * Authentic High-Resolution Indian Coast Guard Crest (from indiancoastguard.gov.in)
 */
export const OfficialIcgCrest: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 54,
}) => {
  const [hasError, setHasError] = React.useState(false);

  if (hasError) {
    return <IndianCoastGuardLogo size={size} className={className} />;
  }

  return (
    <img
      src="/icg-crest.png"
      alt="Indian Coast Guard Official Crest"
      className={`object-contain inline-block flex-shrink-0 drop-shadow-sm ${className}`}
      style={{ width: size, height: size }}
      onError={() => setHasError(true)}
    />
  );
};

/**
 * Authentic Ministry of Defence Government of India Emblem Lockup
 */
export const OfficialMinistryLogo: React.FC<{ className?: string; height?: number }> = ({
  className = '',
  height = 50,
}) => {
  const [hasError, setHasError] = React.useState(false);

  if (hasError) {
    return <StateEmblemOfIndia size={height} className={className} />;
  }

  return (
    <img
      src="/ministry-logo.png"
      alt="Ministry of Defence, Government of India"
      className={`object-contain inline-block flex-shrink-0 ${className}`}
      style={{ height }}
      onError={() => setHasError(true)}
    />
  );
};

/**
 * Official The National Institute of Engineering (NIE), Mysuru Crest Shield
 */
export const OfficialNieLogo: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 46,
}) => {
  const [hasError, setHasError] = React.useState(false);

  if (hasError) {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-full bg-blue-950 text-white font-bold text-xs border border-amber-400 ${className}`}
        style={{ width: size, height: size }}
      >
        NIE
      </div>
    );
  }

  return (
    <img
      src="/nie-logo.jpg"
      alt="The National Institute of Engineering, Mysuru"
      className={`object-contain inline-block flex-shrink-0 rounded-full border border-slate-200 shadow-sm ${className}`}
      style={{ width: size, height: size }}
      onError={() => setHasError(true)}
    />
  );
};

/**
 * Official State Emblem of India (Vector SVG from Govt of India)
 */
export const OfficialIndiaEmblem: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 44,
}) => (
  <img
    src="/emblem-india.svg"
    alt="State Emblem of India"
    className={`object-contain inline-block flex-shrink-0 ${className}`}
    style={{ width: size, height: size * 1.25 }}
  />
);

