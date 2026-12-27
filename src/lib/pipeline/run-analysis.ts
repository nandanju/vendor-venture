import { generateGeminiInsights } from "@/lib/ai/gemini";
import { getCategoryConfig } from "@/lib/config/categories";
import { collectCivicMarkers } from "@/lib/data-collectors/civic-portal";
import { collectVerifiedCommunityBusinesses } from "@/lib/data-collectors/community";
import { collectDemographics } from "@/lib/data-collectors/demographics";
import { collectGooglePlacesData } from "@/lib/data-collectors/google-places";
import { collectOverpassData } from "@/lib/data-collectors/overpass";
import { prisma } from "@/lib/db";
import { runCompetitorPipeline } from "@/lib/pipeline/competitor-filter";
import { calculateFeasibilityScore } from "@/lib/scoring/feasibility-engine";
import type { FeasibilitySnapshot, RadiusComparisonRow, SourceTag } from "@/types";

export interface RunAnalysisInput {
  locationLabel: string;
  lat: number;
  lng: number;
  radiusKm: number;
  categoryId: string;
  customCategory?: string;
  availableCapital: number;
  userId?: string | null;
  userName?: string | null;
  bypassCache?: boolean;
}

export async function runFullFeasibilityAnalysis(input: RunAnalysisInput): Promise<{
  reportId: string;
  snapshot: FeasibilitySnapshot;
}> {
  const {
    locationLabel,
    lat,
    lng,
    radiusKm,
    categoryId,
    customCategory,
    availableCapital,
    userId,
    userName,
    bypassCache,
  } = input;

  const category = getCategoryConfig(categoryId, customCategory);
  // Fetch at least 5 km so 1/2/5 km radius density comparisons never under-count
  const fetchRadiusKm = Math.max(radiusKm, 5);

  const [overpass, google, verifiedCommunity, civic, preloadedWards] = await Promise.all([
    collectOverpassData({ lat, lng, radiusKm: fetchRadiusKm, category, bypassCache }),
    collectGooglePlacesData({ lat, lng, radiusKm: fetchRadiusKm, category }),
    collectVerifiedCommunityBusinesses({ lat, lng, radiusKm: Math.max(fetchRadiusKm, 10) }),
    collectCivicMarkers({ lat, lng, radiusKm: fetchRadiusKm }),
    prisma.wardDemographic.findMany(),
  ]);

  const combinedAnchors = [...overpass.anchors, ...civic.anchors].sort(
    (a, b) => a.distanceKm - b.distanceKm
  );

  const demographics = await collectDemographics({
    lat,
    lng,
    radiusKm,
    anchors: combinedAnchors,
    wards: preloadedWards,
  });

  const combinedRaw = [
    ...overpass.competitors,
    ...google.records,
    ...verifiedCommunity,
  ];

  const pipeline = runCompetitorPipeline({
    records: combinedRaw,
    centerLat: lat,
    centerLng: lng,
    radiusKm,
    category,
  });

  // Compute radius comparison rows reusing preloaded wards (zero redundant DB calls!)
  const compRadii = Array.from(new Set([1, 2, 5, ...(radiusKm === 10 ? [10] : [])])).sort(
    (a, b) => a - b
  );
  const radiusComparison: RadiusComparisonRow[] = await Promise.all(
    compRadii.map(async (rKm) => {
      const subPipeline = runCompetitorPipeline({
        records: combinedRaw,
        centerLat: lat,
        centerLng: lng,
        radiusKm: rKm,
        category,
      });
      const subDemo =
        rKm === radiusKm
          ? demographics
          : await collectDemographics({
              lat,
              lng,
              radiusKm: rKm,
              anchors: combinedAnchors,
              wards: preloadedWards,
            });
      const area = Math.PI * rKm * rKm;
      return {
        radiusKm: rKm,
        uniqueCompetitors: subPipeline.finalUniqueCompetitors,
        osmMapped: subPipeline.osmCount,
        googleEnriched: subPipeline.googleCount,
        verifiedCommunity: subPipeline.verifiedCommunityCount,
        estimatedReachablePopulation: subDemo.estimatedPopulation,
        densityPerSqKm: Number((subPipeline.finalUniqueCompetitors / area).toFixed(2)),
      };
    })
  );

  const scoring = calculateFeasibilityScore({
    category,
    radiusKm,
    availableCapital,
    demographics,
    anchors: combinedAnchors,
    roads: overpass.roads,
    pipeline,
    civicMarkersCount: civic.count,
  });

  const aiInsights = await generateGeminiInsights({
    locationLabel,
    lat,
    lng,
    radiusKm,
    category,
    scoring,
    pipeline,
    anchors: combinedAnchors,
    demographics,
  });

  const sourcesSet = new Set<SourceTag>();
  if (overpass.competitors.length > 0 || overpass.anchors.length > 0) sourcesSet.add("OSM");
  if (google.records.length > 0) sourcesSet.add("GOOGLE PLACES");
  if (verifiedCommunity.length > 0) sourcesSet.add("VERIFIED COMMUNITY");
  if (demographics.dataStatus === "DIRECT DATA") sourcesSet.add("CENSUS/GBA");
  else sourcesSet.add("PROXY MODEL");
  if (civic.count > 0) sourcesSet.add("CIVIC PORTAL");
  sourcesSet.add("USER INPUT");

  const warnings = [...overpass.warnings];
  if (google.warning) warnings.push(google.warning);

  const snapshot: FeasibilitySnapshot = {
    locationLabel,
    lat,
    lng,
    radiusKm,
    categoryId: category.id,
    categoryLabel: category.label,
    customCategory,
    availableCapital,
    googlePlacesEnabled: google.enabled,
    osmModeLabel: google.statusLabel,
    cachedOverpass: overpass.cached,
    sourcesUsed: Array.from(sourcesSet),
    warnings,
    demographics,
    roads: overpass.roads,
    anchors: combinedAnchors.slice(0, 80),
    civicMarkersCount: civic.count,
    pipeline,
    scoring,
    radiusComparison,
    aiInsights,
    generatedAt: new Date().toISOString(),
  };

  const saved = await prisma.feasibilityReport.create({
    data: {
      userId: userId ?? null,
      title: `${category.shortLabel} Feasibility Study`,
      locationLabel,
      lat,
      lng,
      radiusKm,
      categoryId: category.id,
      categoryLabel: category.label,
      customCategory: customCategory ?? null,
      availableCapital,
      totalScore: scoring.totalScore,
      verdictTier: scoring.verdictTier,
      verdictLabel: scoring.verdictLabel,
      estimatedPopulation: demographics.estimatedPopulation,
      populationDataStatus: demographics.dataStatus,
      osmCount: pipeline.osmCount,
      googleCount: pipeline.googleCount,
      verifiedCommunityCount: pipeline.verifiedCommunityCount,
      nearestCompetitorName: pipeline.nearestCompetitor?.name ?? null,
      nearestCompetitorDistKm: pipeline.nearestCompetitor?.distanceKm ?? null,
      aiProvider: aiInsights.provider,
      snapshotJson: JSON.stringify(snapshot),
    },
  });

  if (userId) {
    await prisma.auditLog.create({
      data: {
        actorId: userId,
        actorName: userName ?? "Authenticated User",
        action: "REPORT_GENERATED",
        entityType: "FeasibilityReport",
        entityId: saved.id,
        entityName: `${category.shortLabel} @ ${locationLabel}`,
        statusTo: scoring.verdictTier,
        note: `Score ${scoring.totalScore}/100 (${pipeline.finalUniqueCompetitors} unique competitors)`,
      },
    });
  }

  return { reportId: saved.id, snapshot };
}
