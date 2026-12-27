import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, requireAuth } from "@/lib/auth/session";
import { COMMUNITY_REPORT_CATEGORIES } from "@/lib/config/categories";
import { prisma } from "@/lib/db";
import { safeErrorMessage, sanitizeText } from "@/lib/security/rate-limit";

const VALID_STATUSES = new Set(["PENDING", "UNDER_REVIEW", "VERIFIED", "REJECTED"]);
const VALID_CATEGORIES = new Set(COMMUNITY_REPORT_CATEGORIES.map((c) => c.id));

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status");
  const category = searchParams.get("category");
  const q = searchParams.get("q")?.trim();
  const user = await getCurrentUser();
  const isAdmin = user?.role === "ADMIN";

  const where: Prisma.CommunityBusinessWhereInput = {};
  if (status && status !== "ALL" && VALID_STATUSES.has(status)) where.status = status;
  if (category && category !== "all") where.categoryId = category;
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { categoryLabel: { contains: q } },
      { address: { contains: q } },
    ];
  }

  const items = await prisma.communityBusiness.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      submittedBy: { select: { id: true, name: true, email: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

  // Never expose submitter email addresses to non-admin callers
  const sanitized = items.map((item) => ({
    ...item,
    submittedBy: isAdmin
      ? item.submittedBy
      : { id: item.submittedBy.id, name: item.submittedBy.name },
    meetingRoomId:
      isAdmin || user?.id === item.submittedById ? item.meetingRoomId : null,
  }));

  return NextResponse.json({
    ok: true,
    data: { businesses: sanitized },
    meta: { timestamp: new Date().toISOString() },
  });
}

const CreateBusinessSchema = z.object({
  name: z.string().min(2).max(120),
  categoryId: z.string().min(1).max(60),
  categoryLabel: z.string().min(2).max(80),
  address: z.string().min(4).max(260),
  landmark: z.string().max(160).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  photoUrl: z
    .string()
    .max(500)
    .optional()
    .refine(
      (v) =>
        !v ||
        (v.startsWith("/uploads/") && !v.includes("..")) ||
        /^https:\/\/[a-zA-Z0-9.-]+\/.+/.test(v),
      "Only uploaded /uploads/* paths or valid https:// image URLs are allowed."
    ),
});

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = CreateBusinessSchema.safeParse(body);
    if (!parsed.success || !VALID_CATEGORIES.has(parsed.data.categoryId)) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Please fill all required shop details with valid category and coordinates.",
          },
        },
        { status: 400 }
      );
    }

    const meetingRoomId = `vv-room-${crypto.randomUUID().slice(0, 12)}`;

    const created = await prisma.communityBusiness.create({
      data: {
        name: sanitizeText(parsed.data.name, 120),
        categoryId: parsed.data.categoryId,
        categoryLabel: sanitizeText(parsed.data.categoryLabel, 80),
        address: sanitizeText(parsed.data.address, 260),
        landmark: parsed.data.landmark ? sanitizeText(parsed.data.landmark, 160) : null,
        lat: parsed.data.lat,
        lng: parsed.data.lng,
        photoUrl: parsed.data.photoUrl || null,
        status: "UNDER_REVIEW",
        callRequestedAt: new Date(),
        meetingRoomId,
        submittedById: auth.user.id,
      },
      include: {
        submittedBy: { select: { id: true, name: true } },
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: auth.user.id,
        actorName: auth.user.name,
        action: "BUSINESS_SUBMITTED",
        entityType: "CommunityBusiness",
        entityId: created.id,
        entityName: created.name,
        statusTo: "UNDER_REVIEW",
        note: "Submitted with video verification request (+20 Pts pending approval).",
      },
    });

    return NextResponse.json(
      { ok: true, data: { business: created }, meta: { timestamp: new Date().toISOString() } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: safeErrorMessage(err, "Failed to submit business.") },
      },
      { status: 500 }
    );
  }
}
