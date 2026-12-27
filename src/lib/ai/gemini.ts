import { GoogleGenAI, Type } from "@google/genai";
import type { CategoryConfig } from "@/lib/config/categories";
import { formatInr } from "@/lib/geo/spatial";
import type {
  AiInsights,
  AnchorRecord,
  DemographicEstimate,
  PipelineFunnelResult,
  ScoringBreakdown,
} from "@/types";

function buildDeterministicFallback(params: {
  locationLabel: string;
  category: CategoryConfig;
  scoring: ScoringBreakdown;
  pipeline: PipelineFunnelResult;
  anchors: AnchorRecord[];
  demographics: DemographicEstimate;
  reason?: string;
}): AiInsights {
  const { locationLabel, category, scoring, pipeline, anchors, demographics, reason } = params;
  const topAnchors = anchors
    .slice(0, 4)
    .map((a) => `${a.name} (${a.distanceKm.toFixed(2)} km)`);
  const nearest = pipeline.nearestCompetitor;
  const anchorText =
    topAnchors.length > 0 ? topAnchors.slice(0, 2).join(" & ") : "local residential pockets";

  return {
    provider: "deterministic-fallback",
    model: "deterministic-nagarbhavi-rules",
    generatedAt: new Date().toISOString(),
    disclaimer:
      reason ??
      "Add GEMINI_API_KEY in .env to enable live Gemini AI structured recommendations & SWOT synthesis. Showing deterministic advisory derived from real OSM data.",
    topConcepts: [
      {
        rank: 1,
        title: `Express ${category.shortLabel} & Digital-Pay Counter`,
        rationale: `Calibrated for ${locationLabel} around ${anchorText}, pairing quick counter turnaround with UPI loyalty offers to capture weekday commuter & student demand.`,
        estimatedMonthlyProfitInr: "₹38,000 – ₹72,000 / month",
        suggestedInitialCapitalInr: Math.round(category.capexBenchmarkInr * 0.9),
        anchorReferences: topAnchors.slice(0, 2),
      },
      {
        rank: 2,
        title: "Subscription / Daily Essential Combo Outlet",
        rationale: `Reduces walk-in volatility across ~${demographics.estimatedPopulation.toLocaleString("en-IN")} reachable residents by bundling recurring weekly orders for apartments and offices.`,
        estimatedMonthlyProfitInr: "₹45,000 – ₹85,000 / month",
        suggestedInitialCapitalInr: category.capexBenchmarkInr,
        anchorReferences: topAnchors.slice(1, 3),
      },
      {
        rank: 3,
        title: "Value-Tier Micro-Store with Hyper-Local Delivery",
        rationale: `Uses low-rent side-street frontage near ${locationLabel} while reaching a 2 km catchment via WhatsApp ordering & EV delivery.`,
        estimatedMonthlyProfitInr: "₹30,000 – ₹58,000 / month",
        suggestedInitialCapitalInr: Math.round(category.capexBenchmarkInr * 0.72),
        anchorReferences: topAnchors.slice(0, 2),
      },
    ],
    swot: {
      strengths: [
        `Catchment population estimated at ${demographics.estimatedPopulation.toLocaleString("en-IN")} (${demographics.dataStatus}).`,
        topAnchors.length > 0
          ? `Proximity to real anchors: ${anchorText}.`
          : "Established West Bengaluru residential & commercial base.",
        `Overall deterministic feasibility score: ${scoring.totalScore}/100 (${scoring.verdictLabel}).`,
      ],
      weaknesses: [
        scoring.financingGap > 0
          ? `Estimated financing gap of ${formatInr(scoring.financingGap)} against Nagarbhavi benchmark.`
          : "Working capital buffer requires disciplined inventory rotation.",
        `Rent and parking pressure on main roads in Nagarbhavi 1st/2nd Stage.`,
      ],
      opportunities: [
        "Build WhatsApp repeat-order lists for nearby apartments and PG hostels.",
        "Tap MUDRA (incl. Tarun Plus) / Micro Finance / Term Loan schemes to preserve working cash.",
      ],
      threats: [
        nearest
          ? `Direct incumbent '${nearest.name}' sits just ${nearest.distanceKm?.toFixed(2)} km away.`
          : "Quick-commerce and unmapped micro-vendors can compress entry margins.",
        `${pipeline.finalUniqueCompetitors} unique mapped competitor(s) already operate inside the radius.`,
      ],
      marketRisksAndUrbanThreats: [
        category.supplyRiskNote,
        "Metro/ORR traffic diversions and peak-hour parking enforcement can temporarily shift footfall.",
      ],
      seasonalDemandAndFluctuations: [
        category.seasonalityNote,
        "Plan 15–20% working-capital cushion for Bengaluru monsoon evenings and exam holidays.",
      ],
    },
    nearestCompetitorPlaybook: {
      competitorName: nearest?.name ?? "No mapped direct competitor inside radius",
      distanceLabel: nearest?.distanceKm !== undefined ? `${nearest.distanceKm.toFixed(2)} km away` : "Open gap",
      differentiationTips: [
        "Lead with transparent combo pricing, clean signage, and faster peak-hour service.",
        "Verify exact peak timings (7:30–10:30 AM & 5:30–9:00 PM) on foot before signing lease.",
        "Register on Google Business Profile & Vendor Venture immediately on opening day.",
      ],
      pricingAdvice:
        "Benchmark 5–8% sharper value on top 5 traffic-driver SKUs while protecting margins on add-ons.",
      footfallHook:
        "Offer an opening-week ₹20–₹50 loyalty card linked to WhatsApp updates for nearby residents & students.",
    },
  };
}

