import type { CategoryConfig } from "@/lib/config/categories";
import { clamp, formatInr } from "@/lib/geo/spatial";
import type {
  AnchorRecord,
  DemographicEstimate,
  FactorScore,
  PipelineFunnelResult,
  RoadSummary,
  ScoringBreakdown,
  VerdictTier,
} from "@/types";

export const FACTOR_MAX_POINTS = {
  localDemand: 25,
  competition: 20,
  purchasingPower: 15,
  financial: 15,
  accessibility: 10,
  businessFit: 5,
  seasonality: 5,
  marketGap: 5,
} as const;

export const TOTAL_MAX_SCORE =
  FACTOR_MAX_POINTS.localDemand +
  FACTOR_MAX_POINTS.competition +
  FACTOR_MAX_POINTS.purchasingPower +
  FACTOR_MAX_POINTS.financial +
  FACTOR_MAX_POINTS.accessibility +
  FACTOR_MAX_POINTS.businessFit +
  FACTOR_MAX_POINTS.seasonality +
  FACTOR_MAX_POINTS.marketGap; // ALWAYS EXACTLY 100

function detectZoneProfile(anchors: AnchorRecord[], roads: RoadSummary) {
  const within1Km = anchors.filter((a) => a.distanceKm <= 1.0);
  const eduCount = within1Km.filter(
    (a) => a.anchorType === "university" || a.anchorType === "college"
  ).length;
  const transitCount = within1Km.filter(
    (a) => a.anchorType === "transit_bus" || a.anchorType === "transit_rail"
  ).length;
  const bankCount = within1Km.filter((a) => a.anchorType === "bank").length;
  const aptCount = within1Km.filter((a) => a.anchorType === "apartment").length;

  const scores = {
    campus: eduCount * 2.2,
    transit: transitCount * 1.1 + (roads.trunkCount > 0 ? 3.5 : 0),
    commercial: bankCount * 1.4 + roads.primaryCount * 0.4 + roads.secondaryCount * 0.25,
    residential: aptCount * 0.9 + roads.residentialCount * 0.08,
  };

  let dominant: keyof typeof scores = "residential";
  for (const key of Object.keys(scores) as Array<keyof typeof scores>) {
    if (scores[key] > scores[dominant]) dominant = key;
  }
  return { dominant, scores, eduCount, transitCount, bankCount, aptCount };
}

export function getVerdict(totalScore: number): { tier: VerdictTier; label: string } {
  if (totalScore >= 75) return { tier: "STRONG", label: "Strong Feasibility" };
  if (totalScore >= 50) return { tier: "MODERATE", label: "Moderate Feasibility" };
  return { tier: "LOW", label: "Low Feasibility / High Risk" };
}

export interface FeasibilityEngineInput {
  category: CategoryConfig;
  radiusKm: number;
  availableCapital: number;
  demographics: DemographicEstimate;
  anchors: AnchorRecord[];
  roads: RoadSummary;
  pipeline: PipelineFunnelResult;
  civicMarkersCount: number;
}

/**
 * Pure, deterministic 8-Factor Feasibility Scoring Engine (MAX TOTAL = EXACTLY 100 POINTS).
 */
