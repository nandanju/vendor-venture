import type { CategoryConfig } from "@/lib/config/categories";
import { DEFAULT_OVERPASS_ENDPOINTS } from "@/lib/config/nagarbhavi";
import { prisma } from "@/lib/db";
import { haversineDistanceKm, roundCoord } from "@/lib/geo/spatial";
import type { AnchorRecord, RawPoiRecord, RoadSummary } from "@/types";

export interface OverpassFetchResult {
  competitors: RawPoiRecord[];
  anchors: AnchorRecord[];
  roads: RoadSummary;
  cached: boolean;
  endpointUsed: string;
  fetchedAt: string;
  warnings: string[];
}

interface OverpassElement {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function getEndpoints(): string[] {
  const fromEnv = process.env.OVERPASS_ENDPOINTS;
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return DEFAULT_OVERPASS_ENDPOINTS;
}

function buildOverpassQuery(
  lat: number,
  lng: number,
  radiusMeters: number,
  category: CategoryConfig
): string {
  // Clamp anchor/road query radius to keep public Overpass responsive
  const anchorRadius = Math.min(radiusMeters, 2500);
  const roadRadius = Math.min(radiusMeters, 1500);
  const poiRadius = Math.min(radiusMeters, 10000);

  const compClauses =
    category.id === "custom"
      ? [
          `nwr["shop"](around:${poiRadius},${lat},${lng});`,
          `nwr["amenity"~"restaurant|cafe|fast_food|pharmacy|clinic|fuel|bank"](around:${poiRadius},${lat},${lng});`,
        ]
      : category.osmSelectors.map((sel) => `nwr${sel}(around:${poiRadius},${lat},${lng});`);

  // Also grab general shops/amenities lightly so filtering pipeline shows real raw vs matched counts
  const broadSampleClause = `node["shop"](around:${Math.min(poiRadius, 2000)},${lat},${lng});`;

  const anchorClauses = [
    `nwr["amenity"~"university|college|school|hospital|clinic|bank|atm|parking|place_of_worship"](around:${anchorRadius},${lat},${lng});`,
    `node["highway"="bus_stop"](around:${anchorRadius},${lat},${lng});`,
    `node["public_transport"~"platform|station|stop_position"](around:${anchorRadius},${lat},${lng});`,
    `node["railway"~"station|subway_entrance"](around:${Math.min(radiusMeters, 4000)},${lat},${lng});`,
    `nwr["leisure"="park"](around:${anchorRadius},${lat},${lng});`,
    `nwr["building"~"apartments|residential"](around:${Math.min(anchorRadius, 1500)},${lat},${lng});`,
  ];

  const roadClauses = [
    `way["highway"~"trunk|primary|secondary|residential|footway"](around:${roadRadius},${lat},${lng});`,
  ];

  return `[out:json][timeout:25];
(
  ${compClauses.join("\n  ")}
  ${broadSampleClause}
  ${anchorClauses.join("\n  ")}
  ${roadClauses.join("\n  ")}
);
out center tags 1800;`;
}

function classifyAnchor(tags: Record<string, string>): {
  type: AnchorRecord["anchorType"];
  weight: number;
} | null {
  if (tags.amenity === "university") return { type: "university", weight: 5.0 };
  if (tags.amenity === "college") return { type: "college", weight: 4.0 };
  if (tags.amenity === "school") return { type: "school", weight: 2.2 };
  if (tags.amenity === "hospital" || tags.amenity === "clinic")
    return { type: "hospital", weight: 3.6 };
  if (tags.railway === "station" || tags.railway === "subway_entrance")
    return { type: "transit_rail", weight: 4.8 };
  if (
    tags.highway === "bus_stop" ||
    tags.public_transport === "platform" ||
    tags.public_transport === "station" ||
    tags.public_transport === "stop_position"
  )
    return { type: "transit_bus", weight: 2.0 };
  if (tags.leisure === "park") return { type: "park", weight: 1.8 };
  if (tags.amenity === "place_of_worship") return { type: "worship", weight: 1.7 };
  if (tags.building === "apartments" || tags.building === "residential")
    return { type: "apartment", weight: 1.0 };
  if (tags.amenity === "bank" || tags.amenity === "atm") return { type: "bank", weight: 1.4 };
  if (tags.amenity === "parking") return { type: "parking", weight: 1.2 };
  return null;
}

function parseElements(
  elements: OverpassElement[],
  centerLat: number,
  centerLng: number
): {
  competitors: RawPoiRecord[];
  anchors: AnchorRecord[];
  roads: RoadSummary;
} {
  const competitors: RawPoiRecord[] = [];
  const anchors: AnchorRecord[] = [];
  const roads: RoadSummary = {
    trunkCount: 0,
    primaryCount: 0,
    secondaryCount: 0,
    residentialCount: 0,
    footwayCount: 0,
    nearestMajorRoadKm: null,
    nearestRoadClass: null,
  };

  for (const el of elements) {
    const tags = el.tags ?? {};
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat === undefined || lng === undefined) continue;

    const distKm = haversineDistanceKm(centerLat, centerLng, lat, lng);

    // Road segments
    if (el.type === "way" && tags.highway) {
      const hw = tags.highway;
      if (hw === "trunk" || hw === "trunk_link") {
        roads.trunkCount++;
        if (roads.nearestMajorRoadKm === null || distKm < roads.nearestMajorRoadKm) {
          roads.nearestMajorRoadKm = distKm;
          roads.nearestRoadClass = "trunk (ORR)";
        }
      } else if (hw === "primary" || hw === "primary_link") {
        roads.primaryCount++;
        if (roads.nearestMajorRoadKm === null || distKm < roads.nearestMajorRoadKm) {
          roads.nearestMajorRoadKm = distKm;
          roads.nearestRoadClass = "primary";
        }
      } else if (hw === "secondary" || hw === "secondary_link") {
        roads.secondaryCount++;
        if (roads.nearestMajorRoadKm === null || distKm < roads.nearestMajorRoadKm) {
          roads.nearestMajorRoadKm = distKm;
          roads.nearestRoadClass = "secondary";
        }
      } else if (hw === "residential") {
        roads.residentialCount++;
      } else if (hw === "footway" || hw === "pedestrian") {
        roads.footwayCount++;
      }
      continue;
    }

    // Demand & Footfall Anchors
    const anchorInfo = classifyAnchor(tags);
    if (anchorInfo) {
      anchors.push({
        id: `osm-anchor-${el.type}-${el.id}`,
        name:
          tags.name ||
          tags["name:en"] ||
          tags.amenity ||
          tags.railway ||
          tags.highway ||
          tags.leisure ||
          anchorInfo.type,
        anchorType: anchorInfo.type,
        lat,
        lng,
        distanceKm: distKm,
        weight: anchorInfo.weight,
        source: "OSM",
      });
    }

    // Business / Competitor POIs
    const isBusinessPoi = Boolean(tags.shop || tags.amenity || tags.office || tags.craft);
    if (isBusinessPoi) {
      const catTag =
        tags.shop || tags.amenity || tags.office || tags.craft || "business";
      const name = tags.name || tags["name:en"] || tags.brand || "";
      const addrParts = [
        tags["addr:housenumber"],
        tags["addr:street"],
        tags["addr:suburb"],
        tags["addr:postcode"],
      ].filter(Boolean);

      competitors.push({
        id: `osm-${el.type}-${el.id}`,
        osmId: `${el.type}/${el.id}`,
        name,
        lat,
        lng,
        categoryTag: catTag,
        rawTags: tags,
        sources: ["OSM"],
        permanentlyClosed:
          tags.disused === "yes" ||
          tags["abandoned:shop"] !== undefined ||
          tags["disused:shop"] !== undefined ||
          tags["disused:amenity"] !== undefined,
        openingHours: tags.opening_hours,
        address: addrParts.length > 0 ? addrParts.join(", ") : undefined,
        distanceKm: distKm,
        mapUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      });
    }
  }

