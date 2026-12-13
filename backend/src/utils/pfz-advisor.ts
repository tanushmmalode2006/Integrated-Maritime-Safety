/**
 * Multilingual Layman PFZ Navigator & Compass Guidance Engine
 * Translates raw satellite SST/Chlorophyll PFZ polygons + live boat GPS
 * into simple directional, distance, weather-aware guidance in local coastal languages
 * (English, Kannada, Tulu, Hindi, Malayalam) + compact ESP32 OLED strings.
 *
 * Integrated Safety & Fishing Advisory System
 * The National Institute of Engineering, Mysuru - Dept of ECE
 */

import { LatLng, haversineDistanceMeters, metersToNauticalMiles } from './gis';
import {
  BoatRecord,
  PfzAdvisoryRecord,
  WeatherForecastRecord,
} from '../database/db';

export type SupportedLanguage = 'en' | 'kn' | 'tulu' | 'hi' | 'ml';

export interface DirectionInfo {
  code: 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
  bearing_deg: number;
  relative_turn: string;
  labels: Record<SupportedLanguage, string>;
}

export interface BoatPfzGuidance {
  boat_id: string;
  boat_name: string;
  gps_valid: boolean;
  boat_position: LatLng | null;
  nearest_pfz: {
    advisory_id: string;
    sector: string;
    category: string;
    depth_contour_range_m: string;
    source: string;
    centroid: LatLng;
    distance_km: number;
    distance_nm: number;
    eta_minutes: number;
    bearing_deg: number;
    freshness_hrs: number;
    is_stale: boolean;
  } | null;
  direction: DirectionInfo | null;
  weather_status: {
    severity: string;
    sea_condition: string;
    wind_speed_knots: number;
    wave_height_m: number;
    safe_to_proceed: boolean;
  };
  messages: Record<SupportedLanguage, string>;
  oled_compact: string;
  disclaimer: string;
  generated_at: string;
}

const COMPASS_SECTORS: Array<{
  code: DirectionInfo['code'];
  labels: Record<SupportedLanguage, string>;
}> = [
  {
    code: 'N',
    labels: {
      en: 'North',
      kn: 'ಉತ್ತರ (North)',
      tulu: 'ಬಡಕಾಯಿ (North)',
      hi: 'उत्तर (North)',
      ml: 'വടക്ക് (North)',
    },
  },
  {
    code: 'NE',
    labels: {
      en: 'North-East',
      kn: 'ಈಶಾನ್ಯ (North-East)',
      tulu: 'ಬಡಕಾಯಿ-ಮೂಡಾಯಿ (NE)',
      hi: 'उत्तर-पूर्व (NE)',
      ml: 'വടക്ക്-കിഴക്ക് (NE)',
    },
  },
  {
    code: 'E',
    labels: {
      en: 'East',
      kn: 'ಪೂರ್ವ (East)',
      tulu: 'ಮೂಡಾಯಿ (East)',
      hi: 'पूर्व (East)',
      ml: 'കിഴക്ക് (East)',
    },
  },
  {
    code: 'SE',
    labels: {
      en: 'South-East',
      kn: 'ಆಗ್ನೇಯ (South-East)',
      tulu: 'ತೆಂಕಾಯಿ-ಮೂಡಾಯಿ (SE)',
      hi: 'दक्षिण-पूर्व (SE)',
      ml: 'തെക്ക്-കിഴക്ക് (SE)',
    },
  },
  {
    code: 'S',
    labels: {
      en: 'South',
      kn: 'ದಕ್ಷಿಣ (South)',
      tulu: 'ತೆಂಕಾಯಿ (South)',
      hi: 'दक्षिण (South)',
      ml: 'തെക്ക് (South)',
    },
  },
  {
    code: 'SW',
    labels: {
      en: 'South-West',
      kn: 'ನೈಋತ್ಯ (South-West)',
      tulu: 'ತೆಂಕಾಯಿ-ಪಡಾಯಿ (SW)',
      hi: 'दक्षिण-पश्चिम (SW)',
      ml: 'തെക്ക്-പടിഞ്ഞാറ് (SW)',
    },
  },
  {
    code: 'W',
    labels: {
      en: 'West',
      kn: 'ಪಶ್ಚಿಮ (West)',
      tulu: 'ಪಡಾಯಿ (West)',
      hi: 'पश्चिम (West)',
      ml: 'പടിഞ്ഞാറ് (West)',
    },
  },
  {
    code: 'NW',
    labels: {
      en: 'North-West',
      kn: 'ವಾಯುವ್ಯ (North-West)',
      tulu: 'ಬಡಕಾಯಿ-ಪಡಾಯಿ (NW)',
      hi: 'उत्तर-पश्चिम (NW)',
      ml: 'വടക്ക്-പടിഞ്ഞാറ് (NW)',
    },
  },
];

