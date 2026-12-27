import type { CategoryConfig } from "@/lib/config/categories";
import { haversineDistanceKm } from "@/lib/geo/spatial";
import type { RawPoiRecord } from "@/types";

export interface GooglePlacesResult {
  enabled: boolean;
  records: RawPoiRecord[];
  statusLabel: string;
  warning?: string;
}

/**
 * Source B: Optional Google Places API (Nearby Search) enrichment.
 * Never throws when GOOGLE_MAPS_API_KEY is absent — runs cleanly in OSM-Only Mode.
 */
export async function collectGooglePlacesData(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  category: CategoryConfig;
}): Promise<GooglePlacesResult> {
  const apiKey = process.env.GOOGLE_MAPS_API_KEY?.trim();
  if (!apiKey) {
    return {
      enabled: false,
      records: [],
      statusLabel:
        "OSM-Only Mode (Add GOOGLE_MAPS_API_KEY to enrich ratings & footfall)",
    };
  }

  const radiusMeters = Math.min(Math.round(params.radiusKm * 1000), 10000);
  const url = new URL("https://maps.googleapis.com/maps/api/place/nearbysearch/json");
  url.searchParams.set("location", `${params.lat},${params.lng}`);
  url.searchParams.set("radius", String(radiusMeters));
  url.searchParams.set("keyword", params.category.shortLabel);
  if (params.category.defaultGoogleType) {
    url.searchParams.set("type", params.category.defaultGoogleType);
  }
  url.searchParams.set("key", apiKey);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        enabled: true,
        records: [],
        statusLabel: "Google Places unreachable — falling back to OSM",
        warning: `Google Places HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        place_id: string;
        name: string;
        geometry?: { location?: { lat: number; lng: number } };
        rating?: number;
        user_ratings_total?: number;
        price_level?: number;
        business_status?: string;
        opening_hours?: { open_now?: boolean };
        vicinity?: string;
        types?: string[];
      }>;
      error_message?: string;
    };

    if (data.status && data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      return {
        enabled: true,
        records: [],
        statusLabel: `Google Places status: ${data.status} (using OSM)`,
        warning: data.error_message,
      };
    }

    const records: RawPoiRecord[] = (data.results ?? [])
      .filter((item) => item.geometry?.location)
      .map((item) => {
        const lat = item.geometry!.location!.lat;
        const lng = item.geometry!.location!.lng;
        return {
          id: `gplaces-${item.place_id}`,
          placeId: item.place_id,
          name: item.name,
          lat,
          lng,
          categoryTag: item.types?.[0] ?? params.category.id,
          rawTags: {
            google_types: (item.types ?? []).join(" "),
            source: "google_places",
          },
          sources: ["GOOGLE PLACES"],
          permanentlyClosed: item.business_status === "CLOSED_PERMANENTLY",
          rating: item.rating,
          userRatingsTotal: item.user_ratings_total,
          priceLevel: item.price_level,
          openNow: item.opening_hours?.open_now,
          address: item.vicinity,
          distanceKm: haversineDistanceKm(params.lat, params.lng, lat, lng),
          mapUrl: `https://www.google.com/maps/place/?q=place_id:${item.place_id}`,
        };
      });

    return {
      enabled: true,
      records,
      statusLabel: `OSM + Google Places Enriched (${records.length} POIs)`,
    };
  } catch (err) {
    return {
      enabled: true,
      records: [],
      statusLabel: "Google Places timeout — using OSM data",
      warning: err instanceof Error ? err.message : "unknown error",
    };
  }
}