  anchors.sort((a, b) => a.distanceKm - b.distanceKm);
  return { competitors, anchors, roads };
}

export async function fetchOverpassDirect(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  category: CategoryConfig;
  timeoutMs?: number;
}): Promise<{
  elements: OverpassElement[];
  endpointUsed: string;
  warnings: string[];
}> {
  const { lat, lng, radiusKm, category, timeoutMs = 26000 } = params;
  const query = buildOverpassQuery(lat, lng, Math.round(radiusKm * 1000), category);
  const endpoints = getEndpoints();
  const warnings: string[] = [];

  for (const endpoint of endpoints) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
            "User-Agent": "VendorVenture/1.0 (Nagarbhavi Bengaluru feasibility tool)",
          },
          body: new URLSearchParams({ data: query }).toString(),
          signal: controller.signal,
          cache: "no-store",
        });
        clearTimeout(timer);

        if (!res.ok) {
          warnings.push(`Overpass ${endpoint} attempt ${attempt} returned HTTP ${res.status}`);
          if ((res.status === 429 || res.status === 504) && attempt === 1) {
            await new Promise((r) => setTimeout(r, 900));
          }
          continue;
        }
        const json = (await res.json()) as { elements?: OverpassElement[] };
        if (Array.isArray(json.elements)) {
          if (json.elements.length >= 1800) {
            warnings.push(
              `Overpass response capped at 1,800 elements; some peripheral POIs may be truncated at larger radii.`
            );
          }
          return {
            elements: json.elements,
            endpointUsed: endpoint,
            warnings,
          };
        }
      } catch (err) {
        clearTimeout(timer);
        warnings.push(
          `Overpass ${endpoint} attempt ${attempt} failed: ${
            err instanceof Error ? err.message : "unknown error"
          }`
        );
      }
    }
  }

  throw new Error(
    `All Overpass endpoints failed. Details: ${warnings.join(" | ")}`
  );
}

