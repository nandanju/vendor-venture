import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const [businesses, totalReports, totalUsers, wardsCount, civicCount, auditLogs] =
    await Promise.all([
      prisma.communityBusiness.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.feasibilityReport.count(),
      prisma.user.count(),
      prisma.wardDemographic.count(),
      prisma.civicMarker.count(),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    ]);

  const statusCounts = {
    PENDING: 0,
    UNDER_REVIEW: 0,
    VERIFIED: 0,
    REJECTED: 0,
  };
  let pointsAwarded = 0;
  const catMap = new Map<string, number>();

  for (const b of businesses) {
    if (b.status in statusCounts) {
      statusCounts[b.status as keyof typeof statusCounts]++;
    }
    pointsAwarded += b.pointsAwarded;
    catMap.set(b.categoryLabel, (catMap.get(b.categoryLabel) ?? 0) + 1);
  }

  const byCategory = Array.from(catMap.entries())
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    ok: true,
    data: {
      kpis: {
        totalReported: businesses.length,
        pending: statusCounts.PENDING,
        underReview: statusCounts.UNDER_REVIEW,
        verified: statusCounts.VERIFIED,
        rejected: statusCounts.REJECTED,
        pointsAwarded,
        totalReports,
        totalUsers,
        wardsIngested: wardsCount,
        civicMarkers: civicCount,
      },
      statusBreakdown: [
        { name: "Verified", value: statusCounts.VERIFIED, color: "#0B8F5A" },
        { name: "Review", value: statusCounts.UNDER_REVIEW, color: "#2563EB" },
        { name: "Pending", value: statusCounts.PENDING, color: "#F59E0B" },
        { name: "Rejected", value: statusCounts.REJECTED, color: "#DC2626" },
      ],
      byCategory,
      recentAuditLogs: auditLogs,
    },
    meta: { timestamp: new Date().toISOString() },
  });
}
