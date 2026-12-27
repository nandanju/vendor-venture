import { BUSINESS_CATEGORIES } from "@/lib/config/categories";
import { BENGALURU_VIEWBOX, NAGARBHAVI_CENTER, NAGARBHAVI_PRESETS } from "@/lib/config/nagarbhavi";
import { tokenMatchesText } from "@/lib/pipeline/competitor-filter";

export function matchCategoryInput(input: string): { id: string; custom?: string } {
  const lower = input.toLowerCase();
  for (const cat of BUSINESS_CATEGORIES) {
    if (cat.id === "custom") continue;
    if (
      cat.label.toLowerCase().includes(lower) ||
      cat.shortLabel.toLowerCase().includes(lower) ||
      cat.synonyms.some((s) => tokenMatchesText(s, lower))
    ) {
      return { id: cat.id };
    }
  }
  return { id: "custom", custom: input };
}

export async function resolveLocationCoords(location: string): Promise<{
  lat: number;
  lng: number;
  label: string;
  usedFallback: boolean;
}> {
  const lower = location.toLowerCase();
  const preset = NAGARBHAVI_PRESETS.find(
    (p) =>
      p.shortLabel.toLowerCase().includes(lower) ||
      (/\bkle\b/i.test(lower) && p.id === "kle-college") ||
      (/\b2nd\b/i.test(lower) && p.id === "nagarbhavi-2nd-stage") ||
      (/\borr\b/i.test(lower) && p.id === "orr-deepashri") ||
      (/\b(ambedkar|drait|dr\.\s*ait|ait|mallathahalli)\b/i.test(lower) && p.id === "dr-ait")
  );
  if (preset) {
    return { lat: preset.lat, lng: preset.lng, label: preset.label, usedFallback: false };
  }

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("q", `${location}, Bengaluru`);
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycodes", "in");
    url.searchParams.set(
      "viewbox",
      `${BENGALURU_VIEWBOX.west},${BENGALURU_VIEWBOX.north},${BENGALURU_VIEWBOX.east},${BENGALURU_VIEWBOX.south}`
    );
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "VendorVenture/1.0 (Nagarbhavi Bengaluru feasibility app)" },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (data[0]) {
        return {
          lat: Number(data[0].lat),
          lng: Number(data[0].lon),
          label: data[0].display_name.split(",").slice(0, 3).join(", "),
          usedFallback: false,
        };
      }
    }
  } catch {
    // Fallback below
  }

  return {
    lat: NAGARBHAVI_CENTER.lat,
    lng: NAGARBHAVI_CENTER.lng,
    label: `${location} (centered near BDA Complex Nagarbhavi)`,
    usedFallback: true,
  };
}
