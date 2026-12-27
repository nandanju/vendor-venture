import { NextResponse } from "next/server";
import { BENGALURU_VIEWBOX, NAGARBHAVI_PRESETS } from "@/lib/config/nagarbhavi";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

interface GeocodeCacheEntry {
  results: Array<{ displayName: string; lat: number; lng: number; source: string }>;
  expiresAt: number;
}
const geocodeCache = new Map<string, GeocodeCacheEntry>();
const MAX_GEOCODE_CACHE = 300;

function setGeocodeCache(key: string, entry: GeocodeCacheEntry) {
  const now = Date.now();
  for (const [k, v] of geocodeCache.entries()) {
    if (v.expiresAt <= now) geocodeCache.delete(k);
  }
  if (geocodeCache.size >= MAX_GEOCODE_CACHE) {
    const firstKey = geocodeCache.keys().next().value;
    if (firstKey) geocodeCache.delete(firstKey);
  }
  geocodeCache.set(key, entry);
}

export async function GET(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `geocode:${ip}`, limit: 25, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "RATE_LIMITED", message: "Too many geocoding requests. Try again shortly." },
      },
      { status: 429 }
    );
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (q.length < 2) {
    return NextResponse.json({
      ok: true,
      data: {
        results: NAGARBHAVI_PRESETS.map((p) => ({
          displayName: p.label,
          lat: p.lat,
          lng: p.lng,
          source: "preset",
        })),
      },
      meta: { cached: true, timestamp: new Date().toISOString() },
    });
  }

  const cacheKey = q.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json({
      ok: true,
      data: { results: cached.results },
      meta: { cached: true, sources: ["OSM NOMINATIM"], timestamp: new Date().toISOString() },
    });
  }

  try {
    const biasedQuery = q.toLowerCase().includes("bengaluru") || q.toLowerCase().includes("bangalore")
      ? q
      : `${q}, Nagarbhavi, Bengaluru`;

    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", biasedQuery);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "6");
    url.searchParams.set("countrycodes", "in");
    url.searchParams.set(
      "viewbox",
      `${BENGALURU_VIEWBOX.west},${BENGALURU_VIEWBOX.north},${BENGALURU_VIEWBOX.east},${BENGALURU_VIEWBOX.south}`
    );

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "VendorVenture/1.0 (Nagarbhavi Bengaluru feasibility app)",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Nominatim HTTP ${res.status}`);
    }

    const raw = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
    }>;

    const results = raw.map((item) => ({
      displayName: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon),
      source: "OSM NOMINATIM",
    }));

    setGeocodeCache(cacheKey, {
      results,
      expiresAt: Date.now() + 1000 * 60 * 60,
    });

    return NextResponse.json({
      ok: true,
      data: { results },
      meta: { cached: false, sources: ["OSM NOMINATIM"], timestamp: new Date().toISOString() },
    });
  } catch (err) {
    // Graceful fallback to matching presets
    const matched = NAGARBHAVI_PRESETS.filter(
      (p) =>
        p.label.toLowerCase().includes(cacheKey) ||
        p.shortLabel.toLowerCase().includes(cacheKey)
    ).map((p) => ({
      displayName: p.label,
      lat: p.lat,
      lng: p.lng,
      source: "NAGARBHAVI PRESET",
    }));

    return NextResponse.json({
      ok: true,
      data: {
        results: matched.length > 0 ? matched : NAGARBHAVI_PRESETS.map((p) => ({
          displayName: p.label,
          lat: p.lat,
          lng: p.lng,
          source: "NAGARBHAVI PRESET",
        })),
        warning: err instanceof Error ? err.message : "Geocoder temporarily unavailable.",
      },
      meta: { cached: false, timestamp: new Date().toISOString() },
    });
  }
}
