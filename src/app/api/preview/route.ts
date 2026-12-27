import { NextResponse } from "next/server";
import { collectCivicMarkers } from "@/lib/data-collectors/civic-portal";
import { collectVerifiedCommunityBusinesses } from "@/lib/data-collectors/community";
import { prisma } from "@/lib/db";
import { boundingBox, haversineDistanceKm, isValidCoordinate } from "@/lib/geo/spatial";
import type { RawPoiRecord } from "@/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lat = Number(searchParams.get("lat") ?? "12.96824");
  const lng = Number(searchParams.get("lng") ?? "77.51266");
  const radiusKm = Math.min(10, Math.max(0.5, Number(searchParams.get("radiusKm") ?? "2")));

  if (!isValidCoordinate(lat, lng)) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_COORDS", message: "Invalid coordinates." } },
      { status: 400 }
    );
  }

  const bb = boundingBox(lat, lng, Math.max(radiusKm, 5));
  const [verified, civic, candidateCaches] = await Promise.all([
    collectVerifiedCommunityBusinesses({ lat, lng, radiusKm }),
    collectCivicMarkers({ lat, lng, radiusKm }),
    prisma.overpassCache.findMany({
      where: {
        expiresAt: { gt: new Date() },
        lat: { gte: bb.south, lte: bb.north },
        lng: { gte: bb.west, lte: bb.east },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const nearestCache = candidateCaches
    .map((c) => ({ c, d: haversineDistanceKm(lat, lng, c.lat, c.lng) }))
    .sort((a, b) => a.d - b.d)[0]?.c;

  const cachedOsmPois: RawPoiRecord[] = [];
  if (nearestCache) {
    try {
      const parsed = JSON.parse(nearestCache.payloadJson) as {
        elements?: Array<{
          type: string;
          id: number;
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
      };
      for (const el of parsed.elements ?? []) {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        const tags = el.tags ?? {};
        const name = tags.name || tags["name:en"];
        if (elLat === undefined || elLng === undefined || !name || (!tags.shop && !tags.amenity)) {
          continue;
        }
        const dist = haversineDistanceKm(lat, lng, elLat, elLng);
        if (dist > radiusKm) continue;
        cachedOsmPois.push({
          id: `preview-${el.type}-${el.id}`,
          name,
          lat: elLat,
          lng: elLng,
          categoryTag: tags.amenity || tags.shop || "business",
          rawTags: tags,
          sources: ["OSM"],
          distanceKm: dist,
        });
        if (cachedOsmPois.length >= 60) break;
      }
    } catch {
      // ignore parse errors
    }
  }

  return NextResponse.json({
    ok: true,
    data: {
      competitors: [...verified, ...cachedOsmPois],
      anchors: civic.anchors,
    },
    meta: { timestamp: new Date().toISOString() },
  });
}
