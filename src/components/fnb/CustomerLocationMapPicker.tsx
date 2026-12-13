import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface CustomerLocationMapPickerProps {
  lat?: number;
  lng?: number;
  storeLat?: number;
  storeLng?: number;
  storeName?: string;
  customerLabel?: string;
  readOnly?: boolean;
  heightClass?: string;
  onChangeLocation?: (lat: number, lng: number) => void;
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const CustomerLocationMapPicker: React.FC<CustomerLocationMapPickerProps> = ({
  lat,
  lng,
  storeLat = 21.0245,
  storeLng = 105.8576,
  storeName = 'QUỲNH TEA',
  customerLabel = 'Vị trí giao hàng',
  readOnly = false,
  heightClass = 'h-56',
  onChangeLocation,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChangeLocation);

  useEffect(() => {
    onChangeRef.current = onChangeLocation;
  }, [onChangeLocation]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const hasPin =
      typeof lat === 'number' &&
      Number.isFinite(lat) &&
      typeof lng === 'number' &&
      Number.isFinite(lng);

    const map = L.map(containerRef.current, {
      center: hasPin ? [lat!, lng!] : [storeLat, storeLng],
      zoom: hasPin ? 16 : 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (!readOnly) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        const nextLat = Number(e.latlng.lat.toFixed(6));
        const nextLng = Number(e.latlng.lng.toFixed(6));
        onChangeRef.current?.(nextLat, nextLng);
      });
    }

    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [readOnly]);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const storeIcon = L.divIcon({
      className: 'qt-store-pin',
      html: `<div style="width:28px;height:28px;border-radius:9999px;background:#f59e0b;border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.45);display:flex;align-items:center;justify-content:center;color:#0f172a;font-weight:800;font-size:10px;">QT</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });

    L.marker([storeLat, storeLng], { icon: storeIcon })
      .bindPopup(`<b>${escapeHtml(storeName)}</b><br/>Cửa hàng gốc`)
      .addTo(group);

    const hasPin =
      typeof lat === 'number' &&
      Number.isFinite(lat) &&
      typeof lng === 'number' &&
      Number.isFinite(lng);

    if (hasPin) {
      const customerIcon = L.divIcon({
        className: 'qt-customer-pin',
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:#06b6d4;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(6,182,212,0.55);display:flex;align-items:center;justify-content:center;color:#04111a;font-weight:900;font-size:11px;">KH</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const marker = L.marker([lat!, lng!], {
        icon: customerIcon,
        draggable: !readOnly,
      })
        .bindPopup(
          `<b>${escapeHtml(customerLabel)}</b><br/>${lat!.toFixed(6)}, ${lng!.toFixed(6)}`
        )
        .addTo(group);

      if (!readOnly) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onChangeRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
        });
      }

      L.polyline(
        [
          [storeLat, storeLng],
          [lat!, lng!],
        ],
        {
          color: '#22d3ee',
          weight: 2.5,
          opacity: 0.7,
          dashArray: '6, 6',
        }
      ).addTo(group);

      const bounds = L.latLngBounds([
        [storeLat, storeLng],
        [lat!, lng!],
      ]);
      if (readOnly) {
        map.fitBounds(bounds, { padding: [34, 34], maxZoom: 16 });
      } else {
        map.setView([lat!, lng!], Math.max(map.getZoom(), 15), { animate: true });
      }
    } else {
      map.setView([storeLat, storeLng], 14, { animate: true });
    }

    window.setTimeout(() => {
      map.invalidateSize();
    }, 100);
  }, [lat, lng, storeLat, storeLng, storeName, customerLabel, readOnly]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {!readOnly && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-[400] px-2.5 py-1 rounded-lg bg-slate-950/90 border border-slate-700 text-[10.5px] text-slate-200 shadow">
          Chạm lên bản đồ hoặc kéo ghim xanh để chỉnh vị trí chính xác
        </div>
      )}
    </div>
  );
};