/**
 * Compute initial geodesic forward azimuth (0° - 359°) from point A to point B
 */
export function computeInitialBearingDeg(from: LatLng, to: LatLng): number {
  const lat1 = (from.latitude * Math.PI) / 180;
  const lat2 = (to.latitude * Math.PI) / 180;
  const dLon = ((to.longitude - from.longitude) * Math.PI) / 180;

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (Math.round(brng) + 360) % 360;
}

/**
 * Compute relative turn cue from boat's current course heading
 */
export function computeRelativeTurn(bearingDeg: number, headingDeg?: number): string {
  if (headingDeg === undefined || headingDeg === null || isNaN(headingDeg)) {
    return 'Follow compass heading';
  }
  let diff = ((bearingDeg - headingDeg + 540) % 360) - 180; // -180 to +179
  if (Math.abs(diff) <= 20) return 'Straight Ahead';
  if (diff > 20 && diff <= 70) return 'Keep Slightly Right (Starboard)';
  if (diff > 70 && diff <= 135) return 'Turn Right (Starboard)';
  if (diff < -20 && diff >= -70) return 'Keep Slightly Left (Port)';
  if (diff < -70 && diff >= -135) return 'Turn Left (Port)';
  return 'Turn Back / Reverse Course';
}

export function computePfzCentroid(coords: [number, number][]): LatLng {
  if (!coords || coords.length === 0) return { latitude: 12.9, longitude: 74.5 };
  // Ignore duplicated closing vertex if first == last
  const len =
    coords.length > 3 &&
    coords[0][0] === coords[coords.length - 1][0] &&
    coords[0][1] === coords[coords.length - 1][1]
      ? coords.length - 1
      : coords.length;

  let sumLon = 0;
  let sumLat = 0;
  for (let i = 0; i < len; i++) {
    sumLon += coords[i][0];
    sumLat += coords[i][1];
  }
  return {
    latitude: sumLat / len,
    longitude: sumLon / len,
  };
}