export function calculateFeasibilityScore(input: FeasibilityEngineInput): ScoringBreakdown {
  const {
    category,
    radiusKm,
    availableCapital,
    demographics,
    anchors,
    roads,
    pipeline,
    civicMarkersCount,
  } = input;

  const areaSqKm = Math.max(Math.PI * radiusKm * radiusKm, 0.5);
  const compCount = pipeline.finalUniqueCompetitors;
  const compDensity = compCount / areaSqKm;
  const nearestKm = pipeline.nearestCompetitor?.distanceKm ?? null;
  const zone = detectZoneProfile(anchors, roads);

  // ---------------------------------------------------------------------------
  // 1. LOCAL DEMAND (Max 25): Pop density (0–14) + Anchor footfall <=1.5km (0–11)
  // ---------------------------------------------------------------------------
  // Bengaluru urban tier density reference: ~26,000 people/km² = full 14 pts
  const popPts =
    demographics.densityPerSqKm > 0
      ? clamp((demographics.densityPerSqKm / 26000) * 14, 0.5, 14)
      : 0;
  const nearAnchors = anchors.filter((a) => a.distanceKm <= 1.5);
  const weightedFootfall = nearAnchors.reduce((acc, a) => {
    const decay = 1 / (1 + a.distanceKm * 1.15);
    return acc + a.weight * decay;
  }, 0);
  const anchorPts = clamp((weightedFootfall / 26) * 11, 0, 11);
  const localDemandScore = Math.round(clamp(popPts + anchorPts, 0, FACTOR_MAX_POINTS.localDemand));

  const factor1: FactorScore = {
    id: "local-demand",
    name: "Local Demand",
    score: localDemandScore,
    maxScore: FACTOR_MAX_POINTS.localDemand,
    dataStatus: demographics.dataStatus,
    sourceLabel: `${demographics.sourceLabel} + OSM Anchors`,
    explanation: `Catchment density ~${Math.round(demographics.densityPerSqKm).toLocaleString("en-IN")}/km² (${demographics.estimatedPopulation.toLocaleString("en-IN")} people) contributing ${popPts.toFixed(1)}/14 pts, plus ${nearAnchors.length} real demand anchors within 1.5 km contributing ${anchorPts.toFixed(1)}/11 pts.`,
    inputsUsed: {
      estimatedPopulation: demographics.estimatedPopulation,
      densityPerSqKm: Math.round(demographics.densityPerSqKm),
      anchorsWithin1_5Km: nearAnchors.length,
      weightedFootfall: Number(weightedFootfall.toFixed(2)),
    },
  };

  // ---------------------------------------------------------------------------
  // 2. COMPETITION & MARKET PRESSURE (Max 20)
  // ---------------------------------------------------------------------------
  const satRatio = compDensity / Math.max(category.saturationPerSqKm, 0.5);
  // Lower saturation => higher base score; clustering categories retain more upside
  let compScore = 20 * (1 - clamp(satRatio * 0.65, 0, 0.85));
  if (nearestKm !== null && nearestKm < 0.15 && category.clusterTolerance >= 0.65) {
    // Comparison-shopping cluster bonus (e.g., apparel / electronics hubs)
    compScore += 1.5;
  } else if (nearestKm !== null && nearestKm < 0.25) {
    const proximityPenalty = (1 - nearestKm / 0.25) * 6.5 * (1 - category.clusterTolerance);
    compScore -= proximityPenalty;
  }
  const competitionScore = Math.round(clamp(compScore, 0, FACTOR_MAX_POINTS.competition));

  const factor2: FactorScore = {
    id: "competition",
    name: "Competition & Market Pressure",
    score: competitionScore,
    maxScore: FACTOR_MAX_POINTS.competition,
    dataStatus:
      pipeline.googleCount > 0 || pipeline.verifiedCommunityCount > 0
        ? "DIRECT DATA"
        : "ESTIMATED",
    sourceLabel: `Filtered Dataset (${pipeline.osmCount} OSM, ${pipeline.googleCount} Google, ${pipeline.verifiedCommunityCount} Verified)`,
    explanation: `Discovered ${compCount} unique competitor(s) within ${radiusKm} km (${compDensity.toFixed(2)}/km² vs. ${category.saturationPerSqKm}/km² saturation benchmark). ${
      nearestKm !== null
        ? `Nearest competitor is ${nearestKm.toFixed(2)} km away (${pipeline.nearestCompetitor?.name}).`
        : "No mapped direct competitor found inside the selected radius."
    }`,
    inputsUsed: {
      finalUniqueCompetitors: compCount,
      competitorDensityPerSqKm: Number(compDensity.toFixed(2)),
      saturationBenchmark: category.saturationPerSqKm,
      nearestCompetitorKm: nearestKm !== null ? Number(nearestKm.toFixed(2)) : null,
      clusterTolerance: category.clusterTolerance,
    },
  };

  // ---------------------------------------------------------------------------
  // 3. PURCHASING POWER (Max 15) — Always labeled PROXY ESTIMATE
  // ---------------------------------------------------------------------------
  const bankDensityPts = clamp(
    anchors.filter((a) => a.anchorType === "bank" && a.distanceKm <= 2).length * 0.9,
    0,
    4.5
  );
  const residentialQualityPts = clamp(
    anchors.filter((a) => a.anchorType === "apartment" && a.distanceKm <= 2).length * 0.45,
    0,
    3.5
  );
  const literacyBase = demographics.literacyRate ?? 88; // Bengaluru urban proxy baseline
  const workforceBase = demographics.workforceRate ?? 46;
  const wardPts = clamp(((literacyBase - 50) / 50) * 3.5 + (workforceBase / 60) * 2.5, 1, 5.5);

  const priceLevels = pipeline.competitors
    .map((c) => c.priceLevel)
    .filter((p): p is number => typeof p === "number");
  const medianPriceLevel =
    priceLevels.length > 0
      ? priceLevels.sort((a, b) => a - b)[Math.floor(priceLevels.length / 2)]
      : null;
  const googlePricePts = medianPriceLevel !== null ? clamp(medianPriceLevel * 0.6, 0, 1.5) : 0.8;

  const purchasingPowerScore = Math.round(
    clamp(bankDensityPts + residentialQualityPts + wardPts + googlePricePts, 1, FACTOR_MAX_POINTS.purchasingPower)
  );

  const factor3: FactorScore = {
    id: "purchasing-power",
    name: "Purchasing Power",
    score: purchasingPowerScore,
    maxScore: FACTOR_MAX_POINTS.purchasingPower,
    dataStatus: "PROXY ESTIMATE",
    sourceLabel: "Estimated Proxy (Ward Socio-Economic + Banks/Housing + Price Level)",
    explanation: `Proxy derived from ward literacy (${literacyBase}%), workforce participation (${workforceBase}%), banking/apartment nodes within 2 km, and ${
      medianPriceLevel !== null
        ? `Google median price level ${medianPriceLevel}/4.`
        : "Bengaluru urban baseline (add GOOGLE_MAPS_API_KEY for live price levels)."
    }`,
    inputsUsed: {
      literacyRatePct: literacyBase,
      workforceRatePct: workforceBase,
      banksWithin2Km: anchors.filter((a) => a.anchorType === "bank" && a.distanceKm <= 2).length,
      apartmentsWithin2Km: anchors.filter((a) => a.anchorType === "apartment" && a.distanceKm <= 2).length,
      googleMedianPriceLevel: medianPriceLevel,
    },
  };

  // ---------------------------------------------------------------------------
  // 4. FINANCIAL FEASIBILITY (Max 15)
  // ---------------------------------------------------------------------------
  const estimatedRequiredCapital =
    category.capexBenchmarkInr + category.monthlyWorkingCapitalInr * 6;
  const safeCap = Math.max(0, availableCapital);
  const capitalRatio = safeCap / Math.max(estimatedRequiredCapital, 1);
  const financingGap = Math.max(0, estimatedRequiredCapital - safeCap);

  // Linear up to 15/15 at ratio >= 1.0; loan-eligible margin >= 0.10 gets strong partial credit
  let finScore = 0;
  if (capitalRatio >= 1.0) {
    finScore = 15;
  } else if (capitalRatio >= 0.1) {
    // 10% own contribution qualifies for 90% Micro/Term scheme coverage
    finScore = 5 + ((capitalRatio - 0.1) / 0.9) * 10;
  } else {
    finScore = (capitalRatio / 0.1) * 5;
  }
  const financialScore = Math.round(clamp(finScore, 0, FACTOR_MAX_POINTS.financial));
  const loanEligibleNote =
    capitalRatio >= 0.1 && financingGap > 0
      ? ` Qualifies for 90% scheme coverage on eligible project tiers (margin ≥ 10%).`
      : financingGap > 0
        ? ` Own margin below 10% threshold; save more or lower initial scale.`
        : ` Fully self-funded buffer achieved.`;

  const factor4: FactorScore = {
    id: "financial-feasibility",
    name: "Financial Feasibility",
    score: financialScore,
    maxScore: FACTOR_MAX_POINTS.financial,
    dataStatus: "DIRECT DATA",
    sourceLabel: "User Input & Nagarbhavi Category Benchmark",
    explanation: `Estimated requirement for '${category.shortLabel}': ${formatInr(estimatedRequiredCapital)} (capex ${formatInr(category.capexBenchmarkInr)} + 6-mo working capital/rent). Available capital: ${formatInr(safeCap)}. Financing gap: ${formatInr(financingGap)}.${loanEligibleNote}`,
    inputsUsed: {
      estimatedRequiredCapital,
      availableCapital: safeCap,
      financingGap,
      capitalRatio: Number(capitalRatio.toFixed(2)),
    },
  };

  // ---------------------------------------------------------------------------
  // 5. LOCATION & ACCESSIBILITY (Max 10)
  // ---------------------------------------------------------------------------
  const roadPts = clamp(
    (roads.trunkCount > 0 ? 3.2 : 0) +
      Math.min(roads.primaryCount * 0.45, 2.0) +
      Math.min(roads.secondaryCount * 0.25, 1.5) +
      (roads.nearestMajorRoadKm !== null ? clamp(1.2 - roads.nearestMajorRoadKm * 0.8, 0, 1.2) : 0.4),
    1,
    5.5
  );
  const transitAnchors = anchors.filter(
    (a) =>
      (a.anchorType === "transit_bus" || a.anchorType === "transit_rail") && a.distanceKm <= 1.5
  );
  const parkingCount = anchors.filter(
    (a) => a.anchorType === "parking" && a.distanceKm <= 1.0
  ).length;
  const transitPts = clamp(
    transitAnchors.length * 0.85 + (parkingCount > 0 ? 1.0 : 0) + Math.min(civicMarkersCount * 0.15, 0.8),
    0,
    4.5
  );
  const accessibilityScore = Math.round(
    clamp(roadPts + transitPts, 1, FACTOR_MAX_POINTS.accessibility)
  );

  const factor5: FactorScore = {
    id: "location-accessibility",
    name: "Location & Accessibility",
    score: accessibilityScore,
    maxScore: FACTOR_MAX_POINTS.accessibility,
    dataStatus: "DIRECT DATA",
    sourceLabel: "OSM Road Graph + BMTC/Metro + Civic Portal",
    explanation: `OSM highway scan found ${roads.trunkCount} trunk (ORR), ${roads.primaryCount} primary, and ${roads.secondaryCount} secondary segments, plus ${transitAnchors.length} transit stop(s) within 1.5 km and ${parkingCount} parking node(s) within 1 km.`,
    inputsUsed: {
      trunkRoads: roads.trunkCount,
      primaryRoads: roads.primaryCount,
      secondaryRoads: roads.secondaryCount,
      transitStopsWithin1_5Km: transitAnchors.length,
      parkingWithin1Km: parkingCount,
      civicMarkersNearby: civicMarkersCount,
    },
  };

  // ---------------------------------------------------------------------------
  // 6. BUSINESS–LOCATION FIT (Max 5)
  // ---------------------------------------------------------------------------
  const fitRaw = category.zoneSynergy[zone.dominant];
  const businessFitScore = Math.round(clamp(fitRaw, 1, FACTOR_MAX_POINTS.businessFit));

  const factor6: FactorScore = {
    id: "business-fit",
    name: "Business–Location Fit",
    score: businessFitScore,
    maxScore: FACTOR_MAX_POINTS.businessFit,
    dataStatus: "ESTIMATED",
    sourceLabel: "Zone Synergy Matrix (OSM Anchors)",
    explanation: `Detected dominant Nagarbhavi micro-zone profile: '${zone.dominant.toUpperCase()}' (${zone.eduCount} college/university, ${zone.transitCount} transit, ${zone.bankCount} bank, ${zone.aptCount} apartment nodes within 1 km). Category synergy rated ${fitRaw.toFixed(1)}/5.`,
    inputsUsed: {
      dominantZone: zone.dominant,
      categorySynergy: fitRaw,
      collegesWithin1Km: zone.eduCount,
      banksWithin1Km: zone.bankCount,
    },
  };

  // ---------------------------------------------------------------------------
  // 7. SEASONALITY & SUPPLY RISK (Max 5)
  // ---------------------------------------------------------------------------
  const seasonalityScore = Math.round(
    clamp(category.baseSeasonalityScore, 1, FACTOR_MAX_POINTS.seasonality)
  );

  const factor7: FactorScore = {
    id: "seasonality-supply",
    name: "Seasonality & Supply Risk",
    score: seasonalityScore,
    maxScore: FACTOR_MAX_POINTS.seasonality,
    dataStatus: "ESTIMATED",
    sourceLabel: "Bengaluru Urban Category Risk Model",
    explanation: `${category.seasonalityNote} ${category.supplyRiskNote}`,
    inputsUsed: {
      baseResilience: category.baseSeasonalityScore,
      categoryId: category.id,
    },
  };

  // ---------------------------------------------------------------------------
  // 8. MARKET OPPORTUNITY & GAP (Max 5)
  // ---------------------------------------------------------------------------
  const popPerComp = demographics.estimatedPopulation / Math.max(compCount, 1);
  const ratioScore = clamp((popPerComp / category.targetPopPerCompetitor) * 3.5, 0.5, 3.5);
  const gapDistScore = nearestKm === null ? 1.5 : clamp((nearestKm / 0.8) * 1.5, 0.2, 1.5);
  const marketGapScore = Math.round(
    clamp(ratioScore + gapDistScore, 1, FACTOR_MAX_POINTS.marketGap)
  );

  const factor8: FactorScore = {
    id: "market-gap",
    name: "Market Opportunity & Gap",
    score: marketGapScore,
    maxScore: FACTOR_MAX_POINTS.marketGap,
    dataStatus: demographics.dataStatus === "DIRECT DATA" ? "DIRECT DATA" : "PROXY ESTIMATE",
    sourceLabel: "Population-per-Competitor Gap Model",
    explanation: `Approximately ${Math.round(popPerComp).toLocaleString("en-IN")} residents per competitor vs. target ${category.targetPopPerCompetitor.toLocaleString("en-IN")} residents/outlet, with ${
      nearestKm !== null ? `${nearestKm.toFixed(2)} km` : "no immediate"
    } direct gap.`,
    inputsUsed: {
      peoplePerCompetitor: Math.round(popPerComp),
      targetRatio: category.targetPopPerCompetitor,
      nearestGapKm: nearestKm !== null ? Number(nearestKm.toFixed(2)) : null,
    },
  };

  const factors = [factor1, factor2, factor3, factor4, factor5, factor6, factor7, factor8];
  const totalScore = factors.reduce((sum, f) => sum + f.score, 0);
  const maxTotal = factors.reduce((sum, f) => sum + f.maxScore, 0);
  const verdict = getVerdict(totalScore);

  const confidence: "HIGH" | "MEDIUM" | "LOW" =
    demographics.dataStatus === "DIRECT DATA" && pipeline.googleCount > 0
      ? "HIGH"
      : compCount >= 5
        ? "MEDIUM"
        : "LOW";

  return {
    totalScore,
    maxTotal,
    verdictTier: verdict.tier,
    verdictLabel: verdict.label,
    confidence,
    factors,
    estimatedRequiredCapital,
    financingGap,
  };
}
