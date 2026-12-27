import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();
  const mineOnly = searchParams.get("mine") === "true";

  const user = await getCurrentUser();
  const conditions: Prisma.FeasibilityReportWhereInput[] = [];

  if (!user) {
    // Never leak private authenticated user reports to unauthenticated callers
    conditions.push({ userId: null });
  } else if (mineOnly) {
    conditions.push({ userId: user.id });
  } else if (user.role !== "ADMIN") {
    conditions.push({ OR: [{ userId: user.id }, { userId: null }] });
  }

  if (category && category !== "all") {
    conditions.push({ categoryId: category });
  }

  if (q) {
    conditions.push({
      OR: [
        { title: { contains: q } },
        { locationLabel: { contains: q } },
        { categoryLabel: { contains: q } },
      ],
    });
  }

  const where: Prisma.FeasibilityReportWhereInput =
    conditions.length > 0 ? { AND: conditions } : {};

  const reports = await prisma.feasibilityReport.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      locationLabel: true,
      lat: true,
      lng: true,
      radiusKm: true,
      categoryId: true,
      categoryLabel: true,
      availableCapital: true,
      totalScore: true,
      verdictTier: true,
      verdictLabel: true,
      estimatedPopulation: true,
      populationDataStatus: true,
      osmCount: true,
      googleCount: true,
      verifiedCommunityCount: true,
      nearestCompetitorName: true,
      nearestCompetitorDistKm: true,
      aiProvider: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    ok: true,
    data: { reports },
    meta: { timestamp: new Date().toISOString() },
  });
}
