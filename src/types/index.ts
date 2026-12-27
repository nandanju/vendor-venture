export type DataStatus =
  | "DIRECT DATA"
  | "PROXY ESTIMATE"
  | "ESTIMATED"
  | "FALLBACK REQUIRED";

export type SourceTag =
  | "OSM"
  | "GOOGLE PLACES"
  | "VERIFIED COMMUNITY"
  | "CENSUS/GBA"
  | "CIVIC PORTAL"
  | "USER INPUT"
  | "PROXY MODEL";

export type VerdictTier = "STRONG" | "MODERATE" | "LOW";

export interface RawPoiRecord {
  id: string;
  osmId?: string;
  placeId?: string;
  communityId?: string;
  name: string;
  lat: number;
  lng: number;
  categoryTag: string;
  rawTags: Record<string, string>;
  sources: SourceTag[];
  permanentlyClosed?: boolean;
  rating?: number;
  userRatingsTotal?: number;
  priceLevel?: number;
  openNow?: boolean;
  openingHours?: string;
  address?: string;
  distanceKm?: number;
  mapUrl?: string;
  isCommunityVerified?: boolean;
}

export interface AnchorRecord {
  id: string;
  name: string;
  anchorType:
    | "university"
    | "college"
    | "school"
    | "hospital"
    | "transit_bus"
    | "transit_rail"
    | "park"
    | "worship"
    | "apartment"
    | "bank"
    | "parking"
    | "civic";
  lat: number;
  lng: number;
  distanceKm: number;
  weight: number;
  source: SourceTag;
}

export interface RoadSummary {
  trunkCount: number;
  primaryCount: number;
  secondaryCount: number;
  residentialCount: number;
  footwayCount: number;
  nearestMajorRoadKm: number | null;
  nearestRoadClass: string | null;
}

export interface PipelineFunnelResult {
  rawRecords: number;
  validRecords: number;
  categoryMatch: number;
  withinRadius: number;
  duplicatesRemoved: number;
  finalUniqueCompetitors: number;
  competitors: RawPoiRecord[];
  nearestCompetitor: RawPoiRecord | null;
  osmCount: number;
  googleCount: number;
  verifiedCommunityCount: number;
  dedupPairsSample: Array<{
    keptName: string;
    droppedName: string;
    distanceMeters: number;
    similarity: number;
    reason: string;
  }>;
}

export interface FactorScore {
  id: string;
  name: string;
  score: number;
  maxScore: number;
  dataStatus: DataStatus;
  sourceLabel: string;
  explanation: string;
  inputsUsed: Record<string, string | number | boolean | null>;
}

export interface ScoringBreakdown {
  totalScore: number;
  maxTotal: number;
  verdictTier: VerdictTier;
  verdictLabel: string;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  factors: FactorScore[];
  estimatedRequiredCapital: number;
  financingGap: number;
}

export interface DemographicEstimate {
  estimatedPopulation: number;
  householdsEstimate: number;
  densityPerSqKm: number;
  literacyRate: number | null;
  workforceRate: number | null;
  dataStatus: DataStatus;
  sourceLabel: string;
  matchedWards: string[];
  note: string;
}

export interface RadiusComparisonRow {
  radiusKm: number;
  uniqueCompetitors: number;
  osmMapped: number;
  googleEnriched: number;
  verifiedCommunity: number;
  estimatedReachablePopulation: number;
  densityPerSqKm: number;
}

export interface AiConceptRecommendation {
  rank: number;
  title: string;
  rationale: string;
  estimatedMonthlyProfitInr: string;
  suggestedInitialCapitalInr: number;
  anchorReferences: string[];
}

export interface AiInsights {
  provider: "gemini" | "deterministic-fallback";
  model: string;
  generatedAt: string;
  disclaimer?: string;
  topConcepts: AiConceptRecommendation[];
  swot: {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
    marketRisksAndUrbanThreats: string[];
    seasonalDemandAndFluctuations: string[];
  };
  nearestCompetitorPlaybook: {
    competitorName: string;
    distanceLabel: string;
    differentiationTips: string[];
    pricingAdvice: string;
    footfallHook: string;
  };
}

export interface FeasibilitySnapshot {
  locationLabel: string;
  lat: number;
  lng: number;
  radiusKm: number;
  categoryId: string;
  categoryLabel: string;
  customCategory?: string;
  availableCapital: number;
  googlePlacesEnabled: boolean;
  osmModeLabel: string;
  cachedOverpass: boolean;
  sourcesUsed: SourceTag[];
  warnings: string[];
  demographics: DemographicEstimate;
  roads: RoadSummary;
  anchors: AnchorRecord[];
  civicMarkersCount: number;
  pipeline: PipelineFunnelResult;
  scoring: ScoringBreakdown;
  radiusComparison: RadiusComparisonRow[];
  aiInsights: AiInsights;
  generatedAt: string;
}

export interface AmortizationRow {
  month: number;
  phase: "MORATORIUM" | "EMI";
  phaseLabel: string;
  amountPaid: number;
  principalComponent: number;
  interestPaid: number;
  totalDeductedSoFar: number;
  remainingBalance: number;
}

export interface LoanCalculationResult {
  mode: "FORWARD" | "REVERSE";
  schemeId: "MICRO_FINANCE" | "TERM_LOAN";
  schemeName: string;
  schemeDescription: string;
  projectCost: number;
  marginPercent: number;
  beneficiaryContribution: number;
  loanAmount: number;
  loanCapped: boolean;
  maxLoanCap: number;
  annualInterestRate: number;
  tenureMonths: number;
  tenureYears: number;
  moratoriumMonths: number;
  emiMonths: number;
  moratoriumMonthlyInterest: number;
  monthlyEmi: number;
  firstEmiPrincipal: number;
  firstEmiInterest: number;
  totalMoratoriumInterest: number;
  totalEmiInterest: number;
  totalInterest: number;
  totalMoneyDeducted: number;
  finalRemainingBalance: number;
  schedule: AmortizationRow[];
}

export interface UserSession {
  id: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  loyaltyPoints: number;
  preferredLanguage: string;
  defaultCapital: number;
}
