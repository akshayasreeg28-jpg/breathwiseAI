import { useEffect, useRef } from 'react';
import L from 'leaflet';

export interface MapMarker {
  id: string;
  lat: number;
  lon: number;
  label: string;
  detail?: string;
  color?: string;
}

interface LeafletMapProps {
  centerLat: number;
  centerLon: number;
  zoom?: number;
  markers?: MapMarker[];
  heightClass?: string;
  onSelectCoords?: (lat: number, lon: number) => void;
}

export function LeafletMap({
  centerLat,
  centerLon,
  zoom = 12,
  markers = [],
  heightClass = 'h-64',
  onSelectCoords,
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLon],
      zoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (onSelectCoords) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onSelectCoords(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    map.setView([centerLat, centerLon], zoom, { animate: true });
    group.clearLayers();

    // Primary location ring
    L.circleMarker([centerLat, centerLon], {
      radius: 9,
      color: '#164E3B',
      weight: 2.5,
      fillColor: '#B9E4CD',
      fillOpacity: 0.85,
    })
      .bindPopup(`<strong>Selected Area</strong><br/>${centerLat.toFixed(4)}, ${centerLon.toFixed(4)}`)
      .addTo(group);

    markers.forEach((m) => {
      L.circleMarker([m.lat, m.lon], {
        radius: 7,
        color: '#202B27',
        weight: 1.5,
        fillColor: m.color || '#E76F51',
        fillOpacity: 0.9,
      })
        .bindPopup(`<strong>${m.label}</strong>${m.detail ? `<br/>${m.detail}` : ''}`)
        .addTo(group);
    });
  }, [centerLat, centerLon, zoom, markers]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl overflow-hidden border border-[#164E3B]/15 bg-[#EAF2ED]`}
      aria-label="OpenStreetMap interactive location view"
    />
  );
}
