import assert from "node:assert/strict";
import { getCategoryConfig } from "../src/lib/config/categories";
import { NAGARBHAVI_CENTER } from "../src/lib/config/nagarbhavi";
import { fetchOverpassDirect } from "../src/lib/data-collectors/overpass";
import { runCompetitorPipeline } from "../src/lib/pipeline/competitor-filter";
import { haversineDistanceKm } from "../src/lib/geo/spatial";
import type { RawPoiRecord } from "../src/types";

async function main() {
  const category = getCategoryConfig("tiffin-restaurant");
  const radiusKm = 2;
  console.log(
    `Running live Overpass smoke check at ${NAGARBHAVI_CENTER.name} (${NAGARBHAVI_CENTER.lat}, ${NAGARBHAVI_CENTER.lng}), radius=${radiusKm} km, category=${category.label}...`
  );

  const live = await fetchOverpassDirect({
    lat: NAGARBHAVI_CENTER.lat,
    lng: NAGARBHAVI_CENTER.lng,
    radiusKm,
    category,
    timeoutMs: 30000,
  });

  console.log(`Endpoint used: ${live.endpointUsed}`);
  console.log(`Total OSM elements returned: ${live.elements.length}`);

  const pois: RawPoiRecord[] = live.elements
    .map((el) => {
      const tags = el.tags ?? {};
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat === undefined || lng === undefined) return null;
      if (!tags.shop && !tags.amenity && !tags.office && !tags.craft) return null;
      return {
        id: `osm-${el.type}-${el.id}`,
        osmId: `${el.type}/${el.id}`,
        name: tags.name || tags["name:en"] || "",
        lat,
        lng,
        categoryTag: tags.amenity || tags.shop || "business",
        rawTags: tags,
        sources: ["OSM"] as const,
        distanceKm: haversineDistanceKm(
          NAGARBHAVI_CENTER.lat,
          NAGARBHAVI_CENTER.lng,
          lat,
          lng
        ),
      } as RawPoiRecord;
    })
    .filter((x): x is RawPoiRecord => x !== null);

  const pipeline = runCompetitorPipeline({
    records: pois,
    centerLat: NAGARBHAVI_CENTER.lat,
    centerLng: NAGARBHAVI_CENTER.lng,
    radiusKm,
    category,
  });

  console.log("6-Stage Pipeline Summary:");
  console.log({
    rawRecords: pipeline.rawRecords,
    validRecords: pipeline.validRecords,
    categoryMatch: pipeline.categoryMatch,
    withinRadius: pipeline.withinRadius,
    duplicatesRemoved: pipeline.duplicatesRemoved,
    finalUniqueCompetitors: pipeline.finalUniqueCompetitors,
  });

  assert.ok(pipeline.rawRecords > 0, "Expected rawRecords > 0 from live Overpass API");
  assert.ok(
    pipeline.finalUniqueCompetitors > 0,
    "Expected named Nagarbhavi Tiffin/Restaurant POIs > 0"
  );

  console.log("\nTop 8 Nearest Real Named Nagarbhavi POIs:");
  for (const c of pipeline.competitors.slice(0, 8)) {
    console.log(
      `  - ${c.name} (${c.categoryTag}) — ${(c.distanceKm ?? 0).toFixed(2)} km [${c.osmId}]`
    );
  }

  console.log("\nSMOKE CHECK PASSED ✅");
}

main().catch((err) => {
  console.error("SMOKE CHECK FAILED:", err);
  process.exit(1);
});
