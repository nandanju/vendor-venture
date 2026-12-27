import { describe, expect, it } from "vitest";
import { getCategoryConfig } from "@/lib/config/categories";
import {
  calculateFeasibilityScore,
  FACTOR_MAX_POINTS,
  TOTAL_MAX_SCORE,
} from "@/lib/scoring/feasibility-engine";

describe("8-Factor Feasibility Scoring Engine", () => {
  it("sums factor max scores to EXACTLY 100 points", () => {
    const sum = Object.values(FACTOR_MAX_POINTS).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
    expect(TOTAL_MAX_SCORE).toBe(100);
  });

  it("produces deterministic Strong/Moderate/Low bounds with maxTotal === 100", () => {
    const category = getCategoryConfig("tiffin-restaurant");
    const result = calculateFeasibilityScore({
      category,
      radiusKm: 2,
      availableCapital: 600_000,
      demographics: {
        estimatedPopulation: 58000,
        householdsEstimate: 14800,
        densityPerSqKm: 22000,
        literacyRate: 89.4,
        workforceRate: 47.1,
        dataStatus: "DIRECT DATA",
        sourceLabel: "Census/GBA",
        matchedWards: ["Nagarbhavi"],
        note: "test",
      },
      anchors: [
        {
          id: "a1",
          name: "KLE College",
          anchorType: "college",
          lat: 12.96,
          lng: 77.513,
          distanceKm: 0.4,
          weight: 4.0,
          source: "OSM",
        },
        {
          id: "a2",
          name: "BDA Bus Stop",
          anchorType: "transit_bus",
          lat: 12.968,
          lng: 77.512,
          distanceKm: 0.2,
          weight: 2.0,
          source: "OSM",
        },
        {
          id: "a3",
          name: "SBI Nagarbhavi",
          anchorType: "bank",
          lat: 12.968,
          lng: 77.513,
          distanceKm: 0.3,
          weight: 1.4,
          source: "OSM",
        },
      ],
      roads: {
        trunkCount: 2,
        primaryCount: 4,
        secondaryCount: 6,
        residentialCount: 20,
        footwayCount: 8,
        nearestMajorRoadKm: 0.15,
        nearestRoadClass: "trunk (ORR)",
      },
      pipeline: {
        rawRecords: 25,
        validRecords: 22,
        categoryMatch: 12,
        withinRadius: 10,
        duplicatesRemoved: 2,
        finalUniqueCompetitors: 8,
        competitors: [],
        nearestCompetitor: null,
        osmCount: 8,
        googleCount: 0,
        verifiedCommunityCount: 0,
        dedupPairsSample: [],
      },
      civicMarkersCount: 4,
    });

    expect(result.maxTotal).toBe(100);
    expect(result.factors).toHaveLength(8);
    expect(result.totalScore).toBeGreaterThanOrEqual(75);
    expect(result.verdictTier).toBe("STRONG");
    expect(result.factors.find((f) => f.id === "purchasing-power")?.dataStatus).toBe(
      "PROXY ESTIMATE"
    );
  });

  it("assigns lower financial score when availableCapital is zero", () => {
    const category = getCategoryConfig("electronics-store");
    const result = calculateFeasibilityScore({
      category,
      radiusKm: 2,
      availableCapital: 0,
      demographics: {
        estimatedPopulation: 40000,
        householdsEstimate: 10000,
        densityPerSqKm: 15000,
        literacyRate: 88,
        workforceRate: 45,
        dataStatus: "PROXY ESTIMATE",
        sourceLabel: "Proxy",
        matchedWards: [],
        note: "",
      },
      anchors: [],
      roads: {
        trunkCount: 0,
        primaryCount: 1,
        secondaryCount: 2,
        residentialCount: 10,
        footwayCount: 0,
        nearestMajorRoadKm: 0.8,
        nearestRoadClass: "primary",
      },
      pipeline: {
        rawRecords: 50,
        validRecords: 50,
        categoryMatch: 50,
        withinRadius: 50,
        duplicatesRemoved: 0,
        finalUniqueCompetitors: 50,
        competitors: [],
        nearestCompetitor: null,
        osmCount: 50,
        googleCount: 0,
        verifiedCommunityCount: 0,
        dedupPairsSample: [],
      },
      civicMarkersCount: 0,
    });

    expect(result.factors.find((f) => f.id === "financial-feasibility")?.score).toBe(0);
    expect(result.financingGap).toBe(result.estimatedRequiredCapital);
  });

  it("applies clustering bonus for high-clusterTolerance categories and gives 0 popPts when density is 0", () => {
    const clothing = getCategoryConfig("clothing-business");
    const baseInput = {
      category: clothing,
      radiusKm: 2,
      availableCapital: 500_000,
      demographics: {
        estimatedPopulation: 0,
        householdsEstimate: 0,
        densityPerSqKm: 0,
        literacyRate: 88,
        workforceRate: 45,
        dataStatus: "PROXY ESTIMATE" as const,
        sourceLabel: "Proxy",
        matchedWards: [],
        note: "",
      },
      anchors: [],
      roads: {
        trunkCount: 0,
        primaryCount: 1,
        secondaryCount: 2,
        residentialCount: 10,
        footwayCount: 0,
        nearestMajorRoadKm: 0.3,
        nearestRoadClass: "primary",
      },
      pipeline: {
        rawRecords: 1,
        validRecords: 1,
        categoryMatch: 1,
        withinRadius: 1,
        duplicatesRemoved: 0,
        finalUniqueCompetitors: 1,
        competitors: [],
        nearestCompetitor: {
          id: "c1",
          name: "Nearby Boutique",
          lat: 12.9682,
          lng: 77.5127,
          categoryTag: "clothes",
          rawTags: { shop: "clothes" },
          sources: ["OSM" as const],
          distanceKm: 0.08,
        },
        osmCount: 1,
        googleCount: 0,
        verifiedCommunityCount: 0,
        dedupPairsSample: [],
      },
      civicMarkersCount: 0,
    };

    const res = calculateFeasibilityScore(baseInput);
    expect(res.factors.find((f) => f.id === "local-demand")?.score).toBe(0);
    // Clustering bonus boosts competition score to max 20 for clothing hub at 0.08km
    expect(res.factors.find((f) => f.id === "competition")?.score).toBe(20);
  });
});
