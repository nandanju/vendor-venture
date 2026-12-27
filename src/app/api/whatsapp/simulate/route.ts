import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { runFullFeasibilityAnalysis } from "@/lib/pipeline/run-analysis";
import { checkRateLimit, getClientIp, safeErrorMessage } from "@/lib/security/rate-limit";
import { processBotMessage, type BotSessionState } from "@/lib/whatsapp/bot-engine";
import { matchCategoryInput, resolveLocationCoords } from "@/lib/whatsapp/match-helper";

const SimSchema = z.object({
  message: z.string().min(1).max(200),
  state: z
    .object({
      step: z.enum([
        "MENU",
        "ANALYSIS_LOCATION",
        "ANALYSIS_CATEGORY",
        "ANALYSIS_CAPITAL",
        "ANALYSIS_SUMMARY_DONE",
        "FINANCE_SCHEME",
        "FINANCE_MARGIN",
      ]),
      location: z.string().optional(),
      category: z.string().optional(),
      capital: z.number().optional(),
      selectedFinanceOption: z.enum(["1", "2", "3"]).optional(),
      lastReportId: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  const rl = checkRateLimit({
    key: `wa-sim:${getClientIp(req)}`,
    limit: 25,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "RATE_LIMITED", message: "Too many messages. Please slow down." } },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = SimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid message." } },
        { status: 400 }
      );
    }

    const currentState: BotSessionState = parsed.data.state ?? { step: "MENU" };
    const reply = processBotMessage(parsed.data.message, currentState);

    if (reply.triggerAnalysis) {
      const user = await getCurrentUser();
      const coords = await resolveLocationCoords(reply.triggerAnalysis.location);
      const cat = matchCategoryInput(reply.triggerAnalysis.category);

      const { reportId, snapshot } = await runFullFeasibilityAnalysis({
        locationLabel: coords.label,
        lat: coords.lat,
        lng: coords.lng,
        radiusKm: 2,
        categoryId: cat.id,
        customCategory: cat.custom,
        availableCapital: reply.triggerAnalysis.capital,
        userId: user?.id ?? null,
        userName: user?.name ?? null,
      });

      const factorLines = snapshot.scoring.factors.map(
        (f) => `• ${f.name}: *${f.score}/${f.maxScore}*`
      );
      const nearest = snapshot.pipeline.nearestCompetitor;
      const fallbackNote = coords.usedFallback
        ? "\n⚠️ _Exact pin not geocoded; defaulted to BDA Complex Nagarbhavi (560072)._\n"
        : "";
      const summaryText = [
        `📊 *Feasibility Report — Vendor Venture*`,
        `📍 ${snapshot.locationLabel} (${snapshot.radiusKm} km)${fallbackNote}`,
        `🏪 ${snapshot.categoryLabel}`,
        `🎯 Opportunity Score: *${snapshot.scoring.totalScore} / 100 (${snapshot.scoring.verdictLabel})*`,
        `👥 Est. Population: *${snapshot.demographics.estimatedPopulation.toLocaleString("en-IN")}* (${snapshot.demographics.dataStatus})`,
        `⚔️ Unique Competitors: *${snapshot.pipeline.finalUniqueCompetitors}* (OSM: ${snapshot.pipeline.osmCount}, Verified: ${snapshot.pipeline.verifiedCommunityCount})`,
        "",
        "*8-Factor Score Breakdown:*",
        ...factorLines,
        "",
        "*Nearest Competitor:*",
        nearest
          ? `• Name: *${nearest.name}*\n• Distance: *${(nearest.distanceKm ?? 0).toFixed(2)} km*\n• Strategy: ${snapshot.aiInsights.nearestCompetitorPlaybook.footfallHook}`
          : "• No mapped direct competitor within 2 km — strong first-mover opportunity.",
        "",
        `🔗 Full report saved! ID: \`${reportId}\``,
        "Reply *Hi* for Main Menu.",
      ].join("\n");

      return NextResponse.json({
        ok: true,
        data: {
          text: summaryText,
          nextState: { step: "MENU", lastReportId: reportId },
          quickReplies: ["Hi", "2", "3"],
          reportId,
        },
      });
    }

    return NextResponse.json({
      ok: true,
      data: {
        text: reply.text,
        nextState: reply.nextState,
        quickReplies: reply.quickReplies ?? [],
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "SIMULATION_ERROR", message: safeErrorMessage(err, "Simulation failed.") } },
      { status: 500 }
    );
  }
}
