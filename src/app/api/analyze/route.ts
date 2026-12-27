import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { runFullFeasibilityAnalysis } from "@/lib/pipeline/run-analysis";
import { checkRateLimit, getClientIp, safeErrorMessage, sanitizeText } from "@/lib/security/rate-limit";

const AnalyzeSchema = z.object({
  locationLabel: z.string().min(2).max(160),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusKm: z.number().min(0.5).max(10),
  categoryId: z.string().min(1).max(60),
  customCategory: z.string().max(80).optional(),
  availableCapital: z.number().min(0).max(50_000_000),
  bypassCache: z.boolean().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `analyze:${ip}`, limit: 12, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "RATE_LIMITED",
          message: "Rate limit exceeded for live analysis. Please wait a moment.",
        },
      },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = AnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid feasibility analysis parameters.",
            details: parsed.error.flatten(),
          },
        },
        { status: 400 }
      );
    }

    const user = await getCurrentUser();
    const { reportId, snapshot } = await runFullFeasibilityAnalysis({
      locationLabel: sanitizeText(parsed.data.locationLabel, 160),
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      radiusKm: parsed.data.radiusKm,
      categoryId: parsed.data.categoryId,
      customCategory: parsed.data.customCategory
        ? sanitizeText(parsed.data.customCategory, 80)
        : undefined,
      availableCapital: parsed.data.availableCapital,
      userId: user?.id ?? null,
      userName: user?.name ?? null,
      bypassCache: parsed.data.bypassCache,
    });

    return NextResponse.json({
      ok: true,
      data: { reportId, snapshot },
      meta: {
        cached: snapshot.cachedOverpass,
        sources: snapshot.sourcesUsed,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "ANALYSIS_FAILED",
          message: safeErrorMessage(err, "Failed to run feasibility analysis."),
        },
      },
      { status: 500 }
    );
  }
}
