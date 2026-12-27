"use client";

import React, { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import type { AnchorRecord, RawPoiRecord } from "@/types";

export interface LeafletMapProps {
  centerLat: number;
  centerLng: number;
  radiusKm?: number;
  onPinChange?: (lat: number, lng: number) => void;
  competitors?: RawPoiRecord[];
  anchors?: AnchorRecord[];
  showCompetitors?: boolean;
  showVerified?: boolean;
  showAnchors?: boolean;
  heightClass?: string;
}

function createPinIcon() {
  return L.divIcon({
    className: "vv-pin-icon",
    html: `<div style="width:28px;height:28px;border-radius:9999px 9999px 9999px 0;background:#2563EB;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 4px 12px rgba(37,99,235,0.45);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
  });
}

function MapUpdater({ lat, lng, radiusKm }: { lat: number; lng: number; radiusKm?: number }) {
  const map = useMap();
  useEffect(() => {
    const zoom =
      !radiusKm || radiusKm <= 1 ? 15 : radiusKm <= 2 ? 14 : radiusKm <= 5 ? 13 : 12;
    map.setView([lat, lng], zoom, { animate: true });
  }, [lat, lng, radiusKm, map]);
  return null;
}

function MapClickHandler({ onPinChange }: { onPinChange?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      if (onPinChange) {
        onPinChange(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
      }
    },
  });
  return null;
}

export default function LeafletMap({
  centerLat,
  centerLng,
  radiusKm,
  onPinChange,
  competitors = [],
  anchors = [],
  showCompetitors = true,
  showVerified = true,
  showAnchors = true,
  heightClass = "h-[460px]",
}: LeafletMapProps) {
  const pinIcon = useMemo(() => createPinIcon(), []);

  return (
    <div className={`w-full overflow-hidden rounded-b-2xl ${heightClass}`}>
      <MapContainer
        center={[centerLat, centerLng]}
        zoom={14}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapUpdater lat={centerLat} lng={centerLng} radiusKm={radiusKm} />
        <MapClickHandler onPinChange={onPinChange} />

        {radiusKm && (
          <Circle
            center={[centerLat, centerLng]}
            radius={radiusKm * 1000}
            pathOptions={{
              color: "#0B8F5A",
              fillColor: "#10B981",
              fillOpacity: 0.1,
              weight: 2,
              dashArray: "6 6",
            }}
          />
        )}

        <Marker
          position={[centerLat, centerLng]}
          icon={pinIcon}
          draggable={Boolean(onPinChange)}
          eventHandlers={{
            dragend(e) {
              const m = e.target as L.Marker;
              const p = m.getLatLng();
              if (onPinChange) {
                onPinChange(Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5)));
              }
            },
          }}
        >
          <Popup>
            <div className="text-xs">
              <div className="font-bold text-slate-900">Selected Business Pin</div>
              <div className="font-mono text-slate-600">
                {centerLat.toFixed(5)}, {centerLng.toFixed(5)}
              </div>
            </div>
          </Popup>
        </Marker>

        {competitors.map((c) => {
          const isVerified = c.sources.includes("VERIFIED COMMUNITY");
          if (isVerified && !showVerified) return null;
          if (!isVerified && !showCompetitors) return null;
          return (
            <CircleMarker
              key={c.id}
              center={[c.lat, c.lng]}
              radius={isVerified ? 7 : 6}
              pathOptions={{
                color: isVerified ? "#047857" : "#DC2626",
                fillColor: isVerified ? "#10B981" : "#EF4444",
                fillOpacity: 0.85,
                weight: 1.5,
              }}
            >
              <Popup>
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-slate-900">{c.name}</div>
                  <div className="text-slate-600">
                    {c.categoryTag.replaceAll("_", " ")} · {(c.distanceKm ?? 0).toFixed(2)} km
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {c.sources.map((s) => (
                      <span
                        key={s}
                        className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          );
        })}

        {showAnchors &&
          anchors.slice(0, 60).map((a) => (
            <CircleMarker
              key={a.id}
              center={[a.lat, a.lng]}
              radius={5}
              pathOptions={{
                color: "#3730A3",
                fillColor: "#6366F1",
                fillOpacity: 0.8,
                weight: 1.2,
              }}
            >
              <Popup>
                <div className="text-xs">
                  <div className="font-bold text-indigo-900">{a.name}</div>
                  <div className="capitalize text-slate-600">
                    {a.anchorType.replaceAll("_", " ")} · {a.distanceKm.toFixed(2)} km
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          ))}
      </MapContainer>
    </div>
  );
}
