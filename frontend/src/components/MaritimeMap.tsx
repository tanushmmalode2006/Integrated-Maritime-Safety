import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  BoatRecord,
  BoundaryRecord,
  PfzAdvisoryRecord,
  WeatherForecastRecord,
  SosEventRecord,
  IcgPatrolAsset,
} from '../types';
import { Layers, Shield, Anchor, Plane, Radio, AlertTriangle, Send } from 'lucide-react';

interface MaritimeMapProps {
  boats: BoatRecord[];
  boundaries: BoundaryRecord[];
  pfzAdvisories: PfzAdvisoryRecord[];
  weatherForecasts: WeatherForecastRecord[];
  activeSosEvents: SosEventRecord[];
  icgAssets?: IcgPatrolAsset[];
  onSelectBoat: (boat: BoatRecord) => void;
  onDispatchBoat?: (boat: BoatRecord) => void;
  selectedBoatId?: string;
  isDarkMode?: boolean;
}

type BasemapType = 'satellite' | 'ocean' | 'light';

export const MaritimeMap: React.FC<MaritimeMapProps> = ({
  boats,
  boundaries,
  pfzAdvisories,
  weatherForecasts,
  activeSosEvents,
  icgAssets = [],
  onSelectBoat,
  onDispatchBoat,
  selectedBoatId,
  isDarkMode = false,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  // Active Map Layer States
  const [activeBasemap, setActiveBasemap] = useState<BasemapType>('satellite');
  const [showSeamarks, setShowSeamarks] = useState<boolean>(true);
  const [showPfz, setShowPfz] = useState<boolean>(true);
  const [showBoundaries, setShowBoundaries] = useState<boolean>(true);
  const [showIcgAssets, setShowIcgAssets] = useState<boolean>(true);

  // Basemap Tile Layers
  const tileLayersRef = useRef<{
    satellite: L.TileLayer;
    ocean: L.TileLayer;
    light: L.TileLayer;
    seamarks: L.TileLayer;
  }>({
    // 1. High-Resolution Real Satellite Map (Esri World Imagery) - Authentic photo imagery, NO WATERMARK
    satellite: L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Esri World Imagery &copy; Earthstar Geographics',
      }
    ),
    // 2. Esri Ocean Basemap with Depth Contours & Bathymetry
    ocean: L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 13,
        attribution: 'Esri Ocean Basemap &copy; GEBCO, NOAA, National Geographic',
      }
    ),
    // 3. OpenStreetMap Clean Light Coastal Cartography
    light: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }),
    // 4. OpenSeaMap Seamarks Overlay (Buoys, lighthouses, shipping channels)
    seamarks: L.tileLayer('https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: 'OpenSeaMap',
    }),
  });

  const layerGroupsRef = useRef<{
    boundaries: L.LayerGroup;
    pfz: L.LayerGroup;
    pfzVectors: L.LayerGroup;
    boats: L.LayerGroup;
    icgAssets: L.LayerGroup;
    interceptVectors: L.LayerGroup;
  }>({
    boundaries: L.layerGroup(),
    pfz: L.layerGroup(),
    pfzVectors: L.layerGroup(),
    boats: L.layerGroup(),
    icgAssets: L.layerGroup(),
    interceptVectors: L.layerGroup(),
  });

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Center on Karnataka Coast / Mangalore Port (Dhakka Port ~ 12.85°N, 74.83°E)
    const map = L.map(mapContainerRef.current, {
      center: [13.15, 74.45],
      zoom: 9,
      zoomControl: false,
      attributionControl: true,
    });

    // Add Zoom Control to Bottom Right
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // Initial default: Real Satellite Imagery
    tileLayersRef.current.satellite.addTo(map);
    tileLayersRef.current.seamarks.addTo(map);

    layerGroupsRef.current.boundaries.addTo(map);
    layerGroupsRef.current.pfz.addTo(map);
    layerGroupsRef.current.pfzVectors.addTo(map);
    layerGroupsRef.current.interceptVectors.addTo(map);
    layerGroupsRef.current.boats.addTo(map);
    layerGroupsRef.current.icgAssets.addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Fly to selected boat when selectedBoatId changes and has valid coordinates
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedBoatId) return;
    const target = boats.find((b) => b.boat_id === selectedBoatId);
    const pos = target?.latest_position;
    if (pos && pos.gps_valid && (pos.latitude !== 0 || pos.longitude !== 0)) {
      map.flyTo([pos.latitude, pos.longitude], Math.max(map.getZoom(), 13), { duration: 1.0 });
    }
  }, [selectedBoatId]);

  // Handle Basemap Switcher
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    // Remove all basemaps
    map.removeLayer(tileLayersRef.current.satellite);
    map.removeLayer(tileLayersRef.current.ocean);
    map.removeLayer(tileLayersRef.current.light);

    // Add selected basemap
    if (activeBasemap === 'satellite') {
      tileLayersRef.current.satellite.addTo(map);
    } else if (activeBasemap === 'ocean') {
      tileLayersRef.current.ocean.addTo(map);
    } else if (activeBasemap === 'light') {
      tileLayersRef.current.light.addTo(map);
    }

    // Ensure seamarks overlay stays on top if enabled
    if (showSeamarks) {
      if (!map.hasLayer(tileLayersRef.current.seamarks)) {
        tileLayersRef.current.seamarks.addTo(map);
      }
      tileLayersRef.current.seamarks.bringToFront();
    } else {
      if (map.hasLayer(tileLayersRef.current.seamarks)) {
        map.removeLayer(tileLayersRef.current.seamarks);
      }
    }
  }, [activeBasemap, showSeamarks]);

  // Render Boundaries Layer (Authentic 6 Karnataka Zones)
  useEffect(() => {
    const group = layerGroupsRef.current.boundaries;
    group.clearLayers();
    if (!showBoundaries) return;

    boundaries.forEach((b) => {
      const latLngs: [number, number][] = b.coordinates_json.map(([lon, lat]) => [lat, lon]);

      let color = b.border_color || '#10B981';
      let fillColor = b.fill_color || '#10B981';
      let fillOpacity = 0.14;
      let dashArray: string | undefined = '4, 4';

      if (b.zone_type === 'KMFR_ARTISANAL_12NM') {
        color = '#059669';
        fillColor = '#10B981';
        fillOpacity = 0.15;
        dashArray = '5, 5';
      } else if (b.zone_type === 'DEEP_SEA_TRAWLER_CORRIDOR') {
        color = '#2563EB';
        fillColor = '#3B82F6';
        fillOpacity = 0.12;
        dashArray = '6, 6';
      } else if (b.zone_type === 'CAUTION_BUFFER_CORRIDOR' || b.zone_type === 'WARNING_BUFFER_ZONE') {
        color = '#D97706';
        fillColor = '#F59E0B';
        fillOpacity = 0.22;
        dashArray = '6, 6';
      } else if (
        b.zone_type === 'WESTERN_MARITIME_BOUNDARY' ||
        b.zone_type === 'RESTRICTED_BORDER_ZONE' ||
        b.zone_type === 'SYNTHETIC_TEST_BOUNDARY'
      ) {
        color = '#DC2626';
        fillColor = '#EF4444';
        fillOpacity = 0.28;
        dashArray = undefined;
      } else if (b.zone_type === 'COMMERCIAL_FAIRWAY_EXCLUSION') {
        color = '#7C3AED';
        fillColor = '#8B5CF6';
        fillOpacity = 0.30;
        dashArray = '4, 4';
      } else if (b.zone_type === 'MILITARY_SECURITY_ENCLOSURE') {
        color = '#7F1D1D';
        fillColor = '#991B1B';
        fillOpacity = 0.35;
        dashArray = undefined;
      }

      const polygon = L.polygon(latLngs, {
        color,
        weight: 2.5,
        fillColor,
        fillOpacity,
        dashArray,
      });

      polygon.bindPopup(`
        <div class="text-xs p-1 font-sans min-w-[240px]">
          <div class="flex items-center gap-1.5 font-bold text-sm" style="color: ${color}">
            <span class="w-2.5 h-2.5 rounded-full" style="background-color: ${color}"></span>
            ${b.name}
          </div>
          <div class="text-slate-600 mt-1">${b.description}</div>
          <div class="mt-2 space-y-1 text-[11px] font-mono bg-slate-100 p-2 rounded">
            <div><span class="text-slate-500">ZONE CODE:</span> <strong>${b.boundary_code}</strong></div>
            <div><span class="text-slate-500">LEGAL REF:</span> <strong>${b.legal_reference || 'KMFR / Maritime Zones Act'}</strong></div>
            <div><span class="text-slate-500">BUFFER RANGE:</span> <strong>${b.warning_buffer_meters}m</strong></div>
            <div><span class="text-slate-500">REGION:</span> ${b.region}</div>
          </div>
        </div>
      `);

      group.addLayer(polygon);
    });
  }, [boundaries, showBoundaries]);

  // Render Potential Fishing Zone (PFZ) Advisories Layer
  useEffect(() => {
    const group = layerGroupsRef.current.pfz;
    group.clearLayers();
    if (!showPfz) return;

    pfzAdvisories.forEach((pfz) => {
      const latLngs: [number, number][] = pfz.coordinates_json.map(([lon, lat]) => [lat, lon]);

      const polygon = L.polygon(latLngs, {
        color: '#06B6D4',
        weight: 2,
        fillColor: '#06B6D4',
        fillOpacity: 0.22,
        dashArray: '5, 5',
      });

      polygon.bindPopup(`
        <div class="text-xs p-1 font-sans min-w-[220px]">
          <div class="font-bold text-cyan-600 text-sm flex items-center gap-1.5">
            🐟 INCOIS PFZ ADVISORY
          </div>
          <div class="text-slate-800 font-semibold mt-1">${pfz.sector}</div>
          <div class="mt-2 space-y-1 text-[11px] font-mono text-slate-600 bg-cyan-50 p-2 rounded border border-cyan-200">
            <div>Depth Contour: <strong>${pfz.depth_contour_range_m}</strong></div>
            <div>Feature: <strong>${pfz.category}</strong></div>
            <div>Bearing from Port: <strong>${pfz.bearing_from_port_deg}°</strong></div>
            <div>Distance: <strong>${pfz.distance_from_port_km} km</strong></div>
            <div>Freshness: <strong>${pfz.data_freshness_hrs} hrs</strong></div>
          </div>
          <div class="text-[10px] text-amber-700 mt-2 p-1.5 bg-amber-50 rounded border border-amber-200">
            ⚠️ <strong>Advisory Guidance Only:</strong> Derived from satellite SST thermal fronts &amp; chlorophyll-a. Does not detect fish or guarantee catch.
          </div>
        </div>
      `);

      group.addLayer(polygon);
    });
  }, [pfzAdvisories, showPfz]);

  // Render Boat-to-Nearest-PFZ Guidance Vector when a vessel is selected
  useEffect(() => {
    const vectorGroup = layerGroupsRef.current.pfzVectors;
    vectorGroup.clearLayers();
    if (!showPfz || !selectedBoatId || pfzAdvisories.length === 0) return;

    const boat = boats.find((b) => b.boat_id === selectedBoatId);
    const pos = boat?.latest_position;
    if (!pos || !pos.gps_valid || (pos.latitude === 0 && pos.longitude === 0)) return;

    const toRad = (d: number) => (d * Math.PI) / 180;
    const haversineKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    };

    let bestPfz: PfzAdvisoryRecord | null = null;
    let bestCenter: [number, number] | null = null;
    let bestKm = Infinity;

    pfzAdvisories.forEach((pfz) => {
      const pts = pfz.coordinates_json;
      if (!pts || pts.length === 0) return;
      const ring =
        pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]
          ? pts.slice(0, -1)
          : pts;
      const latAvg = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const lonAvg = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      const km = haversineKm(pos.latitude, pos.longitude, latAvg, lonAvg);
      if (km < bestKm) {
        bestKm = km;
        bestPfz = pfz;
        bestCenter = [latAvg, lonAvg];
      }
    });

    if (!bestPfz || !bestCenter) return;

    const dLon = toRad(bestCenter[1] - pos.longitude);
    const y = Math.sin(dLon) * Math.cos(toRad(bestCenter[0]));
    const x =
      Math.cos(toRad(pos.latitude)) * Math.sin(toRad(bestCenter[0])) -
      Math.sin(toRad(pos.latitude)) * Math.cos(toRad(bestCenter[0])) * Math.cos(dLon);
    const bearing = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    const dirs = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];
    const dirName = dirs[Math.round(bearing / 45) % 8];
    const distNm = (bestKm / 1.852).toFixed(1);

    const line = L.polyline([[pos.latitude, pos.longitude], bestCenter], {
      color: '#06B6D4',
      weight: 2.5,
      dashArray: '6, 8',
      opacity: 0.9,
    });
    line.bindTooltip(
      `🐟 Nearest PFZ: ${distNm} NM ${dirName} (${Math.round(bearing)}°)`,
      { sticky: true, direction: 'top' }
    );
    vectorGroup.addLayer(line);
  }, [boats, selectedBoatId, pfzAdvisories, showPfz]);

  // Render ICG Patrol Assets & Intercept Vectors
  useEffect(() => {
    const assetGroup = layerGroupsRef.current.icgAssets;
    const vectorGroup = layerGroupsRef.current.interceptVectors;
    assetGroup.clearLayers();
    vectorGroup.clearLayers();

    if (!showIcgAssets) return;

    icgAssets.forEach((asset) => {
      const isTasked = asset.operational_status === 'TASKED_INTERCEPT';
      const isAir = asset.asset_type === 'AIR_DORNIER';

      // Coast Guard Ship/Aircraft Marker
      const assetIconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group">
          <div class="w-9 h-9 rounded-full flex items-center justify-center shadow-lg transition-transform group-hover:scale-125 ${
            isTasked
              ? 'bg-amber-500 border-2 border-white ring-4 ring-amber-400/50 animate-pulse'
              : 'bg-blue-900 border-2 border-amber-400'
          }">
            ${
              isAir
                ? `<svg class="w-5 h-5 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.3c.4-.2.6-.6.5-1.1z"/></svg>`
                : `<svg class="w-5 h-5 text-amber-300" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a3 3 0 0 0-3 3c0 .35.06.69.17 1H4a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h1.17c.24.8.72 1.5 1.37 2.03L4 18v2h16v-2l-2.54-3.97c.65-.53 1.13-1.23 1.37-2.03H20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-5.17c.11-.31.17-.65.17-1a3 3 0 0 0-3-3z"/></svg>`
            }
          </div>
          <div class="absolute -bottom-5 bg-blue-950 text-white font-mono font-bold text-[9px] px-1.5 py-0.2 rounded border border-amber-400 whitespace-nowrap shadow-md">
            ${asset.pennant_number}
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-icg-marker',
        html: assetIconHtml,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      const marker = L.marker([asset.latitude, asset.longitude], { icon: customIcon });

      marker.bindPopup(`
        <div class="text-xs p-1 font-sans min-w-[240px]">
          <div class="flex items-center justify-between border-b border-slate-200 pb-2 mb-2">
            <div>
              <div class="font-bold text-sm text-blue-950">${asset.name}</div>
              <div class="text-[10px] text-slate-500 font-mono">PENNANT: ${asset.pennant_number} • ${asset.asset_type}</div>
            </div>
            <span class="text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
              isTasked ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-blue-100 text-blue-800 border border-blue-300'
            }">
              ${asset.operational_status}
            </span>
          </div>
          <div class="space-y-1.5 text-slate-700 font-mono text-[11px]">
            <div class="flex justify-between"><span class="text-slate-400">POSITION:</span> <strong>${asset.latitude.toFixed(4)}°N, ${asset.longitude.toFixed(4)}°E</strong></div>
            <div class="flex justify-between"><span class="text-slate-400">SPEED (SOG):</span> <strong class="text-blue-700">${asset.speed_knots} kts</strong> (Max: ${asset.max_speed_knots} kts)</div>
            <div class="flex justify-between"><span class="text-slate-400">COURSE:</span> <strong>${asset.heading_deg}°</strong></div>
            <div class="flex justify-between"><span class="text-slate-400">HOME BASE:</span> <strong>${asset.base_station_code}</strong></div>
          </div>
          ${
            asset.current_mission
              ? `
            <div class="mt-2.5 p-2 bg-amber-50 border border-amber-200 rounded text-[10px] space-y-1">
              <div class="font-bold text-amber-900 uppercase">ACTIVE INTERCEPT MISSION</div>
              <div>Target: <strong>${asset.current_mission.target_boat_id}</strong></div>
              <div>Distance: <strong>${asset.current_mission.distance_km} km</strong> • ETA: <strong>~${asset.current_mission.eta_minutes} mins</strong></div>
              <div class="text-slate-600 italic">"${asset.current_mission.tasking_order.substring(0, 80)}..."</div>
            </div>
          `
              : ''
          }
        </div>
      `);

      assetGroup.addLayer(marker);

      // If tasked, draw animated intercept vector line from ICG vessel to target boat
      if (isTasked && asset.current_mission) {
        const lineCoords: [number, number][] = [
          [asset.latitude, asset.longitude],
          [asset.current_mission.target_latitude, asset.current_mission.target_longitude],
        ];

        const polyline = L.polyline(lineCoords, {
          color: '#F59E0B',
          weight: 3,
          dashArray: '8, 8',
          opacity: 0.9,
        });

        polyline.bindTooltip(
          `⚡ ICG Intercept Vector: ${asset.name} ➔ ${asset.current_mission.target_boat_id} (ETA: ~${asset.current_mission.eta_minutes} mins)`,
          { permanent: true, direction: 'center', className: 'intercept-vector-tooltip' }
        );

        vectorGroup.addLayer(polyline);
      }
    });
  }, [icgAssets, showIcgAssets]);

  // Render Fishing Vessels
  useEffect(() => {
    const group = layerGroupsRef.current.boats;
    group.clearLayers();

    boats.forEach((boat) => {
      const pos = boat.latest_position;
      if (!pos || !pos.gps_valid) return;

      const isHardwareLive = boat.boat_id === 'LIVE_HW_01' || boat.category === 'LIVE_ESP32_HARDWARE';
      const hasActiveSos = activeSosEvents.some(
        (e) => e.boat_id === boat.boat_id && (e.incident_status === 'ACTIVE' || e.incident_status === 'ACKNOWLEDGED')
      );

      let pinColor = isHardwareLive ? '#0284C7' : '#10B981'; // Cyan-Blue for Live Hardware, Green for Safe Simulated
      let pinText = isHardwareLive ? 'LIVE HARDWARE GPS' : 'SAFE';
      if (hasActiveSos) {
        pinColor = '#EF4444';
        pinText = 'SOS DISTRESS';
      } else if (!isHardwareLive && pos.boundary_status === 'CRITICAL_RED') {
        pinColor = '#EF4444'; // Red Alert
        pinText = 'BORDER BREACH';
      } else if (!isHardwareLive && pos.boundary_status === 'APPROACHING_YELLOW') {
        pinColor = '#F59E0B'; // Yellow Caution
        pinText = 'APPROACHING';
      } else if (pos.boundary_status === 'GPS_LOST') {
        pinColor = '#64748B'; // Slate Grey
        pinText = 'GPS LOST';
      }

      const isSelected = boat.boat_id === selectedBoatId;
      const heading = pos.heading_deg || 0;

      // Custom High-Visibility Vessel Icon with Course Heading Pointer
      const iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer ${
          hasActiveSos || isHardwareLive ? 'animate-pulse' : ''
        }">
          <div style="background-color: ${pinColor}; border: 2.5px solid #FFFFFF; box-shadow: 0 4px 14px rgba(0,0,0,0.45);" 
               class="${isHardwareLive ? 'w-9 h-9 ring-4 ring-cyan-400/70' : 'w-8 h-8'} rounded-full flex items-center justify-center transform transition-transform hover:scale-125">
            ${
              isHardwareLive
                ? `<svg class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="3"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/></svg>`
                : `<svg style="transform: rotate(${heading}deg); transform-origin: center;" class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/></svg>`
            }
          </div>
          <div class="absolute -bottom-5 ${
            isHardwareLive ? 'bg-cyan-700 text-white border-cyan-300' : 'bg-white text-slate-800 border-slate-300'
          } text-[10px] font-mono font-bold px-1.5 py-0.2 rounded border whitespace-nowrap shadow-md">
            ${isHardwareLive ? '📡 LIVE_HW_01' : boat.boat_id}
          </div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: 'custom-vessel-marker',
        html: iconHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([pos.latitude, pos.longitude], { icon: customIcon });

      marker.on('click', () => {
        onSelectBoat(boat);
      });

      const popupDiv = document.createElement('div');
      popupDiv.className = 'text-xs p-1 min-w-[230px] font-sans';
      popupDiv.innerHTML = `
        <div class="flex items-center justify-between border-b border-slate-200 pb-2 mb-2">
          <div>
            <div class="font-bold text-sm text-blue-950">${boat.name}</div>
            <div class="text-[10px] text-slate-500 font-mono">${boat.boat_id} • ${boat.registration_number || 'TRADITIONAL'}</div>
          </div>
          <span class="text-[10px] font-mono px-2 py-0.5 rounded font-bold" style="background-color: ${pinColor}18; color: ${pinColor}; border: 1px solid ${pinColor}">
            ${pinText}
          </span>
        </div>
        <div class="space-y-1.5 text-slate-700 font-mono text-[11px]">
          <div class="flex justify-between"><span class="text-slate-400">COORDINATES:</span> <strong>${pos.latitude.toFixed(5)}°N, ${pos.longitude.toFixed(5)}°E</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">SPEED (SOG):</span> <strong class="text-emerald-600">${pos.speed_knots} knots</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">COURSE (COG):</span> <strong>${pos.heading_deg}°</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">BATTERY:</span> <strong>${pos.battery_pct ?? 'N/A'}%</strong></div>
          <div class="flex justify-between"><span class="text-slate-400">COMM LINK:</span> <strong>${pos.comm_mode}</strong></div>
          <div class="flex justify-between border-t border-slate-200 pt-1">
            <span class="text-slate-400">DIST TO BORDER:</span>
            <strong class="text-amber-600">${pos.distance_to_boundary_m ?? 'N/A'} m</strong>
          </div>
        </div>
        <div class="mt-3 flex gap-2">
          <button id="btn-view-${boat.boat_id}" class="flex-1 py-1.5 bg-blue-900 hover:bg-blue-800 text-white font-semibold rounded text-[11px] transition-colors shadow-sm">
            View Details
          </button>
          ${
            hasActiveSos || pos.boundary_status === 'CRITICAL_RED'
              ? `
            <button id="btn-dispatch-${boat.boat_id}" class="flex-1 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded text-[11px] transition-colors shadow-sm flex items-center justify-center gap-1">
              ⚡ Task ICG
            </button>
          `
              : ''
          }
        </div>
      `;

      // Wire popup button clicks safely
      marker.bindPopup(popupDiv);
      marker.on('popupopen', () => {
        const viewBtn = document.getElementById(`btn-view-${boat.boat_id}`);
        if (viewBtn) {
          viewBtn.onclick = () => onSelectBoat(boat);
        }
        const dispatchBtn = document.getElementById(`btn-dispatch-${boat.boat_id}`);
        if (dispatchBtn && onDispatchBoat) {
          dispatchBtn.onclick = () => onDispatchBoat(boat);
        }
      });

      group.addLayer(marker);
    });
  }, [boats, activeSosEvents, selectedBoatId, onSelectBoat, onDispatchBoat]);

  return (
    <div className="relative isolate z-0 w-full h-[640px] rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-slate-100">
      {/* Real Map Container */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Top-Right Professional Map Layer Switcher */}
      <div className="absolute top-4 right-4 z-[400] bg-white/95 backdrop-blur-md border border-slate-300 p-3 rounded-xl shadow-xl flex flex-col gap-2 w-80 max-w-[340px]">
        <div className="text-[11px] font-mono font-extrabold text-blue-950 uppercase tracking-wider flex items-center gap-1.5 px-1 border-b border-slate-200 pb-1.5">
          <Layers className="w-4 h-4 text-blue-800" />
          <span>Tactical Map Layers</span>
        </div>

        {/* Basemap Options */}
        <div className="flex bg-slate-100 p-1 rounded-lg gap-1 border border-slate-200">
          <button
            onClick={() => setActiveBasemap('satellite')}
            className={`flex-1 py-1 text-[11px] font-bold rounded-md transition-all flex items-center justify-center gap-1 ${
              activeBasemap === 'satellite'
                ? 'bg-blue-900 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span>🛰️ Satellite</span>
          </button>
          <button
            onClick={() => setActiveBasemap('ocean')}
            className={`flex-1 py-1 text-[11px] font-bold rounded-md transition-all flex items-center justify-center gap-1 ${
              activeBasemap === 'ocean'
                ? 'bg-blue-900 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span>🌊 Ocean</span>
          </button>
          <button
            onClick={() => setActiveBasemap('light')}
            className={`flex-1 py-1 text-[11px] font-bold rounded-md transition-all flex items-center justify-center gap-1 ${
              activeBasemap === 'light'
                ? 'bg-blue-900 text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <span>🗺️ Chart</span>
          </button>
        </div>

        {/* Feature Overlays Toggles */}
        <div className="grid grid-cols-2 text-xs font-semibold text-slate-800 px-1 pt-1 gap-2 border-t border-slate-100">
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-blue-900">
            <input
              type="checkbox"
              checked={showIcgAssets}
              onChange={(e) => setShowIcgAssets(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>⚓ ICG Fleet</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-emerald-800">
            <input
              type="checkbox"
              checked={showBoundaries}
              onChange={(e) => setShowBoundaries(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <span>🛡️ Maritime Zones</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-blue-800">
            <input
              type="checkbox"
              checked={showSeamarks}
              onChange={(e) => setShowSeamarks(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span>📍 Nav Seamarks</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer hover:text-cyan-800">
            <input
              type="checkbox"
              checked={showPfz}
              onChange={(e) => setShowPfz(e.target.checked)}
              className="rounded text-cyan-600 focus:ring-cyan-500"
            />
            <span>🐟 PFZ Fronts</span>
          </label>
        </div>

        {/* Quick Map Focus Shortcuts */}
        <div className="flex gap-1.5 pt-1.5 border-t border-slate-200">
          <button
            onClick={() => mapInstanceRef.current?.flyTo([13.05, 74.55], 9, { duration: 0.9 })}
            className="flex-1 py-1 px-2 bg-slate-100 hover:bg-blue-50 text-blue-950 border border-slate-300 rounded text-[10px] font-bold transition-colors"
          >
            🌊 Sea Fleet
          </button>
          <button
            onClick={() => {
              const hw = boats.find((b) => b.boat_id === 'LIVE_HW_01' || b.category === 'LIVE_ESP32_HARDWARE');
              const p = hw?.latest_position;
              if (p && p.gps_valid && (p.latitude !== 0 || p.longitude !== 0)) {
                mapInstanceRef.current?.flyTo([p.latitude, p.longitude], 15, { duration: 1.0 });
                onSelectBoat(hw!);
              } else {
                alert('Waiting for live GPS fix from LIVE_HW_01 ESP32 hardware.');
              }
            }}
            className="flex-1 py-1 px-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[10px] font-bold transition-colors shadow-sm"
          >
            📡 Live Hardware
          </button>
        </div>
      </div>

      {/* Bottom-Left Tactical Legend */}
      <div className="absolute bottom-4 left-4 z-[400] bg-white/95 backdrop-blur-md border border-slate-200 p-3.5 rounded-xl text-xs font-mono shadow-xl space-y-1.5 max-w-xs">
        <div className="font-bold text-slate-900 text-[11px] uppercase tracking-wider border-b border-slate-200 pb-1 flex items-center justify-between">
          <span>Coast Guard Tactical Legend</span>
          <span className="text-[10px] text-blue-800 font-bold">Karnataka Sector</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-cyan-600 ring-2 ring-cyan-300 flex-shrink-0" />
          <span className="text-cyan-900 font-bold">ESP32 Live Hardware GPS (Real)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-blue-900 border border-amber-400 flex-shrink-0" />
          <span className="text-slate-800 font-semibold">ICG Patrol Ships / Aircraft</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm flex-shrink-0" />
          <span className="text-slate-700">Artisanal Fishing Belt (0 - 12 NM)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-blue-500 shadow-sm flex-shrink-0" />
          <span className="text-slate-700">Deep-Sea Trawler Zone (12 - 30 NM)</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-amber-500 shadow-sm flex-shrink-0" />
          <span className="text-slate-700">Offshore Caution Buffer</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded-full bg-rose-500 shadow-sm flex-shrink-0" />
          <span className="text-slate-700">Western Boundary / SOS Distress</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-3 h-3 rounded border border-purple-500 bg-purple-500/30 flex-shrink-0" />
          <span className="text-slate-700">NMPT Shipping Fairway (Exclusion)</span>
        </div>
      </div>
    </div>
  );
};