export function generateBoatPfzGuidance(
  boat: BoatRecord,
  advisories: PfzAdvisoryRecord[],
  forecasts: WeatherForecastRecord[]
): BoatPfzGuidance {
  const pos = boat.latest_position;
  const activeWx = forecasts[0];
  const severity = activeWx?.severity || 'LOW';
  const safeToProceed = severity !== 'HIGH' && severity !== 'CRITICAL';

  const weatherStatus = {
    severity,
    sea_condition: activeWx?.sea_condition || 'Normal Coastal Sea',
    wind_speed_knots: activeWx?.wind_speed_knots ?? 10,
    wave_height_m: activeWx?.wave_height_m ?? 1.0,
    safe_to_proceed: safeToProceed,
  };

  const disclaimer =
    'Advisory guidance only (INCOIS SST & Chlorophyll fronts). Does not detect fish via sonar or guarantee catch. Always obey maritime boundaries & weather alerts.';

  if (!pos || !pos.gps_valid || (pos.latitude === 0 && pos.longitude === 0)) {
    return {
      boat_id: boat.boat_id,
      boat_name: boat.name,
      gps_valid: false,
      boat_position: null,
      nearest_pfz: null,
      direction: null,
      weather_status: weatherStatus,
      messages: {
        en: `Waiting for valid GPS signal from ${boat.name} before calculating nearest Potential Fishing Zone direction.`,
        kn: `${boat.name} ದೋಣಿಯ GPS ಸಿಗ್ನಲ್ ಸಿಕ್ಕ ನಂತರ ಹತ್ತಿರದ ಮೀನುಗಾರಿಕೆ ವಲಯದ (PFZ) ದಿಕ್ಕನ್ನು ತೋರಿಸಲಾಗುವುದು.`,
        tulu: `${boat.name} ಬೋಟ್‌ದ GPS ಸಿಗ್ನಲ್ ತಿಕ್ಕಿ ಬೊಕ್ಕ ಕೈತಲ್‌ದ ಮೀನ್ ಜಾಗೆದ (PFZ) ದಿಕ್ಕ್ ತೋಜಾವುಂಡು.`,
        hi: `${boat.name} का GPS सिग्नल मिलने के बाद नजदीकी संभावित मछली क्षेत्र (PFZ) की दिशा बताई जाएगी।`,
        ml: `${boat.name} ബോട്ടിന്റെ GPS സിഗ്നൽ ലഭിച്ച ശേഷം ഏറ്റവും അടുത്തുള്ള PFZ ദിശ കാണിക്കുന്നതാണ്.`,
      },
      oled_compact: 'PFZ:WAIT GPS',
      disclaimer,
      generated_at: new Date().toISOString(),
    };
  }

  if (!advisories || advisories.length === 0) {
    return {
      boat_id: boat.boat_id,
      boat_name: boat.name,
      gps_valid: true,
      boat_position: { latitude: pos.latitude, longitude: pos.longitude },
      nearest_pfz: null,
      direction: null,
      weather_status: weatherStatus,
      messages: {
        en: 'No active PFZ advisories uploaded at this moment. Stay within safe coastal fishing zones.',
        kn: 'ಪ್ರಸ್ತುತ ಯಾವುದೇ ಸಕ್ರಿಯ PFZ ಮಾಹಿತಿ ಇಲ್ಲ. ಸುರಕ್ಷಿತ ಕರಾವಳಿ ವಲಯದಲ್ಲಿಯೇ ಇರಿ.',
        tulu: 'ಇತ್ತೆ ಸಕ್ರಿಯ PFZ ಮಾಹಿತಿ ಇಜ್ಜಿ. ಸುರಕ್ಷಿತ ಕಡಲ್ ಗಡಿದ ಉಳಾಯಿ ಉಪ್ಪುಲೆ.',
        hi: 'अभी कोई सक्रिय PFZ सलाह उपलब्ध नहीं है। सुरक्षित तटीय क्षेत्र में ही रहें।',
        ml: 'നിലവിൽ സജീവമായ PFZ നിർദ്ദേശങ്ങൾ ഒന്നുമില്ല. സുരക്ഷിത തീരമേഖലയിൽ തുടരുക.',
      },
      oled_compact: 'PFZ:NONE',
      disclaimer,
      generated_at: new Date().toISOString(),
    };
  }

  // Pick closest PFZ zone to the vessel's live GPS
  let bestPfz = advisories[0];
  let bestCentroid = computePfzCentroid(bestPfz.coordinates_json);
  let bestDistMeters = haversineDistanceMeters(
    { latitude: pos.latitude, longitude: pos.longitude },
    bestCentroid
  );

  for (let i = 1; i < advisories.length; i++) {
    const c = computePfzCentroid(advisories[i].coordinates_json);
    const d = haversineDistanceMeters({ latitude: pos.latitude, longitude: pos.longitude }, c);
    if (d < bestDistMeters) {
      bestDistMeters = d;
      bestPfz = advisories[i];
      bestCentroid = c;
    }
  }

  const distKm = parseFloat((bestDistMeters / 1000).toFixed(1));
  const distNm = parseFloat(metersToNauticalMiles(bestDistMeters).toFixed(1));
  const bearingDeg = computeInitialBearingDeg(
    { latitude: pos.latitude, longitude: pos.longitude },
    bestCentroid
  );

  const sectorIndex = Math.round(bearingDeg / 45) % 8;
  const sectorMeta = COMPASS_SECTORS[sectorIndex];
  const relTurn = computeRelativeTurn(bearingDeg, pos.heading_deg);

  const cruiseKnots = pos.speed_knots && pos.speed_knots >= 2.0 ? pos.speed_knots : 8.0;
  const etaMinutes = Math.max(1, Math.round((distNm / cruiseKnots) * 60));
  const etaText =
    etaMinutes >= 60
      ? `${Math.floor(etaMinutes / 60)}h ${etaMinutes % 60}m`
      : `${etaMinutes} mins`;

  const freshnessHrs = bestPfz.data_freshness_hrs ?? 4;
  const isStale = freshnessHrs > 24;

  const wxWarnEn = safeToProceed
    ? `Sea is ${weatherStatus.sea_condition} (wind ${weatherStatus.wind_speed_knots} kt).`
    : `WARNING: ${weatherStatus.severity} weather (${weatherStatus.sea_condition})! Do NOT venture offshore.`;

  const wxWarnKn = safeToProceed
    ? `ಸಮುದ್ರ: ${weatherStatus.sea_condition}.`
    : `ಎಚ್ಚರಿಕೆ: ಹವಾಮಾನ ತೀವ್ರವಾಗಿದೆ (${weatherStatus.severity})! ಆಳ ಸಮುದ್ರಕ್ಕೆ ಹೋಗಬೇಡಿ.`;

  const wxWarnTulu = safeToProceed
    ? `ಕಡಲ್ ಸ್ಥಿತಿ: ${weatherStatus.sea_condition}.`
    : `ಎಚ್ಚರಿಕೆ: ಗಾಳಿ-ಮಳೆ ಜಾಸ್ತಿ ಉಂಡು! ದೂರ ಸಮುದ್ರೊಗು ಪೋವೊಡ್ಚಿ.`;

  const wxWarnHi = safeToProceed
    ? `समुद्र स्थिति: ${weatherStatus.sea_condition}।`
    : `चेतावनी: खराब मौसम (${weatherStatus.severity})! गहरे समुद्र में न जाएं।`;

  const wxWarnMl = safeToProceed
    ? `കടൽ നില: ${weatherStatus.sea_condition}.`
    : `മുന്നറിയിപ്പ്: മോശം കാലാവസ്ഥ (${weatherStatus.severity})! പുറംകടലിലേക്ക് പോകരുത്.`;

  const messages: Record<SupportedLanguage, string> = {
    en: `Go ${sectorMeta.labels.en} (${sectorMeta.code}, ${bearingDeg}°) for ${distNm} NM (${distKm} km, ~${etaText} @ ${cruiseKnots.toFixed(0)} kt) towards ${bestPfz.sector} (Depth: ${bestPfz.depth_contour_range_m}). ${wxWarnEn}`,
    kn: `ನಿಮ್ಮ ದೋಣಿಯಿಂದ ${sectorMeta.labels.kn} ದಿಕ್ಕಿನಲ್ಲಿ ${distNm} ನಾಟಿಕಲ್ ಮೈಲಿ (${distKm} ಕಿ.ಮೀ, ಅಂದಾಜು ${etaText}) ಹೋದರೆ ${bestPfz.sector} ಮೀನುಗಾರಿಕೆ ವಲಯ (PFZ) ಸಿಗುತ್ತದೆ (ಆಳ: ${bestPfz.depth_contour_range_m}). ${wxWarnKn}`,
    tulu: `ಈರೆನ ಬೋಟ್‌ಡ್ದ್ ${sectorMeta.labels.tulu} ದಿಕ್ಕ್‌ಡ್ ${distNm} ನಾಟಿಕಲ್ ಮೈಲ್ (${distKm} ಕಿ.ಮೀ, ~${etaText}) ಪೋಂಡ ${bestPfz.sector} ಮೀನ್ ಪತ್ತುನ ಜಾಗೆ (PFZ) ತಿಕ್ಕುಂಡು (ಆಳ: ${bestPfz.depth_contour_range_m}). ${wxWarnTulu}`,
    hi: `अपनी नाव से ${sectorMeta.labels.hi} दिशा में ${distNm} नॉटिकल मील (${distKm} किमी, लगभग ${etaText}) जाने पर ${bestPfz.sector} संभावित मछली क्षेत्र (PFZ) है (गहराई: ${bestPfz.depth_contour_range_m})। ${wxWarnHi}`,
    ml: `നിങ്ങളുടെ ബോട്ടിൽ നിന്ന് ${sectorMeta.labels.ml} ദിശയിൽ ${distNm} നോട്ടിക്കൽ മൈൽ (${distKm} കി.മീ, ~${etaText}) പോയാൽ ${bestPfz.sector} PFZ മേഖലയാണ് (ആഴം: ${bestPfz.depth_contour_range_m}). ${wxWarnMl}`,
  };

  const etaShort =
    etaMinutes >= 60 ? `${(etaMinutes / 60).toFixed(1)}h` : `${etaMinutes}m`;
  const oledCompact = safeToProceed
    ? `PFZ:${sectorMeta.code} ${distNm}NM ~${etaShort}`
    : `WX ALERT! NO PFZ`;

  return {
    boat_id: boat.boat_id,
    boat_name: boat.name,
    gps_valid: true,
    boat_position: { latitude: pos.latitude, longitude: pos.longitude },
    nearest_pfz: {
      advisory_id: bestPfz.advisory_id,
      sector: bestPfz.sector,
      category: bestPfz.category,
      depth_contour_range_m: bestPfz.depth_contour_range_m,
      source: bestPfz.source,
      centroid: bestCentroid,
      distance_km: distKm,
      distance_nm: distNm,
      eta_minutes: etaMinutes,
      bearing_deg: bearingDeg,
      freshness_hrs: freshnessHrs,
      is_stale: isStale,
    },
    direction: {
      code: sectorMeta.code,
      bearing_deg: bearingDeg,
      relative_turn: relTurn,
      labels: sectorMeta.labels,
    },
    weather_status: weatherStatus,
    messages,
    oled_compact: oledCompact,
    disclaimer,
    generated_at: new Date().toISOString(),
  };
}