/**
 * Source A: Live OpenStreetMap Overpass collector with 24-hour DB cache
 * keyed by `${round(lat,3)}:${round(lng,3)}:${radiusKm}:${categoryId}`.
 */
export async function collectOverpassData(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  category: CategoryConfig;
  bypassCache?: boolean;
}): Promise<OverpassFetchResult> {
  const { lat, lng, radiusKm, category, bypassCache = false } = params;
  const cacheKey = `${roundCoord(lat, 3)}:${roundCoord(lng, 3)}:${radiusKm}:${category.id}`;
  const now = new Date();

  if (!bypassCache) {
    try {
      const existing = await prisma.overpassCache.findUnique({
        where: { cacheKey },
      });
      if (existing && existing.expiresAt > now) {
        const parsed = JSON.parse(existing.payloadJson) as {
          elements: OverpassElement[];
          endpointUsed: string;
        };
        const structured = parseElements(parsed.elements, lat, lng);
        return {
          ...structured,
          cached: true,
          endpointUsed: `${parsed.endpointUsed} (24h cache)`,
          fetchedAt: existing.createdAt.toISOString(),
          warnings: [],
        };
      }
    } catch {
      // Cache miss or DB error falls through to live query
    }
  }

  try {
    const live = await fetchOverpassDirect({ lat, lng, radiusKm, category });
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    try {
      await prisma.overpassCache.upsert({
        where: { cacheKey },
        update: {
          payloadJson: JSON.stringify({
            elements: live.elements,
            endpointUsed: live.endpointUsed,
          }),
          expiresAt,
          createdAt: now,
        },
        create: {
          cacheKey,
          lat: roundCoord(lat, 3),
          lng: roundCoord(lng, 3),
          radiusKm,
          categoryId: category.id,
          source: "OSM_OVERPASS",
          payloadJson: JSON.stringify({
            elements: live.elements,
            endpointUsed: live.endpointUsed,
          }),
          expiresAt,
        },
      });
    } catch {
      // Non-fatal if cache write fails
    }

    const structured = parseElements(live.elements, lat, lng);
    return {
      ...structured,
      cached: false,
      endpointUsed: live.endpointUsed,
      fetchedAt: now.toISOString(),
      warnings: live.warnings,
    };
  } catch (err) {
    // Graceful stale-cache fallback ONLY if a previous real Overpass response exists
    try {
      const stale = await prisma.overpassCache.findUnique({ where: { cacheKey } });
      if (stale) {
        const parsed = JSON.parse(stale.payloadJson) as {
          elements: OverpassElement[];
          endpointUsed: string;
        };
        const structured = parseElements(parsed.elements, lat, lng);
        return {
          ...structured,
          cached: true,
          endpointUsed: `${parsed.endpointUsed} (stale cache fallback)`,
          fetchedAt: stale.createdAt.toISOString(),
          warnings: [
            "Live Overpass temporarily unreachable; serving previously cached real OSM data.",
            err instanceof Error ? err.message : "",
          ].filter(Boolean),
        };
      }
    } catch {
      // ignore
    }

    // Never fabricate fake competitor lists! Return empty with explicit warning.
    return {
      competitors: [],
      anchors: [],
      roads: {
        trunkCount: 0,
        primaryCount: 0,
        secondaryCount: 0,
        residentialCount: 0,
        footwayCount: 0,
        nearestMajorRoadKm: null,
        nearestRoadClass: null,
      },
      cached: false,
      endpointUsed: "none (unreachable)",
      fetchedAt: now.toISOString(),
      warnings: [
        "OpenStreetMap Overpass API could not be reached right now. No fabricated POIs were substituted.",
        err instanceof Error ? err.message : "",
      ].filter(Boolean),
    };
  }
}
