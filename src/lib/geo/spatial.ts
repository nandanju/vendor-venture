const EARTH_RADIUS_KM = 6371.0088;

export function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const safeA = clamp(a, 0, 1);
  const c = 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(Math.max(0, 1 - safeA)));
  return EARTH_RADIUS_KM * c;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  return haversineDistanceKm(lat1, lng1, lat2, lng2) * 1000;
}

export function isValidCoordinate(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function boundingBox(lat: number, lng: number, radiusKm: number) {
  const safeRadius = Number.isFinite(radiusKm) && radiusKm > 0 ? radiusKm : 1;
  const latDelta = safeRadius / 111.32;
  const lngDelta = safeRadius / (111.32 * Math.max(Math.cos(toRadians(lat)), 0.1));
  return {
    south: lat - latDelta,
    north: lat + latDelta,
    west: lng - lngDelta,
    east: lng + lngDelta,
  };
}

/**
 * Ray-casting point-in-polygon check for GeoJSON [lng, lat] rings.
 */
export function pointInPolygon(lat: number, lng: number, ring: Array<[number, number]>): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isRing(value: unknown): value is Array<[number, number]> {
  return (
    Array.isArray(value) &&
    value.length >= 4 &&
    Array.isArray(value[0]) &&
    typeof value[0][0] === "number" &&
    typeof value[0][1] === "number"
  );
}

function extractOuterRings(parsed: unknown): Array<Array<[number, number]>> {
  if (!parsed || typeof parsed !== "object") return [];
  const root = parsed as { type?: string; geometry?: unknown; coordinates?: unknown };
  const geom =
    root.type === "Feature" && root.geometry && typeof root.geometry === "object"
      ? (root.geometry as { type?: string; coordinates?: unknown })
      : root;

  if (geom.type === "Polygon" && Array.isArray(geom.coordinates) && isRing(geom.coordinates[0])) {
    return [geom.coordinates[0]];
  }
  if (geom.type === "MultiPolygon" && Array.isArray(geom.coordinates)) {
    const out: Array<Array<[number, number]>> = [];
    for (const poly of geom.coordinates) {
      if (Array.isArray(poly) && isRing(poly[0])) out.push(poly[0]);
    }
    return out;
  }
  return [];
}

/**
 * Area-weighted overlap fraction between a circle (center, radiusKm)
 * and a ward GeoJSON Polygon/MultiPolygon (or analytical disc approximation).
 */
export function estimateCirclePolygonOverlap(
  centerLat: number,
  centerLng: number,
  radiusKm: number,
  wardCenterLat: number,
  wardCenterLng: number,
  wardAreaSqKm: number,
  polygonGeoJson?: string | null
): { overlapFractionOfWard: number; circleAreaInsideWardSqKm: number } {
  const circleArea = Math.PI * radiusKm * radiusKm;

  if (polygonGeoJson) {
    try {
      const parsed = JSON.parse(polygonGeoJson);
      const rings = extractOuterRings(parsed);
      if (rings.length > 0) {
        let hits = 0;
        let samples = 0;
        const steps = 15;
        const bb = boundingBox(centerLat, centerLng, radiusKm);
        for (let r = 0; r < steps; r++) {
          for (let c = 0; c < steps; c++) {
            const sLat = bb.south + ((r + 0.5) / steps) * (bb.north - bb.south);
            const sLng = bb.west + ((c + 0.5) / steps) * (bb.east - bb.west);
            if (haversineDistanceKm(centerLat, centerLng, sLat, sLng) <= radiusKm) {
              samples++;
              if (rings.some((ring) => pointInPolygon(sLat, sLng, ring))) hits++;
            }
          }
        }
        if (samples > 0) {
          const circleAreaInside = circleArea * (hits / samples);
          const frac = clamp(circleAreaInside / Math.max(wardAreaSqKm, 0.05), 0, 1);
          return { overlapFractionOfWard: frac, circleAreaInsideWardSqKm: circleAreaInside };
        }
      }
    } catch {
      // Fallback to disc approximation below
    }
  }

  const r1 = radiusKm;
  const r2 = Math.sqrt(Math.max(wardAreaSqKm, 0.05) / Math.PI);
  const d = haversineDistanceKm(centerLat, centerLng, wardCenterLat, wardCenterLng);

  let intersectionArea = 0;
  if (d >= r1 + r2) {
    intersectionArea = 0;
  } else if (d <= Math.abs(r1 - r2)) {
    const rMin = Math.min(r1, r2);
    intersectionArea = Math.PI * rMin * rMin;
  } else {
    const part1 =
      r1 * r1 * Math.acos(clamp((d * d + r1 * r1 - r2 * r2) / (2 * d * r1), -1, 1));
    const part2 =
      r2 * r2 * Math.acos(clamp((d * d + r2 * r2 - r1 * r1) / (2 * d * r2), -1, 1));
    const part3 =
      0.5 *
      Math.sqrt(
        Math.max(0, (-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2))
      );
    intersectionArea = part1 + part2 - part3;
  }

  const frac = clamp(intersectionArea / Math.max(wardAreaSqKm, 0.05), 0, 1);
  return { overlapFractionOfWard: frac, circleAreaInsideWardSqKm: intersectionArea };
}

export function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

export function roundCoord(val: number, decimals = 3): number {
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(safe);
}
