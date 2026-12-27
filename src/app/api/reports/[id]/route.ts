import { NextResponse } from "next/server";
import { getCurrentUser, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();
  const report = await prisma.feasibilityReport.findUnique({ where: { id } });
  if (!report) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Report not found." } },
      { status: 404 }
    );
  }

  // Strictly enforce ownership for user-owned reports
  if (report.userId && (!user || (user.id !== report.userId && user.role !== "ADMIN"))) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Not authorized to view this report." } },
      { status: 403 }
    );
  }

  return NextResponse.json({
    ok: true,
    data: {
      report: {
        id: report.id,
        title: report.title,
        locationLabel: report.locationLabel,
        createdAt: report.createdAt,
        snapshot: JSON.parse(report.snapshotJson),
      },
    },
    meta: { timestamp: new Date().toISOString() },
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const report = await prisma.feasibilityReport.findUnique({ where: { id } });
  if (!report) {
    return NextResponse.json(
      { ok: false, error: { code: "NOT_FOUND", message: "Report not found." } },
      { status: 404 }
    );
  }

  // Never allow anonymous or non-owner deletion
  if (
    auth.user.role !== "ADMIN" &&
    (!report.userId || report.userId !== auth.user.id)
  ) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Not authorized to delete this report." } },
      { status: 403 }
    );
  }

  await prisma.feasibilityReport.delete({ where: { id } });
  return NextResponse.json({
    ok: true,
    data: { deleted: true, id },
    meta: { timestamp: new Date().toISOString() },
  });
}
