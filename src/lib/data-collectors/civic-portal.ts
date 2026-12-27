import { prisma } from "@/lib/db";
import { boundingBox, haversineDistanceKm } from "@/lib/geo/spatial";
import type { AnchorRecord } from "@/types";

/**
 * Source D: Bengaluru Open Data / data.gov.in / BWCC-GBA civic markers cache reader.
 * Uses SQL bounding-box filter before exact Haversine check.
 */
export async function collectCivicMarkers(params: {
  lat: number;
  lng: number;
  radiusKm: number;
}): Promise<{ count: number; anchors: AnchorRecord[]; sourceLabel: string }> {
  const bb = boundingBox(params.lat, params.lng, params.radiusKm);
  const markers = await prisma.civicMarker.findMany({
    where: {
      lat: { gte: bb.south, lte: bb.north },
      lng: { gte: bb.west, lte: bb.east },
    },
  });

  const inRadius = markers
    .map((m) => ({
      ...m,
      distanceKm: haversineDistanceKm(params.lat, params.lng, m.lat, m.lng),
    }))
    .filter((m) => m.distanceKm <= params.radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const anchors: AnchorRecord[] = inRadius.map((m) => ({
    id: `civic-${m.id}`,
    name: m.name,
    anchorType:
      m.markerType === "bus_stop"
        ? "transit_bus"
        : m.markerType === "park"
          ? "park"
          : m.markerType === "parking"
            ? "parking"
            : "civic",
    lat: m.lat,
    lng: m.lng,
    distanceKm: m.distanceKm,
    weight:
      m.markerType === "indira_canteen" || m.markerType === "bus_stop"
        ? 1.9
        : m.markerType === "commercial_node"
          ? 2.2
          : 1.0,
    source: "CIVIC PORTAL",
  }));

  return {
    count: inRadius.length,
    anchors,
    sourceLabel:
      inRadius.length > 0
        ? `Bengaluru Open Data / BWCC Cache (${inRadius.length} markers)`
        : "Civic Portal Cache (empty — run scripts/ingest-civic-data.ts)",
  };
}
