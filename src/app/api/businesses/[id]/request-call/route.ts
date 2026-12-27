import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function PATCH(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const biz = await prisma.communityBusiness.findUnique({ where: { id } });
  if (!biz) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Business submission not found." } },
      { status: 404 }
    );
  }

  if (auth.user.role !== "ADMIN" && biz.submittedById !== auth.user.id) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Not authorized for this submission." } },
      { status: 403 }
    );
  }

  if (biz.status === "VERIFIED" || biz.status === "REJECTED") {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_STATE",
          message: "Video calls are only allowed for pending or under-review submissions.",
        },
      },
      { status: 409 }
    );
  }

  const roomId = biz.meetingRoomId ?? `vv-room-${biz.id.slice(-8)}`;
  const updated = await prisma.communityBusiness.update({
    where: { id },
    data: {
      status: biz.status === "PENDING" ? "UNDER_REVIEW" : biz.status,
      callRequestedAt: new Date(),
      meetingRoomId: roomId,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: auth.user.id,
      actorName: auth.user.name,
      action: "CALL_REQUESTED",
      entityType: "CommunityBusiness",
      entityId: biz.id,
      entityName: biz.name,
      statusTo: updated.status,
      note: `Video verification room ready: ${roomId}`,
    },
  });

  return NextResponse.json({
    ok: true,
    data: { business: updated, roomId },
    meta: { timestamp: new Date().toISOString() },
  });
}
