import { describe, expect, it } from "vitest";
import { getCategoryConfig } from "@/lib/config/categories";
import { haversineDistanceKm, haversineDistanceMeters } from "@/lib/geo/spatial";
import {
  jaroWinklerSimilarity,
  runCompetitorPipeline,
} from "@/lib/pipeline/competitor-filter";
import type { RawPoiRecord } from "@/types";

describe("Haversine & 6-Stage Competitor Filtering Pipeline", () => {
  it("computes accurate Haversine distance near Nagarbhavi", () => {
    // BDA Complex to KLE College is roughly ~1.3 km
    const dist = haversineDistanceKm(12.96824, 77.51266, 12.9565, 77.5142);
    expect(dist).toBeGreaterThan(1.1);
    expect(dist).toBeLessThan(1.6);

    const meters = haversineDistanceMeters(12.96824, 77.51266, 12.9684, 77.51266);
    expect(meters).toBeGreaterThan(15);
    expect(meters).toBeLessThan(22);
  });

  it("merges cross-source duplicates within 35m and fuzzy name >= 0.78", () => {
    const sim = jaroWinklerSimilarity("udupi sagar", "udupi sagar hotel");
    expect(sim).toBeGreaterThanOrEqual(0.78);

    const category = getCategoryConfig("tiffin-restaurant");
    const records: RawPoiRecord[] = [
      // Duplicate pair (18m apart, similar name) — Google richer than OSM
      {
        id: "osm-1",
        osmId: "node/101",
        name: "Udupi Sagar",
        lat: 12.9682,
        lng: 77.5126,
        categoryTag: "restaurant",
        rawTags: { amenity: "restaurant" },
        sources: ["OSM"],
      },
      {
        id: "gp-1",
        placeId: "ChIJ_test_1",
        name: "Udupi Sagar Hotel",
        lat: 12.96832,
        lng: 77.51265,
        categoryTag: "restaurant",
        rawTags: { amenity: "restaurant" },
        sources: ["GOOGLE PLACES"],
        rating: 4.3,
        userRatingsTotal: 420,
      },
      // Distinct restaurant inside radius
      {
        id: "osm-2",
        osmId: "node/102",
        name: "Nagarbhavi Darshini",
        lat: 12.964,
        lng: 77.511,
        categoryTag: "fast_food",
        rawTags: { amenity: "fast_food" },
        sources: ["OSM"],
      },
      // Verified community shop
      {
        id: "comm-1",
        communityId: "cb-1",
        name: "Raghavendra Tiffin Corner",
        lat: 12.9675,
        lng: 77.513,
        categoryTag: "tiffin-restaurant",
        rawTags: { categoryId: "tiffin-restaurant" },
        sources: ["VERIFIED COMMUNITY"],
        isCommunityVerified: true,
      },
      // Junk / unnamed record -> dropped at Stage 2
      {
        id: "bad-1",
        name: "",
        lat: 12.968,
        lng: 77.512,
        categoryTag: "restaurant",
        rawTags: { amenity: "restaurant" },
        sources: ["OSM"],
      },
      // Wrong category -> dropped at Stage 3
      {
        id: "wrong-cat",
        name: "Apollo Pharmacy",
        lat: 12.968,
        lng: 77.512,
        categoryTag: "pharmacy",
        rawTags: { amenity: "pharmacy" },
        sources: ["OSM"],
      },
      // Outside 2 km radius -> dropped at Stage 4
      {
        id: "far-1",
        name: "Far Away Biryani",
        lat: 12.92,
        lng: 77.51,
        categoryTag: "restaurant",
        rawTags: { amenity: "restaurant" },
        sources: ["OSM"],
      },
    ];

    const res = runCompetitorPipeline({
      records,
      centerLat: 12.96824,
      centerLng: 77.51266,
      radiusKm: 2,
      category,
    });

    expect(res.rawRecords).toBe(7);
    expect(res.validRecords).toBe(6);
    expect(res.categoryMatch).toBe(5);
    expect(res.withinRadius).toBe(4);
    expect(res.duplicatesRemoved).toBe(1);
    expect(res.finalUniqueCompetitors).toBe(3);

    const merged = res.competitors.find((c) => c.name === "Udupi Sagar Hotel");
    expect(merged).toBeDefined();
    expect(merged?.sources).toContain("OSM");
    expect(merged?.sources).toContain("GOOGLE PLACES");
    expect(merged?.rating).toBe(4.3);
    expect(res.nearestCompetitor?.distanceKm).toBeLessThanOrEqual(
      res.competitors[1].distanceKm ?? Infinity
    );
  });

  it("uses word-boundary matching to avoid false positives like 'hp' inside 'shop' or 'tea' inside 'steakhouse'", () => {
    const petrol = getCategoryConfig("petrol-bunk");
    const tiffin = getCategoryConfig("tiffin-restaurant");
    const res = runCompetitorPipeline({
      records: [
        {
          id: "false-hp",
          name: "Coffee Shop Express",
          lat: 12.968,
          lng: 77.512,
          categoryTag: "shop",
          rawTags: { shop: "coffee" },
          sources: ["OSM"],
        },
        {
          id: "real-hp",
          name: "HP Petrol Bunk",
          lat: 12.968,
          lng: 77.512,
          categoryTag: "fuel",
          rawTags: { amenity: "fuel" },
          sources: ["OSM"],
        },
      ],
      centerLat: 12.96824,
      centerLng: 77.51266,
      radiusKm: 2,
      category: petrol,
    });
    expect(res.finalUniqueCompetitors).toBe(1);
    expect(res.competitors[0].name).toBe("HP Petrol Bunk");

    const teaCheck = runCompetitorPipeline({
      records: [
        {
          id: "false-tea",
          name: "Urban Steakhouse",
          lat: 12.968,
          lng: 77.512,
          categoryTag: "bar",
          rawTags: { amenity: "bar" },
          sources: ["OSM"],
        },
      ],
      centerLat: 12.96824,
      centerLng: 77.51266,
      radiusKm: 2,
      category: tiffin,
    });
    expect(teaCheck.finalUniqueCompetitors).toBe(0);
  });
});
