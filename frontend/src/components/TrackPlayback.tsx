import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { BoatRecord, PositionRecord } from '../types';
import { api } from '../services/api';
import { Play, Pause, RotateCcw, Compass, MapPin, Layers } from 'lucide-react';

interface TrackPlaybackProps {
  boats: BoatRecord[];
}

export const TrackPlayback: React.FC<TrackPlaybackProps> = ({ boats }) => {
  const [selectedBoatId, setSelectedBoatId] = useState<string>(boats[0]?.boat_id || 'BOAT_001');
  const [track, setTrack] = useState<PositionRecord[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [useSatellite, setUseSatellite] = useState<boolean>(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const vesselMarkerRef = useRef<L.Marker | null>(null);
  const satelliteLayerRef = useRef<L.TileLayer | null>(null);
  const osmLayerRef = useRef<L.TileLayer | null>(null);

  // Fetch Track History
  useEffect(() => {
    async function loadTrack() {
      if (!selectedBoatId) return;
      setLoading(true);
      try {
        const points = await api.getBoatTrack(selectedBoatId, 300);
        setTrack(points);
        setCurrentIndex(points.length > 0 ? points.length - 1 : 0);
      } catch (err) {
        console.error('Failed to load track:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTrack();
  }, [selectedBoatId]);

  // Init Leaflet Map with Real Satellite & Light Layers
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [12.95, 74.55],
      zoom: 9,
      attributionControl: true,
    });

    // Real Satellite Map (Esri World Imagery)
    satelliteLayerRef.current = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Esri World Imagery',
      }
    ).addTo(map);

    // Clean Coastal Topo Map
    osmLayerRef.current = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Basemap Toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !satelliteLayerRef.current || !osmLayerRef.current) return;

    if (useSatellite) {
      if (map.hasLayer(osmLayerRef.current)) map.removeLayer(osmLayerRef.current);
      if (!map.hasLayer(satelliteLayerRef.current)) satelliteLayerRef.current.addTo(map);
    } else {
      if (map.hasLayer(satelliteLayerRef.current)) map.removeLayer(satelliteLayerRef.current);
      if (!map.hasLayer(osmLayerRef.current)) osmLayerRef.current.addTo(map);
    }
  }, [useSatellite]);

  // Update Polyline and Vessel Position on Track Change
  useEffect(() => {
    if (!mapRef.current || track.length === 0) return;

    const latLngs: [number, number][] = track.map((p) => [p.latitude, p.longitude]);

    if (polylineRef.current) {
      polylineRef.current.setLatLngs(latLngs);
    } else {
      polylineRef.current = L.polyline(latLngs, {
        color: '#38BDF8',
        weight: 3.5,
        opacity: 0.9,
        dashArray: '3, 6',
      }).addTo(mapRef.current);
    }

    if (latLngs.length > 0) {
      mapRef.current.fitBounds(polylineRef.current.getBounds(), { padding: [50, 50] });
    }
  }, [track]);

  // Update Playback Vessel Marker Position
  useEffect(() => {
    if (!mapRef.current || track.length === 0) return;

    const currentPoint = track[currentIndex];
    if (!currentPoint) return;

    const iconHtml = `
      <div class="relative flex items-center justify-center">
        <div class="w-8 h-8 rounded-full bg-sky-500 border-2 border-white flex items-center justify-center shadow-2xl">
          <svg style="transform: rotate(${currentPoint.heading_deg || 0}deg);" class="w-4 h-4 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
          </svg>
        </div>
      </div>
    `;

    const icon = L.divIcon({
      html: iconHtml,
      className: 'playback-vessel',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    if (vesselMarkerRef.current) {
      vesselMarkerRef.current.setLatLng([currentPoint.latitude, currentPoint.longitude]);
    } else {
      vesselMarkerRef.current = L.marker([currentPoint.latitude, currentPoint.longitude], { icon }).addTo(mapRef.current);
    }
  }, [currentIndex, track]);

  // Animated Playback Loop
  useEffect(() => {
    if (!isPlaying) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => {
        if (prev >= track.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 400);

    return () => clearInterval(interval);
  }, [isPlaying, track]);

  const activePoint = track[currentIndex];

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center space-x-3">
          <label className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 uppercase">Select Vessel:</label>
          <select
            value={selectedBoatId}
            onChange={(e) => setSelectedBoatId(e.target.value)}
            className="bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs text-slate-800 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {boats.map((b) => (
              <option key={b.boat_id} value={b.boat_id}>
                {b.boat_id} - {b.name}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">({track.length} recorded positions)</span>
        </div>

        {/* Playback Controls & Basemap Switch */}
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setUseSatellite(!useSatellite)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-sky-500" />
            {useSatellite ? '🛰️ Satellite' : '🗺️ Coastal Light'}
          </button>

          <button
            onClick={() => setIsPlaying(!isPlaying)}
            disabled={track.length === 0}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 shadow-sm"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Play Historical Track'}
          </button>

          <button
            onClick={() => {
              setIsPlaying(false);
              setCurrentIndex(0);
            }}
            disabled={track.length === 0}
            title="Reset to beginning"
            className="p-1.5 bg-slate-100 dark:bg-navy-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Map View */}
      <div className="relative isolate z-0 w-full h-[520px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-md">
        <div ref={mapContainerRef} className="w-full h-full" />

        {/* Live Breadcrumb Card */}
        {activePoint && (
          <div className="absolute top-4 right-4 z-[1000] bg-white/95 dark:bg-navy-950/95 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-4 rounded-xl text-xs font-mono shadow-xl min-w-[250px] space-y-1.5">
            <div className="text-[10px] text-sky-600 dark:text-sky-400 font-bold uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 pb-1 flex items-center justify-between">
              <span>Track Breadcrumb</span>
              <Compass className="w-3.5 h-3.5 text-sky-500" />
            </div>
            <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Timestamp:</span> <strong className="text-slate-800 dark:text-white">{new Date(activePoint.recorded_at).toLocaleTimeString()}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Position:</span> <strong>{activePoint.latitude.toFixed(4)}°N, {activePoint.longitude.toFixed(4)}°E</strong></div>
            <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Speed (SOG):</span> <strong className="text-emerald-600 dark:text-emerald-400">{activePoint.speed_knots} knots</strong></div>
            <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Heading (COG):</span> <strong>{activePoint.heading_deg}°</strong></div>
            <div className="flex justify-between"><span className="text-slate-500 dark:text-slate-400">Boundary Status:</span> <strong className="text-amber-600 dark:text-amber-400">{activePoint.boundary_status}</strong></div>
          </div>
        )}
      </div>

      {/* Scrubber Slider */}
      {track.length > 0 && (
        <div className="bg-white dark:bg-navy-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex items-center space-x-4">
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">Point {currentIndex + 1} of {track.length}</span>
          <input
            type="range"
            min={0}
            max={track.length - 1}
            value={currentIndex}
            onChange={(e) => setCurrentIndex(parseInt(e.target.value, 10))}
            className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-sky-600"
          />
        </div>
      )}
    </div>
  );
};