export async function generateGeminiInsights(params: {
  locationLabel: string;
  lat: number;
  lng: number;
  radiusKm: number;
  category: CategoryConfig;
  scoring: ScoringBreakdown;
  pipeline: PipelineFunnelResult;
  anchors: AnchorRecord[];
  demographics: DemographicEstimate;
}): Promise<AiInsights> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";

  if (!apiKey) {
    return buildDeterministicFallback(params);
  }

  const ai = new GoogleGenAI({ apiKey });

  const compactContext = {
    location: params.locationLabel,
    coordinates: { lat: params.lat, lng: params.lng },
    radiusKm: params.radiusKm,
    businessCategory: params.category.label,
    totalScore: `${params.scoring.totalScore}/100`,
    verdict: params.scoring.verdictLabel,
    factors: params.scoring.factors.map((f) => ({
      name: f.name,
      score: `${f.score}/${f.maxScore}`,
      status: f.dataStatus,
      explanation: f.explanation,
    })),
    demographics: {
      estimatedPopulation: params.demographics.estimatedPopulation,
      densityPerSqKm: Math.round(params.demographics.densityPerSqKm),
      dataStatus: params.demographics.dataStatus,
    },
    competitorSummary: {
      finalUnique: params.pipeline.finalUniqueCompetitors,
      nearestCompetitor: params.pipeline.nearestCompetitor
        ? {
            name: params.pipeline.nearestCompetitor.name,
            distanceKm: Number((params.pipeline.nearestCompetitor.distanceKm ?? 0).toFixed(2)),
            sources: params.pipeline.nearestCompetitor.sources,
            rating: params.pipeline.nearestCompetitor.rating,
          }
        : null,
      topCompetitors: params.pipeline.competitors.slice(0, 8).map((c) => ({
        name: c.name,
        distanceKm: Number((c.distanceKm ?? 0).toFixed(2)),
        sources: c.sources,
      })),
    },
    nearbyRealAnchors: params.anchors.slice(0, 12).map((a) => ({
      name: a.name,
      type: a.anchorType,
      distanceKm: Number(a.distanceKm.toFixed(2)),
    })),
  };

  const prompt = `You are a hyper-local Bengaluru retail & micro-enterprise feasibility advisor analyzing a pin in Nagarbhavi, Bengaluru (PIN 560072).
ONLY reference real competitors, real distances, and real anchors from the JSON context below. Do NOT invent fake store names or fake numbers.

Context JSON:
${JSON.stringify(compactContext, null, 2)}

Return strict JSON matching the schema with:
1. topConcepts: 3 tailored business concepts for this exact Nagarbhavi pin referencing actual nearby anchors, estimated monthly profit range in ₹, and suggested initial capital in INR.
2. swot: 6 concise actionable arrays (strengths, weaknesses, opportunities, threats, marketRisksAndUrbanThreats, seasonalDemandAndFluctuations). Each array should have 2-4 crisp bullet points.
3. nearestCompetitorPlaybook: concrete differentiation playbook vs the real nearest competitor (or open-gap strategy if none).`;

  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topConcepts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  rank: { type: Type.INTEGER },
                  title: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  estimatedMonthlyProfitInr: { type: Type.STRING },
                  suggestedInitialCapitalInr: { type: Type.NUMBER },
                  anchorReferences: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  "rank",
                  "title",
                  "rationale",
                  "estimatedMonthlyProfitInr",
                  "suggestedInitialCapitalInr",
                  "anchorReferences",
                ],
              },
            },
            swot: {
              type: Type.OBJECT,
              properties: {
                strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
                weaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
                opportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
                threats: { type: Type.ARRAY, items: { type: Type.STRING } },
                marketRisksAndUrbanThreats: { type: Type.ARRAY, items: { type: Type.STRING } },
                seasonalDemandAndFluctuations: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                "strengths",
                "weaknesses",
                "opportunities",
                "threats",
                "marketRisksAndUrbanThreats",
                "seasonalDemandAndFluctuations",
              ],
            },
            nearestCompetitorPlaybook: {
              type: Type.OBJECT,
              properties: {
                competitorName: { type: Type.STRING },
                distanceLabel: { type: Type.STRING },
                differentiationTips: { type: Type.ARRAY, items: { type: Type.STRING } },
                pricingAdvice: { type: Type.STRING },
                footfallHook: { type: Type.STRING },
              },
              required: [
                "competitorName",
                "distanceLabel",
                "differentiationTips",
                "pricingAdvice",
                "footfallHook",
              ],
            },
          },
          required: ["topConcepts", "swot", "nearestCompetitorPlaybook"],
        },
      },
    });

    const parsed = JSON.parse(response.text ?? "{}");
    if (!parsed.topConcepts || !parsed.swot) {
      throw new Error("Incomplete Gemini structured output");
    }

    return {
      provider: "gemini",
      model,
      generatedAt: new Date().toISOString(),
      topConcepts: parsed.topConcepts.slice(0, 3),
      swot: parsed.swot,
      nearestCompetitorPlaybook: parsed.nearestCompetitorPlaybook,
    };
  } catch (err) {
    return buildDeterministicFallback({
      ...params,
      reason: `Gemini API (${model}) unavailable (${
        err instanceof Error ? err.message : "error"
      }). Showing deterministic advisory derived from real OSM data.`,
    });
  }
}
